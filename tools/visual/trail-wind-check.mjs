// node --import tsx tools/visual/trail-wind-check.mjs [output]
// Disposable Warrior, measured Adventure canvas sizes, real Pixi composition.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile } from "@emberbound/game-core";
import { equippedAppearance } from "../../apps/mobile/src/art/gearSkins.ts";
import { sceneryIds, zoneScenery } from "../../apps/mobile/src/art/scenery.ts";
import { ART_BUDGET } from "../../apps/mobile/src/art/types.ts";
import { equipCommonGear } from "../fixtures/equipment.mjs";

const out = resolve(process.argv[2] ?? "artifacts/trail-wind/live");
mkdirSync(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const hero = equipCommonGear(createProfile(content, { name: "Rowan", activeClassId: "warrior",
  alternateClassId: "monk", nowWallMs: 0, masterSeed: 17 }), content);
const look = equippedAppearance(hero, content);
const rooms = sceneryIds.map(zone => {
  const place = CONTENT.zones.find(z => !z.hidden && zoneScenery(z) === zone);
  const enemies = zone === "greenfields" ? ["boar", "boar_elite"] :
    place.stages[0].enemies.map(id => CONTENT.enemies.find(e => e.id === id).sprite);
  return { zone, enemies };
});

const server = await createServer({
  root: resolve("apps/mobile"), cacheDir: resolve(out, ".vite"), logLevel: "error",
  server: { host: "127.0.0.1", port: 0, hmr: false },
  plugins: [{ name: "wind-fixture", configureServer(site) {
    site.middlewares.use("/wind-review", (_, res) => {
      res.setHeader("Content-Type", "text/html");
      res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Trail review</title><body style="margin:0"><main></main>');
    });
  } }],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ deviceScaleFactor: 1, reducedMotion: "no-preference", timezoneId: "UTC" });
  const errors = [], report = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  // Midday, third quarter-hour of the cycle. Clear sky at the mill, rain in Darkwood.
  await page.clock.setFixedTime(Date.UTC(2026, 6, 1, 12, 30));
  await page.goto("http://127.0.0.1:" + server.httpServer.address().port + "/wind-review");
  await page.evaluate(async look => {
    const { CombatRenderer } = await import("/src/render/CombatRenderer.ts");
    const host = document.querySelector("main");
    host.style.height = "340px";
    const renderer = window.review = await CombatRenderer.create(host);
    renderer.setHeroAppearance(look);
  }, look);

  for (const [width, height, canvasHeight] of [[320, 568, 340], [360, 640, 340], [390, 844, 466], [412, 915, 536]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(h => {
      document.querySelector("main").style.height = h + "px";
      window.review.resize();
    }, canvasHeight);
    for (const { zone, enemies } of rooms) {
      await page.evaluate(({ zone, enemies }) => {
        const r = window.review;
        // A resize can insert an empty Sprite while the plate request is still in flight.
        // Pixi's shared EMPTY texture must outlive the scene.
        const previous = r.environment.trail?.frames[0]?.source;
        const swapped = r.backgroundId !== zone;
        r.setBackground(zone);
        if (swapped && previous && !previous.destroyed) throw Error("Previous trail texture retained");
        r.renderPreview({ hero: "warrior", enemies, pose: "idle", effect: "none", timeMs: 200 });
      }, { zone, enemies });
      await page.waitForFunction(zone => {
        const r = window.review, env = r.environment;
        return env.trail?.frames.length === 32 && (zone !== "greenfields" || env.sails) &&
          [...r.actors.values()].every(actor => actor.tex.asset);
      }, zone);
      const { still, key, ...row } = await page.evaluate(() => {
        const r = window.review, { canvas, renderer, stage } = r.app;
        const env = r.environment, { plant, lamp } = env.trail;
        const copy = document.createElement("canvas");
        copy.width = canvas.width;
        copy.height = canvas.height;
        const ctx = copy.getContext("2d", { willReadFrequently: true });
        const render = () => {
          renderer.render(stage);
          ctx.drawImage(canvas, 0, 0);
          return new Uint32Array(ctx.getImageData(0, 0, copy.width, copy.height).data.buffer);
        };
        const diff = (a, b) => a.reduce((n, pixel, i) => n + (pixel !== b[i]), 0);
        env.animate(0, false);
        const start = render();
        const still = copy.toDataURL();
        plant.visible = false;
        const bank = diff(start, render());
        plant.visible = true;
        lamp.visible = false;
        const lit = diff(start, render());
        lamp.visible = true;
        env.animate(1000, false);
        const change = diff(start, render());
        const key = copy.toDataURL();
        const frame = [plant.texture.frame.x, lamp.texture.frame.x];
        env.animate(1001, true);
        const frozen = render();
        env.animate(2943, true);
        const drift = diff(frozen, render());
        const source = plant.texture.source;
        if (source !== lamp.texture.source || source.scaleMode !== "nearest") throw Error("Bad trail sampler");
        return { still, key, frame, bank, lit, change, drift, cover: env.sky.cover, ...r.info() };
      });
      const label = width + "-" + zone;
      assert.equal(row.logicalWidth * 2, width, label);
      assert.equal(row.logicalHeight * 2, canvasHeight, label);
      assert(row.artDecodedBytes < ART_BUDGET.maxDecodedBytes, label + " memory");
      assert.deepEqual(row.frame, [192, 384], label);
      assert(row.bank > 0 && row.lit > 0 && row.change > 0, label + " " + JSON.stringify(row));
      assert.equal(row.drift, 0, label + " moves in reduced mode");
      report.push({ width, height, zone, ...row });
      for (const [name, data] of [["rest", still], ["gust", key]]) {
        writeFileSync(resolve(out, label + "-" + name + ".png"), Buffer.from(data.split(",")[1], "base64"));
      }
    }
  }
  await page.evaluate(() => window.review.destroy());
  assert.deepEqual(errors, []);
  writeFileSync(resolve(out, "report.json"), JSON.stringify(report, null, 2));
  console.log(report.length + " active scenes, max " + Math.max(...report.map(r => r.artDecodedBytes)) + " decoded bytes");
} finally {
  await browser?.close();
  await server.close();
}
