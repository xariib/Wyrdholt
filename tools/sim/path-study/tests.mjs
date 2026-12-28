// node --import tsx --test tools/sim/path-study/tests.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { playerFor } from "../../fixtures/veteran.mjs";
import { candidate as core, original, control, study, unmodified } from "./catalogs.mjs";

const paths = [...study.talentTrees.values()].flatMap(tree =>
  tree.branches.map((path, branch) => ({ path, branch, cls: tree.classId, rule: path.nodes[13].mechanic })));
const rules = new Map(paths.map(({ path, rule }) => [path.name, rule]));
const isFinal = e => e.status?.startsWith("finisher_");

// One basic per second, 100 Attack, no variance, no crit. A surviving enemy
// means that exactly six attacks are due by the inclusive 6,000 ms deadline.
function fixture(name, { count = 1, every = 0, damage = 1000, mechanics = [], end = 6000, armor = 0 } = {}) {
  const list = [...mechanics, rules.get(name)];
  assert(list.at(-1), name);
  return {
    hero: { attack100: 10000, maxHp100: 1000000, armor, attackRateMilli: 1000, critBp: 0,
      damageType: "physical", mechanics: list, mechanicSources: list.map(() => "class") },
    enemies: Array.from({ length: count }, (_, index) => ({ id: "e" + index, index, armor: 0, hitDamage100: damage,
      attackRateMilli: every ? Math.round(1000000 / every) : 1, damageType: "physical", maxHp100: 1000000 })),
    seed: 33, effects: core.combineRuleEffects(study, []), startHp100: null,
    config: { ...study.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
      enemyStaggerMs: 0, maxFightMs: end },
  };
}
function play(input) {
  const sink = new core.ArraySink();
  const summary = core.simulateFight(input, sink);
  const again = new core.ArraySink();
  assert.deepEqual(core.simulateFight(input, again), summary);
  assert.deepEqual(again.events, sink.events);
  assert.deepEqual(core.simulateFight(input, core.NULL_SINK), { ...summary, eventCount: 0 });
  const events = sink.events;
  const hits = events.filter(e => e.type === "hit" && e.via.startsWith("finisher_"));
  const warnings = events.filter(e => e.type === "status" && isFinal(e));
  const ends = events.filter(e => e.type === "status_end" && isFinal(e));
  const released = ends.filter(e => e.reason === "release");
  assert.equal(ends.length, warnings.length);
  for (const id of new Set(ends.map(e => e.status))) {
    assert.equal(summary.counters.procs[id] ?? 0, released.filter(e => e.status === id).length);
  }
  assert.equal(events.at(-1).type, "end");
  return { hits, amounts: hits.map(e => e.amt), warnings, ends, released, summary, events };
}
const dot = (statusId, maxStacks = 6) => ({ kind: "on_hit_dot", id: statusId, statusId,
  chanceBp: 10000, potencyBp: 100, tickMs: 1000, durationMs: 9000, maxStacks });
const ward = (startBp = 1000, capBp = 1000) => ({ kind: "ward", id: "test_ward", startBp, every: 1, potencyBp: 0, capBp });
const burst = (statusId, minStacks) => ({ kind: "stack_burst", id: statusId + "_burst", statusId, minStacks, potencyBp: 10000 });

test("the scratch engine preserves every unmodified golden case", () => {
  assert.equal(core.goldenMatches(core.GOLDEN, unmodified, core.RULES_VERSION), null);
  const checks = core.runSelfTest(unmodified, core.GOLDEN, () => 0);
  assert.equal(checks.length, Object.keys(core.GOLDEN.cases).length);
  for (const result of checks) assert(result.pass, result.id);
});

test("16 distinct final effects keep every saved node ID, prior tier, fork, utility and stat rank", () => {
  assert.equal(new Set(paths.map(p => p.rule.id)).size, 16);
  for (const { path, branch, cls, rule } of paths) {
    const old = control.talentTrees.get(cls);
    const current = study.talentTrees.get(cls);
    assert.deepEqual(current.statTracks, old.statTracks);
    const prior = old.branches[branch];
    assert.deepEqual(path.nodes.slice(0, 13), prior.nodes.slice(0, 13));
    assert.equal(path.nodes[13].id, prior.nodes[13].id);
    assert.equal(rule.kind, "path_finisher");
    assert.equal(rule.id, "finisher_" + path.nodes[13].name.toLowerCase().replaceAll(" ", "_"));
    assert.deepEqual(path.hunt, prior.hunt);
    assert.deepEqual(path.legacy, prior.legacy);
  }
});

