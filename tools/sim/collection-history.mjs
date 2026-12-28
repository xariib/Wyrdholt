// Compare identical Farm runs, changing only the disposal of ordinary loot.
// node --import tsx tools/sim/collection-history.mjs
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { builds, classes, stages } from "./path-baseline/fixtures.mjs";
import { start } from "../fixtures/veteran.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const elapsed = 2 * 3600000;
const now = start + elapsed;
const known = profile => new Set([
  ...profile.inventory.instances.map(copy => copy.baseId),
  ...Object.keys(profile.discoveries ?? {}).filter(id => profile.discoveries[id].copies > 0),
]);
const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;

// Compare the saved ledger with the independently confirmed Forge steps.
function batchEvidence(initial, hero) {
  const p = core.cloneProfile(initial);
  const cfg = catalog.snapshot.forgeConfig;
  const selection = { tier: "rare", mode: "target" };
  const ingredient = "linen_hood_" + hero;
  const n = cfg.recipes.common.count * cfg.recipes.uncommon.count;
  p.gold = 10000;
  for (let i = 0; i < n; i++) core.createInstance(p, ingredient, { isNew: true });
  const ledger = known(p);
  core.startGearHistory(p, catalog);
  const before = core.serializeSave(p, start);
  const quote = core.previewForgeBatch(p, catalog, cfg, selection);
  assert.equal(quote.steps.length, cfg.recipes.uncommon.count + 1, quote.reason);
  assert(!core.forgeBatch(p, catalog, cfg, selection, "stale").ok);
  assert.equal(core.serializeSave(p, start), before);
  const result = core.forgeBatch(p, catalog, cfg, selection, quote.key);
  assert(result.ok, result.error);
  for (const step of quote.steps) ledger.add(step.outputBaseId);
  const after = core.serializeSave(p, start);
  assert(!core.forgeBatch(p, catalog, cfg, selection, quote.key).ok);
  assert.equal(core.serializeSave(p, start), after);
  const loaded = core.parseSave(after);
  assert(loaded.ok, loaded.reason);
  const visible = known(loaded.profile);
  assert.deepEqual(loaded.profile.gearHistory, [...ledger].sort());
  const hidden = [...ledger].filter(id => !visible.has(id));
  assert(hidden.includes(ingredient));
  assert(hidden.some(id => catalog.item(id).rarity === "uncommon"));
  assert(visible.has(quote.steps.at(-1).outputBaseId));
  assert.deepEqual(initial.discoveries, loaded.profile.discoveries);
  console.log(hero, "Forge", { consumed: n, steps: quote.steps.length, hidden });
}

function roundTrip(p) {
  const parsed = core.parseSave(core.serializeSave(p, start));
  assert(parsed.ok, parsed.reason);
  assert(core.uniqueEncounterContentValid(parsed.profile, catalog));
  return parsed.profile;
}

function encounter(initial) {
  const p = core.cloneProfile(initial);
  const opts = { contentTimeMs: start, offline: false };
  const run = core.startRun(p, catalog, "darkwood", "farm", 0);
  const { intervalMs, chanceBp } = catalog.snapshot.config.uniqueEncounters;
  let n = 1;
  while (!new core.Prng(core.uniqueEncounterSeed(p.masterSeed, n, "appearance")).rollBp(chanceBp)) n++;
  p.schema = 9;
  p.uniqueEncounters = { rollIndex: n - 1, eligibleMs: intervalMs - 1, active: null, lastResult: null };
  core.advanceAdventure(p, catalog, core.prepareFight(p, catalog, run, opts).summary.durationMs, opts);
  const { rewardBaseId, reservedInstanceId } = p.uniqueEncounters.active;
  const old = roundTrip(p);
  core.startGearHistory(old, catalog);
  assert(!roundTrip(old).gearHistory.includes(rewardBaseId));
  const leave = roundTrip(old);
  const active = leave.uniqueEncounters.active;
  assert(core.applyCommand(leave, catalog, { type:"leaveUniqueEncounter", occurrenceId: active.occurrenceId }, opts).ok);
  assert(!roundTrip(leave).gearHistory.includes(rewardBaseId));
  const win = roundTrip(old);
  const ms = core.prepareUniqueEncounter(catalog, active, false).summary.durationMs;
  core.simulateOffline(win, catalog, ms + 1, start + ms + 1);
  const saved = roundTrip(win);
  assert(saved.gearHistory.includes(rewardBaseId));
  assert(core.isItemLocked(saved, reservedInstanceId));
  assert.equal(core.findInstance(saved, reservedInstanceId).baseId, rewardBaseId);
  assert.equal(saved.discoveries[rewardBaseId].copies, 1);
}

