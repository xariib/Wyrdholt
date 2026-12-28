// node --import tsx tools/visual/unique-encounters.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { createServer } from "vite";
import { CONTENT } from "@emberbound/game-content";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";
import {
  ContentIndex, Prng, advanceAdventure, createInstance, createProfile, parseSave, prepareFight,
  prepareUniqueEncounter, serializeSave, startRun, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION, uniqueEncounterSeed,
} from "@emberbound/game-core";

const catalog = new ContentIndex(CONTENT);
const zone = catalog.zone("darkwood"), def = zone.uniqueEncounter;
const pool = catalog.uniqueRewardPool(zone.id, "monk");
const out = resolve("tools/smoke/out/unique-encounters");
mkdirSync(out, { recursive: true });

// The disposable character's next won farm stage earns a seeded sighting.
function fixture(phase = "before-encounter", content = catalog) {
  const profile = createProfile(content, { name: "Timekeeper", activeClassId: "monk", alternateClassId: "mage", masterSeed: 1, nowWallMs: Date.now() });
  profile.character.level = 30;
  profile.character.xp = catalog.levelTotals[29];
  profile.character.masteryXp.monk = catalog.masteryTotals(catalog.classDef("monk").masteryTrackId)[14];
  for (const slot of ["weapon", "head", "chest", "gloves", "boots", "ring"]) {
    const piece = CONTENT.items.find(item => item.slot === slot && item.classId === "monk" && item.rarity === "rare" && !item.huntId && !item.signature);
    profile.equipment[slot] = createInstance(profile, piece.id, { isNew: false }).id;
  }
  for (const id of ["greenfields", zone.id]) Object.assign(profile.adventure.zones[id], { unlocked: true, cleared: true, bestStage: 20, completions: 1 });
  const run = startRun(profile, content, zone.id, "farm", phase === "before-encounter" ? 8_000 : 0);
  const { intervalMs, chanceBp } = content.snapshot.config.uniqueEncounters;
  let roll = 1;
  while (!new Prng(uniqueEncounterSeed(profile.masterSeed, roll, "appearance")).rollBp(chanceBp)) roll++;
  profile.schema = Math.max(profile.schema, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION);
  profile.uniqueEncounters = { rollIndex: roll - 1, eligibleMs: intervalMs - 1, active: null, lastResult: null };
  if (phase === "before-encounter") return profile;
  const opts = { contentTimeMs: Date.now(), offline: false, recordEvents: false };
  const normal = prepareFight(profile, content, run, opts);
  advanceAdventure(profile, content, normal.summary.durationMs, opts);
  const remaining = profile.uniqueEncounters.preparation?.remainingMs;
  if (remaining) advanceAdventure(profile, content, remaining, opts);
  assert.ok(profile.uniqueEncounters.active);
  return profile;
}

