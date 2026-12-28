// node --import tsx tools/sim/elder-root.mjs [seeds per row] [--variants]
// Matched, automatic 20-stage Push attempts. No granted equipment or saved profiles.
import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, FightCache, TALENT_TIER_LEVELS, advanceAdventure, applyCommand, createProfile,
  executeRecord, findInstance, masteryRank,
} from "@emberbound/game-core";

const { values, positionals } = parseArgs({ options: { variants: { type: "boolean" } }, allowPositionals: true });
assert(positionals.length <= 1);
const samples = Number(positionals[0] ?? 64);
assert(Number.isSafeInteger(samples) && samples > 0);
const catalog = new ContentIndex(CONTENT);
const before = catalog.forFightVersion("emberbound-content/0.26.0-specializations");
const after = catalog.forFightVersion("emberbound-content/0.27.0-elder-root");
assert(!before.rootHeal("greenfields", 19) && after.rootHeal("greenfields", 19)?.healBp === 100);
// Independent in-memory catalogs use the same validated encounter path.
const trials = values.variants ? [150, 200].map(healBp => new ContentIndex({
  ...after.snapshot, enemies: after.snapshot.enemies.map(enemy => enemy.id === "sproutling"
    ? { ...enemy, rootHeal: { ...enemy.rootHeal, healBp } } : enemy),
})) : [];
const start = Date.UTC(2026, 11, 16, 19);
const median = values => {
  const sorted = values.slice().sort((a, b) => a - b);
  return (sorted[Math.floor((values.length - 1) / 2)] + sorted[Math.floor(values.length / 2)]) / 2;
};
const classes = ["monk", "mage", "warrior", "ranger"];
// Lower-level limits and two Ranger Mastery ranks distinguish the path's
// Forked Shot from Split Arrow, which every Ranger learns at M5.
const cases = [
  ...classes.map(cls => [cls, 8, 5]),
  ...classes.map(cls => [cls, 7, 4]),
  ...classes.map(cls => [cls, 7, 5]),
  ["monk", 7, 4, 2], ["warrior", 7, 4, 2], ["ranger", 7, 4, 0, 2],
  ["ranger", 8, 4, 0], ["ranger", 8, 4, 1], ["ranger", 8, 5, 1],
];

function push(content, masterSeed, classId, level, rank, branch = 0, attack = level) {
  const player = createProfile(content, {
    name: "Scout", activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    masterSeed, nowWallMs: start,
  });
  const tree = content.talentTrees.get(classId);
  const nodes = tree.branches[branch].nodes.slice(0, TALENT_TIER_LEVELS.filter(l => l <= level).length);
  const ranks = (key, n) => tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks.slice(0, n);
  const talentIds = [...nodes, ...ranks("attack", attack), ...ranks("hp", level - attack)].map(node => node.id);
  // Match attainable balances from Trail (6 XP, 2 Mastery). Only XP and
  // Mastery carry into this study. Equipment must come from the Push.
  const mastery = content.masteryTotals(content.classDef(classId).masteryTrackId);
  player.character.level = level;
  player.character.xp = 6 * Math.ceil(Math.max(content.levelTotals[level - 1], 3 * mastery[rank - 1]) / 6);
  const totalMastery = player.character.xp / 3;
  const primaryMastery = level === 8 && rank === 4 ? 10_000 : totalMastery;
  player.character.masteryXp[classId] = primaryMastery;
  player.character.masteryXp[player.character.alternateClassId] = totalMastery - primaryMastery;
  const send = command => {
    const result = applyCommand(player, content, command, { contentTimeMs: start + player.clock.simulatedMs });
    assert(result.ok, result.error);
  };
  send({ type: "setTalents", classId, talentIds });
  send({ type: "startPush", zoneId: "greenfields" });
  const cache = new FightCache(), gear = [];
  let end, elapsed;
  const use = [];
  function onEvent(e) {
    if (e.type === "fightSettled") for (const id of e.itemIds) {
      const copy = findInstance(player, id);
      if (copy.provenance.source === "milestone") use.push(copy);
    }
    if (e.type === "runEnded") {
      end = e;
      elapsed = player.clock.simulatedMs;
    }
  }
  // Poll faster than the intermission so the next fight uses the milestone item.
  assert(content.snapshot.config.restMs > 1000 && content.snapshot.config.completionRestMs > 1000);
  while (!end) {
    assert(player.clock.simulatedMs < 3_600_000 && player.adventure.activity === "push");
    advanceAdventure(player, content, 1000, { offline: false, contentTimeMs: start + player.clock.simulatedMs, cache, onEvent });
    for (const copy of use) {
      gear.push(copy.baseId);
      send({ type: "equip", slot: content.item(copy.baseId).slot, instanceId: copy.id });
    }
    use.length = 0;
  }
  const { record, result } = end;
  assert.equal(result.stage, 20);
  assert.equal(record.build.characterLevel, level);
  assert.equal(masteryRank(content, classId, record.build.masteryXp), rank);
  assert.deepEqual(record.itemInstances.map(i => i.baseId).sort(), gear.slice().sort());
  assert.equal(gear.length, 3);
  const { events, summary } = executeRecord(content, record, { recordEvents: true });
  const win = result.kind === "cleared";
  assert.equal(win, summary.outcome === "victory");
  assert.equal(win, player.adventure.zones.darkwood.unlocked);
  const death = id => events.find(e => e.type === "death" && e.actor === id)?.t ?? Infinity;
  const pulses = events.filter(e => e.type === "heal" && e.via === "root_pulse");
  const bossFalls = death("e0"), supportFalls = death("e1");
  const heal100 = pulses.reduce((sum, e) => sum + e.eff, 0);
  return {
    inputs: { seed: record.seed, build: record.build, hp: record.startHp100, gear, rules: record.activeRuleIds },
    rewards: { ...result.totals, received: player.inventory.instances.map(copy => copy.baseId) },
    win, elapsed, bossMs: summary.durationMs, taken100: summary.counters.damageTaken100,
    dealt100: summary.counters.damageDealt100, hp100: summary.hero.hp100, heal100, pulses: pulses.length,
    supportFirst: supportFalls < bossFalls && supportFalls < 18000,
    bossFirst: bossFalls < supportFalls && bossFalls < 18000,
    supportFalls, bossFalls,
  };
}

