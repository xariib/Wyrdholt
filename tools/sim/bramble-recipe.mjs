// node --import tsx tools/sim/bramble-recipe.mjs
// 20.3 study only. Use existing commands for income. Model the exchange on a
// detached copy, with no production command, prices, save schema or UI changes.
import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { SaveGuard } from "../../apps/mobile/src/game/saveGuard.ts";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { CloudSaves } from "../../apps/server/src/authority/cloud.ts";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const hunt = catalog.hunts.get("hunt_brambleback");
const zone = catalog.zone(hunt.boss.unlockZoneId);
const config = catalog.snapshot.forgeConfig;
const start = Date.UTC(2026, 11, 29, 12), day = 86_400_000;
const confirmedAt = start + 2 * day + 60_000;
const cost = { gold: 80, scrap: 3 };
const print = row => console.log(JSON.stringify(row));
const round = value => Number(value.toFixed(3));
const challenge = { type: "startBoss", bossId: hunt.boss.id, tier: 1, autoPush: false };
const band = cls => catalog.item("tempo_ember_seal_" + cls);

function player(cls, seed = 888) {
  const p = core.createProfile(catalog, {
    name: "Briar", activeClassId: cls, alternateClassId: cls === "mage" ? "ranger" : "mage",
    masterSeed: seed, nowWallMs: start,
  });
  p.character.level = 25;
  p.character.xp = catalog.levelTotals[24];
  p.character.masteryXp[cls] = catalog.masteryTotals(catalog.classDef(cls).masteryTrackId)[11];
  Object.assign(p.adventure.zones[zone.id], { cleared: true, bestStage: 20, milestone: 15, completions: 1 });
  return p;
}

function reload(p, at = confirmedAt) {
  const result = core.parseSave(core.serializeSave(p, at));
  assert(result.ok, result.reason);
  return result.profile;
}

function income(cls) {
  let p = player(cls);
  const before = p.gold;
  // Supplied spare. The forecast below does not assume this always drops.
  const spare = core.createInstance(p, "seers_circlet_" + cls, { isNew: false });
  const { salvage } = core.previewSalvage(p, catalog, spare.id);
  assert.deepEqual([salvage.gold, salvage.scrap], [50, 3]);
  const input = { instanceId: spare.id, rulesVersion: salvage.rulesVersion, expectedGold: salvage.gold };
  assert(core.applyCommand(p, catalog, { type: "salvage", input }, { contentTimeMs: start }).ok);
  const times = [];
  for (const n of [0, 1, 2]) {
    const contentTimeMs = start + n * day;
    const run = command => core.applyCommand(p, catalog, command, { contentTimeMs });
    if (n === 1) {
      assert(!run(challenge).ok); // Mossfang is open instead.
      continue;
    }
    const gold = p.gold;
    assert(run(challenge).ok);
    const fight = core.prepareBossFight(catalog, core.activeBossAttempt(p), false);
    const { outcome, durationMs } = fight.summary;
    assert.equal(outcome, "victory");
    times.push(durationMs);
    if (!n) assert(run({ type: "advance", ms: durationMs }).ok);
    else core.simulateOffline(p, catalog, durationMs, contentTimeMs);
    assert.equal(p.gold - gold, cost.gold);
    assert(!run(challenge).ok);
    p = reload(p, contentTimeMs + durationMs);
  }
  assert.deepEqual([p.gold - before, p.forgeScrap], [210, 3]);
  assert.deepEqual(p.inventory.instances.map(i => [i.id, i.baseId]), [[2, hunt.rewards[cls]], [3, hunt.rewards[cls]]]);
  print({ cls, huntMs: times, goldEarned: p.gold - before, scrapEarned: p.forgeScrap });
  return p;
}

// Require the exact unmodified copy. Preserve the last real same-class Signet,
// even if a different item shares Briar Revenge. Never consume a saved choice.
function quote(p, id) {
  const cls = p.character.activeClassId;
  const i = core.findInstance(p, id);
  const dev = new Set(p.forge?.devItemIds ?? []);
  const pending = p.pending?.activeClassId;
  const attempt = core.activeBossAttempt(p);
  const capacity = attempt && catalog.hunts.has(attempt.record.encounter.bossId) ? 2 : 1;
  if (!p.adventure.zones[zone.id]?.cleared || (pending && pending !== cls) ||
      !i || i.baseId !== hunt.rewards[cls] || dev.has(id) || core.isItemLocked(p, id) ||
      core.reservedInstanceIds(p).has(id) || i.acquiredSeq !== i.id ||
      Object.keys(i).some(k => !["id", "baseId", "acquiredSeq", "isNew", "provenance"].includes(k)) ||
      !p.inventory.instances.some(other => other.id !== id && other.baseId === i.baseId && !dev.has(other.id)) ||
      !Number.isSafeInteger(p.inventory.nextInstanceId + capacity) ||
      !Number.isSafeInteger(p.gold) || p.gold < cost.gold ||
      !Number.isSafeInteger(p.forgeScrap) || p.forgeScrap < cost.scrap) return;
  return { cls, id, material: i.baseId, output: band(cls).id, ...cost };
}

