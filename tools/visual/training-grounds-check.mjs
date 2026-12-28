// node --import tsx tools/visual/training-grounds-check.mjs after a QA build.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { CONTENT } from "@emberbound/game-content";
import {
  applyCommand, ContentIndex, createInstance, createProfile, createTraining,
  parseSave, sparringTargetKey, sparringTargets,
} from "@emberbound/game-core";
import { openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 19);
const elite = { zoneId: "greenfields", stageIndex: 4 };
const out = resolve("tools/smoke/out/training-grounds");
await mkdir(out, { recursive: true });
const site = await preview({
  root: resolve("apps/mobile"), configFile: false, build: { outDir: process.env.EMBERBOUND_QA_DIST ?? "dist" },
  preview: { host: "127.0.0.1", port: 0 },
});
const base = "http://127.0.0.1:" + site.httpServer.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
const button = (parent, name) => parent.getByRole("button", { name, exact: true });
const nav = (page, tab) => button(page.getByRole("navigation"), tab);
const read = async page => {
  const parsed = parseSave(await page.evaluate(() => window.__ember.exportSave()));
  assert(parsed.ok, parsed.reason);
  return parsed.profile;
};

async function phone(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? "reduce" : "no-preference" });
  page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:/, route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.setProperty("--sat", "24px");
    document.documentElement.style.setProperty("--sab", "16px");
  }));
  return page;
}

async function capture(page, label) {
  await page.screenshot({ path: resolve(out, page.viewportSize().width + "-" + label + ".png") });
  assert(await page.evaluate(() => [...document.querySelectorAll(".training-screen,.training-results,.training-side,.training-replay")]
    .every(el => el.scrollWidth <= el.clientWidth + 1)), "Horizontal overflow in " + label);
}

function fixture(classId) {
  const profile = createProfile(content, { activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    masterSeed: 42, name: "Scout", nowWallMs: now });
  profile.adventure.zones.greenfields.bestStage = 5;
  const command = input => {
    const result = applyCommand(profile, content, input, { contentTimeMs: now });
    assert(result.ok, result.error);
  };
  command({ type: "loadout", action: "save", slot: 3 });
  const pieces = ["precision", "tempo"].map((set, i) => {
    const weapon = CONTENT.items.find(item => item.classId === classId && item.slot === "weapon" && item.gearSetId === set);
    const copy = createInstance(profile, weapon.id, { isNew: false });
    command({ type: "equip", slot: "weapon", instanceId: copy.id });
    command({ type: "setTalents", classId, talentIds: [classId + (i ? "_stat_armor_1" : "_stat_attack_1")] });
    command({ type: "loadout", action: "save", slot: i + 1, name: i ? "Tempo with extra armor" : "Precision and attack" });
    return copy;
  });
  command({ type: "loadout", action: "equip", slot: 3 });
  command({ type: "loadout", action: "forget", slot: 3 });
  return { profile, pieces };
}

async function openTraining(page) {
  await nav(page, "Gear").tap();
  await expect(page.locator(".armory-links button")).toHaveCount(3);
  await expect(button(page, "Training Grounds")).toHaveCount(0);
  await capture(page, "gear");
  await nav(page, "Menu").tap();
  await button(page, "Village").tap();
  const link = button(page, "Training Grounds");
  await expect(link).toBeInViewport({ ratio: 1 });
  await link.tap();
  const screen = page.locator(".training-screen");
  await expect(screen).toBeVisible();
  return screen;
}

// Compare the worker's rendered results with a complete headless run of the same plan.
async function checkMetrics(results, before, builds, trials, target = elite) {
  const job = createTraining(before, content, { target, builds, trials });
  for (let i = 0; i < trials; i++) job.step();
  const { sides, sampleIndex } = job.result();
  await expect(results.locator(".training-side")).toHaveCount(sides.length, { timeout: 30_000 });
  for (const [i, expected] of sides.entries()) {
    const card = results.locator(".training-side").nth(i);
    const outcome = expected.fight.summary.outcome;
    await expect(card.locator(".training-wins")).toHaveText(trials === 100
      ? expected.wins + "%" : outcome[0].toUpperCase() + outcome.slice(1));
    await expect(card.locator("dd")).toHaveText([(expected.durationMs / 1000).toFixed(2) + "s",
      (expected.hp100 / 100).toLocaleString("en-US"), (expected.dps100 / 100).toFixed(2),
      (expected.enemyHp100 / 100).toLocaleString("en-US")]);
    const counts = await card.locator("details > div").allTextContents();
    assert.deepEqual(counts.map(text => text.split(" × ").at(-1)), expected.effects.map(e => e.count.toLocaleString("en-US")));
  }
  return { sides, sampleIndex };
}

