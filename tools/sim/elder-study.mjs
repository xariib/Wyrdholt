// Node 24, offline. Run "node tools/sim/elder-study.mjs" or append --periods or --windows.
// Phase 0 design study only. No profile, game clock, player rewards or save writes.
import assert from "node:assert/strict";
import { Prng, deriveSeed } from "../../packages/game-core/src/math/prng.ts";

const seeds = 4096;
const days = [1, 7, 30, 90, 180, 365, 730, 1825];
const arms = [
  ["Worldtree's Blessing", 90], ["Treasure Rift", 60], ["Starfall", 100],
  ["Stormcaller", 18], ["Eclipse Blade", 45], ["Heart of the Inferno", 36],
  ["Heartwood Guardian", 50], ["Winter's Grasp", 40], ["Bloodreaver", 55], ["Spirit Pack", 48],
];
const unlock = [10, 30, 60, 100, 150, 225, 325, 450, 600, 800];
const tree = [15, 25, 35, 45, 55, 65];
const star = [5, 10, 15, 20, 25, 30, 40, 55];
const later = [240, 315, 405, 525, 675, 855];
const ascend = [100, 150, 225, 325, 450];
const event = [[50, 2], [150, 3], [300, 4], [500, 5], [750, 10]];
const crucible = [[5, 1], [10, 1], [15, 2], [20, 2], [25, 2]];
const sum = list => list.reduce((a, b) => a + b, 0);
const firstSync = sum(tree) + sum(star);
assert.equal(arms[0][1] - 5 * tree.length, arms[1][1]);
assert.equal(arms[2][1] - 5 * star.length, arms[1][1]);
assert.deepEqual([sum(tree), sum(star), firstSync], [240, 200, 440]);
assert.deepEqual(later.map(cost => cost / 3), [80, 105, 135, 175, 225, 285]);
assert.deepEqual([sum(unlock), firstSync + sum(later), arms.length * sum(ascend)], [2750, 3455, 12500]);

// Equal start phases, first attack after one full cooldown. No tick simulation.
function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}
function period(seconds) {
  const result = seconds.reduce((a, b) => a / gcd(a, b) * b, 1);
  assert(Number.isSafeInteger(result));
  assert(seconds.every(s => result % s === 0));
  // Every proper divisor misses at least one required prime power.
  for (const prime of [2, 3, 5, 7, 11, 17]) {
    if (result % prime === 0) assert(seconds.some(s => (result / prime) % s !== 0));
  }
  return result;
}
const periods = [];
for (let i = 0; i < arms.length; i++) {
  for (let j = i + 1; j < arms.length; j++) {
    periods.push([i, j]);
    for (let k = j + 1; k < arms.length; k++) periods.push([i, j, k]);
  }
}
assert.equal(periods.filter(ids => ids.length === 2).length, 45);
assert.equal(periods.filter(ids => ids.length === 3).length, 120);
periods.push(arms.map((_, i) => i));
assert.equal(new Set(periods.map(ids => ids.join(","))).size, 166);
const rows = periods.map(ids => ({
  arms: ids.map(i => arms[i][0]),
  seconds: period(ids.map(i => arms[i][1])),
}));
assert.equal(period(arms.slice(0, 2).map(([, seconds]) => seconds)), 180);
assert.equal(period(arms.slice(0, 3).map(([, seconds]) => seconds)), 900);
assert.equal(rows.at(-1).seconds, 39600);
assert.equal(period([arms[0][1] - 5, arms[1][1]]), 1020);
assert.equal(period([60, 60, 60]), 60);

// Measure an absolute, half-open time window in integer milliseconds. Each clock
// has a first real activation, a cooldown, and a duration. Moving the left edge
// preserves any effect still running at that edge, without inventing a cast at 0.
function measure(clocks, from, until) {
  const pending = clocks.map(({ first, cooldown, duration }) => {
    const skips = Math.max(0, Math.floor((from - first - duration) / cooldown) + 1);
    return first + skips * cooldown;
  });
  let simultaneous = 0, overlap = 0;
  while (true) {
    const start = Math.max(...pending);
    if (start >= until) return { simultaneous, overlap };
    if (start >= from && pending.every(t => t === start)) simultaneous++;
    const expiry = Math.min(...clocks.map((c, i) => pending[i] + c.duration));
    overlap += Math.max(0, Math.min(expiry, until) - Math.max(start, from));
    // Drop every expired window at the same instant, including a tie.
    for (let i = 0; i < clocks.length; i++) {
      if (pending[i] + clocks[i].duration === expiry) pending[i] += clocks[i].cooldown;
    }
  }
}

