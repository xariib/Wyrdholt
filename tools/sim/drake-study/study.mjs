// node --import tsx tools/sim/drake-study/study.mjs [seeds per row]
import assert from "node:assert/strict";
import { constants, setPriority } from "node:os";
import { candidate, control, original, strengths, variants } from "./catalogs.mjs";

setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
const samples = Number(process.argv[2] ?? 64);
assert(Number.isSafeInteger(samples) && samples > 0);
const start = Date.UTC(2026, 11, 16, 19);
const classes = ["monk", "mage", "warrior", "ranger"];
const cases = [25, 24].flatMap(level => classes.flatMap(cls =>
  [0, 1, 2, 3].map(branch => ({ cls, branch, level }))));
for (const cls of classes) cases.push({ cls, branch: 0, level: 25, hp: 0 });
for (const hp of [1, 2, 3]) cases.push({ cls: "mage", branch: 0, level: 25, hp });
const zone = "ashen_mountains";
const name = ({ cls, branch, level, hp }) => [
  cls, control.talentTrees.get(cls).branches[branch].name,
  level + "/M" + original.masteryRank(control, cls, Math.ceil(control.levelTotals[level - 1] / 6) * 2),
  ...(hp === undefined ? [] : [hp + "H"]),
].join(" ");

// Use the original engine all the way to the final intermission. Only the Drake
// differs between catalogs. All earlier damage, drops and reservations are shared.
function approach({ cls, branch, level, hp = level - 14 }, seed) {
  const { createProfile, applyCommand, advanceAdventure, FightCache, TALENT_TIER_LEVELS, findInstance } = original;
  const p = createProfile(control, { name: "Scout", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage",
    masterSeed: seed, nowWallMs: start });
  p.character.level = level;
  p.character.xp = 6 * Math.ceil(control.levelTotals[level - 1] / 6);
  p.character.masteryXp[cls] = p.character.xp / 3;
  function send(command) {
    const result = applyCommand(p, control, command, { contentTimeMs: start + p.clock.simulatedMs });
    assert(result.ok, result.error);
  }
  const tree = control.talentTrees.get(cls);
  const branchNodes = tree.branches[branch].nodes.slice(0, TALENT_TIER_LEVELS.filter(l => l <= level).length);
  const stat = (key, n) => tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks.slice(0, n);
  const nodes = [...branchNodes, ...stat("attack", 14), ...stat("hp", hp)];
  send({ type: "setTalents", classId: cls, talentIds: nodes.map(node => node.id) });
  const cache = new FightCache(), equip = [];
  assert(control.snapshot.config.restMs > 1000 && control.snapshot.config.completionRestMs > 1000);
  for (const zoneId of ["greenfields", "darkwood", zone]) {
    send({ type: "startPush", zoneId });
    let end;
    const onEvent = event => {
      if (event.type === "runEnded") end = event.result;
      if (event.type === "fightSettled") for (const id of event.itemIds) {
        const item = findInstance(p, id);
        if (item.provenance.source === "milestone") equip.push(item);
      }
    };
    while (!end) {
      const run = p.adventure.run;
      assert(p.clock.simulatedMs < 3600000 && p.adventure.activity === "push");
      if (zoneId === zone && run.stageIndex === 19 && !p.uniqueEncounters?.active) {
        assert.equal(run.phase, "rest");
        advanceAdventure(p, control, run.restMs - run.elapsedMs, { offline: false, contentTimeMs: start + p.clock.simulatedMs });
        assert.equal(run.phase, "fight");
        assert.equal(run.elapsedMs, 0);
        assert.equal(p.character.level, level);
        return p;
      }
      advanceAdventure(p, control, 1000, { offline: false, contentTimeMs: start + p.clock.simulatedMs, cache, onEvent });
      for (const item of equip) send({ type: "equip", slot: control.item(item.baseId).slot, instanceId: item.id });
      equip.length = 0;
    }
    if (end.kind !== "cleared") return null;
  }
  throw Error("Missing Drake checkpoint");
}