async function checkPair(page, classId) {
  const { profile, pieces } = fixture(classId);
  await openFixtureSave(page, base, profile, now);
  const screen = await openTraining(page);
  const back = button(screen, "Back");
  const opponents = screen.getByLabel("Opponent", { exact: true });
  const a = screen.getByLabel("Build A", { exact: true });
  const b = screen.getByLabel("Build B", { exact: true });
  const before = await read(page);
  const options = await opponents.locator("option").evaluateAll(rows => rows.map(row => row.value));
  assert.deepEqual(options.sort(), sparringTargets(before, content).map(sparringTargetKey).sort());
  await opponents.selectOption(sparringTargetKey(elite));
  await expect(a).toHaveValue("current");
  await expect(b).toHaveValue("none");
  await expect(screen).toContainText("Push carries HP");
  await expect(button(screen, "Try once")).toBeInViewport({ ratio: 1 });
  await expect(button(screen, "Run 100")).toBeInViewport({ ratio: 1 });
  await capture(page, "setup");
  await b.selectOption("current");
  await expect(button(screen, "Try once")).toBeDisabled();
  await b.selectOption("item:" + pieces[0].id);
  await button(screen, "Try once").tap();
  const results = screen.locator(".training-results");
  const swap = [{ kind: "current" }, { kind: "item", instanceId: pieces[0].id }];
  await checkMetrics(results, before, swap, 1);
  await capture(page, "item");
  const run = button(screen, "Run 100");
  await run.tap();
  await button(screen, "Cancel").tap();
  await expect(screen.locator(".training-progress")).toHaveCount(0);
  // A cancelled batch must never relabel single-trial wins as percentages.
  if (await results.isVisible()) {
    await checkMetrics(results, before, swap, 1);
    await back.tap();
  }
  await a.selectOption("loadout:1");
  await b.selectOption("loadout:2");
  await run.tap();
  await button(screen, "Cancel").tap();
  await expect(screen.locator(".training-progress")).toHaveCount(0);
  await expect(run).toBeEnabled();
  assert.deepEqual(await read(page), before, "Cancelled training changed the hero");
  await run.tap();
  const pair = await checkMetrics(results, before, [{ kind: "loadout", slot: 1 }, { kind: "loadout", slot: 2 }], 100);
  for (const action of ["Watch A", "Watch B", "Apply A", "Apply B"]) {
    await expect(button(results, action)).toBeInViewport({ ratio: 1 });
  }
  await capture(page, "pair");
  await button(screen, "Save pair").tap();
  await expect(screen.getByRole("status")).toContainText("Comparison saved");
  for (const [i, side] of ["A", "B"].entries()) {
    await button(screen, "Watch " + side).tap();
    const replay = screen.locator(".training-replay");
    await expect(replay).toContainText("Trial " + (pair.sampleIndex + 1));
    await expect(replay).toContainText((pair.sides[i].fight.summary.durationMs / 1000).toFixed(2) + "s");
    await expect(replay.locator("canvas")).toHaveCount(1);
    await expect(replay.locator(".vitals-label")).toHaveText(/\d+ \/ \d+ HP/);
    await expect.poll(() => page.evaluate(() => window.__emberRenderer?.heroAppearance?.slots.weapon?.id))
      .toBe(classId + "/" + pieces[i].baseId);
    // Let both actors animate past their entrance and verify playback advances.
    await page.waitForFunction(() => window.__emberRenderer?.lastFrame?.elapsedMs >= 1500);
    await capture(page, "replay-" + side);
    if (i) await back.tap();
    else assert.equal(await page.evaluate(() => window.__ember.back()), true);
    await expect(results).toBeVisible();
    await expect(page.locator(".combat-host canvas")).toHaveCount(0);
  }
  assert.deepEqual(await read(page), before, "Practice or replay changed the idle hero");
  await back.tap();
  await screen.locator(".saved-pairs summary").tap();
  await a.selectOption("current");
  await b.selectOption("none");
  await button(screen, "Use pair").tap();
  await expect(a).toHaveValue("loadout:1");
  await expect(b).toHaveValue("loadout:2");
  assert.deepEqual(await read(page), before, "Practice notes changed the save");
  await back.tap();
  await expect(page.getByRole("region", { name: "Village map" })).toBeVisible();
  console.log("PASS", classId, page.viewportSize().width, "Village, item, two loadouts, cancellation, 100 trials, both replays, Back and isolation");
}