function exchange(p, expected) {
  const live = quote(p, expected.id);
  if (!live || core.canonicalJson(live) !== core.canonicalJson(expected)) return;
  const next = core.cloneProfile(p);
  next.inventory.instances = next.inventory.instances.filter(i => i.id !== live.id);
  next.gold -= live.gold;
  next.forgeScrap -= live.scrap;
  const output = core.createInstance(next, live.output, { isNew: true });
  assert.equal(core.setItemLock(next, output.id, true), null);
  return reload(next);
}

function check(cls, p) {
  const saved = structuredClone(p);
  const preview = quote(p, 3);
  const result = band(cls), input = catalog.item(preview.material);
  for (const item of [input, result]) {
    assert.deepEqual([item.classId, item.rarity, item.slot], [cls, "rare", "ring"]);
    assert(!item.promotionBase && !item.signature && !item.uniqueEncounterId);
  }
  assert.equal(result.gearSetId, "tempo");
  assert.equal(result.effect.name, "Wind Shell");
  const reject = mutate => {
    const test = core.cloneProfile(p);
    mutate(test);
    const before = structuredClone(test);
    assert.equal(exchange(test, preview), undefined);
    assert.deepEqual(test, before);
  };
  reject(q => { q.adventure.zones.greenfields.cleared = false; });
  reject(q => { q.inventory.instances.shift(); });
  reject(q => { q.forge = { devItemIds: [2] }; });
  reject(q => { q.forge = { devItemIds: [3] }; });
  reject(q => { q.gold = 79; });
  reject(q => { q.forgeScrap = 2; });
  reject(q => { q.equipment.ring = 3; });
  reject(q => { q.pending = { equipment: { ring: 3 } }; });
  reject(q => { q.savedLoadouts = { [cls + "/2"]: { ring: 3 } }; });
  reject(q => { q.pending = { activeClassId: q.character.alternateClassId }; });
  reject(q => { q.character.activeClassId = q.character.alternateClassId; });
  reject(q => { core.setItemLock(q, 3, true); });
  reject(q => { core.findInstance(q, 3).baseId = result.id; });
  reject(q => { core.findInstance(q, 3).modifiers = ["study"]; });
  reject(q => { q.inventory.nextInstanceId = Number.MAX_SAFE_INTEGER; });
  reject(q => {
    q.inventory.nextInstanceId = Number.MAX_SAFE_INTEGER - 1;
    assert(core.applyCommand(q, catalog, challenge, { contentTimeMs: start + 4 * day }).ok);
  });
  assert.equal(exchange(p, { ...preview, gold: 0 }), undefined);
  const next = exchange(p, preview);
  assert.deepEqual(next.inventory.instances.map(i => i.id), [2, 4]);
  assert.deepEqual([next.gold, next.forgeScrap], [p.gold - cost.gold, 0]);
  assert.deepEqual(next.discoveries, p.discoveries);
  assert.deepEqual(next.forge, p.forge);
  assert.equal(core.findInstance(next, 4).baseId, result.id);
  assert(core.isItemLocked(next, 4));
  assert.equal(exchange(next, preview), undefined); // No replacement input on retry.
  assert(!core.previewSalvage(next, catalog, 4).ok);
  assert(!core.eligibleForgeIds(next, catalog).includes(4));
  const rule = { type: "setLootRule", rarity: "rare", action: "salvage" };
  assert(core.applyCommand(next, catalog, rule, { contentTimeMs: confirmedAt }).ok);
  assert.equal(core.previewLootCleanup(next, catalog).salvaged, 0);
  core.setItemLock(next, 4, false);
  assert.equal(core.previewLootCleanup(next, catalog).salvaged, 1);
  const sale = core.previewSalvage(next, catalog, 4).salvage;
  const original = core.previewSalvage(p, catalog, 3).salvage;
  for (const copy of [original, sale]) assert.deepEqual([copy.gold, copy.scrap], [50, 3]);
  assert.deepEqual(p, saved);
  print({ ...preview, retainedId: 2, outputId: 4, saleGold: sale.gold, saleScrap: sale.scrap });
}

