// node tools/sim/pace-report.mjs [--progress]
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const hour = 3_600_000, day = 24 * hour;
const round = value => value.toFixed(2);
const days = ms => round(ms / day);
const choiceKinds = new Set(["gear", "stat", "skill", "art", "zone", "hunt", "tier"]);
const distinct = ({ a, b }) => Object.keys(a).some(key => a[key] !== b[key]);
// A shorter losing fight by itself is not a benefit.
const improves = (a, b) => b.wins > a.wins || b.dps100 > a.dps100 || b.hp100 > a.hp100 ||
  b.enemyHp100 < a.enemyHp100 || (b.wins === 100 && a.wins === 100 && b.durationMs < a.durationMs);
const median = values => {
  const sorted = values.slice().sort((a, b) => a - b);
  return (sorted[Math.floor((values.length - 1) / 2)] + sorted[Math.floor(values.length / 2)]) / 2;
};

export function gaps(run, first = 35, last = 40) {
  const start = run.levels[first - 1].observedMs;
  const end = run.levels[last - 1].observedMs;
  const within = row => row.observedMs > start && row.observedMs < end;
  const choices = run.decisions.filter(row => within(row) && row.choices.some(c => choiceKinds.has(c)));
  const trials = run.trials.filter(within);
  const changed = trials.filter(distinct);
  const opportunity = trials.filter(({ a, b }) => improves(a, b));
  const tradeoffs = opportunity.filter(({ a, b }) => improves(b, a));
  const waits = events => {
    const times = [start, ...events.map(e => e.observedMs), end].sort((a,b) => a - b);
    return times.slice(1).map((t, i) => t - times[i]);
  };
  return { before: waits(choices), after: waits([...choices, ...changed]), withGain: waits([...choices, ...opportunity]),
    trials, changed, choices, opportunity, tradeoffs };
}

export function study(run) {
  const { primary, seed, pattern, observedMs, foregroundMs, offlineMs, skippedMs, levels, level } = run;
  assert.equal(level, 40);
  assert.equal(observedMs, foregroundMs + offlineMs + skippedMs);
  assert.equal(levels.length, 40);
  for (const [i, row] of levels.entries()) {
    assert.equal(row.level, i + 1);
    assert(row.observedMs >= (levels[i - 1]?.observedMs ?? 0));
  }
  assert.equal(levels[39].observedMs, observedMs);
  const { before, after, withGain, choices, trials, changed, opportunity, tradeoffs } = gaps(run);
  for (const { a, b } of trials) for (const metrics of [a, b]) {
    assert(metrics.wins >= 0 && metrics.wins <= 100);
    for (const value of Object.values(metrics)) assert(Number.isSafeInteger(value) && value >= 0);
  }
  const elapsed = levels[37].observedMs - levels[34].observedMs;
  const sum = waits => waits.reduce((a,b) => a+b, 0);
  assert.equal(sum(before), sum(after));
  assert.equal(sum(before), sum(withGain));
  assert.equal(sum(before), observedMs - levels[34].observedMs);
  return { name: primary + " " + seed, primary, seed, pattern, elapsed, observedMs, foregroundMs, offlineMs, skippedMs,
    level35: levels[34].observedMs, level38: levels[37].observedMs, choices, trials, changed,
    gold: run.gold, scrap: run.scrap, items: run.itemsFound, before: Math.max(...before), after: Math.max(...after),
    opportunity, tradeoffs, withGain: Math.max(...withGain) };
}

function table(columns, rows) {
  const line = cells => "| " + cells.join(" | ") + " |";
  console.log(line(columns));
  console.log(line(columns.map(() => "---")));
  for (const row of rows) console.log(line(row));
  console.log("");
}

function summarize(rows) {
  const spread = values => [Math.min(...values), median(values), Math.max(...values)].map(days).join(" / ");
  console.log("## Calendar days and active hours\n");
  table(["Start", "Visits", "35", "38", "35 → 38", "40", "Active h", "Offline h"], rows.map(r => [
    r.name, r.pattern, days(r.level35), days(r.level38), days(r.elapsed), days(r.observedMs),
    round(r.foregroundMs / hour), round(r.offlineMs / hour),
  ]));
  console.log("## Longest gaps from level 35 until level 40\n");
  table(["Start", "Visits", "Choice visits", "Batches", "Distinct", "B gains", "Tradeoffs", "Before d", "Distinct d", "Gain d"], rows.map(r => [
    r.name, r.pattern, r.choices.length, r.trials.length, r.changed.length, r.opportunity.length, r.tradeoffs.length, days(r.before), days(r.after), days(r.withGain),
  ]));
  console.log("## Balances and drops at first observation of level 40\n");
  table(["Start", "Visits", "Gold", "Scrap", "Drops"], rows.map(r => [r.name, r.pattern, r.gold, r.scrap, r.items]));
  console.log("## Minimum, median and maximum by schedule in days\n");
  table(["Visits", "35 → 38", "40", "Longest gap", "With distinct results", "With a gain for B"], ["short", "long"].map(pattern => {
    const group = rows.filter(r => r.pattern === pattern);
    return [pattern, ...["elapsed", "observedMs", "before", "after", "withGain"].map(key => spread(group.map(r => r[key])))];
  }));
  console.log("## Paired practice at levels 35–39\n");
  const trials = rows.flatMap(r => r.trials);
  const changes = [...new Set(trials.map(t => t.to))];
  table(["Alternative", "Batches", "Targets", "Median DPS A", "Median DPS B", "B higher / same / lower", "Different win counts"], changes.map(name => {
    const group = trials.filter(t => t.to === name);
    const dps = key => round(median(group.map(t => t[key].dps100)) / 100);
    const counts = [1, 0, -1].map(s => group.filter(t => Math.sign(t.b.dps100 - t.a.dps100) === s).length);
    return [name, group.length, new Set(group.map(t => t.target)).size, dps("a"), dps("b"), counts.join(" / "),
      group.filter(t => t.a.wins !== t.b.wins).length];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const rows = [];
  let model;
  const progress = process.argv.includes("--progress");
  for (const seed of [17, 29]) for (const cls of ["warrior", "mage", "ranger", "monk"]) for (const pattern of ["short", "long"]) {
    const name = [cls, seed, pattern].join("-");
    const base = resolve("artifacts/18-4-matrix", name);
    if (progress && !existsSync(base + ".json")) {
      if (existsSync(base + ".state")) {
        const s = JSON.parse(readFileSync(base + ".state"));
        console.log(name, "in progress", s.levels.length, "at visit", s.visitCount, "trials", s.trials.length);
      }
      continue;
    }
    const row = JSON.parse(readFileSync(base + ".json"));
    assert.deepEqual([row.primary, row.seed, row.pattern], [cls, seed, pattern]);
    assert.equal(row.model, model ??= row.model);
    if (progress) console.log(name, "level", row.level, days(row.observedMs), "days");
    else rows.push(study(row));
  }
  if (!progress) {
    assert.equal(rows.length, 16);
    summarize(rows);
  }
}
