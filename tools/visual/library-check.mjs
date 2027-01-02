// Isolated QA build and generated profiles only. Exercise the real session and persistence.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, createProfile, parseSave } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/grand-library/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2027, 0, 2, 12, 30);
const errors = [];
try {
  for (const [width, height, cls] of [[320,568,"warrior"], [360,640,"monk"], [390,844,"ranger"], [412,915,"mage"]]) {
    const page = await browser.newPage({ viewport:{ width,height }, hasTouch:true, isMobile:true,
      reducedMotion:width === 320 ? "reduce" : "no-preference" });
    page.setDefaultTimeout(10000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const p = createProfile(content, { name:"Scholar", activeClassId:cls, alternateClassId:cls === "mage" ? "monk" : "mage",
      masterSeed:555, nowWallMs:now });
    p.gold = 7843;
    Object.assign(p.adventure.zones.greenfields, { bestStage:20, cleared:true, completions:1 });
    const funded = width !== 320;
    if (funded) {
      assert(applyCommand(p,content,{ type:"research", input:{ action:"unlock", revision:0, slot:0 } },{ contentTimeMs:now }).ok);
      p.aetherDust = 100;
      p.paths.waystones = 25;
      p.paths.revision = 60;
      p.paths.progress.path = { wins:3, tiers:1, dailies:3, paidDay:Math.floor(now/86400000), best:0, deeds:[] };
    }
    await openFixtureSave(page, site.base, p, now);
    const lib = page.getByRole("region", { name:"The Grand Library" });
    const open = async () => {
      await page.getByRole("navigation", { name:"Game navigation" }).getByRole("button", { name:"Menu" }).tap();
      await page.getByRole("button", { name:"The Grand Library" }).tap();
      await expect(lib).toBeVisible();
    };
    const btn = name => lib.getByRole("button", { name, exact:typeof name === "string" });
    const tap = async name => {
      await btn(name).tap();
      await expect(lib).toHaveAttribute("aria-busy","false");
      await expect(lib.getByRole("alert")).toHaveCount(0);
    };
    const save = async () => {
      const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(saved.ok);
      return saved.profile;
    };
    const photo = async label => {
      await page.waitForTimeout(140);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      assert(await lib.evaluate(e => e.scrollWidth <= e.clientWidth+1),label+" overflow");
    };
    await open();
    if (!funded) {
      await photo("unlock");
      await tap("Unlock · Free");
    }
    await expect(btn("Choose project")).toBeEnabled();
    await photo("ready");
    await lib.locator(".library-funds summary").tap();
    await expect(lib).toContainText("Weekly Chests (+5)");
    await photo("wallet");
    await lib.locator(".library-funds summary").tap();
    await tap("Choose project");
    await photo("projects");
    const last = await btn(/^Ancient Manuscripts/).boundingBox();
    const nav = await page.getByRole("navigation", { name:"Game navigation" }).boundingBox();
    assert(last && nav && last.y + last.height <= nav.y, "Last project is covered by navigation");
    await tap("Back to slot 1");
    await tap("Projects");
    await tap(/^Research Speed/);
    await tap("Favorite Research Speed");
    await expect(btn("Favorite Research Speed")).toHaveAttribute("aria-pressed","true");
    await photo("detail");
    await tap("Start · Slot 1");
    await expect(btn("Pause")).toBeEnabled();
    assert.equal((await save()).gold,p.gold-40);
    await page.clock.setFixedTime(now+120000);
    await expect.poll(async () => lib.getByRole("progressbar").evaluate(el => el.value)).toBeGreaterThan(0);
    await photo("running");
    await tap("Pause");
    const paused = (await save()).library.slots[0].job.work;
    await page.clock.setFixedTime(now+180000);
    await tap("Resume");
    assert.equal((await save()).library.slots[0].job.work,paused);
    await tap("Add project");
    await tap(/^Research Speed/);
    await expect(lib).toContainText("Level 2");
    await tap("Queue · Slot 1");
    await photo("queue");
    await tap(/^Remove Research Speed/);
    await tap("Add project");
    await tap(/^Research Cost/);
    await tap("Queue · Slot 1");
    if (funded) {
      await tap("Boost");
      await tap("8h");
      await tap(/^×2/);
      await photo("boost");
      await tap("Spend 36 Dust");
      assert.equal((await save()).aetherDust,64);
    }
    const auto = lib.getByRole("checkbox", { name:"Auto Research" });
    await auto.tap();
    await expect(auto).toBeChecked();
    await expect(lib).toHaveAttribute("aria-busy","false");
    await lib.locator(".library-rules summary").tap();
    await lib.getByLabel("Gold reserve").fill("100");
    await tap("Save reserve");
    await photo("reserve");
    assert.equal((await save()).library.slots[0].reserve,100);
    await page.clock.setFixedTime(now + (funded ? 278000 : 368000));
    await expect(lib).toContainText("Last completed");
    await photo("completed");
    await tap("History");
    await expect(lib).toContainText("40 Gold paid");
    await photo("history");
    if (funded) {
      await tap(/^Slot 2 ·/);
      await tap("Unlock · 25 Waystones");
      await expect(btn("Choose project")).toBeEnabled();
      await tap("Choose project");
      await lib.getByLabel("Research category").selectOption("Favorites");
      await tap(/^Research Speed/);
      await tap("Start · Slot 2");
      assert.equal((await save()).paths.waystones,0);
      await photo("parallel");
    }
    await page.reload();
    await open();
    await expect(btn("Pause")).toBeVisible();
    const after = await save();
    assert.equal(after.library.slots[0].job.id, "cost");
    assert.equal(after.library.slots[0].reserve, 100);
    assert(after.library.slots[0].auto);
    assert.equal(after.library.levels.speed, 1);
    assert.equal(after.library.slots.length, funded ? 2 : 1);
    assert.deepEqual(after.library.favorites, ["speed"]);
    await page.close();
    console.log("PASS", cls, width);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await site.close();
}
