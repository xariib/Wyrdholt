// node --import tsx tools/sim/collection-study.mjs
// No alternate rules enter the game. Compare distributions over the SAME
// original reward, already reserved when the unique appears.
import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { creditUniqueEncounterTime } from "../../packages/game-core/src/adventure/unique.ts";
import { awardTarget, grantSignature } from "../../packages/game-core/src/loot/targets.ts";
import { builds, stages, unique } from "./path-baseline/fixtures.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const { config, items } = catalog.snapshot;
const tuning = config.uniqueEncounters;
const zones = [...catalog.zones.values()].filter(z => !z.hidden);
const env = { catalog, core: { ...core, creditUniqueEncounterTime } };
const monk = builds(env, "monk", 3, stages[1], { picks: ["main"] }).profiles.main;
const hour = 3600000, samples = 256, trials = 50000, seeds = [4001, 4002, 4003, 4004];
const options = { offline: true, contentTimeMs: monk.createdAtWallMs };
const round = value => Number(value.toFixed(3));
const print = data => console.log(JSON.stringify(data));

// Verify the exact pool used by the current drop algorithm, excluding
// archived shared items. Every live entry is a distinct concrete class copy.
const classes = ["monk", "mage", "warrior", "ranger"];
const size = 10;
const live = new Set();
for (const zone of zones) for (const cls of classes) {
  const pool = catalog.uniqueRewardPool(zone.id, cls);
  assert.equal(new Set(pool).size, size);
  assert.equal(pool.length, size);
  for (const id of pool) {
    const item = catalog.item(id);
    assert.equal(item.uniqueEncounterId, zone.uniqueEncounter.id);
    assert.equal(item.classId, cls);
    assert(!item.signature && !live.has(id));
    live.add(id);
  }
}
print({ version: catalog.snapshot.contentVersion, tuning, live: live.size,
  archived: items.filter(i => i.uniqueEncounterId && !live.has(i.id)).length });
for (const zone of zones) {
  // Value an *unlocked spare* only. Actual encounter drops stay locked.
  const p = core.cloneProfile(monk);
  const prices = new Set();
  for (const cls of classes) for (const id of catalog.uniqueRewardPool(zone.id, cls)) {
    const item = core.createInstance(p, id, { isNew: false });
    const quote = core.previewSalvage(p, catalog, item.id);
    assert(quote.ok);
    prices.add([catalog.item(id).rarity, quote.salvage.gold, quote.salvage.scrap].join("/"));
  }
  print({ zone: zone.id, spare: [...prices] });
}

// Signature progress has its own existing counters and actual grant paths.
const groups = new Map();
for (const item of items.filter(i => i.signature && !i.promotionBase)) {
  const { source, ...schedule } = item.signature;
  const key = JSON.stringify(schedule);
  const group = groups.get(key) ?? { schedule, count: 0, sources: new Set() };
  group.count++;
  group.sources.add(source);
  groups.set(key, group);
  for (const copies of [0, 1]) {
    const p = core.cloneProfile(monk);
    const cap = core.targetOdds(schedule, 0, copies).remaining;
    p.discoveries = { [item.id]: { copies, misses: cap - 1 } };
    const before = p.inventory.nextInstanceId;
    assert.equal(awardTarget(p, item, 1), before);
    assert.equal(core.findInstance(p, before).baseId, item.id);
    assert.deepEqual(p.discoveries[item.id], { copies: copies + 1, misses: 0 });
  }
}
for (const { schedule, sources, count } of groups.values()) {
  function odds(copies) {
    let remaining = 1, mean = 0;
    const bp = [];
    for (let misses = 0; remaining > 0; misses++) {
      const { chanceBp } = core.targetOdds(schedule, misses, copies);
      bp.push(chanceBp);
      mean += remaining;
      remaining *= 1 - chanceBp / 10000;
    }
    return { bp, mean: round(mean) };
  }
  print({ signatures: count, sources: [...sources], minTier: schedule.minTier, first: odds(0), repeat: odds(1) });
}
for (const zone of zones) {
  const targets = core.targetsFor(catalog, zone.id, "monk");
  if (!targets.length) continue;
  assert.equal(targets.length, 2);
  const gold = [];
  for (let owned = 0; owned <= targets.length; owned++) {
    const p = core.cloneProfile(monk);
    for (const item of targets.slice(0, owned)) grantSignature(p, item);
    Object.assign(p.adventure.zones[zone.id], { cleared: false, completions: 0, bestStage: 20 });
    const run = core.startRun(p, catalog, zone.id, "push", 0);
    run.stageIndex = 19;
    assert.equal(core.firstZoneSignature(p, catalog, zone.id, "monk"), targets[owned]);
    const fight = core.prepareFight(p, catalog, run, { ...options, recordEvents: false });
    assert.equal(fight.summary.outcome, "victory");
    core.advanceAdventure(p, catalog, fight.summary.durationMs, options);
    if (targets[owned]) assert.equal(p.discoveries[targets[owned].id].copies, 1);
    gold.push(p.gold);
  }
  assert.equal(gold[1], gold[0]);
  assert.equal(gold[2] - gold[0], 1500);
  print({ firstClear: zone.id, target: targets[0].name, fallback: targets[1].name, allOwnedExtraGold: gold[2] - gold[0] });
}

