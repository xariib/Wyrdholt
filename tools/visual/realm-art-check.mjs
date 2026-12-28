// Match the camera, loadout, pose, clock and class in two local QA builds.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { equippedAppearance } from "../../apps/mobile/src/art/gearSkins.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { playerFor, start } from "../fixtures/veteran.mjs";
const index = new core.ContentIndex(CONTENT);
const out = resolve(process.argv[3] ?? "artifacts/art21/review");
mkdirSync(out, { recursive: true });
const site = await adventureTestSite(resolve(process.argv[2] ?? process.env.EMBERBOUND_QA_DIST));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route(/^https?:/, (route) =>
    new URL(route.request().url()).origin === site.base ? route.continue() : route.abort()
  );
  await page.addInitScript(() => Object.defineProperty(document, "visibilityState", { get: () => "hidden" }));
  const hero = (cls) => playerFor(core, index, cls, 4001, { level: 40, rank: 25, rarity: "legendary" });
  await openFixtureSave(page, site.base, hero("warrior"), start);
  await page.waitForFunction(() => window.__emberRenderer);
  for (const [zone, cls, enemies] of [
    ["darkwood", "warrior", ["matron"]],
    ["greenfields", "ranger", ["root_boss", "sprout"]],
    ["ashen", "monk", ["drake"]],
    ["wisp_fen", "mage", ["marsh_lantern"]],
    ["cinder_spire", "ranger", ["bell_keeper"]],
    ["frostveil_peaks", "warrior", ["skadiir"]],
    ["hollow_realm", "mage", ["orren"]],
    ["worldtree", "monk", ["aldren"]],
    ["sunken_kingdom", "ranger", ["vaelora"]],
  ]) {
    const look = equippedAppearance(hero(cls), index);
    const scene = { hero: cls, enemies, pose: "idle", timeMs: 200, effect: "none" };
    await page.evaluate(
      ({ scene, look, zone }) => {
        const r = window.__emberRenderer;
        r.onFrame = () => {};
        r.setBackground(zone);
        r.setHeroAppearance(look);
        r.renderPreview(scene);
      },
      { scene, look, zone }
    );
    await page.waitForFunction((cls) => {
      const r = window.__emberRenderer;
      return (
        r.environment.back.children[0]?.children.length &&
        r.sprites.optional("characters/" + cls + "/attack")?.normal.source.resolution === 2 &&
        [...r.actors.values()].every((a) => a.tex.asset)
      );
    }, cls);
    const bytes = await page.evaluate((scene) => {
      const r = window.__emberRenderer;
      r.renderPreview(scene);
      r.app.renderer.render(r.app.stage);
      return r.sprites.decodedBytes + r.environment.textures.reduce((n, t) => n + t.width * t.height * 4, 0);
    }, scene);
    assert(bytes < 32 * 1024 * 1024);
    await page
      .locator("canvas:visible")
      .first()
      .screenshot({ path: out + "/" + zone + ".png" });
    console.log("PASS", zone, cls, bytes);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
