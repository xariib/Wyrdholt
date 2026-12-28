import test from "node:test";
import assert from "node:assert/strict";
import { gaps, study } from "./pace-report.mjs";

const day = 86_400_000;
function fixture() {
  const values = { wins: 75, durationMs: 1800, hp100: 2000, dps100: 12345, enemyHp100: 0 };
  return {
    primary: "mage", pattern: "short", seed: 17, level: 40,
    levels: Array.from({ length: 40 }, (_, i) => ({ level: i + 1, observedMs: i * 10 * day })),
    observedMs: 390 * day, foregroundMs: day, offlineMs: 389 * day, skippedMs: 0,
    decisions: [
      { observedMs: 339 * day, choices: ["gear"] },
      { observedMs: 341 * day, choices: ["victory", "clear"] },
      { observedMs: 360 * day, choices: ["art", "stat"] },
      { observedMs: 390 * day, choices: ["skill"] },
    ],
    trials: [
      { observedMs: 350 * day, a: values, b: { ...values } },
      { observedMs: 370 * day, a: values, b: { ...values, dps100: 14000 } },
      { observedMs: 380 * day, a: values, b: { ...values, hp100: 2200 } },
    ],
  };
}

test("automatic rewards, simultaneous choices and indistinguishable results do not inflate decision counts", () => {
  const run = fixture();
  const result = study(run);
  assert.equal(result.choices.length, 1);
  assert.equal(result.trials.length, 3);
  assert.equal(result.changed.length, 2);
  assert.equal(result.before, 30 * day);
  assert.equal(result.after, 20 * day);
  assert.equal(result.elapsed, 30 * day);
  assert.deepEqual(gaps(run, 35, 38).before, [20 * day, 10 * day]);
});

test("a weaker alternative and a faster loss alone do not shorten the gain-only interval", () => {
  const run = fixture();
  run.trials[1].b.dps100 = 10;
  run.trials[2].b = { ...run.trials[2].a, durationMs: 1000 };
  const result = study(run);
  assert.equal(result.withGain, result.before);
  assert.equal(result.opportunity.length, 0);
  run.trials[1].b.wins++;
  assert.equal(study(run).tradeoffs.length, 1);
});

test("incomplete profiles, accounting gaps, stale sampled outcomes and impossible wins are rejected", () => {
  for (const change of [
    r => r.level = 39, r => r.foregroundMs++, r => r.levels[39].observedMs++,
    r => r.trials[0].a.wins = 101, r => r.levels[35].observedMs = 0,
  ]) {
    const run = fixture();
    change(run);
    assert.throws(() => study(run));
  }
});
