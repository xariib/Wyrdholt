// node --import tsx tools/visual/aurora-check.mjs [local QA dist]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, createProfile, parseSave, serializeSave, startGearHistory, startRun } from "@emberbound/game-core";
import { content, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = Date.UTC(2027, 0, 1, 16);

function forge(cls, set, special) {
  const p = createProfile(content, { name: "Rowan", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage",
    masterSeed: 71, nowWallMs: now });
  setLevel(p, 40);
  setMastery(p, cls, 25);
  Object.assign(p.adventure.zones.greenfields, { bestStage: 20, cleared: true, completions: 10 });
  startGearHistory(p, content);
  p.schema = 13;
  p.paths = { lastAt: now, revision: 2000, misses: 1, waystones: 4, wyrdsteel: 450, shrine: {},
    progress: { forge: { wins: 1000, dailies: 0, tiers: 3, best: 0, paidDay: -1, deeds: [] } } };
  function order(options) {
    const input = { ...options, classId: cls, revision: p.paths.revision };
    const result = applyCommand(p, content, { type: "ancient", input }, { contentTimeMs: now });
    assert(result.ok, result.error);
  }
  for (const slot of ["head", "chest", "gloves", "boots", "ring", "weapon"]) {
    if (slot === "weapon" && special) order({ action: "weapon" });
    else order({ action: "piece", set, slot });
    p.equipment[slot] = p.ancient.last.id;
  }
  order({ action: "aurora" });
  const run = startRun(p, content, "greenfields", "push", 0);
  run.phase = "fight";
  run.stageIndex = 19;
  const saved = parseSave(serializeSave(p, now));
  assert(saved.ok, saved.reason);
  return p;
}

const matrix = [
  ["warrior", "wayfarer", 320], ["mage", "molten", 360],
  ["ranger", "crimson", 390], ["monk", "thornbound", 412],
];
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Local fixtures only");
const out = resolve("tools/smoke/out/aurora");
mkdirSync(out, { recursive: true });
const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [cls, set, width] of matrix) {
    const quiet = cls === "mage";
    const p = forge(cls, set, true);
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
    await page.clock.fastForward(40);
    const report = await page.evaluate(() => {
      const r = window.__emberRenderer, hero = r.actors.get("hero");
      const source = hero.body.texture.source.resource, ctx = source.getContext("2d");
      const pixels = ctx.getImageData(0, 0, source.width, source.height).data;
      let lit = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] && pixels[i] === 55 && pixels[i + 1] === 237 && pixels[i + 2] === 198) lit++;
      }
      return { bytes: r.info().artDecodedBytes, key: r.heroAppearance.key, light: hero.bodySockets?.aurora, lit, pose: hero.motion.pose,
        pieces: Object.values(r.heroAppearance.slots).map(s => s.ancientTile), mode: hero.body.texture.source.scaleMode };
    });
    console.log(cls, report);
    assert(report.key.includes("/aurora"));
    assert(report.lit > 0);
    assert(report.pieces.length === 6 && report.pieces.every(n => Number.isInteger(n)));
    assert.equal(report.mode, "nearest");
    assert.equal(!!report.light, !quiet && report.pose === "idle");
    assert(report.bytes < 32 * 1024 ** 2);
    await page.clock.fastForward(230);
    await page.screenshot({ path: resolve(out, cls + ".png") });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser?.close();
  await site.close();
}