// Experiment only. This extra field exists on synthetic profiles in memory.
// The real codec carries it, but provides no schema validation for this shape.
const version = "study/bramble/1";
function stage(p, owner, request) {
  const { nonce, offer } = request;
  const { nextNonce = 1, last } = p.studyRecipe ?? {};
  if (request.owner !== owner || request.version !== version) return { error: "context" };
  if (!Number.isSafeInteger(nonce) || nonce < 1 || !Number.isSafeInteger(nonce + 1)) return { error: "range" };
  if (nonce !== nextNonce) {
    if (nonce !== last?.request.nonce) return { error: "sequence" };
    if (core.canonicalJson(request) !== core.canonicalJson(last.request)) return { error: "conflict" };
    return { profile: p, receipt: last, repeated: true };
  }
  const next = exchange(p, offer);
  if (!next) return { error: "material" };
  const receipt = { request: structuredClone(request), outputId: next.inventory.nextInstanceId - 1 };
  next.studyRecipe = { nextNonce: nonce + 1, last: receipt };
  return { profile: next, receipt, repeated: false };
}

function sequence(p, request) {
  // Extra stock only for two successive receipts. Both IDs are legal at the
  // first preview, so a failed replay cannot be explained by missing stock.
  const supplied = core.cloneProfile(p);
  core.createInstance(supplied, request.offer.material, { isNew: false });
  supplied.forgeScrap += cost.scrap;
  const { owner } = request;
  const first = reload(stage(supplied, owner, request).profile);
  const second = { ...request, nonce: 2, offer: quote(first, 2) };
  assert.equal(stage(first, owner, { ...second, nonce: 1 }).error, "conflict");
  assert.equal(stage(first, owner, { ...second, nonce: 3 }).error, "sequence");
  assert.equal(stage(first, "someone-else", request).error, "context");
  assert.equal(stage(first, owner, { ...request, version: "retired" }).error, "context");
  assert.equal(stage(first, owner, { ...second, nonce: Number.MAX_SAFE_INTEGER }).error, "range");
  const final = reload(stage(first, owner, second).profile);
  const bytes = core.serializeSave(final, confirmedAt);
  assert.equal(stage(final, owner, request).error, "sequence");
  assert(stage(final, owner, second).repeated);
  assert.equal(core.serializeSave(final, confirmedAt), bytes);
  assert.deepEqual(final.inventory.instances.map(i => i.id), [4, 5, 6]);
  assert.deepEqual([final.gold, final.forgeScrap], [p.gold - 2 * cost.gold, 0]);
}

async function interruptions(p, request, once) {
  const paths = core.DEFAULT_SAVE_PATHS;
  const cases = [
    ["temp-write", { op: "write", path: paths.temp }, "main", false],
    ["backup-write", { op: "write", path: paths.backup }, "temp", true],
    ["main-remove", { op: "remove" }, "temp", true],
    ["rename", { op: "rename" }, "temp", true],
    ["main-readback", null, "main", true],
    ["reply-lost", null, "main", true],
  ];
  for (const [cut, failAt, source, repeated] of cases) {
    const fs = new core.MemorySaveFs();
    const open = () => new SaveGuard(fs, core.RULES_VERSION, work => work(), () => {});
    await fs.write(paths.main, core.serializeSave(p, confirmedAt - 1));
    const guard = open();
    const visible = (await guard.refresh()).loaded.result.profile;
    const candidate = stage(visible, request.owner, request);
    fs.failAt = failAt;
    if (cut === "main-readback") {
      const read = fs.read.bind(fs);
      fs.read = async path => {
        if (path === paths.main && fs.files.has(paths.backup) && !fs.files.has(paths.temp)) {
          fs.read = read;
          throw new Error("Injected main readback failure");
        }
        return read(path);
      };
    }
    const write = await guard.write(() => core.serializeSave(candidate.profile, confirmedAt));
    // Drop the reply even after a successful readback. The previous live
    // profile remains untouched until a client observes a confirmed result.
    if (cut === "reply-lost") assert.equal(write.status, "saved");
    else {
      assert.equal(write.status, "failed");
      assert.equal(write.stage, cut);
      assert.equal(guard.gate.mode, "blocked");
    }
    assert.deepEqual(visible, p);
    fs.failAt = null;
    const fresh = open();
    const { loaded } = await fresh.refresh();
    assert.equal(loaded.source, source);
    assert.deepEqual(loaded.result.profile, repeated ? once.profile : p);
    const retry = stage(loaded.result.profile, request.owner, request);
    assert.equal(retry.repeated, repeated);
    assert.deepEqual(retry.receipt, once.receipt);
    // If temp won recovery, explicitly checkpoint it as main before replying.
    if (!repeated || source === "temp") {
      const checkpoint = await fresh.write(() => core.serializeSave(retry.profile, confirmedAt + 1));
      assert.equal(checkpoint.readbackVerified, true);
    }
    const final = (await open().refresh()).loaded;
    assert.equal(final.source, "main");
    assert.deepEqual(final.result.profile, once.profile);
    assert(stage(final.result.profile, request.owner, request).repeated);
  }
  return cases.length;
}

