// node --import tsx tools/sim/matron-study/study.mjs [seeds per row]
import assert from "node:assert/strict";
import { candidate, control, original, variants } from "./catalogs.mjs";
const start = Date.UTC(2026, 11, 16, 19);
const seeds = Number(process.argv[2] ?? 64);
assert(Number.isSafeInteger(seeds) && seeds > 0);
const cases = ["monk", "mage", "warrior", "ranger"].flatMap(cls => [
  { cls, level: 17 }, ...[0, 1, 2].map(branch => ({ cls, level: 18, branch })),
  ...[8, 11, 14].map(attack => ({ cls, level: 16, attack })),
]);

// For one winning run per class, compare foreground settlement with a reload
// during the shield or interruptible cast. Replay the pinned build in both.
function checkResume(player, content) {
  const { advanceAdventure, parseSave, prepareFight, serializeSave, simulateOffline } = candidate;
  const p = structuredClone(player);
  const clock = () => start + p.clock.simulatedMs;
  const playback = { recordEvents: true, contentTimeMs: clock() };
  const fight = prepareFight(p, content, p.adventure.run, playback);
  const cue = fight.events.find(e => e.type === "status" && e.status === "matron_weave");
  const cut = cue ? cue.t + 100 : 6100;
  advanceAdventure(p, content, cut - p.adventure.run.elapsedMs, { offline: false, contentTimeMs: clock() });
  const now = clock();
  const restored = parseSave(serializeSave(p, now));
  assert(restored.ok, restored.reason);
  const offline = restored.profile;
  assert.deepEqual(prepareFight(offline, content, offline.adventure.run, playback).events, fight.events);
  const remaining = fight.summary.durationMs - cut;
  advanceAdventure(p, content, remaining, { offline: false, contentTimeMs: now });
  const report = simulateOffline(offline, content, remaining, now);
  assert.equal(report.victories, 1);
  assert.equal(report.fights, 1);
  // The save codec removes transient drop provenance from existing inventory.
  const persisted = state => parseSave(serializeSave(state, now + remaining)).profile;
  const a = persisted(p), b = persisted(offline);
  for (const key of ["character", "inventory", "gold", "adventure"]) assert.deepEqual(b[key], a[key]);
}