function migration() {
  const p = core.createProfile(catalog, { activeClassId:"monk", alternateClassId:"mage", name:"Probe", masterSeed:1, nowWallMs:start });
  const [yes, no] = catalog.uniqueRewardPool("darkwood","monk");
  p.discoveries = { [yes]:{ copies:2, misses:0 }, [no]:{ copies:0, misses:1 } };
  core.startGearHistory(p,catalog);
  assert.deepEqual(roundTrip(p).gearHistory, [yes]);
  for (const bad of [null, [1], [yes,yes], [yes,no].sort().reverse(), undefined, ["a/b"]]) {
    assert(!core.parseSave(core.serializeSave({...p, gearHistory:bad}, start)).ok);
  }
  assert(!core.uniqueEncounterContentValid({...p, gearHistory:["unknown_design"]},catalog));
}
migration();
for (const hero of classes) {
  const initial = builds({ core, catalog }, hero, 0, stages[0], { picks: ["main"] }).profiles.main;
  batchEvidence(initial, hero);
  encounter(initial);
  function farm(dispose, optIn = false) {
    const p = core.cloneProfile(initial);
    if (optIn) core.startGearHistory(p, catalog);
    const command = input => {
      const result = core.applyCommand(p, catalog, input, { contentTimeMs: start });
      assert(result.ok, result.error);
    };
    if (dispose) {
      for (const { id } of catalog.raritiesByOrder) command({ type: "setLootRule", rarity: id, action: "salvage" });
    }
    command({ type: "startFarm", zoneId: "darkwood" });
    const report = core.simulateOffline(p, catalog, elapsed, now);
    const save = core.parseSave(core.serializeSave(p, now));
    assert(save.ok, save.reason);
    return { profile: save.profile, report };
  }
  const keep = farm(false);
  const salvage = farm(true);
  for (const key of ["fights", "victories", "defeats", "xp", "mastery", "uniqueResults"]) {
    assert.deepEqual(keep.report[key], salvage.report[key]);
  }
  assert.deepEqual(keep.profile.discoveries, salvage.profile.discoveries);
  assert.equal(keep.profile.inventory.nextInstanceId, salvage.profile.inventory.nextInstanceId);
  assert.equal(keep.report.itemsFound, salvage.report.itemsFound + salvage.report.lootHandled.salvaged);
  const evidence = known(salvage.profile);
  const history = [...known(keep.profile)].sort();
  for (const [dispose, control] of [[true, salvage], [false, keep]]) {
    const trial = farm(dispose, true);
    const {gearHistory, schema, ...rest} = trial.profile;
    assert.deepEqual(gearHistory, history);
    assert.equal(schema, 11);
    assert.deepEqual(trial.report, control.report);
    assert.deepEqual({ ...rest, schema:control.profile.schema }, control.profile);
    const saved = core.serializeSave(trial.profile, now);
    core.startGearHistory(trial.profile, catalog);
    assert.equal(core.serializeSave(trial.profile, now), saved);
    const old = core.serializeSave(control.profile, now);
    assert.equal(core.serializeSave(core.parseSave(old).profile, now), old);
  }
  const missing = history.filter(id => !evidence.has(id));
  assert(missing.length > 0 && missing.every(id => !catalog.item(id).uniqueEncounterId));
  console.log(hero, { wins: keep.report.victories, copies: keep.report.itemsFound,
    salvaged: salvage.report.lootHandled.salvaged, designs: history.length,
    afterSalvage: evidence.size, lost: missing.length, listBytes: bytes(history) });
}
console.log("Full catalog IDs, bytes", bytes([...catalog.items.keys()].sort()));