for (const { path, branch, cls, rule } of paths) {
  test(path.name + " counts only basics, caps targets, keeps incoming cadence and cancels its last tell", () => {
    const echo = { kind: "on_hit_echo", id: "echo", chanceBp: 10000, potencyBp: 2000, damageType: "physical" };
    const input = fixture(path.name, { count: 5, every: 1000, end: 17999, mechanics: [echo] });
    const { warnings, ends, hits, events, summary } = play(input);
    assert.deepEqual(warnings.map(e => [e.t, e.until]), [[5000, 6000], [11000, 12000], [17000, 18000]]);
    assert.deepEqual(ends.map(e => [e.t, e.reason]), [[6000, "release"], [12000, "release"], [17999, "timeout"]]);
    assert([...warnings, ...ends].every(e => e.status === rule.id && e.src === "hero" && e.tgt === "hero"));
    assert(hits.length >= 2 && hits.length <= 12);
    assert(hits.every(e => e.via === rule.id && e.src === "hero" && ["e0", "e1", "e2"].includes(e.tgt)));
    assert.equal(summary.counters.heroHits, 17);
    assert.equal(summary.counters.procs.echo, 17);
    assert.equal(summary.counters.enemyAttacks, 5 * 17);
    assert.equal(summary.counters.procs[rule.id], 2);
    const before = structuredClone(input);
    before.config.damageVarianceBp = 500;
    before.hero.critBp = 2500;
    const fixed = play(before);
    before.hero.mechanics.pop();
    before.hero.mechanicSources.pop();
    const base = play(before);
    assert.equal(fixed.summary.rngDraws, base.summary.rngDraws);
    const basics = rows => rows.filter(e => e.type === "attack").map(e => [e.t, e.src, e.tgt]);
    assert.deepEqual(basics(events), basics(base.events));
  });

  test(path.name + " preserves earlier gameplay and replays its final talent through Training Grounds", () => {
    const target = { zoneId: "ashen_mountains", stageIndex: 19 };
    for (const level of [22, 39]) {
      const options = { level, rank: 20, rarity: level === 22 ? "rare" : "legendary", branch };
      const old = playerFor(original, control, cls, 9103, options);
      const p = playerFor(core, study, cls, 9103, options);
      const practice = core.prepareSparringFight(p, study, target);
      const prior = original.prepareSparringFight(old, control, target);
      assert.deepEqual(practice.events, prior.events);
      assert.deepEqual(practice.summary, prior.summary);
      assert(!practice.events.some(isFinal));
    }
    const p = playerFor(core, study, cls, 9103, { level: 40, rank: 20, rarity: "legendary", branch });
    const before = core.serializeSave(p, 0);
    const job = core.createTraining(p, study, { target, trials: 1, builds: [{ kind: "current" }] });
    job.step();
    const side = job.result().sides[0];
    const count = side.fight.events.filter(e => e.status === rule.id && e.reason === "release").length;
    assert(count > 0);
    assert.equal(side.effects.find(e => e.id === rule.id).count, count);
    assert.deepEqual(core.replayFight(study, side.fight.record).events, side.fight.events);
    assert.equal(core.serializeSave(p, 0), before);
  });
}

test("Crimson Harvest reads up to five own stacks and only a killing cut grants haste", () => {
  const input = fixture("Red Blade", { mechanics: [dot("bleed"), dot("talent_bleed")] });
  assert.deepEqual(play(input).amounts, [2300]);
  // 6 basics + 15 ticks per line at 1% each + the exact finishing blow.
  input.enemies[0].maxHp100 = 60000 + 3000 + 2300;
  const killed = play(input);
  assert.equal(killed.summary.outcome, "victory");
  assert(killed.events.some(e => e.status === "harvest_rush" && e.haste === 800 && e.until === 7200));
  input.enemies[0].maxHp100++;
  assert(!play(input).events.some(e => e.status === "harvest_rush"));
});