function finish(input, core, catalog, verify) {
  const p = core.cloneProfile(input);
  p.contentVersion = catalog.snapshot.contentVersion;
  const now = start + p.clock.simulatedMs;
  const { record, events, summary } = core.prepareFight(p, catalog, p.adventure.run, { contentTimeMs: now, recordEvents: true });
  const tells = events.filter(e => e.type === "status" && e.status === "drake_eruption");
  const ends = events.filter(e => e.type === "status_end" && e.status === "drake_eruption");
  const strikes = events.filter(e => e.via === "drake_eruption");
  const cue = tells[0], hit = strikes[0];
  assert(tells.length <= 1 && ends.length === tells.length && strikes.length <= 1);
  if (core === original) assert(!cue);
  if (hit) {
    assert.equal(hit.t, cue.t + 2000);
    assert.equal(hit.t, cue.until);
    assert.equal(ends[0].reason, "eruption");
  }
  const win = summary.outcome === "victory";
  const gear = record.itemInstances.map(item => item.baseId).sort();
  const cls = record.build.classId;
  assert.deepEqual(gear, [5, 10, 15].map(stage => core.milestoneGear(catalog, 3, stage, cls).id).sort());
  const live = { offline: false, contentTimeMs: now };
  let restored, split;
  if (verify && cue && hit) {
    assert.deepEqual(core.replayFight(catalog, record).events, events);
    const copy = core.cloneProfile(p);
    split = cue.t + 1000;
    core.advanceAdventure(copy, catalog, split, live);
    restored = core.parseSave(core.serializeSave(copy, now + split));
    assert(restored.ok, restored.reason);
    assert.deepEqual(core.prepareFight(restored.profile, catalog, restored.profile.adventure.run,
      { contentTimeMs: now, recordEvents: true }).events, events);
  }
  const prior = { ...p.adventure.run.totals };
  let end;
  core.advanceAdventure(p, catalog, summary.durationMs, { ...live, onEvent(e) { if (e.type === "runEnded") end = e.result; } });
  assert.equal(end.stage, 20);
  assert.equal(win, end.kind === "cleared");
  assert.equal(win, !!p.adventure.zones.wisp_fen.unlocked);
  assert.equal(win, p.adventure.zones[zone].cleared);
  assert.equal(p.adventure.zones[zone].completions, Number(win));
  if (!win) assert.deepEqual(end.totals, prior);
  if (restored) {
    const offline = restored.profile;
    const report = core.simulateOffline(offline, catalog, summary.durationMs - split, now + split);
    assert.equal(report.fights, 1);
    assert.equal(report.victories, Number(win));
    const persisted = state => core.parseSave(core.serializeSave(state, now + summary.durationMs)).profile;
    const a = persisted(p), b = persisted(offline);
    for (const key of ["character", "inventory", "gold"]) assert.deepEqual(b[key], a[key]);
    assert.deepEqual(b.adventure.zones, a.adventure.zones);
    assert.deepEqual(b.adventure.lastResult, a.adventure.lastResult);
    assert.equal(b.adventure.run.mode, "farm");
    assert.equal(b.adventure.run.zoneId, win ? zone : "darkwood");
  }
  return {
    win, inputs: { seed: record.seed, build: record.build, hp: record.startHp100, gear, rules: record.activeRuleIds },
    rewards: { ...end.totals, drops: p.inventory.instances.map(copy => copy.baseId) },
    bossMs: summary.durationMs, pushMs: end.runElapsedMs, hp: summary.hero.hp100,
    taken: summary.counters.damageTaken100, warning: cue?.t, reason: ends[0]?.reason,
    power: hit?.amt, impact: hit?.eff, ward: hit?.abs ?? 0, lethal: hit?.hp === 0, reload: !!restored,
  };
}

function sample(def, seed) {
  const input = approach(def, seed);
  if (!input) return null;
  const base = finish(input, original, control, false);
  const tests = variants.map(catalog => finish(input, candidate, catalog, seed === 1));
  for (const trial of tests) {
    assert.deepEqual(trial.inputs, base.inputs);
    assert.equal(trial.pushMs - trial.bossMs, base.pushMs - base.bossMs);
    if (trial.win === base.win) assert.deepEqual(trial.rewards, base.rewards);
  }
  return { base, tests };
}

