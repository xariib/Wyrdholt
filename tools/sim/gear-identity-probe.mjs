// node --import tsx tools/sim/gear-identity-probe.mjs
// Regression probe on 0.28. Assertions marked "boundary" should change when
// instance effects ship. All edits below are on disposable in-memory profiles.
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { builds, stages } from "./path-baseline/fixtures.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const profile = builds({ core, catalog }, "monk", 3, stages[1], { picks: ["main"] }).profiles.main;
const options = { offline: false, recordEvents: true, contentTimeMs: profile.createdAtWallMs };
const target = { zoneId: "cinder_spire", stageIndex: 9 };
const stage = { ...target, runIndex: 1, hp100: null };
const copy = (p, id = p.equipment.weapon) => core.findInstance(p, id);
const weapon = record => record.itemInstances.find(item => item.id === record.build.equipment.weapon);
const first = copy(profile);
const second = core.createInstance(profile, first.baseId, { isNew: false });
const a = first.id, b = second.id;
const A = "probe_a", B = "probe_b";
first.modifiers = [A];
second.modifiers = [B];
assert.equal(first.baseId, "stillwater_fists");
assert.notEqual(a, b);

function command(p, input, queued = false) {
  const result = core.applyCommand(p, catalog, input, options);
  assert(result.ok, result.error);
  assert.equal(result.queued, queued);
}
function restore(p) {
  const result = core.parseSave(core.serializeSave(p, options.contentTimeMs));
  assert(result.ok, result.reason);
  return result.profile;
}
function prepare(p, extra = {}) {
  return core.prepareFight(p, catalog, p.adventure.run ?? stage, { ...options, ...extra });
}
const detached = record => JSON.parse(JSON.stringify(record));
function replay(fight) {
  const result = core.replayFight(catalog, detached(fight.record));
  assert.deepEqual(result.events, fight.events);
  assert.deepEqual(result.summary, fight.summary);
  return result;
}
function signature(item) {
  const { id, baseId, boundClassId, modifiers, rolls, upgrade, seasonal } = item;
  return core.canonicalJson(detached({ id, baseId, boundClassId, modifiers, rolls, upgrade, seasonal }));
}

// Two real saved loadouts differ only by their referenced copy.
const equip = slot => ({ type: "loadout", action: "equip", slot });
command(profile, { type: "loadout", action: "save", slot: 1, name: "Probe A" });
command(profile, { type: "equip", slot: "weapon", instanceId: b });
command(profile, { type: "loadout", action: "save", slot: 2, name: "Probe B" });
command(profile, equip(1));
const saved = restore(profile);
assert.deepEqual([saved.savedLoadouts.monk.weapon, saved.savedLoadouts["monk/2"].weapon], [a, b]);
assert.deepEqual([copy(saved, a), copy(saved, b)], [first, second]);
const unknown = structuredClone(saved);
const plain = core.createInstance(unknown, first.baseId, { isNew: false });
plain.probeSockets = [A];
copy(unknown).probeSockets = [A];
const decoded = restore(unknown);
assert.equal(copy(decoded, plain.id).probeSockets, undefined); // boundary: plain compact run
assert.deepEqual(copy(decoded).probeSockets, [A]); // modifiers force the full encoding

const training = core.createTraining(saved, catalog, {
  target, builds: [1, 2].map(slot => ({ kind: "loadout", slot })), trials: 1,
});
training.step();
const [left, right] = training.result().sides.map(side => replay(side.fight));
assert.deepEqual([weapon(left.record), weapon(right.record)], [first, second]);
assert.equal(left.record.seed, right.record.seed);
assert.deepEqual(left.events, right.events); // boundary: markers have no combat effect
assert.notEqual(left.hash, right.hash);
const key = p => core.buildKey(core.currentBuild(p));
const originalKey = key(saved);
const pin = signature(copy(saved));
// Hypothetical pinned rule for slot 1. Refuse an outdated reference before
// applying any command. Never reconstruct or grant a former item.
function tryPinned(p, expected) {
  const owned = copy(p, p.savedLoadouts.monk.weapon);
  if (!owned || signature(owned) !== expected) return false;
  command(p, equip(1));
  return true;
}
const changed = structuredClone(saved);
command(changed, equip(2));
assert.notEqual(key(changed), originalKey);
copy(changed, a).modifiers = [B];
const pinned = restore(changed);
assert(!tryPinned(pinned, pin));
assert.equal(pinned.equipment.weapon, b);
assert(tryPinned(pinned, signature(copy(pinned, a)))); // explicitly accept new version
assert.equal(pinned.equipment.weapon, a);
const mutable = restore(changed);
command(mutable, equip(1));
assert.equal(mutable.equipment.weapon, a);
assert.deepEqual(copy(mutable).modifiers, [B]); // live reference follows the same copy
assert.equal(key(mutable), originalKey); // boundary: same key despite the new marker
assert.notEqual(signature(copy(mutable)), pin);
assert.equal(signature(copy(saved)), pin);
const markerCache = new core.FightCache();
const initial = prepare(saved, { cache: markerCache });
assert.deepEqual(weapon(prepare(mutable, { cache: markerCache }).record).modifiers, [B]);
const updated = prepare(mutable);
assert.deepEqual(weapon(updated.record).modifiers, [B]);
assert.deepEqual(initial.events, updated.events);
assert.notEqual(replay(initial).hash, replay(updated).hash);

