// Disposable QA characters. Run against a standalone development build only.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, temperedOffer, TEMPERED_COSTS as ASCENSION_COSTS, beginSpecials, createProfile, elderOffers, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave,
} from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

function fixture(cls, count, events, rank) {
  const now = FIRST_FIELD_EVENT + events * 14 * 86400000 + 1000;
  const p = createProfile(content, { name:"Rowan", activeClassId:cls, alternateClassId:cls === "mage" ? "monk" : "mage",
    masterSeed:40, nowWallMs:now });
  p.createdAtWallMs = FIRST_FIELD_EVENT;
  beginSpecials(p,content,now);
  p.elderSparks = p.special.eventSparks = events * 24;
  p.special.priorEvents = Array.from({ length:events }, (_,event) => ({ event, points:750 }));
  p.fieldMissions = { ...fieldMissionBoard(p,now).state, totalDailyClaims:events*75 };
  for (let i=0; i<count+rank; i++) {
    const input = i<count ? { revision:i, action:"unlock", id:["worldtree","treasure","starfall"][i] ?? elderOffers(p)[0] } :
      { revision:i, action:"ascend", id:"worldtree" };
    const result = applyCommand(p,content,{ type:"elder", input },{ contentTimeMs:now });
    assert(result.ok,result.error);
  }
  return { p, now };
}
const cases = [[320,568,"warrior",10,120,0],[360,640,"monk",2,24,0],
  [390,844,"ranger",10,125,1],[412,915,"mage",10,170,4]];

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/paths/ascension-ui/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const errors = [];
try {
  for (const [width,height,cls,count,events,rank] of cases) {
    const page = await browser.newPage({ viewport:{ width,height }, hasTouch:true, isMobile:true,
      reducedMotion:width === 320 ? "reduce" : "no-preference" });
    page.setDefaultTimeout(15000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const { p, now } = fixture(cls,count,events,rank);
    const elder = page.getByRole("region", { name:"Elder Arms" });
    const codex = page.getByRole("region", { name:"Synergy Codex" });
    const lab = page.getByRole("region", { name:"Build Lab" });
    const navigation = page.getByRole("navigation", { name:"Game navigation" });
    const btn = (screen,name) => screen.getByRole("button", { name,exact:typeof name === "string" });
    const open = async () => {
      await btn(navigation,"Menu").tap();
      await btn(page,"Elder Arms").tap();
      await btn(elder,"Ascend").tap();
      await expect(elder.locator(".elder-crowns button")).toHaveCount(10);
    };
    const save = async () => {
      const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(saved.ok, saved.reason);
      return saved.profile;
    };
    const photo = async (label, screen=elder) => {
      await page.waitForTimeout(140);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      assert(await screen.evaluate(e => e.scrollWidth <= e.clientWidth+1),label+" overflow");
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await open();
      const animation = await elder.locator("header").evaluate(e => getComputedStyle(e,"::after").animationName);
      assert.equal(animation,width === 320 ? "none" : "elder-gleam");
      await photo("ranks");
      if (count < 10) {
        await btn(elder,/^Starfall/).tap();
        await expect(elder).toContainText("Own all ten");
        await expect(btn(elder,/^Review rank/)).toHaveCount(0);
        assert.deepEqual((await save()).elder,p.elder);
        await photo("locked");
        await btn(elder,/^Try rank 1/).tap();
      } else {
        await btn(elder,/^Review rank/).tap();
        await photo("review");
        const cost = ASCENSION_COSTS[rank];
        await btn(elder,"Spend "+cost+" Sparks").evaluate(b=>{b.click();b.click();});
        await expect(btn(elder,/^Worldtree/)).toHaveAttribute("aria-label",new RegExp("rank "+(rank+1)+"$"));
        await expect(elder).toHaveAttribute("aria-busy","false");
        await page.reload();
        await open();
        const after = await save();
        assert.equal(after.elderSparks,temperedOffer(p).elderSparks-cost);
        assert.equal(after.elder.revision,p.elder.revision+1);
        assert.deepEqual(after.elder.owned.worldtree,{...p.elder.owned.worldtree,ascension:rank+1});
        await photo("bought");
        if (rank===4) {
          await expect(elder).toContainText("Fully ascended");
          await expect(btn(elder,/^Review rank/)).toHaveCount(0);
        } else await expect(btn(elder,/^Review rank/)).toHaveCount(1);
        await btn(elder,/^Synergy Codex/).tap();
        await expect(codex).toContainText("+"+4*(rank+1)+"% stage Gold");
        await btn(codex,"Elder Ascension").tap();
        await btn(codex,/^Try one more/).scrollIntoViewIfNeeded();
        await photo("codex",codex);
        await btn(codex,/^Try one more/).tap();
      }
      await expect(lab).toBeVisible();
      const before = await save();
      await btn(lab,"Elder Arms").tap();
      const field = lab.getByRole("combobox",{name:"Ascension rank"});
      if(count===10) await expect(field).toHaveValue(String(Math.min(rank+2,5)));
      await btn(lab,"Starfall").tap();
      await expect(field).toHaveValue("1");
      await field.selectOption("5");
      await photo("lab",lab);
      await btn(lab,"Done").tap();
      await btn(lab,width === 412 ? "30m Farm" : "100 fights").tap();
      await btn(lab,"Compare builds").tap();
      await expect(lab).toContainText("Preview only",{timeout:30000});
      if (width === 412) {
        const damage = lab.getByRole("row",{name:/^Arm damage/}).locator("td").last();
        await expect(damage).not.toHaveText("0");
      } else await expect(lab).toContainText("same timers");
      await lab.locator("summary").filter({hasText:/^Plan/}).tap();
      await expect(lab).toContainText("Skybreaker 5/5");
      await lab.getByText(/Skybreaker 5/).scrollIntoViewIfNeeded();
      await photo("results",lab);
      assert.deepEqual(await save(),before);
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
