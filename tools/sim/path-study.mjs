// Node 24, offline. Budget scenarios only, no player profiles or simulated combat.
import assert from "node:assert/strict";
import { Prng, deriveSeed } from "../../packages/game-core/src/math/prng.ts";

const seeds = 1024;
const days = [1, 7, 30, 90, 180, 365, 730, 1825];
const lastDay = days.at(-1);
const samples = keys => Object.fromEntries(keys.map(key => [key, new Uint16Array(seeds)]));
function report(series) {
  return Object.fromEntries(Object.entries(series).map(([key, data]) => {
    const sorted = data.slice().sort();
    return [key, [10, 50, 90].map(p => sorted[Math.ceil(seeds * p / 100) - 1])];
  }));
}

// Hypothetical gates, inclusive. Monday is day one. Slot one is free.
const pathDay = 1, vaultDay = 4;
const library = [25, 100, 250, 500].map((cost, i) => ({
  name: "slot" + (i + 2), cost, opens: [7, 14, 30, 60][i],
}));
const ranks = [10, 20, 35, 50, 75, 100, 140, 180, 230, 300];
const sum = list => list.reduce((a, b) => a + b, 0);
const pathfinder = { name: "pathfinder", cost: sum(ranks.slice(0, 5)), opens: 1 };
const otherBranches = { name: "shrine", cost: 5 * sum(ranks), opens: 1 };
// One map, compass, companion and relic. The map's separate Gold price is assumed covered.
const market = { name: "market", cost: 15 + 25 + 75 + 150, opens: 1 };
const plans = {
  libraryFirst: [...library, pathfinder, otherBranches, market],
  pathfinderFirst: [pathfinder, ...library, otherBranches, market],
  marketFirst: [market, ...library, pathfinder, otherBranches],
  shrineFirst: [pathfinder, otherBranches, ...library, market],
};
assert.deepEqual([pathfinder.cost, otherBranches.cost, sum(library.map(x => x.cost)), market.cost],
  [190, 5700, 875, 265]);
for (const plan of Object.values(plans)) assert.equal(sum(plan.map(x => x.cost)), 7030);

function waystones(weekdays) {
  const earned = samples(days);
  const schedules = Object.entries(plans).map(([name, plan]) => ({
    name, plan, bought: samples(plan.map(item => item.name)),
  }));
  for (let i = 0; i < seeds; i++) {
    const path = new Prng(deriveSeed(i + 1, "study/path/waystones"));
    const vault = new Prng(deriveSeed(i + 1, "study/vault/waystones"));
    const available = new Uint16Array(lastDay + 1);
    let payments = 0;
    for (let day = 1; day <= lastDay; day++) {
      // Draw once per activity per date, including skipped dates to keep scenarios paired.
      const pathDrop = 5 + path.nextInt(6), vaultDrop = 5 + vault.nextInt(6);
      available[day] = available[day - 1];
      if (!weekdays.includes((day - 1) % 7)) continue;
      if (day >= pathDay) { available[day] += pathDrop; payments++; }
      if (day >= vaultDay) { available[day] += vaultDrop; payments++; }
    }
    assert(available[lastDay] >= 5 * payments && available[lastDay] <= 10 * payments);
    for (const day of days) earned[day][i] = available[day];
    for (const { plan, bought } of schedules) {
      let spent = 0, day = 1;
      for (const item of plan) {
        // Strict priority. Keep change and wait for the next eligible visit when gated.
        day = Math.max(day, item.opens);
        while (day <= lastDay && (available[day] < spent + item.cost || !weekdays.includes((day - 1) % 7))) day++;
        assert(day <= lastDay);
        spent += item.cost;
        bought[item.name][i] = day;
      }
      assert.equal(spent, 7030);
    }
  }
  return {
    weekdays, earned: report(earned),
    purchases: Object.fromEntries(schedules.map(s => [s.name, report(s.bought)])),
  };
}

const rates = { Normal: 200, Veteran: 500, Elite: 1000, Nightmare: 1500, Mythic: 2500 };
const prices = [10, 25, 40, 60, 80, 100];
const guarantee = 20;
const victoriesPerDay = 3;
// One Wyrdsteel per success. A success resets the streak, including on victory 20.
const success = (bp, draw, attempts) => attempts === guarantee || draw < bp;
assert(!success(200, 200, 19) && success(200, 199, 19) && success(200, 9999, 20));
assert(!success(200, 9999, 1));

const tiers = Object.entries(rates).map(([name, bp]) => ({
  name, bp, earned: samples(days), winsToPrice: samples(prices), total: 0,
}));
function rollSteel() {
  // Share each seed's potential draws across tiers, regardless of earlier guarantees.
  const draws = new Uint16Array(lastDay * victoriesPerDay);
  for (let i = 0; i < seeds; i++) {
    const rng = new Prng(deriveSeed(i + 1, "study/challenge/wyrdsteel"));
    for (let n = 0; n < draws.length; n++) draws[n] = rng.nextInt(10000);
    for (const tier of tiers) simulateTier(tier, i, draws);
  }
}
function simulateTier(tier, i, draws) {
  const { bp, earned, winsToPrice } = tier;
  let found = 0, last = 0, snapshot = 0, price = 0;
  for (let win = 1; win <= draws.length; win++) {
    if (success(bp, draws[win - 1], win - last)) {
      assert(win - last <= guarantee);
      last = win;
      found++;
      if (found === prices[price]) {
        winsToPrice[prices[price]][i] = win;
        price++;
      }
    }
    if (win === days[snapshot] * victoriesPerDay) {
      earned[days[snapshot]][i] = found;
      snapshot++;
    }
  }
  assert.equal(snapshot, days.length);
  assert.equal(price, prices.length);
  assert(found >= Math.floor(lastDay * victoriesPerDay / guarantee));
  tier.total += found;
}
function steelSummary({ bp, total, earned, winsToPrice }) {
  const chance = bp / 10000;
  const expectedWins = (1 - (1 - chance) ** guarantee) / chance;
  const observedRate = total / (seeds * lastDay * victoriesPerDay);
  assert(Math.abs(observedRate - 1 / expectedWins) < 0.002);
  const wins = report(winsToPrice);
  const daysToPrice = Object.fromEntries(prices.map(price => {
    assert(wins[price][0] >= price && wins[price][2] <= guarantee * price);
    return [price, wins[price].map(n => Math.ceil(n / victoriesPerDay))];
  }));
  return {
    bp, expectedWins, effectiveRate: 1 / expectedWins, observedRate,
    earned: report(earned), winsToPrice: wins, daysToPrice,
  };
}

const daily = waystones([0, 1, 2, 3, 4, 5, 6]);
const threeVisits = waystones([0, 2, 5]);
rollSteel();
const wyrdsteel = Object.fromEntries(tiers.map(tier => [tier.name, steelSummary(tier)]));
console.log(JSON.stringify({ seeds, days, pathDay, vaultDay, library, daily, threeVisits,
  guarantee, victoriesPerDay, wyrdsteel }, null, 2));
