import assert from "node:assert/strict";
import { selectedUniqueGear } from "@emberbound/game-core";

const samples = 100_000;
const percentiles = [0.5, 0.9, 0.95, 0.99];

function choose(n, k) {
  let value = 1n;
  for (let i = 1; i <= k; i++) value = value * BigInt(n - i + 1) / BigInt(i);
  return value;
}

function exact(n) {
  const size = BigInt(n);
  const completed = [];
  let counts = [1n, ...Array(n).fill(0n)];
  for (let draws = 0; draws <= 150; draws++) {
    const total = size ** BigInt(draws);
    const inclusionExclusion = counts.reduce((sum, _, k) => sum + (k % 2 ? -1n : 1n)
      * choose(n, k) * BigInt(n - k) ** BigInt(draws), 0n);
    assert.equal(counts[n], inclusionExclusion);
    completed.push(Number(counts[n]) / Number(total));
    counts = counts.map((count, k) => BigInt(k) * count + (k ? BigInt(n - k + 1) * counts[k - 1] : 0n));
  }
  const chances = Array.from({ length: n }, (_, i) => (n - i) / n);
  return {
    mean: chances.reduce((sum, probability) => sum + 1 / probability, 0),
    variance: chances.reduce((sum, probability) => sum + (1 - probability) / probability ** 2, 0),
    quantiles: percentiles.map(percentile => completed.findIndex(value => value >= percentile)),
  };
}

function simulate(n) {
  const pool = Array.from({ length: n }, (_, i) => String(i));
  const finished = [];
  const frequencies = Array(n).fill(0);
  const first = Array(n).fill(0);
  let repeats = 0, pairs = 0, total = 0, longestStreak = 0;
  for (let seed = 0; seed < samples; seed++) {
    let mask = 0, draws = 0, streak = 0, previous = -1;
    while (mask !== (1 << n) - 1) {
      const item = Number(selectedUniqueGear(pool, seed, ++draws));
      if (draws === 1) first[item]++;
      else {
        pairs++;
        if (previous === item) repeats++;
      }
      streak = previous === item ? streak + 1 : 1;
      longestStreak = Math.max(longestStreak, streak);
      previous = item;
      mask |= 1 << item;
      frequencies[item]++;
    }
    total += draws;
    finished.push(draws);
  }
  const sorted = finished.sort((a, b) => a - b);
  const mean = total / samples;
  const probability = 1 / n, theory = exact(n);
  const meanMargin = 1.96 * Math.sqrt(theory.variance / samples);
  assert.ok(Math.abs(mean - theory.mean) < 2 * meanMargin);
  const selectionMargin = Math.sqrt(probability * (1 - probability) / samples);
  assert.ok(first.every(count => Math.abs(count / samples - probability) < 4.5 * selectionMargin));
  assert.ok(longestStreak >= 4);
  return {
    pool: n, samples, exactMean: theory.mean, simulatedMean: mean, mean95CI: [mean - meanMargin, mean + meanMargin],
    exactQuantiles: theory.quantiles, simulatedQuantiles: percentiles.map(p => sorted[Math.ceil(p * samples) - 1]),
    observedMaximum: sorted.at(-1), expectedDuplicates: theory.mean - n, observedDuplicates: mean - n,
    duplicateFraction: (total - n * samples) / total, adjacentRepeatFraction: repeats / pairs,
    longestStreak, allDrawShares: frequencies.map(count => count / total), independentFirstDrawShares: first.map(count => count / samples),
    expectedAppearancesAt50Pct: theory.mean / 0.5,
    hoursAtAppearances044: Object.fromEntries([1, 0.8, 0.5, 0.25].map(win => [win, theory.mean / (0.44 * win)])),
  };
}

const six = simulate(6);
const ten = simulate(10);
assert.deepEqual(ten.exactQuantiles, [27, 44, 51, 66]);
assert.ok(Math.abs(ten.exactMean - 29.28968254) < 1e-8);
console.log(JSON.stringify({ six, ten, hoursOneClass: ten.hoursAtAppearances044[0.5] * 5,
  hoursAllClasses: ten.hoursAtAppearances044[0.5] * 20 }, null, 2));
