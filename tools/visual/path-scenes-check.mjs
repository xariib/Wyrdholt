// EMBERBOUND_QA_DIST must point to a dedicated QA build. Run with:
// node --import tsx tools/visual/path-scenes-check.mjs [output]
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, createProfile, PATH_CURSES, pathsContentValid, replayPathBattle } from "@emberbound/game-core";
import { content, setLevel, setMastery, withLegendaryLadderGear } from "../../packages/game-core/test/helpers.ts";
import { asset } from "../../apps/mobile/src/art/manifest.ts";
import { ART_BUDGET } from "../../apps/mobile/src/art/types.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE && process.env.EMBERBOUND_QA_DIST, "Local QA build required");
const out = resolve(process.argv[2] ?? "artifacts/finish/path-scenes/live");
await mkdir(out, { recursive: true });

// Both routes on the Path. Ordinary Vault with no curses ends on the Root.
const scenes = [
  ["path", "wandering_path", "wolf"], ["path", "wandering_path", "boar"],
  ["stand", "last_stand", "boss"], ["forge", "forge_anvil", "wolf", 0],
  ["forge", "forge_furnace", "boar", 1], ["forge", "forge_foundry", "boss", 2],
  ["vault", "cursed_vault", "boss"], ["path", "secret_path", "widow"],
  ["stand", "secret_stand", "gaoler"], ["forge", "secret_forge", "ashbinder"],
  ["vault", "secret_vault", "reflection"],
];
const phones = [[320,568,"warrior"], [360,640,"monk"], [390,844,"ranger"], [412,915,"mage"]];

function fixture(cls, { id, role, room, hidden }) {
  const p = withLegendaryLadderGear(createProfile(content, { name: "Rowan", activeClassId: cls,
    alternateClassId: cls === "mage" ? "monk" : "mage", masterSeed: 9228, nowWallMs: Date.UTC(2027,0,1,16) }));
  setLevel(p, 40);
  setMastery(p, cls, 25);
  Object.assign(p.adventure.zones.greenfields, { bestStage: 20, cleared: true, completions: 10 });
  const act = action => {
    const input = { revision: p.paths?.revision ?? 0, ...action };
    const result = applyCommand(p, content, { type: "paths", input }, { contentTimeMs: p.clock.lastSettledWallMs });
    assert(result.ok, result.error);
  };
  // Earn the unlock and advance to the final battle using real route commands.
  function play(workshop, unlock = false) {
    const curses = id !== "vault" ? [] : PATH_CURSES.slice(0, unlock ? 3 : hidden ? 4 : 0);
    act({ action: "start", id, room: workshop, difficulty: 0, curses, ...(hidden && !unlock && { hidden: true }) });
    while (p.paths.active) {
      const run = p.paths.active;
      assert(!run.defeated, "Fixture lost the route");
      if (!run.fight) {
        const trail = ["briar", "oak", "stream", "moss", "ford", "hearth", unlock ? "boar" : role];
        act({ action: "choose", choice: id === "path" ? trail[run.step] : run.hp * 2 < run.maxHp ? "heal" : "attack" });
        continue;
      }
      const { record, input, at } = run.fight;
      const fight = replayPathBattle(content, record, input, false);
      if (!unlock && input.role === role && (id !== "stand" || run.step === 49)) {
        assert(pathsContentValid(p, content, at));
        return fight.setup.enemies[0].sprite;
      }
      p.clock.lastSettledWallMs = at + fight.summary.durationMs;
      act({ action: "finish" });
    }
  }
  if (hidden) for (const workshop of id === "forge" ? [0,1,2] : [0]) play(workshop, true);
  const sprite = play(room);
  assert(sprite, "Guardian not reached");
  return { p, sprite };
}

async function openLab(page, { id, room, role, hidden }) {
  await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Gear" }).tap();
  await page.getByRole("button", { name: "Build Lab", exact: true }).tap();
  const lab = page.getByRole("region", { name: "Build Lab" });
  const tap = name => lab.getByRole("button", { name }).tap();
  await lab.getByLabel("Region", { exact: true }).selectOption("path/" + id);
  await lab.getByLabel("Challenge difficulty").selectOption("4");
  if (hidden) {
    if (id === "vault") for (const label of ["Frailty", "Silence", "Fury", "Ironhide"]) await tap(new RegExp("^" + label));
    await tap(/^Hidden route/);
  } else if (id === "forge") {
    await lab.getByLabel("Workshop").selectOption(String(room));
  } else if (role === "boar") await tap("Flinttusk");
  await tap("Compare builds");
}

