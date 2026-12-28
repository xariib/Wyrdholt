// node --import tsx tools/sim/king-study/tests.mjs
import assert from "node:assert/strict";
import { CONTENT, original, control, candidate as core, study } from "./catalogs.mjs";
import { classes, veteran, playerFor, fightFor, settle, clock, crown, fixture } from "./fixture.mjs";

const bossId = "ashen_king";
const { fight: template } = fixture();
const rule = { intervalBp: 8000, damageBp: 8000, exposedBp: 11000 };
assert.deepEqual(template.setup.enemies[0].kingForms, rule);
const wound = { kind: "on_hit_dot", id: "wound", statusId: "wound", chanceBp: 10000,
  maxStacks: 1, tickMs: 1000, durationMs: 10000, potencyBp: 10000 };

// 10 HP per second each, no variance, armor, stagger, or unsolicited procs.
function controlled(...mechanics) {
  return {
    hero: { ...template.hero, maxHp100: 100000, attack100: 1000, armor: 0, attackRateMilli: 1000, critBp: 0,
      mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: [{ ...template.setup.enemies[0], maxHp100: 9000, armor: 0, attackRateMilli: 1000, hitDamage100: 1000 }],
    seed: 33, effects: core.combineRuleEffects(study, []), startHp100: null,
    config: { ...study.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
      enemyStaggerMs: 0, maxFightMs: 20000 },
  };
}
let cases = 0;
function play(input) {
  const sink = new core.ArraySink(), summary = core.simulateFight(input, sink);
  const { events } = sink;
  assert.deepEqual(core.simulateFight(input, core.NULL_SINK), { ...summary, eventCount: 0 });
  assert.equal(summary.counters.damageDealt100, input.enemies[0].maxHp100 - summary.enemies[0].hp100);
  assert.equal(events.at(-1).type, "end");
  for (let i = 1; i < events.length; i++) assert(events[i].t >= events[i - 1].t);
  const marks = events.filter(e => e.status?.startsWith("king_"));
  const transitions = marks.filter(e => e.type === "status");
  const ends = marks.filter(e => e.type === "status_end");
  assert.deepEqual(transitions.map(e => e.status), ["king_haste", "king_exposed"].slice(0, transitions.length));
  assert.deepEqual(ends.map(e => e.status), transitions.map(e => e.status));
  for (const e of transitions) assert.equal(summary.counters.procs[e.status], 1);
  const strikes = events.filter(e => e.type === "hit" && e.src === "e0").map(e => [e.t, e.amt]);
  const damage = events.filter(e => (e.type === "hit" || e.type === "tick") && e.tgt === "e0");
  cases++;
  return { summary, events, transitions, ends, strikes, damage };
}

{
  const { summary, transitions, ends, strikes, damage } = play(controlled());
  assert.equal(summary.durationMs, 9000);
  assert.deepEqual(transitions.map(e => e.t), [3000, 6000]);
  assert.deepEqual(ends.map(e => [e.t, e.reason]), [[6000, "phase_change"], [9000, "boss_down"]]);
  assert.deepEqual(strikes, [[1000, 1000], [2000, 1000], [3000, 800], [3800, 800], [4600, 800],
    [5400, 800], [6250, 1000], [7250, 1000], [8250, 1000]]);
  assert.deepEqual(damage.map(e => e.amt), [1000, 1000, 1000, 1000, 1000, 1000, 1100, 1100, 1100]);
  assert.equal(damage.at(-1).eff, 800);
}
for (const hp of [8999, 9000, 9001]) {
  const input = controlled();
  input.enemies[0].maxHp100 = hp;
  const { transitions } = play(input);
  assert.deepEqual(transitions.map(e => e.t), hp === 9001 ? [4000, 7000] : [3000, 6000]);
}
for (const first of [999, 1000, 1001]) {
  const input = controlled();
  input.config.heroFirstAttackMs = first;
  input.hero.attack100 = 3000;
  const { strikes } = play(input);
  assert.deepEqual(strikes[0], [1000, first <= 1000 ? 800 : 1000]);
}
for (const amount of [6000, 7000, 9000, 15000]) {
  const input = controlled();
  input.hero.attack100 = amount;
  const { transitions, ends, strikes } = play(input);
  assert.deepEqual(transitions.map(e => e.t), [1000, 1000]);
  assert.deepEqual(ends.map(e => e.reason), ["phase_change", "boss_down"]);
  assert.deepEqual(strikes, amount >= 9000 ? [] : [[1000, 1000]]);
}
{
  const input = controlled(wound);
  const { damage, transitions } = play(input);
  assert.deepEqual(transitions.map(e => e.t), [2000, 4000]);
  assert.deepEqual(damage.filter(e => e.t >= 4000).map(e => [e.type, e.amt]),
    [["tick", 1000], ["hit", 1100], ["tick", 1100], ["hit", 1100]]);
  input.hero.attackRateMilli = 50;
  const dot = play(input);
  assert.deepEqual(dot.transitions.map(e => e.t), [3000, 6000]);
  assert.equal(dot.damage.find(e => e.t === 7000).amt, 1100);
}
{
  const input = controlled(wound, { kind: "stack_burst", id: "burst", statusId: "wound", minStacks: 1, potencyBp: 10000 });
  const { damage, transitions } = play(input);
  assert.deepEqual(transitions.map(e => e.t), [2000, 3000]);
  assert.equal(damage.find(e => e.t === 4000 && e.dmg === "pure").amt, 1100);
}
{
  const input = controlled();
  input.enemies[0].armor = 100;
  const { damage } = play(input);
  assert.deepEqual(damage.slice(11, 13).map(e => e.amt), [500, 550]);
}
{
  const input = controlled({ kind: "on_damaged_retaliate", id: "counter", chanceBp: 10000, cooldownMs: 0,
    potencyBp: 10000, damageType: "physical", appliesDots: 0 });
  input.config.heroFirstAttackMs = 19999;
  const { strikes, transitions } = play(input);
  assert.deepEqual(transitions.map(e => e.t), [3000, 5400]);
  assert.deepEqual(strikes.slice(2, 7), [[3000, 1000], [3800, 800], [4600, 800], [5400, 800], [6400, 1000]]);
}
for (const limit of [2999, 3000, 3001, 5999, 6000, 6001, 8999, 9000]) {
  const input = controlled();
  input.config.maxFightMs = limit;
  const { summary, transitions, ends } = play(input);
  assert.equal(summary.durationMs, limit);
  assert.equal(summary.outcome, limit < 9000 ? "timeout" : "victory");
  assert.equal(transitions.length, +(limit >= 3000) + +(limit >= 6000));
  if (ends.length) assert.equal(ends.at(-1).reason, limit < 9000 ? "timeout" : "boss_down");
}
for (const hp of [100, 2200, 5201]) {
  const input = controlled();
  input.startHp100 = hp;
  const { summary, ends } = play(input);
  assert.equal(summary.outcome, "defeat");
  if (hp > 100) assert.equal(ends.at(-1).reason, "defeat");
}
{
  const input = controlled();
  input.config.maxFightMs = study.snapshot.config.maxFightMs;
  assert.equal(input.config.maxFightMs, 120000);
  input.hero.attack100 = 1;
  input.enemies[0].hitDamage100 = 1;
  input.enemies[0].maxHp100 = 180;
  const { summary, ends } = play(input);
  assert.equal(summary.outcome, "timeout");
  assert.equal(summary.durationMs, 120000);
  assert.equal(ends.at(-1).status, "king_exposed");
  assert.equal(ends.at(-1).reason, "timeout");
}
console.log("Passed", cases, "controlled fights with and without event logging.");

const live = new core.ContentIndex(CONTENT);
for (const cls of classes) {
  const profile = playerFor(core, study, cls, 1, veteran);
  const prior = playerFor(original, control, cls, 1, veteran);
  const practice = target => {
    const saved = core.serializeSave(profile, clock(profile));
    const training = core.createTraining(profile, study, { target, trials: 1, builds: [{ kind: "current" }] });
    training.step();
    const { fight } = training.result().sides[0];
    assert.equal(fight.summary.counters.procs.king_exposed, 1);
    assert.deepEqual(core.replayFight(study, fight.record).events, fight.events);
    assert.equal(core.serializeSave(profile, clock(profile)), saved);
  };
  for (let tier = 1; tier <= 5; tier++) {
    practice({ bossId, tier });
    const fight = fightFor(core, study, profile, tier);
    const old = fightFor(original, control, prior, tier);
    assert.deepEqual(core.replayFight(live, old.record), original.replayFight(control, old.record));
    assert.equal(fight.record.rulesVersion, "experiment/king-forms");
    assert.throws(() => core.replayFight(study, { ...fight.record, rulesVersion: old.record.rulesVersion }), core.ReplayMismatchError);
    assert.deepEqual(core.replayFight(study, fight.record).events, fight.events);
    const cuts = fight.events.filter(e => e.type === "status" && e.status.startsWith("king_")).flatMap(e => [e.t - 1, e.t, e.t + 1]);
    assert.equal(cuts.length, 6);
    const entry = structuredClone(profile);
    assert.equal(settle(core, study, profile, fight).outcome, "victory");
    assert.equal(settle(original, control, prior, old).outcome, "victory");
    for (const cut of cuts) {
      const partial = structuredClone(entry);
      core.advanceGame(partial, study, cut, { offline: false, contentTimeMs: clock(partial) });
      const now = clock(partial);
      const parsed = core.parseSave(core.serializeSave(partial, now));
      assert(parsed.ok, parsed.reason);
      const offline = parsed.profile;
      assert.deepEqual(core.replayFight(study, offline.ashenKing.active.record).events, fight.events);
      const report = core.simulateOffline(offline, study, fight.summary.durationMs - cut, now);
      assert.equal(report.boss.result.outcome, "victory");
      assert.deepEqual(offline.ashenKing, profile.ashenKing);
      assert.equal(core.currentBuild(offline).artifactAttackBp, crown(tier));
      assert.equal(offline.adventure.run.mode, "farm");
      assert.equal(offline.gold, profile.gold);
      assert.deepEqual(offline.inventory.instances.map(i => i.baseId), profile.inventory.instances.map(i => i.baseId));
    }
  }
  for (const tier of [6, 7, 8]) {
    const target = { bossId, tier, attemptIndex: tier };
    const current = core.createBossFightRecord(profile, study, target);
    const old = original.createBossFightRecord(prior, control, target);
    assert.equal(current.rulesVersion, old.rulesVersion);
    const a = core.executeRecord(study, current, { recordEvents: true });
    const b = original.executeRecord(control, old, { recordEvents: true });
    assert.deepEqual(a.setup.enemies, b.setup.enemies);
    assert.deepEqual(a.events, b.events);
    assert.deepEqual(a.summary, b.summary);
  }
}
console.log("Passed practice, replay, 120 boundary reloads, Crown 1–5 and unchanged endless forms across four classes.");

// Foreground auto-push continues to the endless ladder. An offline finish
// settles just the active tier and returns to a safe Farm.
{
  const p = playerFor(core, study, "mage", 1, veteran);
  const fight = fightFor(core, study, p, 1, true);
  const offline = structuredClone(p);
  core.simulateOffline(offline, study, fight.summary.durationMs, clock(offline));
  assert.equal(offline.ashenKing.active, null);
  assert.equal(offline.ashenKing.highestClearedTier, 1);
  assert.equal(offline.adventure.run.mode, "farm");
  for (let tier = 1; tier <= 5; tier++) {
    const active = core.prepareBossFight(study, p.ashenKing.active, true);
    assert.equal(active.record.encounter.tier, tier);
    assert.equal(active.record.build.artifactAttackBp ?? 0, crown(tier - 1));
    assert.equal(settle(core, study, p, active).outcome, "victory");
  }
  assert.equal(p.ashenKing.active.record.encounter.tier, 6);
  const { record } = p.ashenKing.active;
  assert.equal(record.build.artifactAttackBp, 900);
  assert.equal(record.rulesVersion, core.RULES_VERSION);
  const priorGold = p.gold;
  const sixth = core.prepareBossFight(study, p.ashenKing.active, true);
  assert.equal(sixth.summary.outcome, "victory");
  core.advanceGame(p, study, sixth.summary.durationMs, { offline: false, contentTimeMs: clock(p) });
  assert.equal(p.gold - priorGold, 6 * study.soloBosses.get(bossId).endless.goldStep);
  assert.equal(core.currentBuild(p).artifactAttackBp, 900);
}
{
  const { profile, fight } = fixture("mage", 4, 1, { level: 25, rank: 18, rarity: "epic" });
  assert.equal(settle(core, study, profile, fight).outcome, "defeat");
  assert.equal(core.currentBuild(profile).artifactAttackBp, 600);
  const retry = fightFor(core, study, profile, 4);
  assert.notEqual(retry.record.seed, fight.record.seed);
  const interrupted = structuredClone(profile);
  interrupted.ashenKing.active.record.rulesVersion = "experiment/unknown";
  core.advanceGame(interrupted, study, 1, { offline: false, contentTimeMs: clock(interrupted) });
  assert.equal(interrupted.ashenKing.lastResult.outcome, "interrupted");
  assert.equal(interrupted.ashenKing.highestClearedTier, 3);
  assert.equal(core.currentBuild(interrupted).artifactAttackBp, 600);
}
console.log("Passed online and offline auto-push, endless gold, saved progress after defeat, retry and interruption.");