test("Living Fortress caps two blocks per window, shares an 8% budget and never reflects a reflection", () => {
  const result = play(fixture("Shieldwall", { count: 3, every: 1000, damage: 300, end: 8000 }));
  assert.deepEqual(result.amounts, [1000, 75, 75]);
  assert.equal(result.summary.counters.absorbed100, 300);
  assert.equal(result.summary.counters.procs.finisher_living_fortress, 1);
  const one = play(fixture("Shieldwall", { count: 3, every: 1000, damage: 4000, end: 8000 }));
  assert.deepEqual(one.amounts, [1000, 400]);
  assert.equal(one.summary.counters.absorbed100, 800);
  const expiry = play(fixture("Shieldwall", { every: 8000, damage: 4000, end: 8000 }));
  assert.deepEqual(expiry.amounts, [1000]);
});

test("Anvil Heart requires a ward hit to include armor and caps both together", () => {
  assert.deepEqual(play(fixture("Ironbound", { armor: 99 })).amounts, [3200]);
  assert.deepEqual(play(fixture("Ironbound", { mechanics: [ward()], every: 5000 })).amounts, [4200]);
  assert.deepEqual(play(fixture("Ironbound", { mechanics: [ward()], every: 5000, armor: 99 })).amounts, [6200]);
});

test("Earthshatter opens a short armor window, including its initial hit", () => {
  const input = fixture("Breaker", { end: 8000 });
  input.enemies[0].armor = 100;
  const { amounts, events } = play(input);
  assert.deepEqual(amounts, [1714]);
  assert.deepEqual(events.filter(e => e.via === "basic").slice(-3).map(e => e.amt), [5000, 5714, 5000]);
  assert(events.some(e => e.type === "status_end" && e.status === "shattered_armor" && e.t === 7600));
});

test("Wildfire needs ignition and arcs at most twice, even after a simultaneous Flashover", () => {
  assert.deepEqual(play(fixture("Cinderweaving", { count: 5 })).amounts, [6000]);
  const input = fixture("Cinderweaving", { count: 5, mechanics: [dot("burn", 1), dot("talent_ember_burn", 2),
    burst("talent_ember_burn", 2)] });
  const result = play(input);
  assert.deepEqual(result.amounts, [10500, 2500, 2500]);
  assert.equal(result.summary.counters.procs.talent_ember_burn_burst, 3);
});

test("Mirror Army pays for two echoes once and never overdraws a nearly empty ward", () => {
  const full = play(fixture("Mirrorcraft", { mechanics: [ward()] }));
  assert.deepEqual(full.amounts, [800, 800]);
  assert.deepEqual(full.events.filter(e => e.type === "ward").map(e => e.amt), [100000, -800]);
  const small = play(fixture("Mirrorcraft", { mechanics: [ward(0, 3)] }));
  assert.deepEqual(small.amounts, [550, 550]);
  assert.equal(small.events.filter(e => e.type === "ward").at(-1).ward, 0);
  assert.deepEqual(play(fixture("Mirrorcraft")).amounts, [400, 400]);
});

test("Tempest concentrates its arcs against fewer targets", () => {
  for (const [count, amounts] of [[1, [6000]], [2, [5000, 5000]], [5, [4500, 4500, 4500]]]) {
    assert.deepEqual(play(fixture("Stormcall", { count })).amounts, amounts);
  }
});

test("Absolute Zero loses its shatter on a target change and never delays a basic", () => {
  const input = fixture("Frostscript", { count: 3, every: 1000 });
  const ready = play(input);
  assert.deepEqual(ready.amounts, [6000, 3000, 3000]);
  assert.equal(ready.summary.counters.enemyAttacks, 18);
  input.enemies[0].maxHp100 = 20000;
  assert.deepEqual(play(input).amounts, [2500]);
});

test("Briar Volley repeats once per marked target, never exceeds six bolts or spreads new venom", () => {
  const split = { kind: "nth_attack_split", id: "split", every: 3, targets: 2, potencyBp: 1000,
    appliesDots: 1, damageType: "physical" };
  const result = play(fixture("Forked Bow", { count: 6, mechanics: [dot("briar_venom"), dot("poison"), split] }));
  assert.deepEqual(result.hits.map(e => e.tgt), ["e0", "e0", "e1", "e1", "e2", "e2"]);
  assert.equal(result.summary.counters.procs.poison, 10);
  assert.equal(result.summary.counters.procs.split, 2);
});