async function inspect(page, phase, { location, hidden, sprite }, label) {
  const path = "art/four-paths/" + location;
  const enemy = hidden ? asset("enemies/" + sprite).file : "art/refined-pixel/enemies/" + location + "-" + sprite + ".png";
  const container = phase === "lab" ? page.getByRole("region", { name: "Build Lab" }) : page.locator(".four-paths");
  const field = container.locator('[data-background="' + location + '"]');
  await expect(field.locator("canvas").first()).toBeVisible({ timeout: 15000 });
  // Wait for Pixi's actual consumer. A request or a mounted canvas alone
  // would also pass with an unpainted room or a cached fallback guardian.
  await page.waitForFunction(({ location, hidden }) => {
    const r = window.__emberRenderer, env = r?.environment;
    return r?.backgroundId === location && env?.back.children[0].children[0] &&
      r.actors.get("hero")?.tex.asset && r.actors.get("e0")?.tex.asset && (hidden || env.sails);
  }, { location, hidden });
  const row = await field.evaluate((el, hidden) => {
    const r = window.__emberRenderer, env = r.environment, { stage, renderer, canvas } = r.app;
    if (!el.contains(canvas)) throw Error("Renderer belongs to a different encounter");
    const boss = r.actors.get("e0");
    const texture = r.sprites.atlases.get(boss.tex.asset.file + (boss.variant ? "#" + boss.variant : ""));
    if (!texture || texture.source !== boss.body.texture.source) throw Error("Guardian not using its selected atlas");
    const plate = env.back.children[0].children[0];
    const url = node => new URL(node.texture.source.resource.src).pathname.slice(1);
    const read = document.createElement("canvas");
    read.width = canvas.width;
    read.height = canvas.height;
    const ctx = read.getContext("2d", { willReadFrequently: true });
    const sample = (ms, quiet) => {
      env.animate(ms, quiet);
      renderer.render(stage);
      ctx.drawImage(canvas, 0, 0);
      return new Uint32Array(ctx.getImageData(0, 0, read.width, read.height).data.buffer);
    };
    const diff = (a, b) => a.reduce((n, pixel, i) => n + (pixel !== b[i]), 0);
    const first = sample(0, true);
    const drift = diff(first, sample(1777, true));
    const quietFrame = env.sails ? env.sailFrames.indexOf(env.sails.texture) : null;
    const frames = [];
    let moving = 0;
    if (!hidden) {
      // Check the actual animation clock, then isolate the strip's contribution
      // at a fixed time so drifting motes cannot substitute for visible art.
      for (let i = 0; i <= 8; i++) {
        env.animate(i * 150, false);
        frames.push(env.sailFrames.indexOf(env.sails.texture));
      }
      const withMark = sample(600, false);
      env.sails.visible = false;
      moving = diff(withMark, sample(600, false));
      env.sails.visible = true;
      sample(0, true);
    }
    return { plate: url(plate), motion: env.sails ? url(env.sails) : null, enemy: boss.tex.asset.file,
      variant: boss.variant ?? null, drift, quietFrame, frames, moving, ...r.info(), image: read.toDataURL() };
  }, hidden);
  const { image, ...info } = row;
  await writeFile(resolve(out, label + "-" + phase + ".png"), Buffer.from(image.split(",")[1], "base64"));
  assert.equal(info.plate, path + ".png");
  assert.equal(info.motion, hidden ? null : path + "-motion.png");
  assert.equal(info.enemy, enemy);
  assert.equal(info.variant, hidden ? location : null);
  assert.equal(info.quietFrame, hidden ? null : 0);
  assert.equal(info.drift, 0, label + " quiet mode moved");
  assert.deepEqual(info.frames, hidden ? [] : [0,1,2,3,4,5,6,7,0]);
  if (!hidden) assert(info.moving > 0, label + " invisible room animation");
  assert(info.artDecodedBytes < ART_BUDGET.maxDecodedBytes, label + " memory");
  return info;
}

const site = await adventureTestSite(resolve(process.env.EMBERBOUND_QA_DIST));
let browser;
try {
  assert.equal(new URL(site.base).hostname, "127.0.0.1");
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const rows = [], errors = [];
  for (const [i, [id, location, role, room = 0]] of scenes.entries()) {
    const [width, height, cls] = phones[i % phones.length], label = [width, location, role].join("-");
    const scene = { id, location, room, role, hidden: location.startsWith("secret_") };
    const { p, sprite } = fixture(cls, scene);
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    page.setDefaultTimeout(15000);
    page.on("pageerror", e => errors.push(e.message));
    page.on("response", r => { if (r.status() >= 400 && r.url().includes("/art/")) errors.push(r.url()); });
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    try {
      await openFixtureSave(page, site.base, p, p.clock.lastSettledWallMs);
      await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Challenges" }).tap();
      await page.getByRole("group", { name: "Challenge categories" }).getByRole("button", { name: "Paths" }).tap();
      for (const phase of ["encounter", "lab"]) {
        if (phase === "lab") await openLab(page, scene);
        const info = await inspect(page, phase, { ...scene, sprite }, label);
        rows.push({ label, phase, width, height, cls, ...info });
      }
      console.log(label, "encounter and Lab passed");
    } catch (error) {
      await page.screenshot({ path: resolve(out, label + "-failure.png") });
      console.error(label, errors, (await page.locator("body").innerText()).slice(-540));
      throw error;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors, []);
  await writeFile(resolve(out, "report.json"), JSON.stringify(rows, null, 2));
  console.log(rows.length, "scenes, max decoded bytes", Math.max(...rows.map(r => r.artDecodedBytes)));
} finally {
  await browser?.close();
  await site.close();
}
