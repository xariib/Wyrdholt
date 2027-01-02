// node --import tsx tools/visual/monster-variants-check.mjs [local QA dist]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { createProfile, encounterVariant, fightSeed, prepareFight, startRun, VARIANTS, variantFor } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { content, now } from "../fixtures/elder-root.mjs";
import { equipCommonGear } from "../fixtures/equipment.mjs";

// A generated profile, not a forced render. The two wolves must retain separate
// materials while all poses of either wolf share that wolf's single atlas.
function specimen(variant, stageIndex, mode) {
  const hero = equipCommonGear(createProfile(content, {
    name: "Rowan", activeClassId: "warrior", alternateClassId: "monk", masterSeed: 1, nowWallMs: now,
  }), content);
  hero.character.level = 20;
  hero.character.xp = content.levelTotals[19];
  if (mode === "farm") {
    const zone = hero.adventure.zones.greenfields;
    zone.completions = 1;
    zone.bestStage = 20;
  }
  const run = startRun(hero, content, "greenfields", mode, 0);
  run.phase = "fight";
  run.stageIndex = stageIndex;
  for (let seed = 1; seed < 100000; seed++) {
    const fight = fightSeed(seed, run.runIndex, stageIndex);
    if (variantFor(fight, 0) === variant && !variantFor(fight, 1)) {
      hero.masterSeed = seed;
      break;
    }
  }
  const fight = prepareFight(hero, content, run, { contentTimeMs: now, recordEvents: true });
  assert.equal(encounterVariant(fight.record, 0), variant);
  assert.equal(encounterVariant(fight.record, 1), undefined);
  return hero;
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use a disposable local preview only");
const out = resolve("tools/smoke/out/monster-variants");
mkdirSync(out, { recursive: true });
const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [i, id] of Object.keys(VARIANTS).entries()) {
    const boss = id === "albino", quiet = i % 2 !== 0;
    const width = [320, 360, 390, 412, 320][i];
    const hero = specimen(id, boss ? 19 : 6, quiet ? "farm" : "push");
    const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 720 }, isMobile: true, hasTouch: true,
      reducedMotion: quiet ? "reduce" : "no-preference" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    await openFixtureSave(page, site.base, hero, now);
    await page.locator(".combat-host canvas").first().waitFor();
    await page.clock.fastForward(65);
    await expect.poll(async () => {
      await page.clock.fastForward(30);
      return page.evaluate(() => {
        const r = window.__emberRenderer;
        return r?.actors.get("e0")?.tex.asset != null && r.actors.get("e1")?.tex.asset != null && r.actors.get("hero")?.tex.asset != null;
      });
    }).toBe(true);
    await page.clock.fastForward(300);
    const report = await page.evaluate(() => {
      const r = window.__emberRenderer, a = r.actors.get("e0"), b = r.actors.get("e1");
      const source = a.body.texture.source;
      const poses = ["attack", "hit", "death", "flash"].map(name =>
        r.sprites.textures.get("enemies/" + a.spriteName + "/" + name + "#" + a.variant)?.normal.source === source);
      return {
        label: r.app.canvas.getAttribute("aria-label"), variant: a.variant, peer: b.variant,
        distinct: source !== b.body.texture.source, sameSpecies: b.spriteName === a.spriteName,
        poses, bytes: r.info().artDecodedBytes, mode: r.lastFrame.run.mode, filter: source.scaleMode,
        barGap: a.hud.getBounds().minX - r.actors.get("hero").hud.getBounds().maxX,
      };
    });
    assert.equal(report.variant, id);
    assert.equal(report.peer, undefined);
    assert.equal(report.mode, quiet ? "farm" : "push");
    assert(report.label.includes(VARIANTS[id].name));
    assert.deepEqual(report.poses, [true, true, true, true]);
    assert(report.distinct && (boss || report.sameSpecies));
    assert(report.barGap >= 0, "Variant crest overlaps hero vitals");
    assert(report.bytes < 32 * 1024 ** 2);
    assert.equal(report.filter, "nearest");
    await page.screenshot({ path: resolve(out, id + ".png") });
    assert.deepEqual(errors, []);
    console.log(id, width, report.mode, report.bytes, "bytes");
    await page.close();
  }
} finally {
  await browser?.close();
  await site.close();
}