async function twoReaders(p, request, once) {
  const store = new SqliteAuthorityStore(":memory:");
  const accountId = "test", profileId = request.owner;
  const a = { requestId: "A", cursor: "initial", action: request };
  const b = { requestId: "B", cursor: "initial", action: { ...request, offer: quote(p, 2) } };
  // Model cloud cursor checks locally. The actual command parser does not
  // accept this proposal. SQLite performs the real revision and journal write.
  async function send(snapshot, envelope, interrupt = false) {
    const { cursor, requestId, action } = envelope;
    const requestHash = core.sha256Hex(core.canonicalJson([cursor, action]));
    if (requestId === snapshot.cloud.cursor) {
      return requestHash === snapshot.cloud.requestHash ? snapshot.profile.studyRecipe.last : "conflict";
    }
    if (cursor !== snapshot.cloud.cursor) return "cursor";
    const result = stage(snapshot.profile, snapshot.profileId, action);
    if (result.error || result.repeated) return result.error ?? result.receipt;
    const record = { ...snapshot, profile: result.profile, revision: snapshot.revision + 1,
      cloud: { ...snapshot.cloud, cursor: requestId, requestHash } };
    const journal = { envelope, receipt: result.receipt };
    // SqliteAuthorityStore serializes the journal AFTER updating the profile
    // in the same transaction. Throw there to exercise its rollback.
    if (interrupt) journal.toJSON = () => { throw new Error("Injected journal failure"); };
    return await store.commit(snapshot.revision, record, journal) ? result.receipt : "revision";
  }
  try {
    assert(await store.insert({ accountId, profileId, profile: p, revision: 0,
      cloud: { cursor: a.cursor, pendingGold: 0, leadMs: 0 }, leaderboard: {} }));
    const cloud = new CloudSaves(catalog, store, () => confirmedAt);
    const old = await cloud.download(accountId);
    assert(old.ok && old.cursor === b.cursor);
    assert.deepEqual(core.parseSave(old.save).profile, p);
    const first = await store.read(accountId), other = await store.read(accountId);
    await assert.rejects(send(first, a, true), /Injected journal failure/);
    assert.deepEqual(await store.read(accountId), first);
    assert.deepEqual(store.journal(accountId), []);
    await send(first, a); // A's reply is lost.
    assert.equal(await send(other, b), "revision");
    const committed = await store.read(accountId);
    assert.equal(await send(committed, b), "cursor");
    assert.equal(await send(committed, { ...a, action: b.action }), "conflict");
    assert.deepEqual(await send(committed, a), once.receipt);
    assert.equal(committed.revision, 1);
    // No synthetic craft command enters CloudSaves. Exercise the real rejection
    // of an old, empty journal and the real second download after refresh.
    const stale = await cloud.sync(accountId, { requestId: "old-reader", cursor: old.cursor, steps: [],
      checksum: JSON.parse(old.save).checksum });
    assert(!stale.ok && /changed on another device/.test(stale.error));
    const current = await cloud.download(accountId);
    assert(current.ok && current.cursor === a.requestId && current.revision === 1);
    assert.deepEqual(core.parseSave(current.save).profile, once.profile);
    assert.deepEqual(store.journal(accountId), [{ envelope: a, receipt: once.receipt }]);
    assert.deepEqual(await store.read(accountId), committed);
  } finally { store.close(); }
}