function run(core, content, masterSeed, { cls, level, branch = 0, attack = 14 }) {
  const { createProfile, applyCommand, findInstance, advanceAdventure, FightCache, executeRecord, masteryRank, TALENT_TIER_LEVELS } = core;
  const player = createProfile(content, {
    name: "Scout", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage", masterSeed, nowWallMs: start,
  });
  // Reachable XP balances on Greenfields Trail (6 XP + 2 Mastery), no outside drops.
  player.character.level = level;
  player.character.xp = 6 * Math.ceil(content.levelTotals[level - 1] / 6);
  player.character.masteryXp[cls] = player.character.xp / 3;
  const send = command => {
    const result = applyCommand(player, content, command, { contentTimeMs: start + player.clock.simulatedMs });
    assert(result.ok, result.error);
  };
  const tree = content.talentTrees.get(cls);
  const nodes = tree.branches[branch].nodes.slice(0, TALENT_TIER_LEVELS.filter(l => l <= level).length);
  const ranks = (key, n) => tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks.slice(0, n);
  const talentIds = [...nodes, ...ranks("attack", attack), ...ranks("hp", level - attack)].map(node => node.id);
  send({ type: "setTalents", classId: cls, talentIds });
  const cache = new FightCache(), gear = new Map();
  let check = core === candidate && masterSeed === 1 && level === 18 && branch === 0;
  function push(zoneId) {
    send({ type: "startPush", zoneId });
    let end;
    const use = [], victories = [];
    function onEvent(e) {
      if (e.type === "fightSettled") {
        if (e.outcome === "victory") victories.push(e.stageIndex);
        for (const id of e.itemIds) {
          const copy = findInstance(player, id);
          if (copy.provenance.source === "milestone") use.push(copy);
        }
      }
      if (e.type === "runEnded") end = e;
    }
    assert(content.snapshot.config.restMs > 1000 && content.snapshot.config.completionRestMs > 1000);
    while (!end) {
      assert(player.clock.simulatedMs < 3600000 && player.adventure.activity === "push");
      const run = player.adventure.run;
      if (check && zoneId === "darkwood" && run.stageIndex === 19 && run.phase === "fight") {
        checkResume(player, content);
        check = false;
      }
      advanceAdventure(player, content, 1000, { offline: false, contentTimeMs: start + player.clock.simulatedMs, cache, onEvent });
      for (const copy of use) {
        const slot = content.item(copy.baseId).slot;
        gear.set(slot, copy.baseId);
        send({ type: "equip", slot, instanceId: copy.id });
      }
      use.length = 0;
    }
    assert.equal(victories.length, end.result.kind === "cleared" ? 20 : end.result.stage - 1);
    return end;
  }
  assert.equal(push("greenfields").result.kind, "cleared");
  assert(player.adventure.zones.darkwood.unlocked);
  const { record, result } = push("darkwood");
  assert(!check);
  assert.equal(record.build.characterLevel, level);
  assert.equal(result.stage, 20);
  assert.deepEqual(record.itemInstances.map(i => i.baseId).sort(), [...gear.values()].sort());
  const { events, summary } = executeRecord(content, record, { recordEvents: true });
  assert(result.runElapsedMs >= summary.durationMs);
  const win = result.kind === "cleared", p = player.adventure.zones.darkwood;
  assert.equal(win, summary.outcome === "victory");
  assert.equal(win, !!player.adventure.zones.ashen_mountains.unlocked);
  assert.equal(win, p.cleared);
  assert.equal(p.completions, +win);
  assert.equal(p.bestStage, 20);
  assert.equal(p.milestone, 15);
  assert.equal(win, !!result.firstClear);
  if (win) assert.equal(player.adventure.run.zoneId, "darkwood");
  const hp100 = summary.hero.hp100;
  const deaths = summary.enemies.map(enemy => events.find(e => e.type === "death" && e.actor === enemy.id)?.t ?? Infinity);
  const ward = events.find(e => e.type === "ward" && e.via === "matron_cocoon");
  const tell = events.find(e => e.type === "status" && e.status === "matron_weave");
  const end = events.find(e => e.type === "status_end" && e.status === "matron_weave");
  const prevention = end?.reason === "brood_down";
  if (prevention) assert.equal(Math.max(deaths[1], deaths[2]), end.t);
  if (ward) {
    assert.equal(ward.amt, Math.floor(summary.enemies[0].maxHp100 / 25));
    if (content === variants[1]) {
      assert.equal(end.reason, "woven");
      assert.equal(ward.t, tell.t + 2000);
    } else assert.equal(ward.t, 6000);
  }
  assert.equal(events.filter(e => e.type === "status" && e.status === "matron_weave").length, tell ? 1 : 0);
  assert.equal(events.filter(e => e.type === "status_end" && e.status === "matron_weave").length, end ? 1 : 0);
  const dropped = events.find(e => e.type === "status_end" && e.status === "matron_cocoon");
  const lost = events.find(e => e.type === "ward" && e.via === "matron_cocoon" && e.amt < 0);
  const absorbed = events.filter(e => e.tgt === "e0" && e.abs > 0).reduce((s, e) => s + e.abs, 0);
  assert(absorbed <= (ward?.amt ?? 0));
  if (win) assert.equal(absorbed - (lost?.amt ?? 0), ward?.amt ?? 0);
  return {
    label: [cls, level + "/M" + masteryRank(content, cls, record.build.masteryXp), tree.branches[branch].name, attack + "A"].join(" "),
    inputs: { stage: result.stage, seed: record.seed, build: record.build, hp: record.startHp100, gear: [...gear.values()], rules: record.activeRuleIds },
    rewards: { ...result.totals, received: player.inventory.instances.map(copy => copy.baseId) },
    win, elapsed: result.runElapsedMs, bossMs: summary.durationMs, taken100: summary.counters.damageTaken100,
    dealt100: summary.counters.damageDealt100, hp100, ward100: ward?.amt ?? 0,
    hatch: summary.counters.procs.matron_hatch ?? 0, shield: summary.counters.procs.matron_cocoon ?? 0,
    dropped: dropped?.reason === "brood_down", broken: dropped?.reason === "broken", shieldMs: dropped ? dropped.t - ward.t : null,
    preventedBefore: prevention && !tell, preventedDuring: prevention && !!tell,
    tellAt: tell?.t, weaveEnd: end?.t, droppedAt: dropped?.t, deaths,
  };
}
const med = (pairs, select, d = 1) => {
  const v = pairs.map(select).filter(x => x != null && isFinite(x)).sort((a, b) => a - b);
  return v.length ? Number(((v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / (2 * d)).toFixed(2)) : "-";
};

// Keep the control identical for the two comparisons. Compare matched victories
// for timings, all outcomes for HP and rewards.
function sample(def, seed) {
  const base = run(original, control, seed, def);
  assert.equal(base.hatch, 0);
  const alternatives = variants.map(content => run(candidate, content, seed, def));
  for (const next of alternatives) {
    assert.deepEqual(base.inputs, next.inputs);
    assert.equal(base.elapsed - base.bossMs, next.elapsed - next.bossMs);
    assert.equal(next.hatch, 1);
    assert(next.shield <= 1);
    if (base.win === next.win) assert.deepEqual(base.rewards, next.rewards);
    if (base.win && next.win) assert.equal(base.dealt100, next.dealt100);
  }
  return [base, ...alternatives];
}

const print = cells => console.log("| " + cells.join(" | ") + " |");
const rows = cases.map(def => Array.from({ length: seeds }, (_, i) => sample(def, i + 1)));
console.log("Seeds 1–" + seeds, "compared with", control.snapshot.contentVersion);
for (const [index, catalog] of variants.entries()) {
  console.log(catalog.snapshot.contentVersion);
  print(["Build", "Clears", "Lost/gained", "Boss s", "Paired Δ s", "Push s", "HP taken", "HP left",
    "Prevent before/during", "Shield granted/dropped/broken", "Median shield ms", "Mean Δ XP/gold/mastery/items"]);
  for (const row of rows) {
    const pairs = row.map(r => [r[0], r[index + 1]]);
    const wins = pairs.filter(([a, b]) => a.win && b.win);
    const count = test => pairs.filter(([a, b]) => test(a, b)).length;
    const both = (group, key, scale) => [0, 1].map(i => med(group, p => p[i][key], scale)).join("/");
    const n = key => count((_, b) => b[key]);
    const mean = key => (pairs.reduce((s, [a, b]) => s + b.rewards[key] - a.rewards[key], 0) / seeds).toFixed(2);
    print([row[0][0].label, count(a => a.win) + "/" + n("win"),
      count((a, b) => a.win && !b.win) + "/" + count((a, b) => !a.win && b.win),
      both(wins, "bossMs", 1000), med(wins, ([a, b]) => b.bossMs - a.bossMs, 1000), both(wins, "elapsed", 1000),
      both(pairs, "taken100", 100), both(pairs, "hp100", 100),
      n("preventedBefore") + "/" + n("preventedDuring"), ["shield", "dropped", "broken"].map(n).join("/"),
      med(pairs, p => p[1].shieldMs), ["xp", "gold", "mastery", "items"].map(mean).join("/")]);
  }
}
const all = rows.flat(2);
for (const win of [true, false]) {
  const group = all.filter(x => x.win === win);
  if (!group.length) continue;
  const { xp, gold, mastery } = group[0].rewards;
  for (const { rewards: r } of group) assert.deepEqual([r.xp, r.gold, r.mastery], [xp, gold, mastery]);
  const items = group.map(x => x.rewards.items);
  console.log(win ? "Clear" : "Defeat", { xp, gold, mastery, minDrops: Math.min(...items), maxDrops: Math.max(...items) });
}
print(["Variant B, seed 1", "Deaths ms (Matron, first and second Brood)", "Tell", "Weave end", "Shield HP", "Shield end"]);
for (const row of rows) {
  const b = row[0][2];
  if (b.inputs.build.characterLevel === 18) print([b.label, b.deaths.join("/"), b.tellAt, b.weaveEnd, b.ward100 / 100, b.droppedAt]);
}