const median = (rows, get, scale = 1) => {
  const values = rows.map(get).filter(Number.isFinite).sort((a, b) => a - b);
  if (!values.length) return "–";
  const n = values.length - 1;
  return ((values[Math.floor(n / 2)] + values[Math.ceil(n / 2)]) / (2 * scale)).toFixed(2);
};
const count = (rows, test) => rows.filter(test).length;
const print = cells => console.log("| " + cells.join(" | ") + " |");
const rows = [];
for (const def of cases) {
  const pairs = Array.from({ length: samples }, (_, i) => sample(def, i + 1)).filter(Boolean);
  rows.push({ label: name(def), pairs });
}
console.log("Seeds 1–" + samples, "strike strengths 0/" + strengths.map(n => n / 100).join("/") + "%");
print(["Build", "Reached", "Wins", "Lost/gained (full)", "Fired/stopped", "Ward hits", "Hit HP", "Lethal", "Start HP", "HP left A/B", "Boss s", "Push s"]);
for (const { label, pairs } of rows) {
  const versions = [pairs.map(p => p.base), ...strengths.map((_, i) => pairs.map(p => p.tests[i]))];
  const full = versions.at(-1), shared = pairs.filter(p => p.base.win && p.tests.at(-1).win);
  const paired = (key, d) => [p => p.base, p => p.tests.at(-1)].map(f => median(shared, p => f(p)[key], d)).join("/");
  print([label, pairs.length, versions.map(r => count(r, x => x.win)).join("/"),
    count(pairs, p => p.base.win && !p.tests.at(-1).win) + "/" + count(pairs, p => !p.base.win && p.tests.at(-1).win),
    count(full, f => f.reason === "eruption") + "/" + count(full, f => f.reason === "boss_down"),
    count(full, f => f.ward > 0), median(full, f => f.impact, 100), count(full, f => f.lethal),
    median(full, f => f.inputs.hp, 100), paired("hp", 100), paired("bossMs", 1000), paired("pushMs", 1000)]);
}
const all = rows.flatMap(row => row.pairs);
for (const [i, strength] of strengths.entries()) {
  const tests = all.map(pair => pair.tests[i]);
  console.log(strength, "bp", { reached: tests.length, fired: count(tests, r => r.reason === "eruption"),
    lost: count(all, p => p.base.win && !p.tests[i].win), gained: count(all, p => !p.base.win && p.tests[i].win),
    stopped: count(tests, r => r.reason === "boss_down"), reloads: count(tests, r => r.reload) });
  print(["Build", "Fired", "Lethal", "HP lost", "Ward hits", "Reaching 0 HP damage", "Shared wins", "HP remaining A/B",
    "Boss s A/B", "Mean change XP/Gold/Mastery/drops"]);
  for (const { label, pairs } of rows) {
    const shared = pairs.filter(p => p.base.win && p.tests[i].win), trials = pairs.map(p => p.tests[i]);
    const paired = (key, d) => [p => p.base, p => p.tests[i]].map(f => median(shared, p => f(p)[key], d)).join("/");
    const rewards = ["xp", "gold", "mastery", "items"].map(key =>
      (pairs.reduce((total, p) => total + p.tests[i].rewards[key] - p.base.rewards[key], 0) / pairs.length).toFixed(2));
    print([label, count(trials, t => t.reason === "eruption"), count(trials, t => t.lethal), median(trials, t => t.impact, 100),
      count(trials, t => t.ward > 0), count(trials, t => t.impact === 0), shared.length, paired("hp", 100), paired("bossMs", 1000),
      rewards.join("/")]);
  }
}
for (const win of [true, false]) {
  const group = all.flatMap(pair => [pair.base, ...pair.tests]).filter(x => x.win === win);
  if (!group.length) continue;
  const unique = key => [...new Set(group.map(x => x.rewards[key]))];
  console.log(win ? "Clear" : "Defeat", Object.fromEntries(["xp", "gold", "mastery", "items"].map(k => [k, unique(k)])));
}
