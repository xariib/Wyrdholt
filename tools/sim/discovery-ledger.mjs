// node --import tsx tools/sim/discovery-ledger.mjs
// Disposable profiles only. The optional Set lives entirely outside the game.
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { creditUniqueEncounterTime } from "../../packages/game-core/src/adventure/unique.ts";
import { awardTarget, grantSignature } from "../../packages/game-core/src/loot/targets.ts";
import { builds, stages, unique } from "./path-baseline/fixtures.mjs";
import { start } from "../fixtures/veteran.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const fresh = (masterSeed = 42) => core.createProfile(catalog, {
  name: "Ledger", activeClassId: "warrior", alternateClassId: "mage", masterSeed, nowWallMs: start,
});
const save = p => core.serializeSave(p, start);
const print = row => console.log(JSON.stringify(row));
const ordered = ids => [...ids].sort();
const known = id => assert(catalog.items.has(id), "Unknown design " + id);
const held = p => p.inventory.instances.map(copy => copy.baseId);
const command = (p, input) => core.applyCommand(p, catalog, input, { contentTimeMs: start });
const old = profile => ({ profile, ids: null });
function optIn(state) {
  if (state.ids) return state;
  const { profile } = state;
  const ids = new Set(held(profile));
  for (const [id, record] of Object.entries(profile.discoveries ?? {})) {
    if (record.copies > 0 && catalog.items.has(id)) ids.add(id);
  }
  ids.forEach(known);
  return { profile, ids };
}

// Each operation sees a private candidate. Only publish the pair on success.
// The callback models a delivery hook. Never infer delivery from an ID allocation.
function transaction(state, perform) {
  const profile = core.cloneProfile(state.profile);
  const ids = state.ids && new Set(state.ids);
  const delivered = id => { known(id); ids?.add(id); };
  if (!perform(profile, delivered)) return state;
  assert.equal(core.validateProfile(profile), null);
  if (ids) for (const id of held(profile)) assert(ids.has(id), "Missing delivery " + id);
  return { profile, ids };
}

function salvage(p, instanceId) {
  const quote = core.previewSalvage(p, catalog, instanceId);
  assert(quote.ok);
  assert(core.salvageItem(p, catalog, { ...quote.salvage, expectedGold: quote.salvage.gold }).ok);
}

// Positive counters survive loss of the item. Missing a different signature
// must not reveal that design. A promoted variant has its own exact ID.
const legacy = fresh();
const [miss, found] = core.targetsFor(catalog, "wisp_fen", "warrior");
assert.equal(awardTarget(legacy, miss, 1), undefined);
assert.deepEqual(legacy.discoveries[miss.id], { misses: 1, copies: 0 });
salvage(legacy, grantSignature(legacy, found));
const promoted = catalog.item(miss.id + "_legendary");
for (let i = 0; i < 2; i++) core.createInstance(legacy, promoted.id, { isNew: true });
const legacyText = save(legacy);
const restored = core.parseSave(legacyText);
assert(restored.ok);
const unmarked = old(restored.profile);
assert.equal(unmarked.ids, null);
const seeded = optIn(unmarked);
assert.deepEqual(ordered(seeded.ids), [promoted.id, found.id].sort());
assert.equal(optIn(seeded), seeded);
assert.equal(save(seeded.profile), legacyText);
assert.equal(core.firstZoneSignature(seeded.profile, catalog, "wisp_fen", "warrior").id, miss.id);
const awarded = transaction(seeded, (p, record) => {
  for (let i = 0; i < 2; i++) {
    const copy = core.findInstance(p, grantSignature(p, miss));
    record(copy.baseId);
    salvage(p, copy.id);
  }
  return true;
});
assert.equal(awarded.ids.size, 3);
assert.deepEqual(awarded.profile.discoveries[miss.id], { copies: 2, misses: 0 });
assert(!held(awarded.profile).includes(miss.id));
print({ seed: ordered(seeded.ids), missed: miss.id, afterTwoGrants: awarded.ids.size });

