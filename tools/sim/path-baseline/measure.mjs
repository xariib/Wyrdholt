import assert from "node:assert/strict";
import { trials, builds, targets, unique, masterSeed } from "./fixtures.mjs";

const median = values => {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted.length ? Math.round((sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2) : null;
};
const seedLists = new Map();
export const gearLists = new Map();
function equalFor(key, value, map = seedLists) {
  if (!map.has(key)) map.set(key, value);
  else assert.deepEqual(map.get(key), value, key);
}

function practice({ core, catalog }, players, target, key) {
  const { main } = players;
  const picks = Object.keys(players);
  const result = {};
  const start = core.prepareSparringFight(main, catalog, target);
  equalFor(key, start.record.seed);
  for (let offset = 0; offset < picks.length; offset += 2) {
    // Both jobs use the same seed series. Job 2 compares two saved slots.
    const pair = picks.slice(offset, offset + 2);
    const plan = pair.map(pick => pick === "main" ? { kind: "current" } : { kind: "loadout", slot: picks.indexOf(pick) });
    const job = core.createTraining(main, catalog, { target, trials, builds: plan });
    for (let i = 0; i < trials; i++) job.step();
    const { sides, sampleIndex } = job.result();
    const seed = sampleIndex ? core.deriveSeed(start.record.seed, "training/" + sampleIndex) : start.record.seed;
    for (const [i, side] of sides.entries()) {
      const { record, events } = side.fight;
      assert.equal(record.seed, seed);
      assert.deepEqual(record.build, core.currentBuild(players[pair[i]]));
      assert.deepEqual(core.replayFight(catalog, record).events, events);
      result[pair[i]] = side;
    }
  }
  return result;
}

function timed(env, profile, zoneId, key) {
  const { core, catalog } = env;
  const samples = [], seeds = [];
  for (let seed = masterSeed; seed < masterSeed + trials; seed++) {
    const { attempt, copy } = unique(env, profile, zoneId, seed);
    const cache = new core.FightCache();
    const { record, summary, setup } = core.prepareUniqueEncounter(catalog, attempt, false, cache);
    seeds.push([record.seed, setup.enemies[0].maxHp100, setup.enemies[0].hitDamage100]);
    assert.deepEqual(record.build, core.currentBuild(profile));
    assert(summary.durationMs <= 90000);
    if (summary.outcome === "timeout") assert.equal(summary.durationMs, 90000);
    if (seed === masterSeed) {
      assert(core.uniqueEncounterContentValid(copy, catalog));
      const replay = core.replayFight(catalog, record);
      assert.deepEqual(summary, { ...replay.summary, eventCount: 0 });
    }
    core.advanceAdventure(copy, catalog, summary.durationMs, { offline: false, contentTimeMs: copy.createdAtWallMs, cache });
    assert.equal(copy.uniqueEncounters.lastResult.outcome, summary.outcome);
    assert.equal(core.findInstance(copy, attempt.reservedInstanceId)?.baseId,
      summary.outcome === "victory" ? attempt.rewardBaseId : undefined);
    samples.push(summary);
  }
  equalFor(key, seeds);
  const wins = samples.filter(s => s.outcome === "victory");
  return {
    outcomes: samples.map(s => s.outcome),
    wins: wins.length, timeout: samples.filter(s => s.outcome === "timeout").length,
    durationMs: median(wins.map(s => s.durationMs)),
    hp100: median(samples.map(s => s.hero.hp100)), maxHp100: samples[0].hero.maxHp100,
  };
}

export function measure(env, stage, cls, index, options = {}) {
  const { core } = env;
  const { path, profiles, picks, gear } = builds(env, cls, index, stage, options);
  const before = core.serializeSave(profiles.main, profiles.main.createdAtWallMs);
  equalFor([cls, stage.level, stage.gearSet, options.craft?.name].filter(Boolean).join("-"), gear, gearLists);
  const row = { path, cls };
  for (const pick of picks) row[pick] = {};
  for (const [mode, target] of Object.entries(options.targets ?? targets(stage))) {
    if (options.modes && !options.modes.includes(mode)) continue;
    const key = stage.level + "-" + mode;
    if (target.uniqueZone) {
      for (const pick of picks) row[pick][mode] = timed(env, profiles[pick], target.uniqueZone, key);
    } else {
      const scores = practice(env, profiles, target, key);
      for (const pick of picks) {
        const { fight, ...metrics } = scores[pick];
        row[pick][mode] = metrics;
      }
    }
  }
  assert.equal(core.serializeSave(profiles.main, profiles.main.createdAtWallMs), before);
  return row;
}
