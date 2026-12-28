// node --import tsx --test tools/sim/path-identity/revision.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { builds, stages, targets } from "../path-baseline/fixtures.mjs";
import { candidate as core, identity, study } from "./revision.mjs";

const affected = [["mage", 1, 1], ["mage", 2, 0], ["ranger", 0, 1]];
const hunt = (cls, index, slot) => study.talentTrees.get(cls).branches[index].hunt[slot].mechanic;
const [lance, field, screen] = affected.map(row => hunt(...row));

function probe(mechanics, { count = 1, hp = 1000000, damage = 0, rate = 1000, end = 8000, foeHp = 1000000 } = {}) {
  const input = {
    hero: { attack100: 10000, maxHp100: hp, armor: 0, attackRateMilli: rate, critBp: 0,
      damageType: "magic", mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: Array.from({ length: count }, (_, index) => ({ id: "e" + index, index, armor: 0,
      maxHp100: foeHp, hitDamage100: damage, attackRateMilli: damage ? 1000 : 1, damageType: "physical" })),
    seed: 319, startHp100: Math.floor(hp / 2), effects: core.combineRuleEffects(study, []),
    config: { ...study.snapshot.config, damageVarianceBp: 0, minDamage100: 1,
      heroFirstAttackMs: 1000, enemyStaggerMs: 0, maxFightMs: end },
  };
  const sink = new core.ArraySink();
  const summary = core.simulateFight(input, sink);
  assert.deepEqual(core.simulateFight(input, core.NULL_SINK), { ...summary, eventCount: 0 });
  return { ...summary, events: sink.events };
}

test("the revision changes exactly three Hunt definitions, preserving all node and mechanic IDs", () => {
  assert.equal(study.hash, "3a64141fb174e6307087f3eb44614221c5a447e01db9ef7ec8207e64c5860164");
  const reversed = structuredClone(study.snapshot);
  reversed.contentVersion = identity.snapshot.contentVersion;
  for (const [cls, branch, slot] of affected) {
    const old = identity.talentTrees.get(cls).branches[branch].hunt[slot];
    const options = reversed.talentTrees.find(tree => tree.classId === cls).branches[branch].hunt;
    assert.notDeepEqual(options[slot], old);
    assert.equal(options[slot].id, old.id);
    assert.equal(options[slot].mechanic.id, old.mechanic.id);
    options[slot] = old;
  }
  assert.deepEqual(reversed, identity.snapshot);
});

test("Static field heals at most three shares every four basics, at most once per 4 seconds", () => {
  for (const n of [1, 2, 3, 5]) {
    const slow = probe([field], { count: n });
    const fast = probe([field], { count: n, rate: 2000 });
    for (const run of [slow, fast]) {
      assert.equal(run.counters.procs[field.id], 2);
      assert.equal(run.counters.healing100, 2 * 1350 * Math.min(3, n));
    }
    assert.deepEqual(slow.events.filter(e => e.via === field.id).map(e => e.t), [4000, 8000]);
    assert.deepEqual(fast.events.filter(e => e.via === field.id).map(e => e.t), [2500, 6500]);
  }
  assert(!probe([field], { foeHp: 40000 }).events.some(e => e.via === field.id));
});

test("Glass lance requires a surviving target and spends the least of ward, 18% Attack and 6% maximum HP", () => {
  const ward = startBp => ({ kind: "ward", id: "mirror", startBp, every: 1, potencyBp: 0, capBp: 10000 });
  for (const [hp, start, cost] of [[100000, 0, 0], [100000, 50, 500], [10000, 9000, 600], [100000, 9000, 1800]]) {
    const result = probe([ward(start), lance], { hp, end: 3000 });
    const events = result.events.filter(e => e.via === lance.id);
    if (!cost) assert.deepEqual(events, []);
    else {
      assert.deepEqual(events.map(e => [e.type, e.amt, e.t]), [["ward", -cost, 3000], ["hit", cost + 400, 3000]]);
      assert.equal(events[0].ward, hp * start / 10000 - cost);
      assert.equal(events[1].dmg, "magic");
      assert.equal(result.counters.procs[lance.id], 1);
    }
  }
  assert(!probe([ward(10000), lance], { foeHp: 30000 }).events.some(e => e.via === lance.id));
});

test("Briar screen starts at 1%, refills only when empty, and respects the ward cap", () => {
  const events = run => run.events.filter(e => e.type === "ward").map(e => [e.t, e.amt]);
  assert.deepEqual(events(probe([screen])), [[0, 10000]]);
  assert.deepEqual(events(probe([screen], { damage: 10000 })), [[0, 10000], [4000, 650], [8000, 650]]);
  assert.deepEqual(events(probe([screen], { hp: 10000, damage: 100 })), [[0, 100], [4000, 400], [8000, 400]]);
});

for (const [cls, branch, slot] of affected) {
  const path = study.talentTrees.get(cls).branches[branch];
  test(path.name + " preserves selections, replay, alternative Hunt logs and the level 40 cadence", () => {
    for (const stage of stages) {
      const { profiles } = builds({ core, catalog: identity }, cls, branch, stage, { picks: ["main", "hunt2"] });
      for (const [index, profile] of [profiles.main, profiles.hunt2].entries()) {
        const target = targets(stage).boss;
        const prior = core.prepareSparringFight(profile, identity, target);
        const saved = core.parseSave(core.serializeSave(profile, profile.createdAtWallMs));
        assert(saved.ok, saved.reason);
        const loaded = saved.profile;
        loaded.contentVersion = study.snapshot.contentVersion;
        const fight = core.prepareSparringFight(loaded, study, target);
        assert.deepEqual(fight.record.build, prior.record.build);
        assert.deepEqual(core.replayFight(study, fight.record).events, fight.events);
        if (index !== slot) assert.deepEqual(fight.events, prior.events);
        const releases = fight.summary.counters.procs[path.nodes[13].mechanic.id] ?? 0;
        assert.equal(releases > 0, stage.level === 40);
        assert(releases <= Math.floor(fight.summary.counters.heroHits / 6));
        const oldSeed = core.prepareSparringFight(loaded, study, targets(stage).rift).record.seed;
        loaded.masterSeed = 8917;
        assert.notEqual(core.prepareSparringFight(loaded, study, targets(stage).rift).record.seed, oldSeed);
      }
    }
  });
}