// Observe the actual stage award before handleLootDrop deletes the instance.
// This one disposable array sees a single append. No game code is patched.
function stage(enabled, offline) {
  const p = fresh(24);
  assert(command(p, { type: "setLootRule", rarity: "uncommon", action: "salvage" }).ok);
  const state = enabled ? optIn(old(p)) : old(p);
  const events = [];
  const next = transaction(state, (candidate, record) => {
    const run = core.startRun(candidate, catalog, "greenfields", "push", 0);
    const options = { contentTimeMs: start, offline, recordEvents: !offline, onEvent: e => events.push(e) };
    const fight = core.prepareFight(candidate, catalog, run, options);
    if (enabled) candidate.inventory.instances = new Proxy(candidate.inventory.instances, {
      set(list, key, value) {
        const append = key === String(list.length);
        const ok = Reflect.set(list, key, value);
        if (ok && append) record(value.baseId);
        return ok;
      },
    });
    core.advanceAdventure(candidate, catalog, fight.summary.durationMs, options);
    return true;
  });
  assert.deepEqual(events.find(e => e.type === "fightSettled").itemIds, [1]);
  assert.equal(events.find(e => e.type === "lootHandled").salvaged, 1);
  assert.equal(next.profile.stats.itemsFound, 1);
  assert.deepEqual(held(next.profile), []);
  return next;
}
const original = stage(false, false);
assert.equal(original.ids, null);
assert.equal(optIn(original).ids.size, 0);
for (const offline of [false, true]) {
  const projected = stage(true, offline);
  assert.deepEqual(ordered(projected.ids), ["briar_edge"]);
  assert.equal(save(projected.profile), save(original.profile));
  print({ offline, salvaged: ordered(projected.ids), gold: projected.profile.gold, scrap: projected.profile.forgeScrap });
}

// Start with an already reserved, serialized encounter. Leaving never pays.
const env = { catalog, core: { ...core, creditUniqueEncounterTime } };
const hero = builds(env, "monk", 3, stages[1], { picks: ["main"] }).profiles.main;
const { copy, attempt } = unique(env, hero, "greenfields", 4001);
const pending = core.parseSave(save(copy));
assert(pending.ok);
const reserved = optIn(old(pending.profile));
const reward = attempt.rewardBaseId;
assert(!reserved.ids.has(reward) && !core.findInstance(reserved.profile, attempt.reservedInstanceId));
const left = transaction(reserved, p => { core.leaveCurrentRun(p); return true; });
assert.equal(left.profile.uniqueEncounters.lastResult.outcome, "left");
assert(!left.ids.has(reward));
const won = transaction(reserved, (p, record) => {
  const { summary } = core.prepareUniqueEncounter(catalog, p.uniqueEncounters.active, false);
  core.advanceAdventure(p, catalog, summary.durationMs, { offline: true, contentTimeMs: start });
  const receipt = p.uniqueEncounters.lastResult;
  assert.equal(receipt.outcome, "victory");
  assert.equal(receipt.reward.instanceId, attempt.reservedInstanceId);
  assert(core.isItemLocked(p, receipt.reward.instanceId));
  record(receipt.reward.baseId);
  return true;
});
assert(won.ids.has(reward));
assert.equal(won.profile.discoveries[reward].copies, 1);
print({ reserved: reward, onLeave: left.ids.has(reward), onVictory: won.ids.has(reward) });

// Forge previews calculate real outputs. A stale key, cancelled candidate or
// rejected cleanup must publish none, even if a candidate already made them.
const workshop = fresh();
workshop.gold = 10000;
workshop.character.level = 12;
workshop.character.xp = catalog.levelTotals[11];
Object.assign(workshop.adventure.zones.greenfields, { cleared: true, completions: 1, bestStage: 20, milestone: 15 });
const forge = core.cloneProfile(workshop);
for (let i = 0; i < 25; i++) core.createInstance(forge, "wayfarer_blade", { isNew: true });
const bag = optIn(old(forge));
const config = catalog.snapshot.forgeConfig, selection = { tier: "rare", mode: "target" };
const quote = core.previewForgeBatch(forge, catalog, config, selection);
assert.equal(quote.steps.length, 6);
function commit(key, accept) {
  return transaction(bag, (p, record) => {
    const result = core.forgeBatch(p, catalog, config, selection, key);
    if (!result.ok) return false;
    for (const step of quote.steps) record(step.outputBaseId);
    return accept;
  });
}
assert.equal(commit("stale", true), bag);
assert.equal(commit(quote.key, false), bag);
assert.deepEqual(ordered(bag.ids), ["wayfarer_blade"]);
const made = commit(quote.key, true);
assert.deepEqual(held(made.profile), ["bloodletter"]);
assert.deepEqual(ordered(made.ids), ["bloodletter", "briar_edge", "wayfarer_blade"]);
const cleanup = core.cloneProfile(forge);
assert(command(cleanup, { type: "setLootRule", rarity: "common", action: "merge" }).ok);
const before = optIn(old(cleanup));
const preview = core.previewLootCleanup(cleanup, catalog);
assert.equal(preview.merges, 5);
const clean = key => transaction(before, (p, record) => {
  if (!command(p, { type: "applyLootCleanup", key }).ok) return false;
  // Cleanup keeps its outputs. Batch Forge above can consume them again.
  for (const id of held(p)) record(id);
  return true;
});
assert.equal(clean("stale"), before);
const cleaned = clean(preview.key);
assert.deepEqual(ordered(cleaned.ids), ["briar_edge", "wayfarer_blade"]);
print({ forge: ordered(made.ids), held: held(made.profile), cleanup: ordered(cleaned.ids) });