// State = previously found distinct pieces, plus fragments or dry wins.
// In a full collection run, immediately retarget another missing piece on
// success. The only required distinctions are target, other new, duplicate.
const models = ["live", "fragments", "guarantee"];
function distribution(model, owned, fullSet = false) {
  let frontier = new Map([[owned * 16, 1]]), mean = 0, bonuses = 0, p90, p95;
  for (let n = 1; n <= 500; n++) {
    const next = new Map();
    let remaining = 0;
    for (const [key, mass] of frontier) {
      const k = Math.floor(key / 16), bank = key % 16;
      function advance(weight, natural, duplicate) {
        if (!weight) return;
        const probability = mass * weight / size;
        let meter = 0;
        if (model === "fragments") meter = bank + Number(duplicate);
        if (model === "guarantee" && !natural) meter = bank + 1;
        const bonus = model === "fragments" ? meter === 5 : meter === 10;
        const seen = k + Number(!duplicate) + Number(bonus);
        if (bonus) { meter = 0; bonuses += probability; }
        if (fullSet ? seen === size : natural || bonus) mean += n * probability;
        else {
          assert(seen < size);
          const id = seen * 16 + meter;
          next.set(id, (next.get(id) ?? 0) + probability);
          remaining += probability;
        }
      }
      advance(1, true, false);
      advance(size - k - 1, false, false);
      advance(k, false, true);
    }
    if (remaining <= .10) p90 ??= n;
    if (remaining <= .05) p95 ??= n;
    if (remaining < 1e-14) return { mean, p90, p95, bonuses,
      ...(fullSet ? {} : { bound: remaining ? null : n }) };
    frontier = next;
  }
  throw Error("Probability tail did not converge");
}
for (const model of models) for (const owned of [0, 5, 9, "set"]) {
  const d = distribution(model, owned === "set" ? 0 : owned, owned === "set");
  print({ model, owned, ...d, mean: round(d.mean), bonuses: round(d.bonuses) });
}
assert(Math.abs(distribution("live", 0).mean - 10) < 1e-10);
assert(Math.abs(distribution("guarantee", 0).mean - 10 * (1 - .9 ** 10)) < 1e-10);

// Real 20-stage Farm, with all rests, failed stages, bosses, cache rolls
// and ordinary loot. Measure the non-unique portion of each clock separately
// so the forecast can insert a larger independent sample of unique durations.
function farm(zone) {
  let eligible = 0, uniqueMs = 0, rolls = 0, stages = 0, ordinary = 0, gold = 0, scrap = 0, signatures = 0;
  const hours = seeds.length * 2;
  for (const seed of seeds) {
    const p = core.cloneProfile(monk);
    p.masterSeed = seed;
    const first = p.inventory.nextInstanceId;
    core.startRun(p, catalog, zone.id, "farm", config.restMs);
    let entered, credit = 0;
    core.advanceAdventure(p, catalog, 2 * hour, {
      ...options, cache: new core.FightCache(), reuseFights: false,
      onEvent(e) {
        if (e.type === "uniqueStarted") entered = p.clock.simulatedMs;
        if (e.type === "uniqueSettled") { uniqueMs += p.clock.simulatedMs - entered; entered = undefined; }
        if (e.type !== "fightSettled") return;
        assert.equal(e.outcome, "victory");
        stages++;
        if (e.role !== "boss") {
          assert(e.durationMs < tuning.intervalMs);
          credit += e.durationMs;
        }
      },
    });
    assert.equal(p.clock.simulatedMs, 2 * hour);
    if (entered !== undefined) uniqueMs += p.clock.simulatedMs - entered;
    assert.equal(credit, p.uniqueEncounters.rollIndex * tuning.intervalMs + p.uniqueEncounters.eligibleMs);
    eligible += credit;
    rolls += p.uniqueEncounters.rollIndex;
    const originals = [];
    for (const i of p.inventory.instances) {
      if (i.id < first) continue;
      const def = catalog.item(i.baseId);
      if (def.signature) signatures++;
      else if (!def.uniqueEncounterId) {
        assert(["stage", "cache"].includes(i.provenance.source));
        originals.push(i.id);
      }
    }
    const quote = core.previewBulkSalvage(p, catalog, originals);
    assert(quote.ok);
    gold += quote.bulkSalvage.gold;
    scrap += quote.bulkSalvage.scrap;
    ordinary += originals.length;
  }
  const rate = eligible / (hours * hour - uniqueMs);
  print({ farm: zone.id, hours, stages, rolls, eligibleShare: round(rate), ordinary, gold, scrap, signatures });
  return rate;
}

