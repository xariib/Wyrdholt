// node --import tsx --test tools/sim/drake-study/tests.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { candidate, control, original, strengths, unmodified, variants } from "./catalogs.mjs";

const full = variants.at(-1);
const target = { zoneId: "ashen_mountains", stageIndex: 19 };
const player = catalog => candidate.createProfile(catalog, {
  name: "Scout", activeClassId: "monk", alternateClassId: "mage", masterSeed: 93, nowWallMs: 0,
});
const guard = { kind: "periodic_guard", id: "guard", reductionBp: 5000, cooldownMs: 5000 };
const retaliate = { kind: "on_damaged_retaliate", id: "counter", chanceBp: 10000, cooldownMs: 1000,
  potencyBp: 10000, damageType: "physical", appliesDots: 0 };

// 10 damage per second. Half health at 3000 ms, eruption at 5000 ms, death at 6000 ms.
function fixture(catalog = full, ...mechanics) {
  const hero = candidate.resolveHeroStats(catalog, candidate.currentBuild(player(catalog)), new Map());
  const effects = candidate.combineRuleEffects(catalog, []);
  const { enemies } = candidate.buildEncounter(catalog, target.zoneId, target.stageIndex, effects, 25);
  return {
    hero: { ...hero, maxHp100: 100000, attack100: 1000, armor: 0, attackRateMilli: 1000, critBp: 0,
      mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: enemies.map(e => ({ ...e, maxHp100: 6000, armor: 0, attackRateMilli: 100, hitDamage100: 1001 })),
    seed: 33, effects, startHp100: null,
    config: { ...catalog.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
      enemyStaggerMs: 0, maxFightMs: 20000 },
  };
}

function play(input) {
  const sink = new candidate.ArraySink();
  const summary = candidate.simulateFight(input, sink);
  const { events } = sink;
  const tells = events.filter(e => e.type === "status" && e.status === "drake_eruption");
  const ends = events.filter(e => e.type === "status_end" && e.status === "drake_eruption");
  const strikes = events.filter(e => e.via === "drake_eruption");
  assert(tells.length <= 1 && ends.length === tells.length && strikes.length <= 1);
  assert.equal(summary.counters.procs.drake_eruption ?? 0, strikes.length);
  assert.equal(events.at(-1).type, "end");
  assert.deepEqual(candidate.simulateFight(input, candidate.NULL_SINK), { ...summary, eventCount: 0 });
  return { summary, events, cue: tells[0], end: ends[0], hit: strikes[0] };
}

test("isolates the regular Ashen Mountains encounter, preserving every other stage and replacement", () => {
  const effects = candidate.combineRuleEffects(control, []);
  assert.equal(control.hash, unmodified.hash);
  for (const zone of control.zones.values()) for (const stage of zone.stages) {
    const args = [zone.id, stage.index, effects, 25];
    const baseline = original.buildEncounter(control, ...args).enemies;
    assert.deepEqual(candidate.buildEncounter(unmodified, ...args).enemies, baseline);
    const study = candidate.buildEncounter(full, ...args).enemies;
    if (zone.id === target.zoneId && stage.index === target.stageIndex) {
      assert.equal(study[0].drakeEruption.hitBp, 10000);
      delete study[0].drakeEruption;
    }
    assert.deepEqual(study, baseline);
    if (stage.role === "boss" && zone.uniqueEncounter) {
      const unique = [...args, zone.uniqueEncounter.id, 93];
      assert.deepEqual(candidate.buildEncounter(full, ...unique).enemies, original.buildEncounter(control, ...unique).enemies);
    }
  }
});

test("the scratch engine preserves the released golden when no new behavior is present", () => {
  const golden = candidate.GOLDEN;
  assert.equal(candidate.goldenMatches(golden, unmodified, candidate.RULES_VERSION), null);
  const checks = candidate.runSelfTest(unmodified, golden, () => 0);
  assert.equal(checks.length, Object.keys(golden.cases).length);
  for (const result of checks) assert(result.pass, result.id);
});

test("an isolated training fight records and replays one eruption without mutating its owner", () => {
  const p = player(full);
  p.character.level = 25;
  p.character.xp = full.levelTotals[24];
  p.character.masteryXp.monk = Math.floor(p.character.xp / 3);
  p.adventure.zones.ashen_mountains.unlocked = true;
  p.adventure.zones.ashen_mountains.bestStage = 20;
  const tree = full.talentTrees.get("monk");
  const nodes = [...tree.branches[0].nodes.slice(0, 8), ...tree.statTracks[1].ranks, ...tree.statTracks[0].ranks.slice(0, 11)];
  assert(candidate.applyCommand(p, full, { type: "setTalents", classId: "monk", talentIds: nodes.map(n => n.id) },
    { contentTimeMs: 0 }).ok);
  for (const stage of [5, 10, 15]) {
    const item = candidate.milestoneGear(full, 3, stage, "monk");
    p.equipment[item.slot] = candidate.createInstance(p, item.id, { isNew: false }).id;
  }
  const before = candidate.serializeSave(p, 0);
  const job = candidate.createTraining(p, full, { target, trials: 1, builds: [{ kind: "current" }] });
  job.step();
  const side = job.result().sides[0];
  assert.equal(side.effects.find(e => e.id === "drake_eruption").count, 1);
  assert.deepEqual(candidate.replayFight(full, side.fight.record).events, side.fight.events);
  assert.equal(candidate.serializeSave(p, 0), before);
});

for (const [index, catalog] of variants.entries()) test(strengths[index] + " bp warns once, floors power and preserves cadence", () => {
  const input = fixture(catalog);
  const { summary, cue, end, hit } = play(input);
  assert.deepEqual(cue, { t: 3000, type: "status", status: "drake_eruption", src: "e0", tgt: "e0", stacks: 1, until: 5000 });
  assert.deepEqual(end, { t: 5000, type: "status_end", status: "drake_eruption", src: "e0", tgt: "e0", reason: "eruption" });
  const amt = Math.floor(1001 * strengths[index] / 10000);
  assert.deepEqual(hit, { t: 5000, type: "hit", src: "e0", tgt: "hero", amt, eff: amt, crit: 0,
    via: "drake_eruption", dmg: "magic", hp: 100000 - amt });
  assert.equal(summary.durationMs, 6000);
  assert.equal(summary.counters.enemyAttacks, 0);
});

test("rounded half, lethal crossing and same-ms hero kill", () => {
  const input = fixture();
  for (const [hp, cue, reason] of [[1000, undefined, undefined], [4000, 2000, "boss_down"], [4001, 3000, "boss_down"],
    [5000, 3000, "boss_down"], [5001, 3000, "eruption"]]) {
    input.enemies[0].maxHp100 = hp;
    const result = play(input);
    assert.equal(result.cue?.t, cue);
    assert.equal(result.end?.reason, reason);
    assert.equal(!!result.hit, reason === "eruption");
  }
});

test("a damage-over-time tick can trigger the warning and kill on release", () => {
  const input = fixture(full, { kind: "on_hit_dot", id: "wound", statusId: "wound", chanceBp: 10000, maxStacks: 1,
    tickMs: 1000, durationMs: 6000, potencyBp: 10000 });
  input.hero.attackRateMilli = 50;
  input.enemies[0].maxHp100 = 5000;
  const { cue, end, hit, events } = play(input);
  assert.equal(cue.t, 3000);
  assert.equal(end.t, 5000);
  assert.equal(end.reason, "boss_down");
  assert.equal(hit, undefined);
  assert(events.some(e => e.type === "tick" && e.t === end.t && e.hp === 0));
});

test("same-ms basic and retaliation resolve first, including lethal retaliation", () => {
  const input = fixture(full, retaliate);
  input.enemies[0].attackRateMilli = 200;
  const { end, hit } = play(input);
  assert.equal(end.t, 5000);
  assert.equal(end.reason, "boss_down");
  assert.equal(hit, undefined);
  input.hero.maxHp100 = 1001;
  const defeat = play(input);
  assert.equal(defeat.end.reason, "defeat");
  assert.equal(defeat.hit, undefined);
});

test("a normal deadline allows the last millisecond, an escape preempts it", () => {
  const input = fixture();
  for (const ms of [2999, 3000, 4999, 5000, 5001]) {
    input.config.maxFightMs = ms;
    const result = play(input);
    assert.equal(result.summary.outcome, "timeout");
    assert.equal(result.summary.durationMs, ms);
    assert.equal(!!result.cue, ms >= 3000);
    assert.equal(result.end?.reason, ms < 3000 ? undefined : ms < 5000 ? "timeout" : "eruption");
    assert.equal(!!result.hit, ms >= 5000);
  }
  input.escapeAtMs = 5000;
  assert.equal(play(input).end.reason, "timeout");
});

test("magic armor, ready or cooling guard, ward and Last Stand apply once", () => {
  const input = fixture(full, guard);
  input.hero.armor = 200;
  input.enemies[0].hitDamage100 = 1000;
  assert.equal(play(input).hit.amt, 250);
  input.enemies[0].attackRateMilli = 200;
  const cooled = play(input);
  assert.equal(cooled.hit.amt, 500);
  assert.equal(cooled.summary.counters.damageTaken100, 750);
  const warded = play(fixture(full, { kind: "ward", id: "ward", startBp: 1000, every: 1, potencyBp: 0, capBp: 1000 }));
  assert.equal(warded.hit.abs, 1001);
  assert.equal(warded.hit.eff, 0);
  assert.equal(warded.summary.hero.hp100, 100000);
  const saved = fixture(full, { kind: "survive_strike", id: "last", thresholdBp: 2000 });
  saved.hero.maxHp100 = 1000;
  assert.equal(play(saved).summary.hero.hp100, 100);
});

test("damage taken can trigger healing, haste and retaliation", () => {
  const input = fixture(full, { kind: "health_threshold", id: "save", thresholdBp: 7500, healBp: 1000 },
    { kind: "wounded_haste", id: "haste", thresholdBp: 7500, hasteBp: 500, durationMs: 3000, cooldownMs: 10000 }, retaliate);
  input.hero.maxHp100 = 2000;
  const { summary } = play(input);
  for (const id of ["save", "haste", "counter"]) assert.equal(summary.counters.procs[id], 1);
  assert.equal(summary.hero.hp100, 1199);
  assert.equal(summary.durationMs, 5000);
});

test("fixed-power release does not draw variance or crit and does not reset basic attack timing", () => {
  const input = fixture();
  input.config.damageVarianceBp = 700;
  input.enemies[0].maxHp100 = 14000;
  input.enemies[0].attackRateMilli = 700;
  const study = play(input);
  delete input.enemies[0].drakeEruption;
  const old = new original.ArraySink();
  const summary = original.simulateFight(input, old);
  assert.equal(study.hit.amt, 1001);
  assert.equal(study.summary.rngDraws, summary.rngDraws);
  const hits = events => events.filter(e => e.type === "hit" && e.via === "basic").map(e => [e.t, e.src, e.amt]);
  assert.deepEqual(hits(study.events), hits(old.events));
});
