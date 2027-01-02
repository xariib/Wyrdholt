// node --import tsx tools/perf/elder-stress.mjs [qa-dist] [chromium|webkit] [--long|--observe-gc]
// --long adds a submission-free control and 128 scene switches with 16-switch checkpoints.
// --observe-gc follows a retired graphics cohort for 2 minutes at real frame cadence.
// One disposable tab. Replay real engine events in Pixi at browser cadence.
// No screenshots, profiling trace, forced collections or IPC in timed windows.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { chromium, webkit } from "playwright";
import {
  WORLD_EVENTS, buildEncounter, combineRuleEffects, createInstance, currentBuild, encounterVariant,
  equippedInstances, resolveHeroStats, seasonalFoe,
} from "@emberbound/game-core";
import { ArraySink, simulateFight } from "../../packages/game-core/src/combat/engine.ts";
import { ELDER_IDS, elderClock } from "../../packages/game-core/src/elder/arms.ts";
import { content, newProfile, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { equippedAppearance, regaliaLook } from "../../apps/mobile/src/art/gearSkins.ts";
import { ART_BUDGET } from "../../apps/mobile/src/art/types.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const long = process.argv.includes("--long"), observeGC = process.argv.includes("--observe-gc");
assert(!(long && observeGC), "Choose --long or --observe-gc");
const [directory = "apps/mobile/dist", engine = "chromium"] = process.argv.slice(2).filter(a => a !== "--long" && a !== "--observe-gc");
const switches = long ? 128 : 32, checkpoint = long ? 16 : 8;
assert(["chromium", "webkit"].includes(engine), "Expected chromium or webkit");
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use only an isolated local QA build");
const dist = resolve(directory), out = resolve("tools/perf/out");
mkdirSync(out, { recursive: true });
const viewport = { width: 360, height: 640 };
const seed = 17, impact = 580, duration = 2000;
const profile = newProfile(372, "mage", "monk");
setLevel(profile, 12);
setMastery(profile, "mage", 15);
for (const item of content.snapshot.items.filter(item => item.classId === "mage" && item.gearSetId === "glassfire")) {
  profile.equipment[item.slot] = createInstance(profile, item.id, { isNew: false }).id;
}
const build = currentBuild(profile), gear = equippedInstances(profile, build);
assert.equal(gear.size, 6);
const look = regaliaLook(equippedAppearance(profile, content));
const hero = resolveHeroStats(content, build, gear), effects = combineRuleEffects(content, []);

function replay(zoneId, stageIndex, season) {
  const setup = buildEncounter(content, zoneId, stageIndex, effects);
  // Same HP-only fixture adjustment as elder-fx-check.mjs. Prevent an early
  // victory from replacing the effect window; no injected damage or VFX.
  const enemies = setup.enemies.map(enemy => ({ ...enemy, maxHp100: 10000000 }));
  const elder = ELDER_IDS.map(id => {
    const ranks = { [id]: { ascension: 5, enabled: true, power: 0, secondary: 0, cooldown: 0, startMs: 0 } };
    return elderClock(id, ranks, elderClock(id, ranks).periodMs - impact);
  });
  const sink = new ArraySink();
  const summary = simulateFight({ hero, effects, enemies, elder, seed, startHp100: null,
    config: { ...content.snapshot.config, maxFightMs: duration } }, sink);
  const casts = sink.events.filter(e => e.type === "status" && e.elder);
  assert.deepEqual(casts.map(e => e.elder), ELDER_IDS);
  assert(casts.every(e => e.t === impact && e.ascension === 5));
  assert.equal(summary.durationMs, duration);
  const record = { encounter: { zoneId, stageIndex }, seed, build, startHp100: null };
  return { season, fight: { key: zoneId, record, setup: { enemies }, hero, events: sink.events, summary } };
}
const boss = replay("greenfields", 19, WORLD_EVENTS[0]);
const pack = replay("darkwood", 9, WORLD_EVENTS[3]);
assert.equal(pack.fight.setup.enemies.length, 3);
for (const { fight, season } of [pack, boss]) {
  assert(!encounterVariant(fight.record, 0));
  assert(seasonalFoe(season, seed, fight.record.encounter.stageIndex, 0));
}

const software = engine === "chromium" && process.env.COMBAT_GPU !== "native";
const report = {
  commit: execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim(),
  date: new Date().toISOString(), build: basename(dist), mode: "QA",
  bundle: readFileSync(resolve(dist, "index.html"), "utf8").match(/src="[^"]+?([^/"]+\.js)"/)?.[1],
  engine, adapter: software ? "swiftshader requested" : "default", viewport, deviceScaleFactor: 2, cpuThrottle: 1,
  seed, impact, duration, long, hero: "Mage, Glassfire, Regalia", elders: ELDER_IDS,
  notes: "Desktop browser. Enemy HP raised for replay duration. JS heap, DOM and tracked art are separate estimates.",
  modes: {}, switches: [], errors: [],
};
// Read-only Pixi telemetry. Track primitive IDs only, so the probe cannot
// retain the graphics it observes. No CDP collections or forced Pixi sweeps.
async function observeCanvasGC(page, start, play) {
  const rows = [];
  for (let i = 0; i < 24; i++) await start(i % 2);
  const observe = () => page.evaluate(() => {
    const probe = window.elderProbe, renderer = window.__emberRenderer.app.renderer;
    const gc = renderer.gc;
    const entry = gc._managedResourceHashes.find(row => row.context.name === "graphics");
    if (renderer.name !== "canvas" || !entry) throw Error("Use a Chromium software Canvas QA build");
    const table = entry.context[entry.hash];
    const retired = Object.values(table).filter(v => v?.destroyed);
    probe.initial ??= retired.map(v => v.uid);
    probe.since ??= performance.now();
    return {
      ms: Math.round(performance.now() - probe.since), enabled: gc.enabled,
      ttlMs: gc.maxUnusedTime, frequencyMs: gc._frequency,
      retainedOfInitial: probe.initial.filter(id => table[id]).length,
      retired: retired.length, live: Object.values(table).filter(v => v && !v.destroyed).length,
      oldestMs: Math.round(Math.max(0, ...retired.map(v => gc.now - v._gcLastUsed))),
      bytes: probe.memory().bytes,
    };
  });
  rows.push(await observe());
  assert(rows[0].enabled && rows[0].retainedOfInitial > 0);
  assert.equal(rows[0].ttlMs, 60000);
  assert.equal(rows[0].frequencyMs, 30000);
  console.log("initial cohort", rows[0]);
  for (let i = 0; i < 12; i++) {
    await start(i % 2);
    const result = await play(5);
    const row = { ...await observe(), frames: result.frames, p95Ms: result.p95Ms };
    rows.push(row);
    console.log("automatic cleanup", JSON.stringify(row));
  }
  return rows;
}

const site = await adventureTestSite(dist);
let browser;
try {
  browser = engine === "webkit" ? await webkit.launch() : await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: software ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [],
  });
  report.version = browser.version();
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: report.deviceScaleFactor });
  page.on("pageerror", e => report.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort());
  await openFixtureSave(page, site.base, profile, 0);
  // CombatView publishes the debug renderer just before the first session
  // frame. Let that frame finish equipping its initial gear before the test.
  await page.waitForFunction(() => window.__emberRenderer?.visible && window.__emberRenderer.heroAppearance?.classId === "mage");
  await page.evaluate(({ scenes, look, budget, impact, duration }) => {
    const r = window.__emberRenderer, app = r.app;
    // Keep the original display path, but replace the session's input with
    // isolated replays. performance.now and requestAnimationFrame stay real.
    const draw = r.onFrame.bind(r);
    r.onFrame = () => {};
    r.setHeroAppearance(look);
    const raf = () => new Promise(requestAnimationFrame);
    const state = window.elderProbe = { lost: 0, maxBytes: 0, maxEffects: 0, omitSubmission: false, skipped: 0 };
    for (const event of ["contextlost", "webglcontextlost"]) app.canvas.addEventListener(event, () => state.lost++);
    const submit = app.renderer.render;
    let submission = 0;
    app.renderer.render = function(...args) {
      if (state.omitSubmission) {
        state.skipped++;
        return;
      }
      const then = performance.now();
      const result = submit.apply(this, args);
      submission += performance.now() - then;
      return result;
    };
    const check = (pass, label) => { if (!pass) throw Error(label); };
    const bytes = () => {
      const background = r.background.texture.source;
      const n = r.info().artDecodedBytes + background.pixelWidth * background.pixelHeight * 4;
      state.maxBytes = Math.max(state.maxBytes, n);
      check(n > 0 && n <= budget.maxDecodedBytes, "Decoded art over budget: " + n);
      return n;
    };
    const plates = () => r.arms.clips.children.filter(c => c.visible).length;
    let frame;
    function paint(ms) {
      frame.elapsedMs = ms;
      draw(frame);
    }
    function checkScene() {
      check(!state.lost && !r.destroyed && r === window.__emberRenderer, "Renderer lost or replaced");
      check(document.querySelectorAll(".combat-canvas").length === 1, "Combat canvas count changed");
      check(r.heroAppearance?.regalia, "Missing regalia");
      check(r.actors.size === frame.fight.setup.enemies.length + 1, "Wrong formation");
      check(r.actors.get("e0").trophy?.crest.visible, "Missing seasonal trophy");
      bytes();
    }
    state.start = async index => {
      const { season, fight } = scenes[index];
      frame = { fight, season, elapsedMs: 0, run: { phase: "fight" } };
      r.setBackground(fight.key);
      r.fightKey = "";
      paint(0);
      const limit = performance.now() + 30000;
      let settled = 0;
      while (settled < 2) {
        await raf();
        paint(0);
        const pending = [...r.sprites.pending].some(id => !r.sprites.textures.get(id)?.asset);
        const loading = pending || !r.environment.back.children[0]?.children.length || r.environment.scope.pending.size;
        settled = loading ? 0 : settled + 1;
        check(performance.now() < limit, "Texture loading timed out for " + fight.key);
      }
      checkScene();
      paint(impact);
      check(r.arms.markCount === 10, "Missing Elder sigils");
      const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
      check(plates() === (quiet ? 0 : 2), "Wrong active Elder overlay count");
    };
    state.memory = () => {
      checkScene();
      return { bytes: bytes(), atlases: r.sprites.atlases.size, textures: r.sprites.textures.size,
        pending: r.sprites.scope.pending.size + r.environment.scope.pending.size,
        renderer: r.info().renderer, canvases: document.querySelectorAll("canvas").length,
        actors: r.actors.size, contextLosses: state.lost };
    };
    state.run = async count => {
      const gaps = [], draws = [], costs = [], samples = [];
      const percentile = (values, p) => {
        const sorted = [...values].sort((a, b) => a - b);
        return +sorted[Math.ceil(p * sorted.length) - 1].toFixed(2);
      };
      for (let i = 0; i < count; i++) {
        // Recreate actors between repetitions, retaining the warmed texture bank.
        r.fightKey = "";
        paint(0);
        await raf();
        const started = performance.now();
        let now = started, last = started, ms = 0, marks = 0, clips = 0, effects = 0;
        const base = gaps.length;
        while (ms < duration) {
          await raf();
          now = performance.now();
          gaps.push(now - last);
          last = now;
          ms = Math.min(duration, Math.floor(now - started));
          submission = 0;
          paint(ms);
          costs.push(performance.now() - now);
          draws.push(submission);
          const active = plates();
          marks = Math.max(marks, r.arms.markCount);
          clips = Math.max(clips, active);
          effects = Math.max(effects, r.effects.length + r.artEffects.length);
          check(active + r.artEffects.length <= budget.maxVfx && effects <= budget.maxVfx, "VFX budget exceeded");
          bytes();
        }
        checkScene();
        const hp = frame.fight.events.filter(e => e.tgt === "e0" && e.hp !== undefined).at(-1)?.hp;
        check(hp !== undefined && r.actors.get("e0").hp100 === hp, "Health disagrees with engine log");
        state.maxEffects = Math.max(state.maxEffects, effects);
        samples.push({ frames: gaps.length - base, ms: Math.round(now - started), marks, clips, effects,
          p95Ms: percentile(gaps.slice(base), .95) });
      }
      return { samples, frames: gaps.length, medianMs: percentile(gaps, .5), p95Ms: percentile(gaps, .95),
        p99Ms: percentile(gaps, .99), over50ms: gaps.filter(n => n > 50).length,
        displayP95Ms: percentile(costs, .95), submissionP95Ms: percentile(draws, .95) };
    };
  }, { scenes: [boss, pack], look, budget: ART_BUDGET, impact, duration });

  const start = index => page.evaluate(i => window.elderProbe.start(i), index);
  const play = count => page.evaluate(n => window.elderProbe.run(n), count);
  if (observeGC) {
    report.retirement = await observeCanvasGC(page, start, play);
    const final = report.retirement.at(-1);
    assert(final.ms >= 120000 && final.retainedOfInitial === 0, "Original retired graphics still referenced");
  } else {
    await measure(page, start, play);
  }
  report.peaks = await page.evaluate(() => {
    const { maxBytes, maxEffects, lost } = window.elderProbe;
    return { maxBytes, maxEffects, lost };
  });
  assert.equal(report.peaks.lost, 0);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await browser?.close();
  await site.close();
  writeFileSync(resolve(out, "elder-stress-" + engine + (observeGC ? "-gc" : long ? "-long" : "") + ".json"), JSON.stringify(report, null, 2));
}