function compare(row) {
  const [cls, level, rank, branch = 0, attack = level] = row;
  const label = [cls, level + "/M" + rank, after.talentTrees.get(cls).branches[branch].name, attack + "A"].join(" ");
  const pairs = Array.from({ length: samples }, (_, i) => {
    const a = push(before, i + 1, ...row), b = push(after, i + 1, ...row);
    const alternatives = trials.map(content => push(content, i + 1, ...row));
    assert.equal(a.pulses, 0);
    for (const candidate of [b, ...alternatives]) {
      assert.deepEqual(a.inputs, candidate.inputs);
      assert.equal(a.elapsed - a.bossMs, candidate.elapsed - candidate.bossMs);
      if (a.win === candidate.win) assert.deepEqual(a.rewards, candidate.rewards);
      if (a.win && candidate.win) assert.equal(candidate.dealt100 - a.dealt100, candidate.heal100);
    }
    return { a, b, alternatives };
  });
  return { label, pairs };
}

const rows = cases.map(compare);
const count = (rows, test) => rows.filter(test).length;
const med = (rows, get, divisor) => rows.length ? (median(rows.map(get)) / divisor).toFixed(2) : "—";
const means = (rows, get) => (rows.reduce((sum, pair) => sum + get(pair), 0) / rows.length).toFixed(2);
const print = cells => console.log("| " + cells.join(" | ") + " |");
console.log(before.snapshot.contentVersion, "→", after.snapshot.contentVersion, "seeds 1–" + samples);
print(["Build", "Wins A/B", "Lost/gained", "Boss seconds A/B", "Push seconds A/B", "HP taken A/B", "HP left A/B", "Heal B"]);
for (const { label, pairs } of rows) {
  const both = pairs.filter(({ a, b }) => a.win && b.win);
  const paired = (key, scale) => ["a", "b"].map(side => med(both, x => x[side][key], scale)).join("/");
  print([label, ["a", "b"].map(side => count(pairs, x => x[side].win)).join("/"),
    count(pairs, x => x.a.win && !x.b.win) + "/" + count(pairs, x => !x.a.win && x.b.win),
    paired("bossMs", 1000), paired("elapsed", 1000), paired("taken100", 100), paired("hp100", 100),
    med(both, x => x.b.heal100, 100)]);
}
print(["Build", "Support first <18s", "Boss first <18s", "0/1/2/3 pulses", "Support first s", "Boss first s", "Mean Δ XP/gold/mastery/items"]);
for (const { label, pairs } of rows) {
  const first = pairs.filter(x => x.b.supportFirst), focused = pairs.filter(x => x.b.bossFirst);
  print([label, first.length, focused.length, [0, 1, 2, 3].map(n => count(pairs, x => x.b.pulses === n)).join("/"),
    med(first, x => x.b.supportFalls, 1000), med(focused, x => x.b.bossFalls, 1000),
    ["xp", "gold", "mastery", "items"].map(key => means(pairs, x => x.b.rewards[key] - x.a.rewards[key])).join("/")]);
}
print(["Build", "Boss seconds A/B (all attempts)", "Median HP lost A/B (all attempts)", "Median heal B (all attempts)"]);
for (const { label, pairs } of rows) {
  const all = (key, scale) => ["a", "b"].map(side => med(pairs, x => x[side][key], scale)).join("/");
  print([label, all("bossMs", 1000), all("taken100", 100), med(pairs, x => x.b.heal100, 100)]);
}
for (const cls of classes) console.log(cls, rows.find(r => r.label.startsWith(cls)).pairs[0].a.inputs.gear);
for (const win of [true, false]) {
  const results = rows.flatMap(r => r.pairs).flatMap(({ a, b, alternatives }) => [a, b, ...alternatives]).filter(x => x.win === win);
  const { xp, gold, mastery } = results[0].rewards;
  for (const { rewards } of results) assert.deepEqual([rewards.xp, rewards.gold, rewards.mastery], [xp, gold, mastery]);
  const drops = results.map(r => r.rewards.items);
  console.log(win ? "Clear" : "Defeat", { xp, gold, mastery, minDrops: Math.min(...drops), maxDrops: Math.max(...drops) });
}
if (values.variants) {
  print(["Build", "Wins at 0/1/1.5/2%", "Median paired Δ boss ms at 1/1.5/2% (shared wins)"]);
  for (const { label, pairs } of rows) {
    const versions = pairs.map(({ a, b, alternatives }) => [a, b, ...alternatives]);
    const wins = versions[0].map((_, i) => count(versions, runs => runs[i].win));
    const change = [1, 2, 3].map(i => med(versions.filter(runs => runs[0].win && runs[i].win),
      runs => runs[i].bossMs - runs[0].bossMs, 1));
    print([label, wins.join("/"), change.join("/")]);
  }
}