test("Venom Nova includes spent stacks once and caps the explosion at six", () => {
  const input = fixture("Adder Fang", { count: 4, mechanics: [dot("poison"), burst("poison", 6),
    dot("adder_venom", 3), burst("adder_venom", 3)] });
  const result = play(input);
  assert.deepEqual(result.amounts, [16500, 3000, 3000]);
  assert.equal(result.summary.counters.procs.poison_burst, 1);
  assert.equal(result.summary.counters.procs.adder_venom_burst, 2);
});

test("Execution checks the wounded target after the basic and requires five uninterrupted hits", () => {
  const input = fixture("Deadeye", { count: 2 });
  assert.deepEqual(play(input).amounts, [3500]);
  input.enemies[0].maxHp100 = 90000;
  assert.deepEqual(play(input).amounts, [9500]);
  input.enemies[0].maxHp100 = 20000;
  input.enemies[1].maxHp100 = 50000;
  assert.deepEqual(play(input).amounts, [2500]);
});

test("Wild Hunt carries one transfer even if the basic kills and consumes it before the next cycle", () => {
  const input = fixture("Trailblazer", { count: 3, end: 12000 });
  input.enemies[0].maxHp100 = 60000;
  const result = play(input);
  assert.deepEqual(result.amounts, [7000, 3500, 4500]);
  assert.equal(result.events.filter(e => e.status === "hunt_rush" && e.type === "status").length, 1);
});

test("Thousand Palms requires both Gale Step and a three-hit streak", () => {
  const gale = { kind: "nth_hit_haste", id: "gale", every: 4, hasteBp: 1200, durationMs: 3000, statusId: "gale_step" };
  const input = fixture("Gale Fist", { count: 2, mechanics: [gale] });
  assert.deepEqual(play(input).amounts, [1200, 1200, 1200]);
  input.enemies[0].maxHp100 = 40000;
  assert.deepEqual(play(input).amounts, [1600]);
  assert.deepEqual(play(fixture("Gale Fist")).amounts, [1600]);
});

test("Mountain Stance spends only resisted damage and heals the same capped amount", () => {
  assert.deepEqual(play(fixture("Stone Form", { every: 1000 })).amounts, [400]);
  const result = play(fixture("Stone Form", { every: 1000, armor: 100 }));
  assert.deepEqual(result.amounts, [1600]);
  assert.equal(result.summary.counters.healing100, 1200);
  assert.deepEqual(play(fixture("Stone Form", { every: 5000, mechanics: [ward()] })).amounts, [1400]);
});

test("Ascension spends capped excess once and leaves ordinary healing intact", () => {
  const heal = { kind: "nth_hit_heal", id: "mend", every: 3, potencyBp: 5000, cooldownMs: 20000 };
  const input = fixture("Dawn Palm", { mechanics: [heal], end: 12000 });
  assert.deepEqual(play(input).amounts, [5800, 2800]);
  input.startHp100 = input.hero.maxHp100 - 5000;
  const result = play(input);
  assert.deepEqual(result.amounts, [2800, 2800]);
  assert.equal(result.summary.counters.healing100, 5000);
});

test("Final Resonance scales up to three living foes", () => {
  for (const [count, amounts] of [[1, [4200]], [2, [5100, 5100]], [5, [6000, 6000, 6000]]]) {
    assert.deepEqual(play(fixture("Hollow Bell", { count })).amounts, amounts);
  }
});

test("the sixth basic counts at the final ordinary millisecond but loses ties to escape or a lethal tick", () => {
  const input = fixture("Hollow Bell");
  assert.equal(play(input).released.at(0).t, 6000);
  input.escapeAtMs = 6000;
  assert.deepEqual(play(input).ends.map(e => [e.t, e.reason]), [[6000, "timeout"]]);
  const lethal = fixture("Hollow Bell", { mechanics: [dot("wound")] });
  lethal.enemies[0].maxHp100 = 50000 + 1500;
  const result = play(lethal);
  assert.equal(result.summary.counters.heroHits, 5);
  assert.deepEqual(result.ends.map(e => [e.t, e.reason]), [[6000, "victory"]]);
  assert.equal(result.hits.length, 0);
  const sixth = fixture("Deadeye");
  sixth.enemies[0].maxHp100 = 60000;
  assert.equal(play(sixth).ends[0].reason, "victory");
  sixth.enemies[0].maxHp100 = 50000;
  assert.equal(play(sixth).warnings.length, 0);
});

