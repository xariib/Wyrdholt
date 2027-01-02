// node --import tsx tools/visual/elder-fx-check.mjs [qa-dist]
// Reproduce real engine events with disposable characters, then step the game's
// Pixi renderer across the impact boundary. No fabricated hit or status rows.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { buildEncounter, combineRuleEffects, currentBuild, equippedInstances, resolveHeroStats } from "@emberbound/game-core";
import { ArraySink, simulateFight } from "../../packages/game-core/src/combat/engine.ts";
import { ELDER_IDS, elderClock } from "../../packages/game-core/src/elder/arms.ts";
import { content, newProfile, withLegacyStarterGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { elderOrder } from "../../apps/mobile/src/art/elderFx.ts";

assert.deepEqual(ELDER_IDS, elderOrder);
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const out = resolve("artifacts/phase5-fx/overlays");
mkdirSync(out, { recursive:true });
const at = 580;
function replay(profile, ids, resumed = false) {
  const build = currentBuild(profile);
  const hero = resolveHeroStats(content, build, equippedInstances(profile, build));
  const effects = combineRuleEffects(content, []);
  const setup = buildEncounter(content, "greenfields", 9, effects);
  // Give the enemy enough health to show the recovery even under all ten Arms.
  const enemies = setup.enemies.map(enemy => ({ ...enemy, maxHp100:10000000 }));
  const elder = ids.map(id => {
    const clock = elderClock(id, {});
    return elderClock(id, {}, clock.periodMs + (resumed ? 300 : -at));
  });
  const sink = new ArraySink();
  const summary = simulateFight({ hero, effects, enemies, elder, seed:17, startHp100:null,
    config:{ ...content.snapshot.config, maxFightMs:2000 } }, sink);
  const activations = sink.events.filter(e => e.type === "status" && e.elder);
  assert.deepEqual(activations.map(e => e.elder), ids);
  assert(activations.every(e => resumed ? e.t === 0 && e.resumed === 1 : e.t === at));
  return { key:ids.join("-"), setup:{ enemies }, hero, events:sink.events, summary, record:{ encounter:{ zoneId:"greenfields" } } };
}
const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
const errors = [];
let browser;
try {
  browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
  for (const [width, height, cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]) {
    const profile = withLegacyStarterGear(newProfile(372, cls, cls === "mage" ? "monk" : "mage"));
    const page = await browser.newPage({ viewport:{ width,height }, hasTouch:true, isMobile:true });
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    await openFixtureSave(page, site.base, profile, 0);
    await page.waitForFunction(() => window.__emberRenderer);
    await page.evaluate(() => { window.__emberRenderer.onFrame = () => {}; });
    const cases = width === 320 ? ELDER_IDS.map(id => ({ ids:[id] })) : [];
    cases.push({ ids:ELDER_IDS }, { ids:["guardian"], resumed:true }, { ids:ELDER_IDS, quiet:true });
    for (const { ids, resumed = false, quiet = false } of cases) {
      await page.emulateMedia({ reducedMotion: quiet ? "reduce" : "no-preference" });
      const fight = replay(profile, ids, resumed);
      const result = await page.evaluate(async ({ fight, at, ids, quiet, resumed, order }) => {
        const r = window.__emberRenderer;
        const frame = { fight, elapsedMs:0 };
        r.lastFrame = frame;
        const now = 12000;
        r.loadFight(fight, frame, now, true);
        const deadline = performance.now() + 15000;
        while (!r.environment.back.children[0].children.length || [...r.sprites.pending].some(id => !r.sprites.textures.get(id)?.asset)) {
          if (performance.now() > deadline) throw Error("Combat textures failed to load");
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        r.loadFight(fight, frame, now, true);
        const arms = r.arms;
        const points = [-81,-80,-40,-1,0,39,40,120,240,399,400,999,1000];
        const steps = new Set(points.map(v => v + at));
        for(let t = 0; t <= at+1000; t += 16) steps.add(t);
        const canvas = document.createElement("canvas");
        const w = r.app.canvas.width, h = r.app.canvas.height;
        const samples = [-40,0,120,240];
        canvas.width = w*samples.length;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        let slowest = 0;
        for (const t of [...steps].sort((a,b) => a-b)) {
          frame.elapsedMs = t;
          const age = t - at;
          const check = (v, message) => { if (!v) throw Error(fight.key+" at "+t+" "+message); };
          const start = performance.now();
          r.play(t, now+t);
          r.animate(now+t);
          slowest = Math.max(slowest,performance.now()-start);
          const plates = arms.clips.children.filter(c => c.visible);
          const live = !quiet && !resumed && age >= -80 && age < 400;
          check(plates.length === (live ? Math.min(ids.length,2) : 0), "unexpected number of clips");
          for (const p of plates) {
            const id = ids.length === 1 ? ids[0] : p === arms.hero ? "worldtree" : "starfall";
            check(p.texture.frame.y === order.indexOf(id)*64, "wrong weapon");
            check(p.texture.frame.x === Math.floor((age+80)/40)*64, "wrong impact time");
            check(p.texture.source.scaleMode === "nearest", "filtered sprite");
            const target = r.actors.get("e0");
            const [x,y] = p === arms.hero ? [r.actors.get("hero").root.x, r.ground()] : r.actorContact(target);
            check(p.x === Math.round(x) && p.y === Math.round(y), "detached socket");
          }
          const active = resumed ? t < 1000 : age >= 0 && age < 1000;
          check(arms.markCount === (active ? ids.length : 0), "missing or repeated insignia");
          if (active) {
            check(arms.row.x >= 0 && arms.row.x+ids.length*16 <= r.info().logicalWidth, "cropped insignia");
            ids.forEach((id,i) => check(arms.marks[i].texture.frame.x === order.indexOf(id)*16, "wrong sigil"));
          }
          check(!r.actors.get("hero").statuses.has("elder_"+ids[0]), "duplicate pip");
          const expected = fight.events.filter(e => e.t <= t && e.tgt === "e0" && e.hp !== undefined).at(-1)?.hp ?? fight.setup.enemies[0].maxHp100;
          check(r.actors.get("e0").hp100 === expected, "health changed outside a logged hit or tick");
          if (samples.includes(age)) {
            r.app.renderer.render(r.app.stage);
            ctx.drawImage(r.app.canvas, samples.indexOf(age)*w, 0);
          }
        }
        const bytes = r.info().artDecodedBytes;
        if (bytes >= 32*1024*1024) throw Error("decoded budget exceeded");
        return { png:canvas.toDataURL().split(",")[1], bytes, slowest };
      }, { fight, at, ids, quiet, resumed, order:ELDER_IDS });
      const name = resumed ? "carried" : quiet ? "reduced" : ids.length > 1 ? "all" : ids[0];
      writeFileSync(resolve(out,width+"-"+name+".png"), Buffer.from(result.png,"base64"));
      console.log(width,name,result.bytes+" B", "longest playback + animation step",result.slowest.toFixed(2)+" ms");
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await site.close();
}
