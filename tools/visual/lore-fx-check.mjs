// node --import tsx tools/visual/lore-fx-check.mjs [local QA dist]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, createProfile, parseSave, serializeSave, startGearHistory, startRun } from "@emberbound/game-core";
import { content, setLevel } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = Date.UTC(2027, 0, 1, 16);

function featherFixture(cls) {
  const p = createProfile(content, { name: "Rowan", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage",
    masterSeed: 71, nowWallMs: now });
  setLevel(p, 5);

  Object.assign(p.adventure.zones.greenfields, { bestStage: 20, cleared: true, completions: 10 });
  startGearHistory(p, content);
  p.schema = 13;
  p.paths = { lastAt: now, revision: 2000, misses: 1, waystones: 500, wyrdsteel: 150, shrine: {},
    progress: { path: { wins: 200, dailies: 190, tiers: 1, best: 0, paidDay: 189, deeds: ["ford","wolf"] } } };
  for (const action of ["buy","equip"]) {
    const input={ action, id:"phoenixFeather", classId:cls, revision:p.paths.revision };
    const res=applyCommand(p,content,{ type:"relic",input },{ contentTimeMs:now });
    assert(res.ok,res.error);
  }
  p.equipment={};
  const run=startRun(p,content,"greenfields","push",0);
  run.phase="fight";
  run.stageIndex=19;
  run.hp100=100;
  const saved=parseSave(serializeSave(p,now));
  assert(saved.ok,saved.reason);
  return p;
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Local fixtures only");
const out = resolve("tools/smoke/out/lore-fx");
mkdirSync(out, { recursive: true });
const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const quiet of [false,true]) {
    const p = featherFixture("warrior");
    const width=320;
    const page = await browser.newPage({ viewport: { width, height: 720 }, isMobile: true, hasTouch: true,
      reducedMotion: quiet ? "reduce" : "no-preference" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    await openFixtureSave(page, site.base, p, now);
    await page.locator(".combat-host canvas").first().waitFor();
    await expect.poll(async () => {
      await page.clock.fastForward(30);
      return page.evaluate(() => {
        const r = window.__emberRenderer;
        return !!r?.actors.get("hero")?.tex.asset && !!r.actors.get("e0")?.tex.asset;
      });
    }).toBe(true);

    const t=await page.evaluate(()=>window.__emberRenderer.events.find(e=>e.phoenix)?.t);
    assert(t,"The fixture should trigger Phoenix Feather");
    for(let i=0;i<60;i++){
      const delta=await page.evaluate(t=>t-window.__emberRenderer.lastPlayback,t);
      if(delta<=0) break;
      await page.clock.fastForward(Math.min(100,delta+25));
    }
    // Sample the third segment after the triggering render, independently of
    // how far the session clock advanced during the page's last update.
    await page.clock.fastForward(207);
    const report=await page.evaluate(()=>{
      const r=window.__emberRenderer;
      const effect=r.artEffects.find(e=>e.name==="lore/phoenix");
      const hero=r.actors.get("hero");
      const [x,y]=r.actorContact(hero);
      return { t:r.lastPlayback, bytes:r.info().artDecodedBytes, effects:r.artEffects.map(e=>e.name),
        target:effect?.target, onChest:effect && Math.abs(effect.node.x-x)<1 && Math.abs(effect.node.y-y)<1,
        frame:effect?.tex.frames.findIndex(cell=>cell.normal===effect.node.texture) };
    });
    console.log(quiet,report,t);
    await page.screenshot({path:resolve(out,quiet?"quiet.png":"save.png")});
    assert(report.t >= t && report.t < t+520);
    assert.equal(report.effects.includes("lore/phoenix"),!quiet);
    if(!quiet) {
      assert.equal(report.target,"hero");
      assert(report.onChest);
      assert(report.frame>=2 && report.frame<=4);
    }
    assert(report.bytes<32*1024**2);
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser?.close();
  await site.close();
}
