// Isolated QA build only. Generate all balances and offers locally, never load a player file.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, beginSpecials, createProfile, elderOffers, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave,
} from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/elder-arms/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const errors = [];
const trio = ["worldtree","treasure","starfall"];
function fixture(cls, count) {
  const events = count === 10 ? 120 : 24;
  const now = FIRST_FIELD_EVENT + events * 14 * 86400000 + 1000;
  const p = createProfile(content, { name:"Rowan", activeClassId:cls, alternateClassId:cls === "mage" ? "monk" : "mage",
    masterSeed:40, nowWallMs:now });
  p.createdAtWallMs = FIRST_FIELD_EVENT;
  if (count) {
    beginSpecials(p,content,now);
    p.elderSparks = p.special.eventSparks = events * 24;
    p.special.priorEvents = Array.from({ length:events }, (_,event) => ({ event, points:750 }));
    p.fieldMissions = { ...fieldMissionBoard(p,now).state, totalDailyClaims:events*75 };
    for (let i=0; i<count; i++) {
      const input = { revision:i, action:"unlock", id:trio[i] ?? elderOffers(p)[0] };
      const result = applyCommand(p,content,{ type:"elder", input },{ contentTimeMs:now });
      assert(result.ok, result.error);
    }
  }
  return { p, now };
}
try {
  for (const [width, height, cls, count] of [[320,568,"warrior",0],[320,568,"warrior",3],[360,640,"monk",2],[390,844,"ranger",3],[412,915,"mage",10]]) {
    const page = await browser.newPage({ viewport:{ width,height }, hasTouch:true, isMobile:true,
      reducedMotion:width === 320 ? "reduce" : "no-preference" });
    page.setDefaultTimeout(15000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const { p, now } = fixture(cls, count);
    const elder = page.getByRole("region", { name:"Elder Arms" });
    const navigation = page.getByRole("navigation", { name:"Game navigation" });
    const open = async () => {
      await navigation.getByRole("button", { name:"Menu" }).tap();
      await page.getByRole("button", { name:"Elder Arms" }).tap();
      await expect(elder).toBeVisible();
    };
    const btn = name => elder.getByRole("button", { name, exact:typeof name === "string" });
    const forecast = label => elder.getByRole("combobox",{name:"Forecast window"}).selectOption({label:"Next "+label});
    const report = elder.locator(".elder-chart dd");
    const tap = async name => {
      await btn(name).tap();
      await expect(elder).toHaveAttribute("aria-busy","false");
      await expect(elder.getByRole("alert")).toHaveCount(0);
    };
    const save = async () => {
      const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(saved.ok, saved.reason);
      return saved.profile;
    };
    const photo = async label => {
      await page.waitForTimeout(140);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      const screen = label === "today" ? page.locator(".daily-sheet") : elder;
      assert(await screen.evaluate(e => e.scrollWidth <= e.clientWidth+1),label+" overflow");
    };
    try {
      await openFixtureSave(page, site.base, p, now);
      await open();
      const animation = await elder.locator("header").evaluate(e => getComputedStyle(e,"::after").animationName);
      assert.equal(animation === "none",width === 320);
      await photo(width===320 && count ? "owned" : "entry");
      if (!count) {
        await expect(elder.locator(".elder-offer")).toHaveCount(3);
        await tap(/^Worldtree/);
        await tap("Save for 10");
        await elder.getByRole("textbox",{name:"Savings goal"}).fill("440");
        await photo("goal");
        await tap("Save goal");
        assert.equal((await save()).elder.goal, 440);
        await page.reload();
        await page.getByRole("button",{ name:/^Today · Daily adventures/ }).tap();
        await expect(page.locator(".rewards-event")).toContainText("0/440 Sparks");
        await photo("today");
        await page.getByRole("button",{ name:"Close daily adventures" }).tap();
        await open();
        await expect(btn(/^Worldtree/)).toBeVisible();
      } else if (count === 2) {
        await tap(/^Plan Cooldown/);
        await tap("Sync");
        await expect(elder).toContainText("3m → 17m");
        await photo("sync");
        await forecast("1h");
        await expect(report).toHaveText(["3m → 17m", "3m → 17m", "20 → 3", "2m 32s → 51s"]);
        await forecast("15m");
        await tap(/^Review/);
        await expect(elder).toContainText("3m → 17m");
        await expect(btn("Spend 15 Sparks")).toBeDisabled();
        await photo("warning");
        await elder.getByRole("checkbox").check();
        await expect(btn("Spend 15 Sparks")).toBeEnabled();
        await tap("Back");
        await tap(/^Clear/);
        assert.deepEqual((await save()).elder,p.elder);
        await tap("Unlock");
        await tap(/^Starfall/);
        await photo("offer");
        await btn("Spend 60 Sparks").evaluate(e=>{e.click();e.click();});
        await expect(btn(/^Starfall ·/)).toBeVisible();
        const after = await save();
        assert.deepEqual(after.elder.order,trio);
        assert.equal(after.elderSparks,p.elderSparks-60);
      } else if (count === 3) {
        await tap("Sync");
        await expect(report).toHaveText(["15m", "15m", "1", "0s"]);
        await photo("baseline");
        await forecast("3m");
        await expect(report).toHaveText(["15m", "15m", "0", "0s"]);
        await elder.locator(".elder-chart summary").last().tap();
        await expect(elder.locator(".elder-chart details[open]")).toContainText("6s mark");
        await photo("mark");
        await elder.locator(".elder-chart summary").last().tap();
        if (width === 320) {
          await forecast("8h");
          await expect(report).toHaveText(["15m", "15m", "32", "3m 6s"]);
          await photo("long");
          const lastLane = await elder.locator(".elder-chart summary").last().boundingBox();
          const bottom = await navigation.boundingBox();
          assert(lastLane.y + lastLane.height <= bottom.y, "Sync lanes extend below navigation");
          assert.deepEqual((await save()).elder,p.elder);
          await btn(/^Starfall ·/).tap();
          await tap("Preview restart");
          await btn("Build Lab").tap();
          const lab = page.getByRole("region", {name:"Build Lab"});
          await expect(lab).toContainText("Restart preview · Worldtree's Blessing, Treasure Rift");
          await lab.getByRole("button",{name:"Elder Arms",exact:true}).tap();
          await expect(lab.getByRole("checkbox",{name:"Restart selected Arms"})).toBeChecked();
          await expect(lab.getByRole("checkbox",{name:"Restart all cooldowns together"})).not.toBeChecked();
          assert.deepEqual((await save()).elder,p.elder);
          console.log("PASS",cls,width,"long forecast and selected restart in Lab");
          continue;
        }
        await tap("Arms");
        for (let i=0; i<6; i++) await tap(/^Plan Cooldown/);
        await tap(/^Starfall ·/);
        for (let i=0; i<8; i++) await tap(/^Plan Cooldown/);
        await photo("plan");
        await tap("Sync");
        await expect(elder).toContainText("15m → 1m");
        await photo("preview");
        await forecast("8h");
        const totals = ["15m → 1m", "15m → 1m", "32 → 480", "3m 6s → 47m 54s"];
        await expect(report).toHaveText(totals);
        const slider = elder.getByRole("slider",{name:"Visible section"});
        await slider.press("End");
        await expect(slider).toHaveAttribute("aria-valuetext", "7h 45m – 8h");
        await expect(elder.locator(".elder-chart summary b")).toHaveText(["480×","480×","480×"]);
        await expect(report).toHaveText(totals);
        await photo("long");
        assert.deepEqual((await save()).elder,p.elder);
        await tap(/^Review/);
        await photo("review");
        await tap("Spend 440 Sparks");
        await page.reload();
        await open();
        const after = await save();
        assert.equal(after.elderSparks, p.elderSparks-440);
        assert.equal(after.elder.owned.worldtree.cooldown,6);
        assert.equal(after.elder.owned.starfall.cooldown,8);
        await tap("Sync");
        await tap("Preview restart");
        await tap("Restart together");
        await tap("Restart together");
        assert.equal((await save()).elder.revision,p.elder.revision+2);
      } else {
        await expect(elder.locator(".elder-grid button")).toHaveCount(10);
        await tap(/^Spirit Pack ·/);
        await elder.getByRole("switch").tap();
        await tap("Deactivate");
        assert.equal((await save()).elder.owned.pack.enabled,false);
        await elder.getByRole("switch").tap();
        await tap("Activate");
        assert.equal((await save()).elder.owned.pack.enabled,true);
        await tap("Sync");
        for (const button of await elder.locator(".elder-grid button").all())
          if (await button.getAttribute("aria-pressed") === "false") await button.tap();
        await expect(elder.locator(".elder-chart summary")).toHaveCount(10);
        await photo("all");
        await tap("Arms");
        await tap(/^Stormcaller ·/);
        for(let i=0;i<14;i++) await tap(/^Plan Cooldown/);
        await tap("Sync");
        await forecast("8h");
        const paths = elder.locator(".elder-chart svg path");
        await expect(paths).toHaveCount(20);
        await expect(elder.locator(".elder-chart summary b")).toContainText(["7,200×"]);
        assert(await paths.evaluateAll(nodes => nodes.every(node => (node.getAttribute("d").match(/M/g) ?? []).length <= 46)));
        await photo("fastest");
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
