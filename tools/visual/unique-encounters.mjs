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
function fixture(phase = "preparation", content = catalog) {
  const profile = createProfile(content, { name: "Timekeeper", activeClassId: "monk", alternateClassId: "mage", masterSeed: 1, nowWallMs: Date.now() });
  profile.character.level = 24;
  profile.character.xp = catalog.levelTotals[23];
  profile.character.masteryXp.monk = catalog.masteryTotals(catalog.classDef("monk").masteryTrackId)[8];
  for (const slot of ["weapon", "head", "chest", "gloves", "boots", "ring"]) {
    const piece = CONTENT.items.find(item => item.slot === slot && item.classId === "monk" && item.rarity === "rare" && !item.huntId && !item.signature);
    profile.equipment[slot] = createInstance(profile, piece.id, { isNew: false }).id;
  }
  const ring = CONTENT.items.find(i => i.slot === "ring" && i.classId === "monk" && i.rarity === "epic" && !i.huntId && !i.signature);
  createInstance(profile, ring.id, {isNew: true});
  for (const id of ["greenfields", zone.id]) Object.assign(profile.adventure.zones[id], { unlocked: true, cleared: true, bestStage: 20, completions: 1 });
  const run = startRun(profile, content, zone.id, "farm", 0);
  const { intervalMs, chanceBp } = content.snapshot.config.uniqueEncounters;
  let roll = 1;
  while (!new Prng(uniqueEncounterSeed(profile.masterSeed, roll, "appearance")).rollBp(chanceBp)) roll++;
  profile.schema = Math.max(profile.schema, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION);
  profile.uniqueEncounters = { rollIndex: roll - 1, eligibleMs: intervalMs - 1, active: null, lastResult: null };
  if (phase === "before-warning") return profile;
  const opts = { contentTimeMs: Date.now(), offline: false, recordEvents: false };
  const normal = prepareFight(profile, content, run, opts);
  advanceAdventure(profile, content, normal.summary.durationMs, opts);
  if (phase === "archived-battle") {
    const remaining = profile.uniqueEncounters.preparation?.remainingMs;
    if (remaining) advanceAdventure(profile, content, remaining, opts);
    assert.ok(profile.uniqueEncounters.active);
  }
  else assert.equal(profile.uniqueEncounters.preparation.remainingMs, 300_000);
  return profile;
}