test("a primed hero can fall and never release", () => {
  const input = fixture("Shieldwall", { every: 5000, damage: 1000000 });
  const result = play(input);
  assert.equal(result.hits.length, 0);
  assert.deepEqual(result.ends.map(e => [e.t, e.reason]), [[5000, "defeat"]]);
});

test("windup follows actual basics when Mana Surge or a hostile web moves the next attack", () => {
  const input = fixture("Stormcall", { every: 1000, end: 7000 });
  input.surgeAtMs = 5500;
  const quick = play(input);
  assert.equal(quick.warnings[0].until, 6000);
  assert.equal(quick.released[0].t, 5834);
  delete input.surgeAtMs;
  input.enemies[0].behavior = { kind: "web", every: 5, delayMs: 180 };
  const slow = play(input);
  assert.equal(slow.warnings[0].until, 6000);
  assert.equal(slow.released[0].t, 6180);
});

test("party allies share neither the six-hit clock nor another archer's venom marks", () => {
  const input = fixture("Forked Bow", { end: 12000 });
  input.companions = [
    { ...fixture("Forked Bow", { mechanics: [dot("poison")] }).hero, attackRateMilli: 500 },
    { ...fixture("Frostscript").hero, attackRateMilli: 250 },
  ];
  const result = play(input);
  assert.deepEqual(result.hits.map(e => [e.t, e.src]),
    [[6000, "hero"], [11000, "hero1"], [11000, "hero1"], [12000, "hero"]]);
  assert.equal(result.summary.counters.procs.finisher_briar_volley, 3);
  assert.equal(result.summary.counters.procs.finisher_absolute_zero, undefined);
});

test("Living Fortress preserves ordinary counter triggers and skips a dead caster's knell", () => {
  const counter = { kind: "on_damaged_retaliate", id: "counter", chanceBp: 10000, cooldownMs: 1000,
    potencyBp: 5000, damageType: "physical", appliesDots: 0 };
  const counters = play(fixture("Shieldwall", { every: 1000, mechanics: [counter] }));
  assert.equal(counters.summary.counters.procs.counter, 6);
  const input = fixture("Shieldwall", { every: 2000, damage: 4000 });
  input.enemies[0].maxHp100 = 60000 + 1000 + 400;
  input.enemies[0].behavior = { kind: "knell", every: 3, tickMs: 1000, ticks: 2, tickBp: 750 };
  const result = play(input);
  assert.equal(result.summary.outcome, "victory");
  assert.equal(result.summary.counters.procs.death_knell, undefined);
});

test("all 256 combinations of three core forks and two Hunt skills keep exactly one finisher", () => {
  const target = { zoneId: "ashen_mountains", stageIndex: 19 };
  let count = 0;
  for (const { path, branch, cls, rule } of paths) {
    const p = playerFor(core, study, cls, 4012, { level: 40, rank: 20, rarity: "legendary", branch });
    const stats = p.character.talents[cls].filter(id => id.includes("_stat_"));
    p.character.huntTalentClasses = [cls];
    for (let mask = 0; mask < 8; mask++) for (const hunt of path.hunt) {
      const forks = new Map([[3, 1], [7, 2], [11, 4]]);
      const branchIds = path.nodes.map((node, i) => mask & (forks.get(i) ?? 0) ? node.alternative.id : node.id);
      const talentIds = [...stats, ...branchIds, hunt.id];
      const result = core.applyCommand(p, study, { type: "setTalents", classId: cls, talentIds }, { contentTimeMs: 0 });
      assert(result.ok && !result.queued, result.error);
      const practice = core.prepareSparringFight(p, study, target);
      const releases = practice.events.filter(e => isFinal(e) && e.reason === "release");
      assert(releases.length > 0 && releases.every(e => e.status === rule.id));
      assert.equal(practice.summary.counters.procs[rule.id], releases.length);
      assert(releases.length <= Math.floor(practice.summary.counters.heroHits / 6));
      count++;
    }
  }
  assert.equal(count, 256);
});
