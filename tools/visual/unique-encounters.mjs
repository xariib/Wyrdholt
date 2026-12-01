// node --import tsx tools/visual/unique-encounters.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, Prng, advanceAdventure, createInstance, createProfile, parseSave, prepareFight,
  prepareUniqueEncounter, serializeSave, startRun, uniqueEncounterSeed,
} from "@emberbound/game-core";

const catalog = new ContentIndex(CONTENT);
const zone = catalog.zone("darkwood"), def = zone.uniqueEncounter;
const out = resolve("tools/smoke/out/unique-encounters");
mkdirSync(out, { recursive: true });

// Use a disposable developed character and place its clock one millisecond before
// a real successful appearance roll. The regular simulation creates the encounter.
function fixture() {
  const profile = createProfile(catalog, { name: "Timekeeper", activeClassId: "monk", alternateClassId: "mage", masterSeed: 1, nowWallMs: Date.now() });
  profile.character.level = 24;
  profile.character.xp = catalog.levelTotals[23];
  profile.character.masteryXp.monk = catalog.masteryTotals(catalog.classDef("monk").masteryTrackId)[8];
  for (const slot of ["weapon", "head", "chest", "gloves", "boots", "ring"]) {
    const piece = CONTENT.items.find(item => item.slot === slot && item.classId === "monk" && item.rarity === "rare" && !item.huntId && !item.signature);
    profile.equipment[slot] = createInstance(profile, piece.id, { isNew: false }).id;
  }
  for (const id of ["greenfields", zone.id]) Object.assign(profile.adventure.zones[id], { unlocked: true, cleared: true, bestStage: 20, completions: 1 });
  const run = startRun(profile, catalog, zone.id, "farm", 0);
  const { intervalMs, chanceBp } = CONTENT.config.uniqueEncounters;
  let roll = 1;
  while (!new Prng(uniqueEncounterSeed(profile.masterSeed, roll, "appearance")).rollBp(chanceBp)) roll++;
  profile.uniqueEncounters = { rollIndex: roll - 1, eligibleMs: intervalMs - 1, active: null, lastResult: null };
  const opts = { contentTimeMs: Date.now(), offline: false, recordEvents: false };
  const normal = prepareFight(profile, catalog, run, opts);
  advanceAdventure(profile, catalog, normal.summary.durationMs, opts);
  assert.ok(profile.uniqueEncounters.active);
  return profile;
}

const server = await createServer({ root: resolve("apps/mobile"), server: { host: "127.0.0.1", port: 0, hmr: false }, logLevel: "error" });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  await page.locator(".class-option").first().waitFor();
  async function restore(profile) {
    profile.clock.lastSettledWallMs = Date.now();
    const status = await page.evaluate(async raw => {
      const { session } = await import("/src/game/session.ts");
      const preview = session.prepareImport(raw);
      return preview.status === "ready" ? (await session.importSave(raw, preview.intent)).status : preview.status;
    }, serializeSave(profile, Date.now()));
    assert.equal(status, "imported");
  }
  async function profile() {
    const save = parseSave(await page.evaluate(() => window.__ember.exportSave()));
    assert.ok(save.ok);
    return save.profile;
  }
  const p = fixture();
  const attempt = p.uniqueEncounters.active;
  const { summary } = prepareUniqueEncounter(catalog, attempt, false);
  assert.equal(summary.outcome, "victory");
  await restore(p);
  const hud = page.getByLabel("Active unique encounter");
  await hud.getByText(def.name).waitFor();
  await page.waitForFunction(sprite => window.__emberRenderer?.presentationSnapshot().actors.some(a => a.name === sprite && a.production), def.sprite);
  await page.waitForFunction(() => {
    const hp = document.querySelector("progress[aria-label='Unique enemy health']");
    return hp && hp.value > 0 && hp.value < hp.max;
  });
  const before = await hud.getByRole("timer").innerText();
  await page.waitForFunction(text => document.querySelector("[role=timer]")?.textContent !== text, before);
  await page.getByText("Possible exclusive gear", { exact: true }).click();
  const guide = page.locator(".unique-guide:visible");
  for (const id of def.lootPool) {
    const item = catalog.item(id);
    await guide.getByText(item.name, { exact: true }).waitFor();
    await guide.getByText(item.effect.description, { exact: false }).waitFor();
  }
  await page.getByText("Defeat this enemy before time runs out to receive one random piece of its exclusive gear.", { exact: true }).waitFor();
  await page.screenshot({path: resolve(out, "darkwood-active.png")});
  await page.getByRole("navigation").getByRole("button", {name: "Menu", exact: true}).click();
  await page.getByRole("button", {name: /Encyclopedia/}).click();
  await page.getByRole("button", {name: "Bestiary", exact: true}).click();
  const bestiary = page.getByLabel("Bestiary entries");
  for (const zone of CONTENT.zones.filter(z => z.uniqueEncounter)) {
    await bestiary.getByText(zone.uniqueEncounter.name, {exact: true}).waitFor();
  }
  await bestiary.getByText("Harvest Hart", {exact: true}).click();
  await bestiary.getByRole("button", {name: "Farm Greenfields", exact: true}).click();
  await page.getByLabel("Unique encounter result").getByText(/escaped when you left/).waitFor();
  await page.reload();
  await page.getByLabel("Unique encounter result").getByText(/escaped when you left/).waitFor();
  const left = await profile();
  assert.equal(left.adventure.zoneId, "greenfields");
  assert.equal(left.uniqueEncounters.active, null);
  assert.equal(left.inventory.instances.filter(item => def.lootPool.includes(item.baseId)).length, 0);

  await page.getByRole("button", {name: "Change Zone", exact: true}).click();
  const picker = page.getByRole("dialog", {name: "Change Zone", exact: true});
  const row = picker.locator('[data-zone="darkwood"]');
  await row.getByText("Unique encounter · " + def.name, {exact:true}).click();
  await row.getByText(catalog.item(def.lootPool[0]).name, {exact:true}).waitFor();
  await row.getByRole("button", {name: "Farm", exact: true}).click();
  await picker.waitFor({state: "hidden"});
  assert.equal((await profile()).adventure.zoneId, zone.id);

  attempt.elapsedMs = summary.durationMs - 4_000;
  await restore(p);
  const reward = catalog.item(attempt.rewardBaseId);
  const receipt = page.locator(".adventure-screen .unique-receipt");
  await receipt.getByText(new RegExp(reward.name)).waitFor();
  await receipt.getByText(reward.effect.description, {exact: false}).waitFor();
  await page.screenshot({path: resolve(out, "darkwood-victory.png")});
  await page.reload();
  await receipt.getByText(new RegExp(reward.name)).waitFor();
  const won = await profile();
  assert.equal(won.adventure.zoneId, zone.id);
  assert.deepEqual(won.inventory.instances.filter(item => def.lootPool.includes(item.baseId)).map(copy => copy.id), [attempt.reservedInstanceId]);
  assert.ok(won.itemLocks.lockedInstanceIds.includes(attempt.reservedInstanceId));
  assert.deepEqual(errors, []);
  console.log("PASS: live encounter art, health, countdown, five Bestiary entries, exclusive pools, Bestiary and zone-picker revisits, saved escape, single locked reward and trait after reload.");
} finally {
  await browser?.close();
  await server.close();
}
