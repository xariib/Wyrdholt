// node --import tsx tools/visual/worldtree-check.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { playerFor, start } from "../fixtures/veteran.mjs";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new core.ContentIndex(CONTENT);
const old = content.forFightVersion("emberbound-content/0.31.0-hollow-realm");
const id = "worldtree";
const dir = "artifacts/worldtree";
mkdirSync(dir, {recursive:true});
function fixture(scene) {
  const index = scene === "travel" ? old : content;
  const p = playerFor(core,index,"warrior",4001,{level:40,rank:25,rarity:"legendary"});
  for (const zone of Object.keys(p.adventure.zones)) {
    const cleared = zone !== id || scene === "village";
    Object.assign(p.adventure.zones[zone], { unlocked:true,cleared,bestStage:cleared ? 20 : 19,completions:+cleared,milestone:15 });
  }
  if (scene === "travel") p.adventure.zoneId = "hollow_realm";
  else {
    const run = core.startRun(p,content,id,scene === "village" ? "farm" : "push",0);
    run.phase = "fight";
    run.elapsedMs = 1;
    if (scene === "pack") run.stageIndex = 12;
    if (scene === "knight") run.stageIndex = 14;
    if (scene === "boss" || scene === "roots") run.stageIndex = 19;
    if (scene === "roots") {
      const fight = core.prepareFight(p,content,run,{recordEvents:true,contentTimeMs:0});
      run.elapsedMs = fight.events.find(e=>e.status==="last_root").t - 800;
    }
    if (scene === "knight" || scene === "boss") run.elapsedMs = 800;
  }
  assert(core.parseSave(core.serializeSave(p,start)).ok);
  return p;
}

const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--mute-audio"]});
const errors = [];
try {
  for (const [width,height] of [[320,568],[390,844],[360,640],[412,915]]) {
    for (const scene of ["travel","boss","roots","village",...(width === 320 || width === 390 ? ["knight","pack"] : [])]) {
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
          await expect(zone).toHaveText("The Hollow Realm");
          const push = page.getByRole("button",{name:/Push.*Worldtree/});
          await expect(push).toBeInViewport();
          await push.tap();
          await expect(zone).toHaveText("Worldtree",{timeout:15000});
          await page.waitForTimeout(2100); // Allow the 1.5 s save debounce before relaunch.
          await shot("arrival");
          await page.reload();
        }
        await expect(zone).toHaveText("Worldtree",{timeout:15000});
        if (scene === "pack" || scene === "knight") {
          await expect(page.locator(".combat-names")).toContainText("3 enemies");
          await page.waitForFunction(() => {
            const actors = window.__emberRenderer?.presentationSnapshot().actors;
            return actors?.length > 1 && actors.every(a=>a.production && window.__emberRenderer.actors.get(a.id).root.alpha===1);
          });
          const actors = await page.evaluate(()=>window.__emberRenderer.presentationSnapshot().actors);
          for (const [i,a] of actors.entries()) for (const b of actors.slice(i+1)) {
            assert(Math.abs(a.barX-b.barX) >= (a.barWidth+b.barWidth)/2+2,"Overlapping health bars: "+a.name+" at "+a.barX+", "+b.name+" at "+b.barX);
          }
          await shot(scene);
        }
        if (scene === "boss" || scene === "knight") {
          const first = scene === "boss" ? "Magic −18%" : "Physical −15%";
          const second = scene === "boss" ? "Physical −18%" : "Magic −15%";
          await expect(page.getByText(first)).toBeInViewport({timeout:15000});
          await shot(scene+"-start");
          await expect(page.getByText(second)).toBeInViewport({timeout:15000});
          await shot(scene+"-switch");
          const activeGuards = await page.evaluate(() => [...window.__emberRenderer.actors.values()]
            .flatMap(a => [...a.statuses].filter(s => s.startsWith("mirror_"))));
          assert.deepEqual(activeGuards,[scene === "boss" ? "mirror_physical" : "mirror_magic"]);
        }
        if (scene === "roots") {
          await expect(page.getByText("Last root",{exact:true})).toBeInViewport({timeout:15000});
          await shot("roots");
          await expect(page.getByText("Roots break")).toBeInViewport({timeout:15000});
          const stale = await page.evaluate(() => [...window.__emberRenderer.actors.values()]
            .some(a => [...a.statuses].some(s => s.startsWith("mirror_") || s === "last_root")));
          assert(!stale);
        }
        if (scene === "village") {
          await button("Visit village").tap();
          await expect(page.getByLabel("9 of 9 chapters cleared")).toBeVisible();
          await shot("village");
          await button("Tavern").tap();
          await expect(page.locator(".tavern-host")).toContainText("Ylva");
          const selected = page.locator(".tavern-chapters [aria-pressed=true]");
          await expect(selected).toBeInViewport({ratio:.99});
          const tops = await page.locator(".tavern-chapters button").evaluateAll(nodes=>nodes.map(n=>n.offsetTop));
          assert.equal(new Set(tops).size,1);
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