async function transactions(cls, p) {
  const owner = "fixture-" + cls;
  const request = { owner, version, nonce: 1, offer: quote(p, 3) };
  const once = stage(p, owner, request);
  assert.equal(once.receipt.outputId, 4);
  sequence(p, request);
  const cuts = await interruptions(p, request, once);
  await twoReaders(p, request, once);
  print({ cls, cuts, nonceChecks: "passed", journalRollback: true, competingReaders: 2, committedRevisions: 1 });
}

// Sum the exact marginal chances at each observed victory. Include encounter
// time, rests and unique encounters. A reciprocal rate is not a guaranteed wait.
function compare(cls) {
  const item = band(cls), ring = catalog.item("amber_ring_" + cls);
  const forge = core.collectionForge(catalog, item, player(cls));
  assert(forge.unlocked && !forge.anchor && forge.gate === zone.id);
  assert.deepEqual([forge.input, forge.recipe.count, forge.recipe.gold, forge.recipe.criticalBp, forge.poolSize],
    ["uncommon", 5, 300, 0, 4]);
  assert.equal(config.gates[0].maxRarity, item.rarity);
  const rings = catalog.snapshot.items.filter(i => i.slot === "ring" && i.classId === cls && i.rarity === forge.input);
  assert.deepEqual(rings, [ring]);
  // Verify a real same-slot promotion. Only the comparison fixture receives
  // this stock. Neither route changes the other route's recipe or draw.
  const example = player(cls);
  example.gold = forge.recipe.gold;
  const instanceIds = Array.from({ length: forge.recipe.count }, () =>
    core.createInstance(example, ring.id, { isNew: false }).id);
  const fused = core.fuse(example, catalog, config, {
    transactionId: 1, configVersion: config.version, slot: "ring", rarity: "uncommon", instanceIds,
  });
  assert(fused.ok && !fused.forge.critical && fused.forge.outputRarity === "rare");
  assert.equal(example.gold, 0);
  assert.equal(example.inventory.instances.length, 1);
  assert.equal(catalog.item(fused.forge.outputBaseId).classId, cls);
  const seeds = [4001, 4002, 4003, 4004], hours = 2 * seeds.length;
  const rolls = [...core.collectionRolls(zone)];
  assert.equal(zone.cache.rolls, 1);
  let bands = 0, amber = 0, won = 0, gold = 0, observedBands = 0, observedAmber = 0;
  for (const seed of seeds) {
    const p = player(cls, seed);
    const initial = p.gold;
    core.startRun(p, catalog, zone.id, "farm", catalog.snapshot.config.restMs);
    core.advanceAdventure(p, catalog, 2 * 3600000, {
      offline: true, contentTimeMs: start, cache: new core.FightCache(), reuseFights: false,
      onEvent(e) {
        if (e.type !== "fightSettled") return;
        assert.equal(e.outcome, "victory");
        won++;
        for (const roll of rolls) {
          if (roll.stage.index !== e.stageIndex) continue;
          function chance(def) {
            const odds = core.ordinaryDropChance(catalog, def, {
              tableId: roll.tableId, encounterLevel: roll.stage.level, classId: cls,
              characterLevel: p.character.level - e.levelsGained,
              chanceScaleBp: roll.timed ? core.lootChanceScaleBp(catalog.snapshot.config.lootFullChanceMs, e.durationMs) : 10000,
              gateBp: roll.kind === "cache" ? zone.cache.repeatRollChanceBp : 10000,
            });
            return odds ? odds.numerator / odds.denominator : 0;
          }
          bands += chance(item);
          amber += chance(ring);
        }
      },
    });
    assert.equal(p.clock.simulatedMs, 2 * 3600000);
    gold += p.gold - initial;
    observedBands += p.inventory.instances.filter(i => i.baseId === item.id).length;
    observedAmber += p.inventory.instances.filter(i => i.baseId === ring.id).length;
  }
  const forgeRings = forge.recipe.count * forge.poolSize, forgeGold = forge.recipe.gold * forge.poolSize;
  print({ cls, hours, won, gold, observedBands, observedAmber, expectedBands: round(bands), expectedAmber: round(amber),
    hoursPerBand: round(hours / bands), forgeRings, forgeGold, hoursForRings: round(hours * forgeRings / amber) });
}

print({ catalog: catalog.snapshot.contentVersion, recipe: "Brambleback Signet to Briar Tempo Band", cost });
for (const cls of ["monk", "mage", "warrior", "ranger"]) {
  const p = income(cls);
  check(cls, p);
  await transactions(cls, p);
  compare(cls);
}
