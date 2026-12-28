// node --import tsx tools/sim/matron-study/tests.mjs
import assert from "node:assert/strict";
import { CONTENT, candidate, original, control, variants } from "./catalogs.mjs";
const { ContentIndex, combineRuleEffects, buildEncounter, resolveHeroStats, currentBuild, createProfile,
  ArraySink, NULL_SINK, simulateFight, startRun, prepareFight, replayFight, advanceAdventure,
  serializeSave, parseSave, simulateOffline, createTraining } = candidate;
const live = new ContentIndex(CONTENT);

for (const study of variants) {
  const weave = study === variants[1];
  const effects = combineRuleEffects(study, []);
  const player = (cls = "monk", catalog = study) => createProfile(catalog, {
    name: "Scout", activeClassId: cls,
    alternateClassId: cls === "mage" ? "monk" : "mage", masterSeed: 1, nowWallMs: 0
  });
  const target = { zoneId: "darkwood", stageIndex: 19 };
  const split = { kind: "nth_attack_split", id: "split", every: 1, targets: 2, potencyBp: 10000, damageType: "physical", appliesDots: 0 };
  const wound = { kind: "on_hit_dot", id: "wound", statusId: "wound", chanceBp: 10000, maxStacks: 1, tickMs: 1000, durationMs: 6000, potencyBp: 10000 };
  function controlled(...mechanics) {
    const hero = resolveHeroStats(study, currentBuild(player()), new Map());
    const { enemies } = buildEncounter(study, "darkwood", 19, effects, 18);
    return {
      hero: {
        ...hero, maxHp100: 100000, attack100: 1000, armor: 0, attackRateMilli: 1000, critBp: 0,
        mechanics, mechanicSources: mechanics.map(() => "class")
      },
      enemies: enemies.map(e => ({ ...e, maxHp100: 100099, armor: 0, attackRateMilli: 1000, hitDamage100: 1 })),
      seed: 33, effects, startHp100: null,
      config: {
        ...study.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
        enemyStaggerMs: 0, maxFightMs: 20000
      },
    };
  }
  let n = 0;
  function play(input) {
    const sink = new ArraySink(), result = simulateFight(input, sink), { events } = sink;
    assert.deepEqual(simulateFight(input, NULL_SINK), { ...result, eventCount: 0 });
    assert.equal(events.at(-1)?.type, "end");
    assert.equal(result.enemies.length, 3);
    assert.equal(result.counters.damageDealt100, result.enemies.reduce((s, e) => s + e.maxHp100 - e.hp100, 0));
    assert.equal(events.some(e => e.t < 6000 && (e.src === "e2" || (e.tgt === "e2" && !["matron_egg", "matron_hatch"].includes(e.status)))), false);
    for (let i = 1; i < events.length; i++) assert(events[i].t >= events[i - 1].t);
    const tells = events.filter(e => e.type === "status" && e.status === "matron_hatch");
    const ends = events.filter(e => e.type === "status_end" && e.status === "matron_hatch");
    assert.equal(tells.length, ends.length);
    const wards = events.filter(e => e.type === "ward" && e.via === "matron_cocoon" && e.amt > 0);
    assert(wards.length <= 1);
    n++;
    const starts = events.filter(e => e.type === "status" && e.status === "matron_weave");
    const stops = events.filter(e => e.type === "status_end" && e.status === "matron_weave");
    assert(starts.length <= 1 && stops.length <= 1);
    if (starts.length) assert(starts[0].t >= 6000 && starts[0].until === starts[0].t + 2000 && stops.length);
    if (!starts.length && stops.length) assert.equal(stops[0].reason, "brood_down");
    if (wards.length) assert.equal(wards[0].t, weave ? starts[0].until : 6000);
    return { events, result, tells, ends, wards, start: starts[0], end: stops[0] };
  }
  // The two versions share the egg scheduler. A shields on hatch.
  if (!weave) {
    {
      const { events, tells, ends, wards, result } = play(controlled(split));
      assert.deepEqual(tells.map(e => [e.t, e.until, e.tgt]), [[4000, 6000, "e2"]]);
      assert.deepEqual(ends.map(e => [e.t, e.reason]), [[6000, "hatched"]]);
      assert.deepEqual(wards.map(e => [e.t, e.amt, e.ward, e.tgt]), [[6000, 4003, 4003, "e0"]]);
      assert.equal(result.counters.procs.matron_hatch, 1);
      assert.equal(result.counters.procs.matron_cocoon, 1);
      assert.equal(events.find(e => e.tgt === "e2" && e.type === "hit").t, 6000);
      assert.equal(events.find(e => e.src === "e2" && e.type === "attack").t, 7000);
      assert.deepEqual(events.filter(e => e.tgt === "e0" && e.abs > 0).map(e => [e.t, e.abs, e.eff, e.ward]),
        [[6000, 1000, 0, 3003], [7000, 1000, 0, 2003], [8000, 1000, 0, 1003], [9000, 1000, 0, 3], [10000, 3, 997, 0]]);
      assert.equal(events.filter(e => e.reason === "broken").length, 1);
    }
    for (const limit of [3999, 4000, 4001, 5999, 6000, 6001]) {
      const input = controlled();
      input.config.maxFightMs = limit;
      const { result, tells, ends, wards } = play(input);
      assert.equal(result.outcome, "timeout");
      assert.equal(result.durationMs, limit);
      assert.equal(tells.length, +(limit >= 4000));
      if (ends.length) assert.equal(ends[0].reason, limit < 6000 ? "timeout" : "hatched");
      assert.equal(wards.length, +(limit >= 6000));
      assert(result.enemies[2].alive);
    }
    {
      const input = controlled();
      input.escapeAtMs = 6000;
      assert.equal(play(input).wards.length, 0);
    }
    for (const firstAttack of [1000, 3999, 4000, 5999, 6000, 6001]) {
      const input = controlled(split);
      input.config.heroFirstAttackMs = firstAttack;
      for (const enemy of input.enemies) enemy.maxHp100 = 1000;
      if (firstAttack === 1000) input.surgeAtMs = 5000;
      const { result, wards, events } = play(input);
      assert.equal(result.outcome, "victory");
      assert(result.durationMs >= 6000);
      assert.equal(wards.length, +(firstAttack >= 6000));
      assert.equal(events.filter(e => e.type === "death").length, 3);
      if (firstAttack === 1000) assert.equal(result.durationMs, 6000);
    }
    {
      const input = controlled(split);
      for (const enemy of input.enemies) enemy.maxHp100 = 1000;
      input.config.maxFightMs = 5999;
      const { result } = play(input);
      assert.equal(result.outcome, "timeout");
      assert.deepEqual(result.enemies.map(e => e.hp100), [0, 0, 1000]);
    }
    for (const broodHp of [1000, 6000]) {
      const input = controlled(split);
      input.enemies[1].maxHp100 = broodHp;
      input.enemies[2].maxHp100 = 1000;
      const { events } = play(input);
      assert.deepEqual(events.filter(e => e.reason === "brood_down").map(e => e.t), [6000]);
      assert.deepEqual(events.filter(e => e.type === "ward" && e.amt < 0).map(e => e.amt), [-3003]);
      assert.equal(events.find(e => e.tgt === "e0" && e.type === "hit" && e.t === 7000).eff, 1000);
    }
    {
      const input = controlled(wound);
      input.config.heroFirstAttackMs = 5000;
      input.hero.attackRateMilli = 50;
      const { events } = play(input);
      assert.deepEqual(events.filter(e => e.type === "tick").map(e => [e.t, e.abs ?? 0, e.eff]),
        [[6000, 0, 1000], [7000, 1000, 0], [8000, 1000, 0], [9000, 1000, 0], [10000, 1000, 0], [11000, 3, 997]]);
      input.enemies[0].maxHp100 = 2000;
      assert.equal(play(input).wards.length, 0);
    }
    {
      const input = controlled(wound, { kind: "stack_burst", id: "burst", statusId: "wound", minStacks: 1, potencyBp: 50000 });
      input.config.heroFirstAttackMs = 6000;
      input.enemies[0].armor = 100;
      const { events } = play(input);
      const hits = events.filter(e => e.t === 6000 && e.type === "hit" && e.tgt === "e0");
      assert.deepEqual(hits.map(e => [e.amt, e.abs, e.eff]), [[500, 500, 0], [5000, 3503, 1497]]);
    }
    for (const hp of [1, 8, 11]) {
      const input = controlled();
      input.startHp100 = hp;
      const { result, ends, wards } = play(input);
      assert.equal(result.outcome, "defeat");
      assert.equal(result.durationMs, Math.ceil(hp / 2) * 1000);
      assert.equal(wards.length, +(hp === 11));
      if (hp === 8) assert.equal(ends[0].reason, "defeat");
    }
  } else {
    // B shields only after surviving the interruptible late weave.
    {
      const input = controlled(split);
      input.enemies[0].maxHp100 = 10000;
      const { events, tells, ends, wards, result, start, end } = play(input);
      assert.deepEqual(tells.map(e => [e.t, e.until, e.tgt]), [[4000, 6000, "e2"]]);
      assert.deepEqual(ends.map(e => [e.t, e.reason]), [[6000, "hatched"]]);
      assert.deepEqual(wards.map(e => [e.t, e.amt, e.ward, e.tgt]), [[8000, 400, 400, "e0"]]);
      assert.equal(result.counters.procs.matron_hatch, 1);
      assert.equal(result.counters.procs.matron_cocoon, 1);
      assert.equal(events.find(e => e.tgt === "e2" && e.type === "hit").t, 6000);
      assert.equal(events.find(e => e.src === "e2" && e.type === "attack").t, 7000);
      assert.deepEqual([start.t, start.until, end.t, end.reason], [6000, 8000, 8000, "woven"]);
      assert.deepEqual(events.filter(e => e.tgt === "e0" && e.abs > 0).map(e => [e.t, e.abs, e.eff, e.ward]), [[9000, 400, 600, 0]]);
      assert.equal(events.filter(e => e.reason === "broken").length, 1);
    }
    for (const limit of [3999, 4000, 4001, 5999, 6000, 6001, 7999, 8000, 8001]) {
      const input = controlled();
      input.config.maxFightMs = limit;
      input.enemies[0].maxHp100 = 10000;
      const { result, tells, ends, wards, end } = play(input);
      assert.equal(result.outcome, "timeout");
      assert.equal(result.durationMs, limit);
      assert.equal(tells.length, +(limit >= 4000));
      if (ends.length) assert.equal(ends[0].reason, limit < 6000 ? "timeout" : "hatched");
      assert.equal(wards.length, +(limit >= 8000));
      if (limit >= 6000) assert.equal(end.reason, limit < 8000 ? "timeout" : "woven");
      assert(result.enemies[2].alive);
    }
    for (const hp of [8000, 9999, 10000, 10001, 10099, 11000, 11666, 11667]) {
      const input = controlled();
      input.enemies[0].maxHp100 = hp;
      const { start, end, wards } = play(input);
      assert.equal(start.t, Math.max(6, Math.ceil(hp * 6 / 10000)) * 1000);
      if (hp === 8000) assert.equal(end.reason, "boss_down");
      else assert.equal(wards[0].amt, Math.floor(hp / 25));
    }
    for (const firstAttack of [1000, 3999, 4000, 5999, 6000, 6001]) {
      const input = controlled(split);
      input.config.heroFirstAttackMs = firstAttack;
      for (const enemy of input.enemies) enemy.maxHp100 = 1000;
      if (firstAttack === 1000) input.surgeAtMs = 5000;
      const { result, wards, events } = play(input);
      assert.equal(result.outcome, "victory");
      assert(result.durationMs >= 6000);
      assert.equal(wards.length, 0);
      assert.equal(events.filter(e => e.type === "death").length, 3);
      if (firstAttack === 1000) assert.equal(result.durationMs, 6000);
    }
    {
      const input = controlled(split);
      for (const enemy of input.enemies) enemy.maxHp100 = 1000;
      input.config.maxFightMs = 5999;
      const { result } = play(input);
      assert.equal(result.outcome, "timeout");
      assert.deepEqual(result.enemies.map(e => e.hp100), [0, 0, 1000]);
      input.config.maxFightMs = 10000;
      input.escapeAtMs = 6000;
      assert.equal(play(input).ends[0].reason, "timeout");
    }
    for (const broodHp of [1000, 2000, 3000, 3001]) {
      const input = controlled(split);
      input.enemies[0].maxHp100 = 10000;
      input.enemies[1].maxHp100 = 1000;
      input.enemies[2].maxHp100 = broodHp;
      const { start, end, wards, result } = play(input);
      assert.equal(!!start, broodHp > 1000);
      assert.equal(wards.length, +(broodHp > 3000));
      assert.equal(end.reason, broodHp > 3000 ? "woven" : "brood_down");
      assert.equal(end.t, Math.min(8000, 5000 + broodHp));
      assert.equal(result.counters.procs.matron_prevented ?? 0, +(broodHp <= 3000));
    }
    {
      const input = controlled({ kind: "on_damaged_retaliate", id: "counter", chanceBp: 10000, cooldownMs: 0, potencyBp: 10000, damageType: "physical", appliesDots: 0 });
      input.enemies[0].maxHp100 = 10000;
      input.enemies[0].attackRateMilli = 1;
      input.enemies[1].maxHp100 = input.enemies[2].maxHp100 = 1000;
      input.enemies[2].attackRateMilli = 400;
      const { events } = play(input);
      assert.deepEqual(events.filter(e => e.reason === "brood_down").map(e => [e.t, e.status]), [[8500, "matron_cocoon"]]);
      assert.deepEqual(events.filter(e => e.type === "ward" && e.amt < 0).map(e => e.amt), [-400]);
      assert.equal(events.find(e => e.tgt === "e0" && e.type === "hit" && e.t === 9000).eff, 1000);
      input.enemies[2].attackRateMilli = 500;
      assert.equal(play(input).end.reason, "brood_down");
    }
    {
      const input = controlled({ ...wound, durationMs: 10000 });
      input.enemies[0].maxHp100 = 10000;
      input.hero.attackRateMilli = 50;
      const { events } = play(input);
      assert.deepEqual(events.filter(e => e.type === "tick" && e.abs > 0).map(e => [e.t, e.abs, e.eff]), [[9000, 400, 600]]);
      input.enemies[0].maxHp100 = 8000;
      assert.equal(play(input).end.reason, "boss_down");
    }
    {
      const input = controlled(wound, { kind: "stack_burst", id: "burst", statusId: "wound", minStacks: 1, potencyBp: 15000 });
      input.enemies[0].maxHp100 = 20000;
      input.enemies[0].armor = 100;
      const { events } = play(input);
      const hits = events.filter(e => e.t === 9000 && e.type === "hit" && e.tgt === "e0");
      assert.deepEqual(hits.map(e => [e.amt, e.abs, e.eff]), [[500, 500, 0], [1500, 300, 1200]]);
    }
    for (const hp of [1, 8, 11, 13, 16, 19]) {
      const input = controlled();
      input.enemies[0].maxHp100 = 10000;
      input.startHp100 = hp;
      const { result, ends, wards, end } = play(input);
      assert.equal(result.outcome, "defeat");
      assert.equal(wards.length, +(hp === 19));
      if (hp === 8) assert.equal(ends[0].reason, "defeat");
      if (hp === 13 || hp === 16) assert.equal(end.reason, "defeat");
    }
  }
  console.log("Passed", n, "controlled cases with and without event logging.");
  let unchanged = 0;
  for (const zone of study.zones.values()) for (const stage of zone.stages) {
    const a = buildEncounter(live, zone.id, stage.index, effects, 18).enemies;
    const b = buildEncounter(study, zone.id, stage.index, effects, 18).enemies;
    if (zone.id === "darkwood" && stage.index === 19) {
      assert.deepEqual(b[0].cocoon, { tellMs: 2000, hatchMs: 6000, hpBp: 400, weave });
      delete b[0].cocoon;
    } else unchanged++;
    assert.deepEqual(a, b);
    if (zone.uniqueEncounter && stage.role === "boss") {
      const unique = c => buildEncounter(c, zone.id, stage.index, effects, 18, zone.uniqueEncounter.id, 37).enemies;
      assert.deepEqual(unique(study), unique(live));
      unchanged++;
    }
  }
  console.log("Unaffected encounters", unchanged);
  for (const cls of ["monk", "mage", "warrior", "ranger"]) {
    for (const cut of [5000, 6000, 6100]) {
      const p = player(cls);
      p.character.level = 18;
      p.character.xp = study.levelTotals[17];
      Object.assign(p.adventure.zones.greenfields, { bestStage: 20, completions: 1, cleared: true });
      p.adventure.zones.darkwood.unlocked = true;
      p.adventure.zones.darkwood.bestStage = 20;
      const run = startRun(p, study, "darkwood", "push", 0);
      run.stageIndex = 19; run.phase = "fight";
      const playback = { recordEvents: true, contentTimeMs: 0 };
      const fight = prepareFight(p, study, run, playback);
      assert.equal(fight.summary.counters.procs.matron_hatch, 1);
      assert.equal(fight.record.rulesVersion, weave ? "experiment/matron-rules-b" : "experiment/matron-rules-a");
      assert.throws(() => replayFight(study, { ...fight.record, rulesVersion: original.RULES_VERSION }), candidate.ReplayMismatchError);
      assert.deepEqual(replayFight(study, fight.record).events, fight.events);
      const training = createTraining(p, study, { target, trials: 1, builds: [{ kind: "current" }] });
      training.step();
      assert.equal(training.result().sides[0].fight.summary.counters.procs.matron_hatch, 1);
      const old = structuredClone(p);
      old.contentVersion = CONTENT.contentVersion;
      const prior = prepareFight(old, live, old.adventure.run, playback);
      assert.deepEqual(original.prepareFight(old, control, old.adventure.run, playback), prior);
      advanceAdventure(p, study, cut, { offline: false, contentTimeMs: 0 });
      const resumed = parseSave(serializeSave(p, cut));
      assert(resumed.ok, resumed.reason);
      const offline = resumed.profile;
      assert.deepEqual(prepareFight(offline, study, offline.adventure.run, playback).events, fight.events);
      const remaining = fight.summary.durationMs - cut;
      advanceAdventure(p, study, remaining, { offline: false, contentTimeMs: 0 });
      const report = simulateOffline(offline, study, remaining, cut);
      assert.equal(report.fights, 1);
      for (const key of ["character", "inventory", "gold"]) assert.deepEqual(offline[key], p[key]);
      assert.deepEqual(offline.adventure.lastResult, p.adventure.lastResult);
      assert.deepEqual(offline.adventure.zones, p.adventure.zones);
      if (fight.summary.outcome === "victory") assert.deepEqual(offline.adventure, p.adventure);
      else {
        assert.equal(offline.adventure.run.zoneId, "greenfields");
        assert.equal(offline.adventure.run.mode, "farm");
        assert.equal(p.adventure.activity, "idle");
      }
    }
  }
  console.log("Passed replay, Training and resume at 5.0, 6.0 and 6.1s for all four classes.");
}
