// Isolated QA build and generated profiles. Test real workers, native commands and local persistence.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, beginSpecials, createInstance, createProfile, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave,
} from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/build-lab/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = FIRST_FIELD_EVENT + 28 * 86400000 + 1000;
const errors = [];
try {
  for (const [width, height, cls] of [[320,568,"warrior"], [360,640,"monk"], [390,844,"ranger"], [412,915,"mage"]]) {
    const page = await browser.newPage({ viewport:{ width,height }, hasTouch:true, isMobile:true,
      reducedMotion:width === 320 ? "reduce" : "no-preference" });
    page.setDefaultTimeout(15000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const p = createProfile(content, { name:"Tester",activeClassId:cls,alternateClassId:cls === "mage" ? "monk" : "mage",
      masterSeed:40, nowWallMs:now });
    const weapon = content.snapshot.items.find(item => item.slot === "weapon" && item.classId === cls && item.gearSetId === "tempo");
    const copy = createInstance(p,weapon.id,{isNew:true});
    if (width === 412) {
      p.createdAtWallMs = FIRST_FIELD_EVENT;
      beginSpecials(p,content,now);
      p.special.priorEvents = [{event:0,points:750},{event:1,points:750}];
      p.elderSparks = p.special.eventSparks = 48;
      p.fieldMissions = {...fieldMissionBoard(p,now).state,totalDailyClaims:150};
      assert(applyCommand(p,content,{ type:"elder",input:{ action:"unlock",id:"worldtree",revision:0 }},
        { contentTimeMs:now }).ok);
    }
    const lab = page.getByRole("region", { name:"Build Lab" });
    const nav = page.getByRole("navigation", { name:"Game navigation" });
    const btn = name => lab.getByRole("button", { name,exact:true });
    const tap = async name => btn(name).tap();
    const pick = async (label,value) => lab.getByRole("combobox",{name:label,exact:true}).selectOption(value);
    const save = async () => {
      const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(saved.ok,saved.reason);
      return saved.profile;
    };
    const shot = async name => {
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+name+".png")});
      if (await lab.isVisible()) assert(await lab.evaluate(e => e.scrollWidth <= e.clientWidth+1),name+" overflow");
    };
    const compare = async (again=false) => {
      await tap(again ? "Try Again" : "Compare builds");
      await expect(lab).toHaveAttribute("aria-busy","false",{timeout:120000});
      await expect(lab.getByRole("alert")).toHaveCount(0);
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      const routes = width === 412 ? ["Menu"] : ["Gear","Challenges"];
      for (const route of routes) {
        await nav.getByRole("button",{name:route}).tap();
        await shot(route);
      }
      if (width === 412) {
        await page.getByRole("button",{name:"Elder Arms"}).tap();
        await page.getByRole("button",{name:/^Plan Cooldown/}).tap();
      } else if (width === 320) await nav.getByRole("button",{name:"Gear"}).tap();
      await page.getByRole("button",{name:"Build Lab",exact:true}).tap();
      await expect(lab).toBeVisible();
      await shot("setup");
      const before = await save();
      if (width === 320) {
        await tap("Gear");
        await pick("Weapon",weapon.id);
        await shot("gear-plan");
        await tap("Done");
        await compare();
        await expect(lab.locator("canvas").first()).toBeVisible();
        await expect(lab.locator(".combat-frame")).toBeInViewport({ratio:1});
        await shot("battle");
        await tap("Results");
        await shot("results");
        assert.deepEqual(await save(),before);
        await tap("Save Build");
        await tap("Slot 2");
        await tap("Save to slot 2");
        await expect(lab).toContainText("Build saved to slot 2");
        assert.equal((await save()).savedLoadouts[cls+"/2"].weapon,copy.id);
        await tap("Apply Build");
        await tap("Confirm apply");
        await expect(lab).toContainText("Build applied");
        await page.reload();
        await expect(nav).toBeVisible();
        assert.equal((await save()).equipment.weapon,copy.id);
      } else {
        if (width === 360) {
          await tap("Class");
          await tap("Ranger");
          await pick("Level","20");
          await pick("Mastery","6");
          await shot("class");
          await tap("Done");
          await tap("Skills & stats");
          await pick("Health","5");
          await pick("Attack","4");
          await pick("Skill path","Forked Bow");
          await pick("Learned tiers","6");
          await shot("training");
          await tap("Done");
          await tap("Gear");
          await tap("Try top tier");
          await shot("set");
          await tap("Done");
          await tap("Rift Art");
          await lab.getByRole("combobox").first().selectOption("1");
          await shot("rift");
          await tap("Done");
          await tap("100 fights");
          await pick("Stage","9");
        }
        if (width === 390) {
          await tap("Research");
          await pick("Weapon Mastery","18");
          await pick("Adventure XP","8");
          await shot("research");
          await tap("Done");
          await tap("30m Farm");
        }
        if (width === 412) {
          await tap("Elder Arms");
          await expect(lab).toContainText("85s");
          await tap("Stormcaller");
          await pick("Cooldown","10");
          await shot("arms");
          await tap("Done");
          await tap("8h offline");
        }
        await compare();
        await shot("results");
        await expect(btn("Apply Build")).toHaveCount(0);
        await expect(lab.locator("table tbody tr")).toHaveCount(12);
        if (width === 360) {
          const first = await lab.locator("table").innerText();
          await compare(true);
          assert.equal(await lab.locator("table").innerText(),first);
        }
        assert.deepEqual(await save(),before);
      }
      console.log("PASS",cls,width);
    } catch (e) {
      await page.screenshot({path:resolve(out,width+"-failure.png")});
      console.error(errors,await page.locator("body").innerText().then(s=>s.slice(-540)));
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await site.close();
}