// Two valid player choices from one bag, even with identical master seed.
// The same second fusion replaces the only saved Forge receipt.
for (const id of ["wayfarer_blade", "road_boots_warrior", "trail_tunic_warrior"]) {
  for (let i = 0; i < 5; i++) core.createInstance(workshop, id, { isNew: true });
}
const materials = optIn(old(workshop));
const paths = ["weapon", "boots"].map(first => transaction(materials, (p, record) => {
  function fuse(slot) {
    const request = { transactionId: p.forge?.nextTransactionId ?? 1, configVersion: config.version,
      slot, rarity: "common", instanceIds: core.eligibleForgeIds(p, catalog, slot, "common") };
    const result = core.fuse(p, catalog, config, request);
    assert(result.ok && !result.repeated);
    record(result.forge.outputBaseId);
    const text = save(p);
    const retry = core.fuse(p, catalog, config, request);
    assert(retry.ok && retry.repeated);
    assert.equal(save(p), text);
  }
  fuse(first);
  for (const piece of p.inventory.instances) {
    if (catalog.item(piece.baseId).slot !== "chest") salvage(p, piece.id);
  }
  fuse("chest");
  return true;
}));
const [weapon, bootsPath] = paths;
assert.equal(save(weapon.profile), save(bootsPath.profile));
assert.deepEqual(ordered(weapon.ids).filter(id => !bootsPath.ids.has(id)), ["briar_edge"]);
assert.deepEqual(ordered(bootsPath.ids).filter(id => !weapon.ids.has(id)), ["windstep_boots_warrior"]);
assert(core.parseSave(save(weapon.profile)).ok);
print({ indistinguishable: ["briar_edge", "windstep_boots_warrior"], oldBytes: Buffer.byteLength(save(weapon.profile)) });

// A late failure after creating a Vault copy must roll back both projections.
const empty = optIn(old(fresh()));
const rejected = transaction(empty, (p, record) => {
  p.forgeScrap = Number.MAX_SAFE_INTEGER;
  const ok = core.grantDelivery(p, catalog, { id: "failed", itemId: "vault_warrior_ring", scrap: 1 });
  assert(!ok && held(p).length === 1);
  record(held(p)[0]);
  return ok;
});
assert.equal(rejected, empty);
assert.equal(empty.ids.size, 0);
assert.deepEqual(held(empty.profile), []);

// Two different legal deliveries produce the same old save after salvage.
const histories = ["ring", "boots"].map(slot => transaction(empty, (p, record) => {
  const itemId = "vault_warrior_" + slot;
  assert(core.grantDelivery(p, catalog, { id: slot, itemId }));
  const item = p.inventory.instances.at(-1);
  record(item.baseId);
  assert.equal(core.setItemLock(p, item.id, false), null);
  salvage(p, item.id);
  return true;
}));
const [ring, boots] = histories;
assert.equal(save(ring.profile), save(boots.profile));
assert(core.parseSave(save(ring.profile)).ok);
assert.notDeepEqual(ordered(ring.ids), ordered(boots.ids));
print({ indistinguishable: histories.map(h => ordered(h.ids)[0]), oldBytes: Buffer.byteLength(save(ring.profile)) });

// Standalone sizing only. Count the escaped member inside a JSON-string payload
// as well as raw bytes. Do not write a proposed field into a Profile or save.
function decodeProjection(json) {
  const { version, ids } = JSON.parse(json);
  assert.equal(version, 1);
  assert(Array.isArray(ids) && ids.length <= catalog.items.size);
  ids.forEach(known);
  assert.deepEqual(ids, ordered(new Set(ids)));
  return ids;
}
assert.throws(() => decodeProjection('{"version":1,"ids":["not_in_catalog"]}'));
assert.throws(() => decodeProjection('{"version":1,"ids":["briar_edge","briar_edge"]}'));
assert.throws(() => decodeProjection('{"version":1,"ids":["wayfarer_blade","briar_edge"]}'));
function measure(label, ids) {
  const sorted = ordered(new Set(ids));
  const json = core.canonicalJson({ version: 1, ids: sorted });
  assert.deepEqual(decodeProjection(json), sorted);
  const member = ',"designs":' + json;
  print({ label, designs: sorted.length, rawMemberBytes: Buffer.byteLength(member),
    escapedMemberBytes: Buffer.byteLength(JSON.stringify(member)) - 2 });
}
const book = cls => catalog.snapshot.items.filter(item => core.canUseItem(item, cls)
  && (!item.uniqueEncounterId || item.uniqueZoneId)).map(item => item.id);
measure("enabled, empty", []);
measure("one class", book("warrior"));
measure("two classes", [...book("warrior"), ...book("mage")]);
measure("four class books", ["warrior", "mage", "ranger", "monk"].flatMap(book));
measure("catalog including archived entries", catalog.items.keys());
