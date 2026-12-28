// node --import tsx tools/visual/sunken-check.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { playerFor, start } from "../fixtures/veteran.mjs";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new core.ContentIndex(CONTENT);
const old = content.forFightVersion("emberbound-content/0.29.0-frostveil");
const id = "sunken_kingdom";
const dir = "artifacts/sunken";
mkdirSync(dir, {recursive:true});
function fixture(scene) {
  const index = scene === "travel" ? old : content;
  const p = playerFor(core,index,"warrior",4001,{level:40,rank:25,rarity:"legendary"});
  for (const zone of Object.keys(p.adventure.zones)) {
    const cleared = zone !== "worldtree" && zone !== "hollow_realm" && (zone !== id || scene === "village");
    Object.assign(p.adventure.zones[zone], { unlocked:true,cleared,bestStage:cleared ? 20 : 19,completions:+cleared,milestone:15 });
  }
  if (scene === "travel") p.adventure.zoneId = "frostveil_peaks";
  else {
    const run = core.startRun(p,content,id,scene === "village" ? "farm" : "push",0);
    run.phase = "fight";
    run.elapsedMs = 1;
    if (scene === "flood" || scene === "ebb") {
      run.stageIndex = 2;
      const stage = content.zone(id).stages[2];
      while ((core.stageFormation(stage,core.fightSeed(p.masterSeed,run.runIndex,2)) === stage.floodEnemies) !== (scene === "flood")) {
        p.masterSeed++;
      }
    }
    if (scene === "boss") {
      run.stageIndex = 19;
      const fight = core.prepareFight(p,content,run,{contentTimeMs:start,recordEvents:true});
      const tell = fight.events.find(e => e.type === "status" && e.status === "tidal_surge");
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
    for (const scene of ["travel","boss","village",...(width === 320 || width === 390 ? ["flood","ebb"] : [])]) {
      const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:width===320 ? "reduce" : "no-preference"});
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
          await expect(zone).toHaveText("Frostveil Peaks");
          const push = page.getByRole("button",{name:/Push.*Sunken Kingdom/});
          await expect(push).toBeInViewport();
          await push.tap();
          await expect(zone).toHaveText("Sunken Kingdom");
          await page.waitForTimeout(2100); // Allow the 1.5 s save debounce before relaunch.
          await expect(page.locator(".tide")).toBeInViewport();
          await shot("tide");
          await page.reload();
        }
        await expect(zone).toHaveText("Sunken Kingdom");
        if (scene === "flood" || scene === "ebb") {
          await expect(page.getByRole("img",{name:scene === "flood" ? /High tide/ : /Low tide/})).toBeInViewport();
          await expect(page.locator(".combat-names")).toContainText(scene === "flood" ? "3 enemies" : "2 enemies");
          await page.waitForFunction(() => {
            const actors = window.__emberRenderer?.presentationSnapshot().actors;
            return actors?.length > 1 && actors.every(a=>a.production && window.__emberRenderer.actors.get(a.id).root.alpha===1);
          });
          const actors = await page.evaluate(()=>window.__emberRenderer.presentationSnapshot().actors);
          for (const [i,a] of actors.entries()) for (const b of actors.slice(i+1)) {
            assert(Math.abs(a.barX-b.barX) >= (a.barWidth+b.barWidth)/2+2,"Overlapping tide health bars");
          }
          await shot(scene);
        }
        if (scene === "boss") {
          await expect(page.getByText("Tidal surge")).toBeInViewport({timeout:15000});
          await shot("boss");
        }
        if (scene === "village") {
          await button("Visit village").tap();
          await expect(page.getByLabel("7 of 9 chapters cleared")).toBeVisible();
          await shot("village");
          await button("Tavern").tap();
          await expect(page.locator(".tavern-host")).toContainText("Edda");
          await page.getByRole("button",{name:/Chapter VII · Sunken Kingdom/}).tap();
          await expect(page.locator(".tavern-host")).toContainText("Tor");
          const selected = page.locator(".tavern-chapters [aria-pressed=true]");
          await expect(selected).toBeInViewport({ratio:.99});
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
