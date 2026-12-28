// node --import tsx tools/visual/frostveil-check.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { playerFor, start } from "../fixtures/veteran.mjs";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new core.ContentIndex(CONTENT);
const old = content.forFightVersion("emberbound-content/0.28.0-class-identity");
const id = "frostveil_peaks";
const dir = "artifacts/frostveil";
mkdirSync(dir, {recursive:true});
function fixture(scene) {
  const index = scene === "travel" ? old : content;
  const p = playerFor(core,index,"warrior",4001,{level:40,rank:25,rarity:"legendary"});
  for (const zone of Object.keys(p.adventure.zones)) {
    const cleared = zone !== "worldtree" && zone !== "hollow_realm" && zone !== "sunken_kingdom" && (zone !== id || scene === "village");
    Object.assign(p.adventure.zones[zone], { unlocked:true,cleared,bestStage:cleared ? 20 : 19,completions:+cleared,milestone:15 });
  }
  if (scene === "travel") p.adventure.zoneId = "cinder_spire";
  else {
    const run = core.startRun(p,content,id,scene === "boss" ? "push" : "farm",0);
    run.phase = "fight";
    run.elapsedMs = 1;
    if (scene === "boss") {
      run.stageIndex = 19;
      const fight = core.prepareFight(p,content,run,{contentTimeMs:start,recordEvents:true});
      const tell = fight.events.find(e => e.type === "status" && e.status === "frost_mantle");
      assert(tell);
      run.elapsedMs = tell.t + 850;
    }
  }
  assert(core.parseSave(core.serializeSave(p,start)).ok);
  return p;
}

const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--mute-audio"]});
const errors = [];
try {
  for (const [width,height] of [[390,844],[320,568],[360,640],[412,915]]) {
    for (const scene of ["travel","boss","village"]) {
      const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
      page.on("pageerror",e => errors.push(e.message));
      page.on("response",r => { if (r.status() >= 400 && r.url().includes("/art/")) errors.push(r.url()); });
      await page.route(/^https?:/,route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
      const zone = page.locator(".zone-name:visible");
      const button = name => page.getByRole("button",{name,exact:true});
      const shot = async name => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(450);
        await page.screenshot({path:dir+"/"+width+"-"+name+".png"});
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      };
      try {
        await openFixtureSave(page,site.base,fixture(scene),start);
        if (scene === "travel") {
          await expect(zone).toHaveText("Cinder Spire");
          const push = page.getByRole("button",{name:/Push.*Frostveil Peaks/});
          await expect(push).toBeInViewport();
          await push.tap();
          await expect(zone).toHaveText("Frostveil Peaks");
          await page.waitForTimeout(2100); // Allow the 1.5 s save debounce before relaunch.
          await shot("pass");
          await page.reload();
        }
        await expect(zone).toHaveText("Frostveil Peaks");
        if (scene === "boss") {
          await expect(page.getByText("Frost · +24 Armor")).toBeInViewport();
          await shot("boss");
        }
        if (scene === "village") {
          await button("Visit village").tap();
          await expect(page.getByLabel("6 of 9 chapters cleared")).toBeVisible();
          await shot("village");
          await button("Tavern").tap();
          // Clearing VI makes Tor available. Runa's previous story stays accessible.
          await expect(page.locator(".tavern-host")).toContainText("Tor");
          await page.locator(".tavern-chapters button").filter({hasText:/^VI$/}).tap();
          await expect(page.locator(".tavern-host")).toContainText("Runa");
          await shot("chapter");
        }
        console.log("PASS",width,scene);
      } catch (e) {
        await shot("failed");
        console.log(errors);
        throw e;
      } finally { await page.close(); }
    }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