function windowStudy() {
  // The two economic durations are illustrative. Only Starfall's mark is specified.
  const durations = [12000, 10000, 6000];
  const timeMs = 8 * 3600000;
  function preview(cooldowns, delays = [0, 0, 0]) {
    const clocks = cooldowns.map((s, i) => ({
      first: s * 1000 + delays[i], cooldown: s * 1000, duration: durations[i],
    }));
    const total = measure(clocks, 0, timeMs);
    // Split inside active windows, at a cast and between two casts.
    const limits = [0, 60000, 63457, 900000, 900001, 1923377, timeMs];
    const parts = limits.slice(1).map((end, i) => measure(clocks, limits[i], end));
    assert.deepEqual(total, {
      simultaneous: sum(parts.map(p => p.simultaneous)), overlap: sum(parts.map(p => p.overlap)),
    });
    const aligned = clocks.every((a, i) => clocks.slice(i + 1).every(b =>
      (a.first - b.first) % gcd(a.cooldown, b.cooldown) === 0));
    return { clocks, canCoincide: aligned, ...total };
  }
  // Small independent millisecond oracle. Include touching endpoints, one-ms
  // windows, and duration equal to cooldown (no gap and no double credit).
  const rng = new Prng(deriveSeed(14, "study/elder/windows"));
  for (let n = 0; n < 1024; n++) {
    const from = rng.nextInt(300), until = from + 1 + rng.nextInt(250);
    const clocks = Array.from({ length: 2 + rng.nextInt(3) }, () => {
      const cooldown = 1 + rng.nextInt(37);
      return { cooldown, first: 1 + rng.nextInt(100), duration: 1 + rng.nextInt(cooldown) };
    });
    let simultaneous = 0, overlap = 0;
    for (let t = from; t < until; t++) {
      if (clocks.every(c => t >= c.first && (t - c.first) % c.cooldown === 0)) simultaneous++;
      if (clocks.every(c => t >= c.first && (t - c.first) % c.cooldown < c.duration)) overlap++;
    }
    assert.deepEqual(measure(clocks, from, until), { simultaneous, overlap });
  }
  const synced = preview([60,60,60]);
  const shifted = preview([60,60,60], [0,1000,2000]);
  const disjoint = preview([60,60,60], [0,12000,0]);
  assert.equal(synced.simultaneous, 479);
  assert.equal(synced.overlap, 479 * 6000);
  assert(!shifted.canCoincide && shifted.simultaneous === 0 && shifted.overlap === synced.overlap);
  assert(!disjoint.canCoincide && disjoint.overlap === 0);
  return { timeMs, initialPair: preview([90,60]), upgradedPair: preview([85,60]),
    initialTrio: preview([90,60,100]), synced, shifted, disjoint };
}

// Persist one offer per purchase index, even when saving for a long time.
// Prefer the first economy arm in draw order. Only appearance is guaranteed.
function purchaseCompletingTrio(seed) {
  const rng = new Prng(deriveSeed(seed, "study/elder/offers"));
  const pool = arms.map((_, i) => i);
  const unseen = new Set([0, 1, 2]);
  const bought = [];
  let trio;
  for (let index = 1; index <= arms.length; index++) {
    const offer = index === 5 ? [...unseen] : [];
    const candidates = pool.filter(id => !offer.includes(id));
    while (offer.length < 3 && candidates.length) {
      offer.push(candidates.splice(rng.nextInt(candidates.length), 1)[0]);
    }
    assert.equal(new Set(offer).size, Math.min(3, pool.length));
    assert(offer.every(id => pool.includes(id)));
    for (const id of offer) unseen.delete(id);
    if (index === 5) assert.equal(unseen.size, 0);
    const choice = offer.find(id => id < 3) ?? offer[0];
    bought.push(choice);
    pool.splice(pool.indexOf(choice), 1);
    if (!trio && [0, 1, 2].every(id => bought.includes(id))) trio = index;
  }
  assert.equal(new Set(bought).size, arms.length);
  assert(trio >= 3 && trio <= arms.length);
  return trio;
}

// New event and week on day 1. Spread points evenly, claim each tier once
// when crossed, and claim all qualifying Crucible milestones on day 7.
const reward = (tiers, n) => sum(tiers.map(([goal, sparks]) => n >= goal ? sparks : 0));
function calendar(points, stage) {
  const payout = Array.from({ length: 14 }, (_, day) =>
    reward(event, Math.floor(points * (day + 1) / 14)) - reward(event, Math.floor(points * day / 14))
    + ((day + 1) % 7 === 0 ? reward(crucible, stage) : 0));
  assert.equal(sum(payout), reward(event, points) + 2 * reward(crucible, stage));
  return payout;
}
assert.deepEqual([reward(event, 750), reward(crucible, 25)], [24, 8]);
assert.deepEqual([sum(calendar(750, 25)), sum(calendar(500, 15))], [40, 22]);

