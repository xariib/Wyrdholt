// node --import tsx tools/sim/king-study/study.mjs [ladders per row]
import assert from "node:assert/strict";
import { original, control, candidate, study } from "./catalogs.mjs";
import { classes, veteran, playerFor, fightFor, settle } from "./fixture.mjs";

const seeds = Number(process.argv[2] ?? 64);
assert(Number.isSafeInteger(seeds) && seeds > 0);
const builds = [
  { level: 25, rank: 18, rarity: "epic" },
  { level: 26, rank: 18, rarity: "epic" },
  { level: 29, rank: 20, rarity: "epic" },
  { level: 30, rank: 20, rarity: "epic" },
  { level: 28, rank: 20, rarity: "legendary" },
  { level: 29, rank: 20, rarity: "legendary" },
  veteran,
];
const median = values => {
  const v = values.filter(x => x !== undefined).sort((a, b) => a - b);
  return v.length ? (v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2 : null;
};
const fmt = (values, divisor = 1000) => {
  const m = median(values);
  return m === null ? "–" : (m / divisor).toFixed(2);
};

function ladder(core, catalog, cls, seed, build) {
  const p = playerFor(core, catalog, cls, seed, build);
  const fights = [];
  for (let tier = 1; tier <= 5; tier++) {
    const fight = fightFor(core, catalog, p, tier);
    const { record, events, summary, setup } = fight;
    const enemy = setup.enemies[0];
    assert.equal(!!enemy.kingForms, catalog === study);
    const form = id => events.find(e => e.type === "status" && e.status === id)?.t;
    const haste = form("king_haste"), exposed = form("king_exposed");
    const win = summary.outcome === "victory";
    if (catalog === study && win) assert(haste <= exposed && exposed <= summary.durationMs);
    const { signatureId } = settle(core, catalog, p, fight);
    assert.equal(p.ashenKing.active, null);
    assert.equal(p.ashenKing.attemptCount, tier);
    assert.equal(p.adventure.run.mode, "farm");
    assert.equal(p.adventure.run.zoneId, "ashen_mountains");
    fights.push({
      inputs: { seed: record.seed, build: record.build, hp: enemy.maxHp100, damage: enemy.hitDamage100 },
      duration: summary.durationMs, haste, exposed, win, timeout: summary.outcome === "timeout",
      attacks: summary.counters.enemyAttacks, hp100: summary.hero.hp100, taken100: summary.counters.damageTaken100,
      rewards: { signatureId, discoveries: structuredClone(p.discoveries), gold: p.gold,
        xp: p.character.xp, mastery: p.character.masteryXp[cls], items: p.inventory.instances.map(i => i.baseId) },
    });
    // Never force an unearned tier, even if the other ruleset has progressed.
    if (!win) break;
  }
  return fights;
}

function measure(cls, build) {
  const label = [cls, "L" + build.level, "M" + build.rank, build.rarity].join(" ");
  const pairs = Array.from({ length: seeds }, (_, i) => [
    ladder(original, control, cls, i + 1, build), ladder(candidate, study, cls, i + 1, build),
  ]);
  const tiers = [];
  for (let i = 0; i < 5; i++) {
    const wins = [0, 1].map(s => pairs.filter(p => p[s][i]?.win).length);
    const timeouts = [0, 1].map(s => pairs.filter(p => p[s][i]?.timeout).length);
    const shared = pairs.map(([a, b]) => [a[i], b[i]]).filter(([a, b]) => a && b);
    let rewardChecks = 0;
    for (const [a, b] of shared) {
      assert.deepEqual(a.inputs, b.inputs);
      if (a.win === b.win) {
        assert.deepEqual(a.rewards, b.rewards);
        rewardChecks++;
      }
    }
    const both = shared.filter(([a, b]) => a.win && b.win);
    const metric = (key, divisor) => [0, 1].map(s => fmt(both.map(p => p[s][key]), divisor)).join("/");
    const times = ["haste", "exposed"].map(key => fmt(both.map(p => p[1][key]))).join("/");
    const common = {
      label, tier: i + 1, wins: wins.join("/"), timeouts: timeouts.join("/"), shared: shared.length, pairedWins: both.length,
      time: metric("duration"), delta: fmt(both.map(([a, b]) => b.duration - a.duration)), phases: times,
      attacks: metric("attacks", 1), taken: metric("taken100", 100), hp: metric("hp100", 100), rewardChecks,
      lost: shared.filter(([a, b]) => a.win && !b.win).length,
      gained: shared.filter(([a, b]) => !a.win && b.win).length,
    };
    tiers.push(common);
  }
  console.log([label, ...tiers.map(t => t.wins)].join(" | "));
  return tiers;
}

console.log("Seeds 1–" + seeds, control.snapshot.contentVersion, study.snapshot.contentVersion);
console.log("Build | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5");
const rows = builds.flatMap(build => classes.flatMap(cls => measure(cls, build)));
console.log(Object.keys(rows[0]).join(" | "));
for (const row of rows) if (row.shared) console.log(Object.values(row).join(" | "));
const sum = key => rows.reduce((n, row) => n + row[key], 0);
console.log("Shared attempts", sum("shared"), "equal outcomes and rewards", sum("rewardChecks"),
  "lost", sum("lost"), "gained", sum("gained"));