async function checkAuthorityScene(browser, appOrigin) {
  const store = new SqliteAuthorityStore(":memory:");
  let now = Date.now();
  const api = createAuthorityHttp(store, loadLiveConfig(), { origins: [appOrigin], allowRegistration: true, now: () => now });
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
    const prepared = fixture();
    prepared.clock.lastSettledWallMs = now;
    assert.ok(await store.commit(row.revision, { ...row, profile:prepared, revision:row.revision + 1 }));
    await page.goto(appOrigin);
    await page.getByRole("button", {name:"Open online adventure"}).click();
    await page.getByLabel("Server origin").fill(origin);
    await page.getByLabel("Account key", {exact:true}).fill(account.token);
    await page.getByRole("button", {name:"Connect",exact:true}).click();
    const scene = page.getByRole("main", {name:"Online unique encounter scene"});
    await scene.getByText("Battle begins in").waitFor();
    assert.equal(await scene.getByRole("timer").innerText(), "5:00");
    const ring = prepared.inventory.instances.find(copy => catalog.item(copy.baseId).slot === "ring" && copy.id !== prepared.equipment.ring);
    await scene.getByLabel("Slot", {exact:true}).selectOption("ring");
    await scene.getByLabel("Owned copy").selectOption(String(ring.id));
    // Deliberately hold a real clock sync through pointerdown and click. A
    // foreground edit must remain actionable and wait for the next revision.
    const clockRequest = page.waitForRequest(request => request.url() === origin + "/v1/commands" && request.postDataJSON()?.command === null);
    const pollGate = Promise.withResolvers();
    await page.route(origin + "/v1/commands", async route => {
      if (route.request().postDataJSON()?.command === null) await pollGate.promise;
      await route.continue();
    });
    await clockRequest;
    const equipReceipt = page.waitForResponse(response => {
      const request = response.request();
      return request.url() === origin + "/v1/commands" && request.postDataJSON()?.command?.type === "equip";
    });
    try {
      const equip = scene.getByRole("button",{name:"Equip selected copy"});
      assert.ok(await equip.isEnabled(), "background sync leaves the build controls usable");
      await equip.click();
    } finally { pollGate.resolve(); }
    assert.ok((await (await equipReceipt).json()).ok, "server accepted the player's equipment change");
    await scene.getByLabel("Owned copy").locator("option:checked").filter({hasText:"Equipped"}).waitFor({state:"attached"});
    now += 300_000;
    await scene.getByText("Battle in progress").waitFor();
    assert.equal(await page.getByLabel("Online Adventure zones").count(), 0);
    assert.equal((await store.read(id)).profile.uniqueEncounters.active.record.build.equipment.ring, ring.id);
    now += CONTENT.config.uniqueEncounters.durationMs;
    await scene.getByLabel("Unique encounter result").getByText(/earned/).waitFor();
    await scene.getByRole("button",{name:"Return to online Adventure"}).click();
    await page.getByLabel("Online Adventure zones").waitFor();
    assert.equal((await store.read(id)).profile.inventory.instances.filter(copy=>pool.includes(copy.baseId)).length,1);
    console.log("PASS: real authority encounter warning, build edit, battle-only screen, automatic reward and return.");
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
  const prep = scene.getByLabel("Encounter preparation");
  await prep.getByText("Battle begins in").waitFor();
  await scene.getByRole("heading", {name: def.name}).waitFor();
  assert.match(await prep.getByRole("timer").innerText(), /^(5:00|4:5\d)$/);
  assert.equal(await page.getByLabel("Adventure actions").count(), 0);
  await page.screenshot({path: resolve(out, "darkwood-warning.png")});
  await prep.getByRole("button", {name: "Edit skills"}).click();
  const skills = page.getByRole("dialog", {name: "Monk skill tree"});
  await skills.getByRole("button", {name: "Stat tree"}).click();
  await skills.getByRole("button", {name: "Upgrade Health"}).click();
  await skills.getByRole("button", {name: "Save changes"}).click();
  await skills.getByText("Build saved.").waitFor();
  await skills.getByRole("button", {name: "Close skill tree"}).click();
  await prep.getByRole("button", {name: "Change gear"}).click();
  const extraRing = p.inventory.instances.find(copy => catalog.item(copy.baseId).slot === "ring" && copy.id !== p.equipment.ring);
  const ringName = catalog.item(extraRing.baseId).name;
  await page.getByRole("button", {name: /^Ring:/}).click();
  await page.locator(".slot-inventory").getByRole("button", {name: new RegExp(ringName)}).click();
  await page.getByRole("button", {name: "Equip " + ringName, exact: true}).click();
  const prepared = await profile();
  assert.equal(prepared.equipment.ring, extraRing.id);
  assert.ok(prepared.character.talents.monk.length);
  assert.ok(prepared.uniqueEncounters.preparation.remainingMs > 0);

  // Restore a saved near-deadline warning. The real foreground session clock
  // opens the fight from Gear, with the player’s newly equipped item and skill.
  prepared.uniqueEncounters.preparation.remainingMs = 8_000;
  await restore(prepared);
  await page.getByRole("navigation", {name:"Game navigation"}).getByRole("button",{name:/^Gear/}).click();
  const hud = page.getByLabel("Active unique encounter");
  await hud.getByText(def.name).waitFor();
  assert.equal(await page.getByLabel("Adventure actions").count(), 0);
  assert.equal(await page.getByRole("navigation", {name:"Game navigation"}).count(), 0);
  const battleSave = await profile();
  const attempt = battleSave.uniqueEncounters.active;
  assert.equal(attempt.record.build.equipment.ring, extraRing.id);
  assert.deepEqual(attempt.record.build.talentIds, prepared.character.talents.monk);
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
  await guide.getByText(/independently awards one of these ten pieces/).waitFor();
  for (const id of pool) {
    const item = catalog.item(id);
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
  await page.getByLabel("Unique encounter result").getByText(/escaped when you left/).waitFor();
  const left = await profile();
  assert.equal(left.adventure.zoneId, zone.id);
  assert.equal(left.uniqueEncounters.active, null);
  assert.equal(left.inventory.instances.filter(item => pool.includes(item.baseId)).length, 0);
  const regionGuide = page.getByText("Unique encounter · " + def.name, {exact:true});
  await regionGuide.click();
  await page.locator(".adventure-screen .unique-guide").getByText(catalog.item(pool[0]).name, {exact:true}).waitFor();
  await page.getByRole("navigation").getByRole("button", {name: "Menu", exact: true}).click();
  await page.getByRole("button", {name: /Encyclopedia/}).click();
  await page.getByRole("button", {name: "Bestiary", exact: true}).click();
  const bestiary = page.getByLabel("Bestiary entries");
  await page.evaluate(async () => {
    const { loadRefinedHero } = await import("/src/art/refinedPixelArt.ts");
    await Promise.all(["monk", "mage", "warrior", "ranger"].map(loadRefinedHero));
  });
  const illustrations = new Set();
  for (const zone of CONTENT.zones.filter(z => z.uniqueEncounter)) {
    await bestiary.getByText(zone.uniqueEncounter.name, {exact: true}).waitFor();
  }
  for (const region of CONTENT.zones.filter(z => z.uniqueEncounter)) {
    const name = region.uniqueEncounter.name;
    await bestiary.getByText(name, {exact:true}).click();
    const select = bestiary.getByLabel("Reward class for " + name);
    assert.equal(await select.inputValue(), "monk");
    const guide = select.locator("xpath=../..");
    const list = guide.locator(".unique-drops");
    for (const cls of CONTENT.classes.filter(cls => cls.implemented)) {
      await select.selectOption(cls.id);
      const currentPool = catalog.uniqueRewardPool(region.id, cls.id);
      assert.equal(await list.locator("li").count(), 10);
      for (const id of currentPool) {
        const item = catalog.item(id);
        const row = list.locator("li").filter({hasText:item.name});
        await row.getByText(item.effect.description, {exact:false}).waitFor();
        await row.getByText(new RegExp(cls.name + " only · 10%")).waitFor();
        const icon = row.locator(`[data-gear-skin="${id}"] img`);
        const art = await icon.evaluate(async img => {
          await img.decode();
          if (!img.naturalWidth) throw new Error("Missing gear artwork");
          return img.src;
        });
        illustrations.add(art);
      }
      if (cls.id !== "monk") await guide.getByText(/Monk encounters award gear from the Monk pool/).waitFor();
    }
    await select.selectOption("monk");
    await bestiary.getByText(name, {exact:true}).click();
  }
  assert.equal(illustrations.size, 200, "each item renders its own regional illustration");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log("PASS: 20 Bestiary class/zone pools, all 200 names, traits, class labels, probabilities and decoded item icons.");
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
  await page.getByLabel("Unique encounter result").getByText(new RegExp(reward.name)).waitFor();
  const won = await profile();
  assert.equal(won.adventure.zoneId, zone.id);
  assert.deepEqual(won.inventory.instances.filter(item => pool.includes(item.baseId)).map(copy => copy.id), [attempt.reservedInstanceId]);
  assert.ok(won.itemLocks.lockedInstanceIds.includes(attempt.reservedInstanceId));
  const farming = fixture("before-warning");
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
  const offline = page.getByRole("dialog").filter({hasText:"While you were away"});
  await offline.getByText(/Shuttlewidow defeated/).waitFor();
  await offline.getByRole("button", {name:"Continue",exact:true}).click();
  const afterAbsence = await profile();
  assert.equal(afterAbsence.uniqueEncounters.lastResult.occurrenceId, nextRoll);
  assert.equal(afterAbsence.uniqueEncounters.lastResult.outcome, "victory");
  assert.ok(!afterAbsence.uniqueEncounters.active && !afterAbsence.uniqueEncounters.preparation);
  assert.equal(afterAbsence.inventory.instances.filter(copy => pool.includes(copy.baseId)).length, 1);
  assert.ok(afterAbsence.itemLocks.lockedInstanceIds.includes(afterAbsence.uniqueEncounters.lastResult.reward.instanceId));
  assert.equal(await prep.count(), 0);
  console.log("PASS: after a ten-minute absence, a newly discovered encounter finished and delivered its loot without restarting a warning.");

  const earned = afterAbsence.uniqueEncounters.lastResult.reward;
  const earnedItem = catalog.item(earned.baseId);
  afterAbsence.adventure.activity = "idle";
  afterAbsence.adventure.run = null;
  afterAbsence.uniqueEncounters.lastResult = null;
  await restore(afterAbsence);
  const nav = page.getByRole("navigation", {name:"Game navigation"});
  const switchTo = async (className, classId) => {
    await nav.getByRole("button", {name:"Character"}).click();
    await page.getByRole("button", {name:`Make ${className} active`}).click();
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
  await bestiary.getByText(/Collection 1\/10 discovered/).waitFor();
  await page.screenshot({path:resolve(out, "darkwood-bestiary-collection.png")});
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
    await olderGuide.getByText(new RegExp(`one of these ${count} pieces with equal odds`)).waitFor();
    assert.equal(await olderGuide.locator("li").count(), count);
    for (const id of originalPool) await olderGuide.getByText(archive.item(id).name, {exact:true}).waitFor();
  }
  console.log("PASS: restored active fights show their original two-, four- and six-piece reward pools.");
  assert.deepEqual(errors, []);
  console.log("PASS: five-minute warning, committed Gear and Skill Tree edits, automatic entry from Gear, HP and clocks, ten exclusive drops, zone revisits, explicit return, saved escape and exactly one locked reward after reload.");
  await page.close();
  await checkAuthorityScene(browser, `http://127.0.0.1:${server.httpServer.address().port}`);
} finally {
  await browser?.close();
  await server.close();
}