// Reserve the first actual sighting for each seed. The accelerated credit
// chooses which battle to run. No time spent here is used as a wait estimate.
function outcomes(base, zone) {
  const cls = base.character.activeClassId, pool = catalog.uniqueRewardPool(zone.id, cls);
  const fights = [];
  for (let seed = 4001; seed < 4001 + samples; seed++) {
    const { copy, attempt } = unique(env, base, zone.id, seed);
    const cache = new core.FightCache();
    const { summary } = core.prepareUniqueEncounter(catalog, attempt, false, cache);
    assert.equal(attempt.rewardBaseId, core.selectedUniqueGear(pool, seed, attempt.occurrenceId));
    assert.equal(attempt.classReward.classId, cls);
    assert(!core.findInstance(copy, attempt.reservedInstanceId));
    core.advanceAdventure(copy, catalog, summary.durationMs, { ...options, cache });
    const settled = copy.uniqueEncounters.lastResult;
    assert.equal(settled.outcome, summary.outcome);
    if (settled.outcome === "victory") {
      assert(summary.durationMs < tuning.durationMs);
      assert.equal(settled.reward.instanceId, attempt.reservedInstanceId);
      assert.equal(settled.reward.baseId, attempt.rewardBaseId);
      assert(core.isItemLocked(copy, attempt.reservedInstanceId));
      assert.equal(copy.discoveries[attempt.rewardBaseId].copies, 1);
    } else assert.equal(settled.reward, undefined);
    fights.push(summary);
  }
  return fights;
}

function forecast(zone, rate, fights) {
  const chance = tuning.chanceBp / 10000;
  const durations = fights.reduce((sum, f) => sum + f.durationMs, 0);
  const wins = fights.filter(f => f.outcome === "victory").length;
  const fightMs = durations / samples;
  const perWin = (tuning.intervalMs / (rate * chance) + fightMs) * samples / wins / hour;
  assert(wins);
  // Paired time quantiles, fresh single target. Roll geometric intervals to
  // a sighting, resample an actual fight, draw gear only on timely victory.
  const rng = new core.Prng(20201228);
  const times = models.map(() => []);
  for (let trial = 0; trial < trials; trial++) {
    let ms = 0, seen = 0, fragments = 0, victories = 0;
    while (true) {
      const u = (rng.nextU32() + .5) / 4294967296;
      const rolls = 1 + Math.floor(Math.log1p(-u) / Math.log1p(-chance));
      const f = fights[rng.nextInt(fights.length)];
      ms += rolls * tuning.intervalMs / rate + f.durationMs;
      if (f.outcome !== "victory") continue;
      victories++;
      const target = 0, reward = rng.nextInt(size);
      if (seen & (1 << reward)) fragments++;
      seen |= 1 << reward;
      if (times[1].length === trial && (reward === target || fragments === 5)) times[1].push(ms / hour);
      if (times[2].length === trial && (reward === target || victories === 10)) times[2].push(ms / hour);
      if (reward === target) { times[0].push(ms / hour); break; }
    }
  }
  const byModel = {};
  for (const [i, model] of models.entries()) {
    const rows = times[i].sort((a, b) => a - b);
    const expected = perWin * distribution(model, 0).mean;
    const measured = rows.reduce((a, b) => a + b, 0) / rows.length;
    assert.equal(rows.length, trials);
    assert(Math.abs(measured / expected - 1) < .02);
    byModel[model] = { meanH: round(expected), p90H: round(rows[Math.ceil(.9 * trials) - 1]) };
  }
  print({ zone: zone.id, samples, wins, fightSeconds: round(fightMs / 1000), hoursPerWin: round(perWin), ...byModel });
}

for (const zone of zones) forecast(zone, farm(zone), outcomes(monk, zone));
const ranger = builds(env, "ranger", 0, stages[1], { picks: ["main"] }).profiles.main;
const results = outcomes(ranger, catalog.zone("cinder_spire"));
print({ check: "Forked Bow · Bell Keeper", samples, wins: results.filter(f => f.outcome === "victory").length });