// All purchases have fixed prices. A cumulative threshold is equivalent to
// buying immediately with carry, with no lost change or partial upgrades.
const prices = unlock.map((_, i) => sum(unlock.slice(0, i + 1)));
function simulate(seed, trio, payouts, chestDays) {
  const rng = new Prng(deriveSeed(seed, "study/elder/chests"));
  const toTrio = prices[trio - 1];
  const toSync = toTrio + firstSync;
  const toAll = prices.at(-1) + firstSync;
  const daysTo = {};
  const snapshots = [];
  let sparks = 0;
  // The partial schedule can need more than five years to buy all ten + sync.
  // Continue milestones up to a finite bound using guaranteed income only.
  const horizon = Math.max(days.at(-1), payouts.length * Math.ceil(toAll / sum(payouts)));
  for (let d = 0; d < horizon; d++) {
    const day = d + 1;
    // Sample all calendar days so a missed chest cannot shift later rolls.
    const found = rng.rollBp(1000);
    sparks += payouts[d % 14] + (found && chestDays.includes(d % 7) ? 2 : 0);
    if (sparks >= prices[0]) daysTo.first ??= day;
    if (sparks >= toTrio) daysTo.trio ??= day;
    if (sparks >= toSync) daysTo.sync ??= day;
    if (sparks >= prices.at(-1)) daysTo.allFirst ??= day;
    if (sparks >= toAll) daysTo.both ??= day;
    if (day !== days[snapshots.length]) continue;
    const synced = sparks >= toSync;
    const owned = prices.filter((price, i) => sparks >= price + (i >= trio ? firstSync : 0)).length;
    const balance = sparks - (prices[owned - 1] ?? 0) - (synced ? firstSync : 0);
    assert(balance >= 0);
    assert.equal(owned >= trio, sparks >= toTrio);
    assert.equal(owned === 10 && synced, sparks >= toAll);
    snapshots.push({ sparks, owned, synced, balance });
  }
  assert.equal(snapshots.length, days.length);
  assert(daysTo.first <= daysTo.trio && daysTo.trio <= daysTo.sync);
  assert(daysTo.allFirst <= daysTo.both && daysTo.sync <= daysTo.both);
  daysTo.saving = daysTo.sync - daysTo.trio;
  return { daysTo, snapshots };
}
function percentiles(values) {
  values.sort((a, b) => a - b);
  return [10, 50, 90].map(p => values[Math.ceil(values.length * p / 100) - 1]);
}
function study(trios, points, stage, chestDays) {
  const payouts = calendar(points, stage);
  const players = trios.map((trio, i) => simulate(i + 1, trio, payouts, chestDays));
  const results = days.map((day, i) => {
    const views = players.map(p => p.snapshots[i]);
    return {
      day,
      sparks: percentiles(views.map(v => v.sparks)),
      owned: percentiles(views.map(v => v.owned)),
      balance: percentiles(views.map(v => v.balance)),
      synced: views.filter(v => v.synced).length,
    };
  });
  const milestones = Object.fromEntries(Object.keys(players[0].daysTo)
    .map(key => [key, percentiles(players.map(p => p.daysTo[key]))]));
  return { points, stage, chestDays, results, milestones };
}

if (process.argv.includes("--windows")) {
  console.log(JSON.stringify(windowStudy(), null, 2));
} else if (process.argv.includes("--periods")) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  const trios = Array.from({ length: seeds }, (_, i) => purchaseCompletingTrio(i + 1));
  const trioAtPurchase = Object.fromEntries(unlock.map((_, i) => [i + 1, trios.filter(n => n === i + 1).length]));
  const periodsByCount = [2, 3, 10].map(count => {
    const seconds = rows.filter(r => r.arms.length === count).map(r => r.seconds);
    return {
      count, groups: seconds.length, shortest: Math.min(...seconds), longest: Math.max(...seconds),
      within15minutes: seconds.filter(s => s <= 900).length,
    };
  });
  const active = study(trios, 750, 25, [0, 1, 2, 3, 4, 5, 6]);
  const partial = study(trios, 500, 15, [0, 2, 4, 6]);
  console.log(JSON.stringify({ seeds, trioAtPurchase, periodsByCount, active, partial }, null, 2));
}