async function measure(page, start, play) {
  for (const mode of ["normal", "reduced"]) {
    await page.emulateMedia({ reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
    await start(1);
    await play(mode === "normal" ? 3 : 1);
    const result = await play(6);
    report.modes[mode] = result;
    console.log(mode, result);
    assert(result.samples.some(s => s.marks === 10), "Missed the entire activation window");
    assert.equal(Math.max(...result.samples.map(s => s.clips)), mode === "reduced" ? 0 : 2);
    if (long && mode === "normal") {
      // The exact same world, clocks, animation and effects. Suppress only
      // the final Pixi submission, isolating its cost from scheduling delays.
      const control = await page.evaluate(async () => {
        const probe = window.elderProbe;
        probe.omitSubmission = true;
        try {
          return { ...await probe.run(3), skipped: probe.skipped };
        } finally {
          probe.omitSubmission = false;
        }
      });
      report.modes.noSubmission = control;
      assert(control.skipped >= control.frames);
      assert.equal(control.submissionP95Ms, 0);
      assert(control.samples.some(s => s.marks === 10 && s.clips === 2));
      console.log("no submission", control);
    }
  }

  // Compare identical scenes at every checkpoint. Collection pauses are
  // isolated from the measured replay windows. WebKit has no Chromium CDP.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const cdp = engine === "chromium" ? await page.context().newCDPSession(page) : null;
  await cdp?.send("Performance.enable");
  for (let i = 0; i <= switches; i++) {
    await start(i % 2);
    if (i % checkpoint) continue;
    await page.waitForTimeout(150);
    const sample = { switches: i, ...await page.evaluate(() => window.elderProbe.memory()) };
    if (cdp) {
      await cdp.send("HeapProfiler.collectGarbage");
      const { metrics } = await cdp.send("Performance.getMetrics");
      sample.heapBytes = metrics.find(m => m.name === "JSHeapUsedSize").value;
      sample.dom = await cdp.send("Memory.getDOMCounters");
    }
    assert.equal(sample.pending, 0);
    report.switches.push(sample);
    console.log(sample);
  }
  const first = report.switches[0];
  for (const sample of report.switches) {
    for (const key of ["atlases", "textures", "actors", "canvases", "bytes"]) {
      assert.equal(sample[key], first[key], key + " grew in the same scene");
    }
  }
}