async function checkAuthorityScene(browser, appOrigin) {
  const store = new SqliteAuthorityStore(":memory:");
  const api = createAuthorityHttp(store, loadLiveConfig(), { origins: [appOrigin], allowRegistration: true });
  await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${api.address().port}`;
  const page = await browser.newPage({ viewport: {width: 390, height: 844} });
  try {
    const response = await fetch(origin + "/v1/register", {method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({name:"Timekeeper",activeClassId:"monk",alternateClassId:"mage"})});
    const account = await response.json();
    assert.ok(response.ok && account.token);
    const id = store.authenticate(createHash("sha256").update(account.token).digest("hex"));
    const row = await store.read(id);
    const farming = fixture("active");
    const fight = prepareUniqueEncounter(catalog, farming.uniqueEncounters.active, false);
    farming.uniqueEncounters.active.elapsedMs = Math.max(0, fight.summary.durationMs - 8000);
    farming.clock.lastSettledWallMs = Date.now();
    assert.ok(await store.commit(row.revision, { ...row, profile:farming, revision:row.revision + 1 }));
    await page.goto(appOrigin);
    const button = name => page.getByRole("button", {name, exact:true});
    await button("Log in to restore").click();
    await page.getByLabel("Server origin").fill(origin);
    await button("Use this world").click();
    await button("Use recovery key").click();
    await page.getByLabel("Recovery key", {exact:true}).fill(account.token);
    await button("Log in to restore").click();
    const scene = page.getByRole("main", {name:"Unique encounter scene"});
    await scene.getByLabel("Active unique encounter").waitFor();
    assert.equal(await page.getByLabel("Adventure actions").count(), 0);
    assert.equal(await page.getByRole("navigation", {name:"Game navigation"}).count(), 0);
    await scene.getByLabel("Unique encounter result").waitFor();
    await button("Return to Adventure").click();
    await button("Menu").click();
    await page.getByRole("button", {name:/^Cloud save/}).click();
    const sync = page.waitForResponse(r => r.url() === origin + "/v1/cloud/sync" && r.request().method() === "POST");
    await button("Sync now").click();
    assert((await sync).ok());
    assert.equal((await store.read(id)).profile.inventory.instances.filter(copy=>pool.includes(copy.baseId)).length,1);
    console.log("PASS restored ongoing encounter, battle-only screen, automatic reward and synced return.");
  } finally {
    await page.close();
    await new Promise(resolve => api.close(resolve));
    store.close();
  }
}

const server = await createServer({ root: resolve("apps/mobile"), define: {"import.meta.env.VITE_WYRDHOLT_ONLINE_PLAY":JSON.stringify("true")},
  server: { host: "127.0.0.1", port: 0, hmr: false }, logLevel: "error" });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  page.setDefaultTimeout(25_000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  await page.locator(".class-option").first().waitFor();
  async function restore(profile) {
    const now = await page.evaluate(() => Date.now());
    profile.clock.lastSettledWallMs = now;
    const outcome = await page.evaluate(async raw => {
      const { session } = await import("/src/game/session.ts");
      for (let attempt = 0; attempt < 4; attempt++) {
        const preview = session.prepareImport(raw);
        const result = preview.status === "ready" ? await session.importSave(raw, preview.intent) : preview;
        if (result.status !== "skipped" || result.reason !== "stale-generation") {
          return { status: result.status, message: result.message ?? result.reason };
        }
      }
      return { status: "skipped", message: "Autosave replaced all four fixture import reviews" };
    }, serializeSave(profile, now));
    assert.equal(outcome.status, "imported", outcome.message);
  }
  async function profile() {
    const save = parseSave(await page.evaluate(() => window.__ember.exportSave()));
    assert.ok(save.ok);
    return save.profile;
  }
  const p = fixture();
  await restore(p);
  const scene = page.getByRole("main", {name: "Unique encounter scene"});
  await page.getByRole("navigation", {name:"Game navigation"}).getByRole("button",{name:/^Gear/}).click();
  const hud = page.getByLabel("Active unique encounter");
  await hud.getByText(def.name).waitFor();
  assert.equal(await page.getByLabel("Adventure actions").count(), 0);
  assert.equal(await page.getByRole("navigation", {name:"Game navigation"}).count(), 0);
  const battleSave = await profile();
  const attempt = battleSave.uniqueEncounters.active;
  assert.deepEqual(attempt.record.build.equipment, p.equipment);
  assert.equal(battleSave.uniqueEncounters.preparation, undefined);
  assert.equal(await scene.getByText("Battle begins in").count(), 0);
  const { summary } = prepareUniqueEncounter(catalog, attempt, false);
  assert.equal(summary.outcome, "victory");
  await page.waitForFunction(sprite => window.__emberRenderer?.presentationSnapshot().actors.some(a => a.name === sprite && a.production), def.sprite);
  await page.waitForFunction(() => {
    const hp = document.querySelector("progress[aria-label='Unique enemy health']");
    return hp && hp.value > 0 && hp.value < hp.max;
  });
  const before = await hud.getByRole("timer").innerText();
  await page.waitForFunction(text => document.querySelector("[role=timer]")?.textContent !== text, before);
  await page.locator(".toast").waitFor({state:"hidden"});
  await page.waitForFunction(() => window.__emberRenderer?.environment?.back.children[0]?.children.length === 1);
  const plate = await page.evaluate(() => {
    const renderer = window.__emberRenderer;
    const scene = renderer.environment.back.children[0].children[0];
    return { scale: scene.scale.x, nearest: scene.texture.source.scaleMode === "nearest",
      covers: scene.x <= 0 && scene.y <= 0 && scene.x + scene.width >= renderer.W && scene.y + scene.height >= renderer.H };
  });
  assert.deepEqual(plate, { scale: 1, nearest: true, covers: true }, "Tall Darkwood encounter keeps the trail's native pixel density");
  await page.screenshot({path: resolve(out, "darkwood-active.png")});
  await page.getByText("Possible exclusive gear", { exact: true }).click();
  const guide = page.locator(".unique-guide:visible");
  assert.equal(pool.length, 10);
  await guide.getByText(/1 in 10 each/).waitFor();
  for (const id of pool) {
    const item = catalog.item(id);
    await guide.getByTitle(item.name, {exact:true}).click();
    await guide.getByText(item.name, { exact: true }).waitFor();
    await guide.getByText(item.effect.description, { exact: false }).waitFor();
  }
  await page.getByText("Defeat this enemy before time runs out to receive one random piece of its exclusive gear.", { exact: true }).waitFor();
  assert.equal(await scene.getByText(def.description, {exact: true}).count(), 1);
  await guide.locator("li").last().scrollIntoViewIfNeeded();
  const clockInView = await hud.getByRole("timer").boundingBox();
  const sceneBounds = await scene.boundingBox();
  assert.ok(clockInView.y >= sceneBounds.y && clockInView.y + clockInView.height <= sceneBounds.y + sceneBounds.height, "the fight clock stays visible while inspecting the last drop");
  await page.screenshot({path: resolve(out, "darkwood-loot.png")});
  await scene.getByRole("button", {name:"Leave encounter without gear"}).click();
  await scene.getByLabel("Unique encounter result").getByText(/escaped when you left/).waitFor();
  await scene.getByRole("button", {name:"Return to Adventure"}).click();
  await page.reload();
  await page.locator(".zone-context").waitFor();
  assert.equal(await page.getByLabel("Unique encounter result").count(), 0);
  const left = await profile();
  assert.equal(left.adventure.zoneId, zone.id);
  assert.equal(left.uniqueEncounters.active, null);
  assert.equal(left.inventory.instances.filter(item => pool.includes(item.baseId)).length, 0);
  assert.equal(await page.getByText("Unique encounter · " + def.name, {exact:true}).count(), 0);
  await page.getByRole("navigation").getByRole("button", {name: "Menu", exact: true}).click();
  await page.getByRole("button", {name: /Encyclopedia/}).click();
  await page.getByRole("button", {name: "Bestiary", exact: true}).click();
  const bestiary = page.getByLabel("Bestiary entries");
  await page.evaluate(async () => {
    const { loadRefinedHero } = await import("/src/art/refinedPixelArt.ts");
    await Promise.all(["monk", "mage", "warrior", "ranger"].map(loadRefinedHero));
  });
  const illustrations = new Set();
  for (const region of CONTENT.zones.filter(z => z.uniqueEncounter)) {
    const name = region.uniqueEncounter.name;
    await page.getByRole("searchbox").fill(name);
    await bestiary.getByText(name, {exact:true}).click();
    const select = bestiary.getByLabel("Reward class for " + name);
    assert.equal(await select.inputValue(), "monk");
    const guide = bestiary.locator(".unique-guide");
    const list = guide.locator(".unique-drops");
    for (const cls of CONTENT.classes.filter(cls => cls.implemented)) {
      await select.selectOption(cls.id);
      const currentPool = catalog.uniqueRewardPool(region.id, cls.id);
      assert.equal(await list.getByRole("button").count(), currentPool.length);
      await guide.getByText(`1 locked drop per win · 1 in ${currentPool.length} each · Repeats possible`).waitFor();
      for (const id of currentPool) {
        const item = catalog.item(id);
        const tile = list.getByTitle(item.name, {exact:true});
        await tile.click();
        assert.equal(await tile.getAttribute("aria-pressed"), "true");
        await guide.getByText(item.name, {exact:true}).waitFor();
        await guide.getByText(item.effect.description, {exact:false}).waitFor();
        await guide.getByText(new RegExp(cls.name + " only")).waitFor();
        const icon = tile.locator(`[data-gear-skin="${id}"] img`);
        const art = await icon.evaluate(async img => {
          await img.decode();
          if (!img.naturalWidth) throw new Error("Missing gear artwork");
          return img.src;
        });
        illustrations.add(art);
      }
      if (cls.id !== "monk") await guide.getByText(`Fight as ${cls.name} for these drops. Active class · Monk`).waitFor();
    }
    await select.selectOption("monk");
    await bestiary.getByRole("dialog").getByRole("button", {name:"Back", exact:true}).click();
  }
  assert.equal(illustrations.size, 200, "each item renders its own regional illustration");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log("PASS: 20 Bestiary class/zone pools, all 200 names, traits, class labels, probabilities and decoded item icons.");
  await page.getByRole("searchbox").fill("Harvest Hart");
  await bestiary.getByText("Harvest Hart", {exact: true}).click();
  await bestiary.getByRole("button", {name: "Farm Greenfields", exact: true}).click();
  await page.locator(".zone-name").filter({hasText:"Greenfields"}).waitFor();
  assert.equal((await profile()).adventure.zoneId, "greenfields");

  const travel = page.getByRole("region", {name: "Adventure actions"});
  assert.equal(await travel.getByRole("button").count(), 2);
  await travel.getByRole("button", {name: /^Farm.*Darkwood/}).click();
  await page.locator(".zone-context").getByRole("heading", {name: zone.name, exact:true}).waitFor();
  assert.equal((await profile()).adventure.zoneId, zone.id);
  // Persist the normal zone change before starting a separate import scenario.
  await page.evaluate(async () => { const { session } = await import("/src/game/session.ts"); await session.saveNow(); });

  attempt.elapsedMs = summary.durationMs - 4_000;
  await restore(battleSave);
  const reward = catalog.item(attempt.rewardBaseId);
  const receipt = scene.getByLabel("Unique encounter result");
  await receipt.getByText(new RegExp(reward.name)).waitFor();
  await receipt.getByText(reward.effect.description, {exact: false}).waitFor();
  await page.screenshot({path: resolve(out, "darkwood-victory.png")});
  await scene.getByRole("button", {name:"Return to Adventure"}).click();
  await page.reload();
  await page.locator(".zone-context").waitFor();
  assert.equal(await page.getByLabel("Unique encounter result").count(), 0);
  const won = await profile();
  assert.equal(won.adventure.zoneId, zone.id);
  assert.deepEqual(won.inventory.instances.filter(item => pool.includes(item.baseId)).map(copy => copy.id), [attempt.reservedInstanceId]);
  assert.ok(won.itemLocks.lockedInstanceIds.includes(attempt.reservedInstanceId));
  const farming = fixture();
  await restore(farming);
  await page.clock.install();
  await page.evaluate(async () => {
    const { session } = await import("/src/game/session.ts");
    session.handleBackground();
    const saved = await session.saveNow();
    if (saved.status !== "saved") throw new Error("Could not save before the simulated absence");
  });
  const departed = await profile();
  const nextRoll = farming.uniqueEncounters.rollIndex + 1;
  assert.ok(!departed.uniqueEncounters.preparation && !departed.uniqueEncounters.active);
  await page.clock.setSystemTime(departed.clock.lastSettledWallMs + 600_000);
  await page.reload();
  const offline = page.getByRole("dialog", {name:"Offline rewards",exact:true});
  await offline.getByRole("button", {name:"All rewards",exact:true}).click();
  const rewards = page.getByRole("dialog", {name:"All rewards",exact:true});
  await rewards.getByText(/Shuttlewidow defeated/).waitFor();
  await rewards.getByRole("button", {name:"Back",exact:true}).click();
  await rewards.waitFor({state:"hidden"});
  await offline.getByRole("button", {name:"Continue",exact:true}).click();
  const afterAbsence = await profile();
  assert.equal(afterAbsence.uniqueEncounters.lastResult.occurrenceId, nextRoll);
  assert.equal(afterAbsence.uniqueEncounters.lastResult.outcome, "victory");
  assert.ok(!afterAbsence.uniqueEncounters.active && !afterAbsence.uniqueEncounters.preparation);
  assert.equal(afterAbsence.inventory.instances.filter(copy => pool.includes(copy.baseId)).length, 1);
  assert.ok(afterAbsence.itemLocks.lockedInstanceIds.includes(afterAbsence.uniqueEncounters.lastResult.reward.instanceId));
  assert.equal(await scene.getByText("Battle begins in").count(), 0);
  console.log("PASS: after a ten-minute absence, a newly discovered encounter finished and delivered its loot.");

  const earned = afterAbsence.uniqueEncounters.lastResult.reward;
  const earnedItem = catalog.item(earned.baseId);
  afterAbsence.adventure.activity = "idle";
  afterAbsence.adventure.run = null;
  afterAbsence.uniqueEncounters.lastResult = null;
  await restore(afterAbsence);
  const nav = page.getByRole("navigation", {name:"Game navigation"});
  const switchTo = async (className, classId) => {
    await nav.getByRole("button", {name:"Character"}).click();
    await page.getByRole("button", {name:`Switch to ${className}`}).click();
    assert.equal((await profile()).character.activeClassId, classId);
  };
  const openInventory = async () => {
    await nav.getByRole("button", {name:/^Gear/}).click();
    await page.getByRole("button", {name:/^Inventory ·/}).click();
    return page.getByRole("dialog", {name:"Gear inventory"});
  };
  await switchTo("Mage", "mage");
  const foreignInventory = await openInventory();
  await foreignInventory.getByRole("heading", {name:"Gear inventory"}).waitFor();
  assert.equal(await foreignInventory.getByText(earnedItem.name, {exact:true}).count(), 0);
  assert.ok((await profile()).inventory.instances.some(copy => copy.id === earned.instanceId));
  await foreignInventory.getByRole("button", {name:"Close inventory"}).click();
  await switchTo("Monk", "monk");
  const compatible = await openInventory();
  await compatible.getByText(earnedItem.name, {exact:true}).waitFor();
  await compatible.getByRole("button", {name:"Close inventory"}).click();
  await nav.getByRole("button", {name:"Menu"}).click();
  await page.getByRole("button", {name:/Encyclopedia/}).click();
  await page.getByRole("button", {name:"Bestiary",exact:true}).click();
  await bestiary.getByText("Shuttlewidow", {exact:true}).click();
  const collection = bestiary.getByRole("progressbar", {name:"Monk gear discovered"});
  assert.deepEqual(await collection.evaluate(el => [el.value, el.max]), [1, 10]);
  const earnedTile = bestiary.getByRole("button", {name:earnedItem.name + ", Discovered", exact:true});
  await earnedTile.focus();
  await page.keyboard.press("Enter");
  await bestiary.getByText(earnedItem.effect.description, {exact:false}).waitFor();
  await page.screenshot({path:resolve(out, "darkwood-bestiary-collection.png")});
  await bestiary.getByRole("dialog").getByRole("button", {name:"Back", exact:true}).click();
  console.log("PASS: class switching hides incompatible copies, restores access on return, and keeps Bestiary discovery.");
  for (const [data, count] of [[CONTENT.previousUniquePools, 2], [CONTENT.previousPreparedUniquePools, 4], [CONTENT.previousSharedUniqueCatalog, 6]]) {
    const archive = catalog.forFightVersion(data.contentVersion);
    await restore(fixture("archived-battle", archive));
    const toggle = scene.getByText("Possible exclusive gear", {exact:true});
    await toggle.waitFor();
    const olderGuide = scene.locator(".unique-guide:visible");
    if (!(await olderGuide.isVisible())) await toggle.click();
    const originalPool = archive.zone(zone.id).uniqueEncounter.lootPool;
    assert.equal(originalPool.length, count);
    await olderGuide.getByText(new RegExp(`1 in ${count} each`)).waitFor();
    assert.equal(await olderGuide.locator("li").count(), count);
    for (const id of originalPool) {
      await olderGuide.getByTitle(archive.item(id).name, {exact:true}).click();
      await olderGuide.getByText(archive.item(id).name, {exact:true}).waitFor();
    }
  }
  console.log("PASS: restored active fights show their original two-, four- and six-piece reward pools.");
  assert.deepEqual(errors, []);
  console.log("PASS: sudden entry from Gear, HP and clocks, ten exclusive drops, zone revisits, explicit return, saved escape and exactly one locked reward after reload.");
  await page.close();
  await checkAuthorityScene(browser, `http://127.0.0.1:${server.httpServer.address().port}`);
} catch (error) {
  console.error(error);
  throw error;
} finally {
  await browser?.close();
  await server.close();
}
