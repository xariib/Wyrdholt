// node --import tsx --test tools/sim/path-identity/tests.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { playerFor } from "../../fixtures/veteran.mjs";
import { candidate as core, first, study } from "./catalogs.mjs";

const paths = [...study.talentTrees.values()].flatMap(tree =>
  tree.branches.map((path, branch) => ({ path, branch, cls: tree.classId })));
const changed = path => [path.nodes[3], path.nodes[3].alternative, path.nodes[8], ...path.hunt];
const probe = (name, i) => changed(paths.find(p => p.path.name === name).path)[i].mechanic;
const config = { ...study.snapshot.config, damageVarianceBp: 0, critMultiplierBp: 10000, minDamage100: 1,
  heroFirstAttackMs: 1000, enemyStaggerMs: 0, maxFightMs: 18000 };

// An isolated probe deliberately includes a basic kill, target transfer, long
// focus, critical hits and incoming pressure. Supply one prerequisite at a time.
function fixture(rule) {
  const support = [];
  if (rule.requiresOwnDotStacks) support.push({ kind: "on_hit_dot", id: "mark", statusId: "mark",
    chanceBp: 10000, maxStacks: 6, tickMs: 1000, durationMs: 9000, potencyBp: 100 });
  if (rule.requiresWard) support.push({ kind: "ward", id: "shell", startBp: 10000, capBp: 10000, every: 1, potencyBp: 0 });
  if (rule.requiresStatus) support.push({ kind: "nth_hit_haste", id: "gale", statusId: "gale_step",
    every: 4, durationMs: 3000, hasteBp: 1200 });
  const mechanics = [...support, rule];
  return {
    hero: { attack100: 10000, maxHp100: 1000000, armor: 40, attackRateMilli: 1000, critBp: 10000,
      damageType: "physical", mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: [1, 57000, 1000000, 1000000].map((maxHp100, index) => ({
      id: "e" + index, index, armor: index > 1 ? 100 : 0, hitDamage100: 16800,
      attackRateMilli: 1000, damageType: "physical", maxHp100,
    })),
    seed: 33, effects: core.combineRuleEffects(study, []), startHp100: rule.requiresHeroHpAboveBp ? null : 600000,
    config: { ...config },
  };
}
function play(input) {
  const sink = new core.ArraySink();
  const summary = core.simulateFight(input, sink);
  assert.deepEqual(core.simulateFight(input, core.NULL_SINK), { ...summary, eventCount: 0 });
  const again = new core.ArraySink();
  assert.deepEqual(core.simulateFight(input, again), summary);
  assert.deepEqual(again.events, sink.events);
  return { ...summary, events: sink.events };
}

test("the first experiment remains unchanged and both variants share the same progression, drops and rewards", () => {
  assert.equal(first.hash, "7ca41b4007e6a51a8342caa799d849af52a45e121b7c447561e46c9646f1a1b7");
  assert.equal(study.hash, "200e8990db090f078776bf4071436c164fa09a4ec08fef7112a25b50ac255fca");
  assert.equal(paths.length, 16);
  assert.equal(new Set(paths.flatMap(({ path }) => changed(path).map(n => n.name))).size, 80);
  const rest = ({ contentVersion, talentTrees, ...other }) => other;
  assert.deepEqual(rest(study.snapshot), rest(first.snapshot));
  assert.deepEqual(study.levelTotals, first.levelTotals);
  for (const { path, branch, cls } of paths) {
    const old = first.talentTrees.get(cls).branches[branch];
    assert.deepEqual(study.talentTrees.get(cls).statTracks, first.talentTrees.get(cls).statTracks);
    assert.deepEqual(path.legacy, old.legacy);
    for (const [i, node] of path.nodes.entries()) {
      if (i !== 3 && i !== 8 && !(i === 13 && ["Hollow Bell", "Forked Bow"].includes(path.name))) {
        assert.deepEqual(node, old.nodes[i]);
      }
    }
    for (const [i, node] of changed(path).entries()) {
      assert.equal(node.id, changed(old)[i].id);
      assert.equal(node.mechanic.id, changed(old)[i].mechanic.id);
      assert(!["critical_delay", "nth_hit_delay"].includes(node.mechanic.kind));
    }
    assert.equal(path.nodes[13].id, old.nodes[13].id);
    assert.equal(path.nodes[13].mechanic.id, old.nodes[13].mechanic.id);
  }
});

for (const { path, branch, cls } of paths) {
  test(path.name + " triggers each of its five skills in both log modes", () => {
    for (const { name, mechanic } of changed(path)) {
      const input = fixture(mechanic);
      const result = play(input);
      if (mechanic.kind === "armor_pierce") {
        input.hero.mechanics = [];
        input.hero.mechanicSources = [];
        assert(result.counters.damageBasic100 > play(input).counters.damageBasic100, name);
      } else {
        assert(result.counters.procs[mechanic.id] > 0, name);
      }
      const enemyAttacks = result.events.filter(e => e.type === "attack" && e.src.startsWith("e"));
      assert(enemyAttacks.length && enemyAttacks.every(e => e.t % 1000 === 0), name);
    }
  });

  test(path.name + " retains a saved build, rejects extra points and exposes one finisher through all forks", () => {
    const p = playerFor(core, first, cls, 4012, { level: 40, rank: 20, rarity: "legendary", branch });
    const live = { contentTimeMs: 0 };
    const send = command => core.applyCommand(p, study, command, live);
    const spend = talentIds => send({ type: "setTalents", classId: cls, talentIds });
    const original = core.currentBuild(p);
    const stats = original.talentIds.filter(id => id.includes("_stat_"));
    assert.equal(stats.length, 40);
    assert(core.applyCommand(p, first, { type: "loadout", action: "save", slot: 1, name: "Original" }, live).ok);
    p.contentVersion = study.snapshot.contentVersion;
    assert(!spend([...original.talentIds, path.hunt[0].id]).ok);
    p.character.huntTalentClasses = [cls];
    assert(!spend([...original.talentIds, ...path.hunt.map(n => n.id)]).ok);
    assert(!spend([...original.talentIds, path.nodes[3].alternative.id]).ok);
    for (let mask = 0; mask < 8; mask++) for (const hunt of path.hunt) {
      const bits = { 3: 1, 7: 2, 11: 4 };
      const ids = path.nodes.map((node, i) => mask & (bits[i] ?? 0) ? node.alternative.id : node.id);
      const result = spend([...stats, ...ids, hunt.id]);
      assert(result.ok && !result.queued, result.error);
      const practice = core.prepareSparringFight(p, study, { zoneId: "ashen_mountains", stageIndex: 19 });
      const releases = practice.events.filter(e => e.type === "status_end" && e.reason === "release");
      assert(releases.length > 0 && releases.every(e => e.status === path.nodes[13].mechanic.id));
      assert(releases.length <= Math.floor(practice.summary.counters.heroHits / 6));
      assert.equal(practice.summary.counters.procs[path.nodes[13].mechanic.id], releases.length);
      assert.deepEqual(core.replayFight(study, practice.record).events, practice.events);
    }
    assert(send({ type: "setTalents", classId: cls, talentIds: stats, resetPath: true }).ok);
    assert.deepEqual(core.currentBuild(p).talentIds, stats);
    const saved = core.parseSave(core.serializeSave(p, 0));
    assert(saved.ok, saved.reason);
    assert(core.applyCommand(saved.profile, study, { type: "loadout", action: "equip", slot: 1 }, live).ok);
    assert.deepEqual(core.currentBuild(saved.profile).talentIds, original.talentIds);
  });
}

test("the level 11 and 26 skills first apply at their own tier, with no free Hunt point", () => {
  for (const { path, cls } of paths) {
    for (const level of [10, 11, 25, 26, 39]) {
      const p = core.createProfile(study, { name: "Scout", activeClassId: cls,
        alternateClassId: cls === "monk" ? "mage" : "monk", masterSeed: 9, nowWallMs: 0 });
      Object.assign(p.character, { level, xp: study.levelTotals[level - 1] });
      const tiers = core.TALENT_TIER_LEVELS.filter(l => l <= level).length;
      const spend = talentIds => core.applyCommand(p, study,
        { type: "setTalents", classId: cls, talentIds }, { contentTimeMs: 0 });
      assert(spend(path.nodes.slice(0, tiers).map(n => n.id)).ok);
      const ids = core.currentBuild(p).talentIds;
      assert.equal(ids.includes(path.nodes[3].id), level >= 11);
      assert.equal(ids.includes(path.nodes[8].id), level >= 26);
      assert(!ids.includes(path.nodes[13].id));
      assert(!path.hunt.some(n => ids.includes(n.id)));
      assert(!spend([...ids, path.nodes[tiers].id]).ok);
      assert(!spend([...ids, path.hunt[0].id]).ok);
    }
  }
});

test("Gather arrows caps at three and per-foe recovery does not require the primary foe to survive", () => {
  const input = fixture(probe("Forked Bow", 3));
  input.config.maxFightMs = 4000;
  input.enemies[1].maxHp100 = 30000;
  for (let i = 4; i < 7; i++) input.enemies.push({ ...input.enemies[2], id: "e" + i, index: i });
  const result = play(input);
  assert.equal(result.counters.healing100, 3000);
});

test("Dash and Find cover both need a transfer, but only Find cover heals and observes its cooldown", () => {
  const dash = fixture(probe("Trailblazer", 3));
  const cover = fixture(probe("Trailblazer", 4));
  for (const input of [dash, cover]) {
    input.enemies[1].maxHp100 = 1;
    input.config.maxFightMs = 4000;
  }
  assert.equal(play(dash).counters.healing100, 0);
  assert.equal(play(dash).counters.procs[probe("Trailblazer", 3).id], 2);
  assert.equal(play(cover).counters.healing100, 20000);
  assert.equal(play(cover).counters.procs[probe("Trailblazer", 4).id], 1);
});

test("the revised volley caps at six 16% shots and the revised pulse caps at three 64% hits", () => {
  for (const [name, count, power] of [["Forked Bow", 6, 1600], ["Hollow Bell", 3, 6400]]) {
    const rule = paths.find(p => p.path.name === name).path.nodes.at(-1).mechanic;
    const input = fixture(rule);
    input.config.maxFightMs = 6000;
    for (const enemy of input.enemies) Object.assign(enemy, { armor: 0, maxHp100: 1000000 });
    input.hero.mechanics.unshift({ kind: "on_hit_dot", id: "mark", statusId: "poison", maxStacks: 1,
      chanceBp: 10000, tickMs: 1000, durationMs: 8000, potencyBp: 100 },
      { kind: "nth_attack_split", id: "fork", every: 2, targets: 2, potencyBp: 1000, damageType: "physical", appliesDots: 1 });
    input.hero.mechanicSources.unshift("class", "class");
    const result = play(input);
    const hits = result.events.filter(e => e.via === rule.id);
    assert.equal(result.counters.procs[rule.id], 1);
    assert.equal(hits.length, count);
    assert(hits.every(e => e.amt === power));
  }
});