async function checkQueued(page) {
  const { profile, pieces } = fixture("warrior");
  await openFixtureSave(page, base, profile, now, true);
  await page.getByTestId("farm-button").waitFor();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByTestId("farm-button").tap();
  for (let i = 0; i < 6 && (await read(page)).adventure.run?.phase !== "fight"; i++) {
    await page.clock.fastForward(500);
  }
  const before = await read(page);
  assert.equal(before.adventure.run.phase, "fight");
  const screen = await openTraining(page);
  await screen.getByLabel("Build B", { exact: true }).selectOption("loadout:2");
  await button(screen, "Try once").tap();
  const apply = button(screen, "Apply B");
  await expect(apply).toBeEnabled();
  assert.deepEqual(await read(page), before);
  await apply.tap();
  await expect(screen.getByRole("status")).toHaveText("Queued for the next fight.");
  assert.equal((await read(page)).pending.equipment.weapon, pieces[1].id);
  await page.reload();
  await page.locator(".combat-host canvas").first().waitFor();
  const queued = await read(page);
  assert.equal(queued.pending.equipment.weapon, pieces[1].id);
  assert.deepEqual(queued.equipment, before.equipment);
  assert.deepEqual(queued.character.talents, before.character.talents);
  for (let i = 0; i < 15 && (await read(page)).pending; i++) await page.clock.fastForward(2000);
  const after = await read(page);
  assert.equal(after.equipment.weapon, pieces[1].id);
  assert.deepEqual(after.character.talents.warrior, ["warrior_stat_armor_1"]);
  assert.equal(after.adventure.activity, "farm");
  console.log("PASS explicit apply, queued equipment and stat rank across reload, active Farm fight preserved");
}

async function checkDefeat(page) {
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  await page.goto(base);
  await button(page, "Begin in Greenfields").tap();
  const loss = page.getByRole("dialog", { name: "Defeated" });
  await page.locator(".combat-host canvas").first().waitFor();
  for (let i = 0; i < 30 && !await loss.count(); i++) await page.clock.fastForward(3000);
  await expect(loss).toBeVisible();
  await capture(page, "defeat");
  const before = await read(page);
  const open = button(loss, "Training Grounds");
  await expect(open).toBeInViewport({ ratio: 1 });
  await open.tap();
  const screen = page.locator(".training-screen");
  const target = { zoneId: "greenfields", stageIndex: before.adventure.zones.greenfields.bestStage - 1 };
  await expect(screen.getByLabel("Opponent", { exact: true })).toHaveValue(sparringTargetKey(target));
  await button(screen, "Try once").tap();
  await checkMetrics(screen.locator(".training-results"), before, [{ kind: "current" }], 1, target);
  await expect(page.locator(".toast.info")).toHaveCount(0);
  await capture(page, "single");
  assert.deepEqual(await read(page), before, "Practice changed the defeated hero");
  await button(screen, "Back").tap();
  await button(screen, "Back").tap();
  await expect(page.locator(".adventure-screen")).toBeVisible();
  assert.equal((await read(page)).adventure.activity, "farm");
  console.log("PASS first defeat, reached opponent, single trial without saved builds and safe Farm");
}

try {
  for (const [width, height, id] of [[320, 568, "monk"], [360, 640, "mage"], [390, 844, "warrior"], [412, 915, "ranger"]]) {
    const page = await phone(width, height);
    await checkPair(page, id);
    await page.close();
  }
  const live = await phone(360, 640);
  await checkQueued(live);
  await live.close();
  const fresh = await phone(320, 568);
  await checkDefeat(fresh);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
