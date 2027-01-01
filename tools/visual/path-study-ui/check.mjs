// node --import tsx tools/visual/path-study-ui/check.mjs [path name or class] [--identity | --revision]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
const liveDir = process.env.EMBERBOUND_QA_DIST;
const core = liveDir ? await import("@emberbound/game-core") : (await import("./edition.mjs")).candidate;
const catalog = liveDir ? new core.ContentIndex((await import("@emberbound/game-content")).CONTENT)
  : (await import("./edition.mjs")).study;
import { builds, classes, stages, targets } from "../../sim/path-baseline/fixtures.mjs";
import { start as now } from "../../fixtures/veteran.mjs";
import { adventureTestSite, openFixtureSave } from "../../fixtures/browser-save.mjs";

import { playFinisher } from "./finisherSounds.ts";

const out = resolve("tools/smoke/out", liveDir ? "path-live" : process.argv.includes("--revision") ? "path-revision" : process.argv.includes("--identity") ? "path-identity" : "path-study");
mkdirSync(out, { recursive: true });
const outDir = liveDir ? resolve(liveDir) : await (await import("./site.mjs")).buildStudy();
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "This overlay must run on loopback");
const site = await adventureTestSite(outDir);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
const phones = [[320,568],[360,640],[390,844],[412,915]];
const button = (parent, name) => parent.getByRole("button", { name, exact: true });
const plan = { target: targets(stages[1]).boss, builds: [{kind:"current"},{kind:"loadout", slot:1}], trials: 100 };
const selected = process.argv.slice(2).find(arg => !arg.startsWith("--"));
console.log("Testing",catalog.hash);
let tested = 0;
async function check(cls, branch, phone) {
  const { path, profiles } = builds({ core, catalog }, cls, branch, stages[1]);
  if (selected && selected !== path.name && selected !== cls) return;
  const final = path.nodes.at(-1), id = final.mechanic.id;
  const [width,height] = phone;
  const muted = width === 320;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? "reduce" : "no-preference" });
  page.on("pageerror", e => errors.push([path.name,e.message]));
  await page.addInitScript(muted => {
    localStorage.setItem("ember.sound", muted ? "0" : "1");
    const calls = window.calls = [];
    window.AudioContext = class {
      state = "running";
      currentTime = 0;
      close() { this.state = "closed"; return Promise.resolve(); }
      createOscillator() {
        return { frequency:{setValueAtTime(hz){calls.push(hz);},exponentialRampToValueAtTime(){}},
          connect(gain){return gain;}, start(){}, stop(){} };
      }
      createGain() {
        return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};
      }
    };
  }, muted);
  await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.setProperty("--sat","24px");
    document.documentElement.style.setProperty("--sab","16px");
  }));
  const shot = async label => {
    await page.screenshot({path: resolve(out, width + "-" + id + "-" + label + ".png")});
    const overflow = await page.evaluate(() => [...document.querySelectorAll(".combat-host,.training-screen,.training-results,.training-side,.release-count,.release-badge,.skill-sheet,[role=dialog]")]
      .filter(e => e.clientWidth < e.scrollWidth - 1).map(e => [e.className,e.clientWidth,e.scrollWidth]));
    assert.deepEqual(overflow, []);
  };
  const read = async () => {
    const save = core.parseSave(await page.evaluate(() => window.__ember.exportSave()));
    assert(save.ok, save.reason);
    return save.profile;
  };
  try {
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    // The current client has no sparring interface. Start its disposable
    // Adventure at the same boss, with the full-HP seed owned by game-core.
    if (liveDir) {
      const { zoneId, stageIndex } = plan.target;
      const run = core.startRun(profiles.main, catalog, zoneId, "farm", 0);
      run.stageIndex = stageIndex;
      core.advanceAdventure(profiles.main, catalog, 1, { offline: false, contentTimeMs: now });
      assert.equal(run.phase, "fight");
    }
    await openFixtureSave(page, site.base, profiles.main, now);
    await button(page.getByRole("navigation"),"Character").tap({timeout:8000});
    await button(page,catalog.classDef(cls).name+" skill tree").tap();
    const sheet = page.locator(".skill-sheet");
    const last = sheet.locator(".path-scroll button").last();
    await expect(last).toContainText(final.name);
    await last.tap();
    const details = page.getByRole("dialog",{name:"Skill details"});
    await expect(details).toContainText(final.description);
    await expect(button(details,"Refund "+final.name)).toBeEnabled();
    await expect(details.locator(".trial-skill img")).toHaveCount(1);
    assert(await details.locator(".trial-skill img").evaluate(img => img.complete && img.naturalWidth > 0));
    await expect(details.locator(".trial-skill button:visible")).toHaveCount(0);
    await shot("skill");
    await button(details,"Back").tap();
    for (const [i, nodes] of [[0,path.hunt], [4,[path.nodes[3],path.nodes[3].alternative]], [9,[path.nodes[8]]]]) {
      await sheet.locator(".path-scroll button").nth(i).tap();
      for (const node of nodes) {
        await expect(details).toContainText(node.name);
        await expect(details).toContainText(node.description);
      }
      if (nodes.length > 1 && catalog.snapshot.contentVersion !== "experiment/path-finishers") {
        const urls = await details.locator(".trial-skill img").evaluateAll(images => images.map(img => img.src));
        assert.equal(new Set(urls).size, nodes.length, "Choices should have different silhouettes");
      }
      if (!i) await shot("hunt");
      await button(details,"Back").tap();
    }
    await sheet.locator(".sheet-close").tap();
    const before = await read();
    const immutable = structuredClone(before);
    const job = core.createTraining(before,catalog,plan);
    for(let i=0;i<plan.trials;i++) job.step();
    const comparison = job.result();
    const [main, hold] = comparison.sides;
    assert(!hold.effects.some(e => e.id === id));
    const activations = main.effects.find(e => e.id === id)?.count;
    assert(activations > 0);
    assert.deepEqual(before, immutable, "Paired simulations changed the source profile");
    const screen = page.locator(liveDir ? ".combat-host" : ".training-screen");
    let fight;
    if (liveDir) {
      await button(page.getByRole("navigation"), "Adventure").tap();
      assert.equal(before.adventure.run.stageIndex, plan.target.stageIndex);
      fight = core.prepareFight(before, catalog, before.adventure.run, { contentTimeMs: now, recordEvents: true });
    } else {
      // Pinned historical study only (site.mjs). No dependency on this screen in a current QA build.
      await button(page.getByRole("navigation"), "Menu").tap({ timeout: 8000 });
      await button(page, "Village").tap();
      await button(page, "Training Grounds").tap();
      await screen.getByLabel("Opponent",{exact:true}).selectOption(core.sparringTargetKey(plan.target));
      await screen.getByLabel("Build B",{exact:true}).selectOption("loadout:1");
      await button(screen,"Run 100").tap();
      const count = screen.locator(".release-count");
      await expect(count).toHaveCount(1, {timeout: 20000});
      await expect(count).toContainText(final.name);
      await expect(count).toContainText("×" + activations);
      assert(await count.locator("b").evaluate(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size === 1;
      }), "Wrapped attack count");
      for(const action of ["Watch A","Watch B","Apply B"]) await expect(button(screen,action)).toBeInViewport({ratio:1});
      await shot("results");
      await button(screen,"Watch A").tap();
      fight = main.fight;
    }
    await screen.locator("canvas").first().waitFor();
    const windup = fight.events.find(e => e.type === "status" && e.status === id);
    const impact = fight.events.find(e => e.type === "status_end" && e.status === id && e.reason === "release");
    assert(windup && impact && impact.t > windup.t);
    const snapshot = () => page.evaluate(() => {
      const renderer = window.__emberRenderer;
      return { t: renderer?.lastFrame?.elapsedMs ?? 0, pose: renderer?.presentationSnapshot().finisher,
        memory:renderer?.diagnostics?.artDecodedBytes };
    });
    async function show(ms) {
      let state = await snapshot();
      for(let i=0;state.t<ms && i<300;i++){
        await page.clock.fastForward(Math.min(100,Math.max(16,Math.ceil(ms-state.t))));
        state = await snapshot();
      }
      assert(state.t >= ms && state.t < ms + 100);
      return state;
    }
    const charge = await show(windup.t + 40);
    assert.deepEqual(charge.pose.windup, [{src:"hero",id}]);
    if (liveDir) await expect(screen.locator(".release-badge")).toHaveAccessibleName(final.name + " ready on next attack");
    else await expect(screen.locator(".release-badge")).toContainText(final.name);
    await shot("ready");
    const hit = await show(impact.t + 100);
    assert.equal(hit.pose.impact[0].id,id);
    await expect(screen.locator(".release-badge")).toContainText("Fired");
    await shot("hit");
    const calls = await page.evaluate(() => window.calls);
    if (muted) assert.deepEqual(calls, []);
    else for (const phase of ["prime","fire"]) {
      playFinisher(phase + ":" + id, hz => assert(calls.includes(hz), phase + " missing " + hz + " from " + calls));
    }
    if (liveDir) {
      const after = await read();
      assert.deepEqual(core.currentBuild(after), core.currentBuild(before));
      assert.equal(after.adventure.run.stageIndex, plan.target.stageIndex);
      assert(after.adventure.run.elapsedMs >= impact.t);
    } else {
      await button(screen,"Results").tap();
      await expect(screen.locator("canvas")).toHaveCount(0);
      assert.deepEqual(await read(), before, "Trial changed idle character");
    }
    console.log("PASS",cls,path.name,width,activations,windup.t,impact.t);
    tested++;
  } catch (e) {
    await page.screenshot({path:resolve(out,id+"-failure.png")});
    console.log(await page.locator("body").innerText().then(s=>s.slice(0,320)));
    throw e;
  } finally { await page.close(); }
}

try {
  for (const [i,cls] of classes.entries()) {
    for(let branch=0;branch<4;branch++) await check(cls, branch, phones[(branch + i) % phones.length]);
  }
  assert(selected ? tested > 0 : tested === 16);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