// Check snapshot ownership independently of stat resolution.
const editing = structuredClone(saved);
const logged = prepare(editing);
const fast = prepare(editing, { recordEvents: false });
const frozen = replay(logged);
const party = core.partySnapshot(catalog, "probe", 1, editing);
const boss = core.createBossFightRecord(editing, catalog, { bossId: core.ASHEN_KING_ID, tier: 1, attemptIndex: 1 });
const bossReplay = core.replayFight(catalog, detached(boss));
assert.notEqual(weapon(logged.record), copy(editing));
assert.notEqual(weapon(fast.record), copy(editing));
copy(editing).modifiers[0] = B; // deliberately unsafe in-place edit
assert.deepEqual(weapon(logged.record).modifiers, [A]);
assert.deepEqual(weapon(fast.record).modifiers, [A]);
assert.equal(replay(logged).hash, frozen.hash);
assert.deepEqual(core.replayFight(catalog, frozen.record), frozen);
assert.deepEqual(weapon(party).modifiers, [A]);
assert.deepEqual(core.replayFight(catalog, boss), bossReplay);

// Positive control for a future stat-changing trait. On a working copy ONLY,
// project B onto a different existing Monk weapon. The catalog, RNG, replay
// resolver and combat code are untouched. No shipped command edits a rune.
function project(p) {
  const view = structuredClone(p);
  for (const id of [a, b]) {
    const item = copy(view, id);
    if (item.modifiers[0] === B) item.baseId = "wayfarer_wraps";
  }
  return view;
}
const cache = new core.FightCache();
const active = project(saved);
core.startRun(active, catalog, target.zoneId, "farm", 0);
active.adventure.run.stageIndex = target.stageIndex;
core.advanceGame(active, catalog, 1, { ...options, cache });
const live = prepare(active, { cache });
assert.deepEqual(replay(live), frozen);
const unsafe = structuredClone(active);
copy(unsafe).modifiers = [B];
const immediate = project(unsafe);
const fresh = prepare(immediate);
replay(fresh);
assert.notEqual(fresh.hero.attack100, live.hero.attack100);
assert.notDeepEqual(fresh.events, live.events); // cold reconstruction changes the active fight
assert.deepEqual(replay(prepare(immediate, { cache })), replay(fresh));
const bypass = prepare(immediate, { cache, reuseFights: false });
assert.deepEqual(weapon(bypass.record), copy(immediate));
assert.equal(bypass.hero.attack100, fresh.hero.attack100);
assert.deepEqual(replay(bypass), replay(fresh));

// Separate control using a real queued loadout switch. The second ID already
// works with a warm cache, including save/reload during the active stage.
const queued = structuredClone(active);
command(queued, equip(2), true);
const switched = restore(queued);
assert.deepEqual(replay(prepare(switched)), frozen);
const remaining = live.summary.durationMs - 1;
core.advanceGame(switched, catalog, remaining, { ...options, cache });
assert.equal(switched.equipment.weapon, b);
assert.equal(prepare(switched, { cache }).hero.attack100, fresh.hero.attack100);

// Same-ID safe model. Keep the candidate OUTSIDE the live save in the probe.
// Commit by replacement at rest, once the original fight has actually settled.
const staged = structuredClone(copy(immediate));
const resumed = restore(active);
assert.deepEqual(replay(prepare(resumed)), frozen);
core.advanceGame(resumed, catalog, remaining, { ...options, cache });
assert.equal(resumed.adventure.run.phase, "rest");
assert.equal(resumed.adventure.run.stageIndex, target.stageIndex + 1);
assert.deepEqual(resumed.adventure.run.totals, switched.adventure.run.totals);
resumed.inventory.instances = resumed.inventory.instances.map(item => item.id === a ? staged : item);
const warmNext = prepare(resumed, { cache });
assert.equal(warmNext.hero.attack100, fresh.hero.attack100);
core.advanceGame(resumed, catalog, resumed.adventure.run.restMs + 1, { ...options, cache });
const next = prepare(resumed, { cache });
assert.equal(resumed.adventure.run.phase, "fight");
assert.equal(next.hero.attack100, fresh.hero.attack100);
assert.deepEqual(weapon(next.record), staged);
assert.deepEqual(replay(next), replay(prepare(restore(resumed))));
assert.deepEqual(replay(live), frozen);
assert.deepEqual(core.replayFight(catalog, frozen.record), frozen);
assert.equal(first.baseId, copy(mutable).baseId);

console.log("0.28 gear identity probe passed", {
  ids: [a, b], trainingMs: [left.summary.durationMs, right.summary.durationMs],
  oldAttack100: live.hero.attack100, immediateAttack100: fresh.hero.attack100,
  activeMs: live.summary.durationMs, immediateMs: fresh.summary.durationMs,
  warmNextAttack100: warmNext.hero.attack100, nextAttack100: next.hero.attack100,
  frozenReplay: frozen.hash, nextReplay: replay(next).hash,
});
