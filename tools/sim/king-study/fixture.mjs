import assert from "node:assert/strict";
import { candidate, study } from "./catalogs.mjs";

import { playerFor, start } from "../../fixtures/veteran.mjs";
export { playerFor, start };

export const classes = ["monk", "mage", "warrior", "ranger"];
export const veteran = { level: 30, rank: 20, rarity: "legendary" };
export const crown = tier => [0, 300, 300, 600, 600, 900][tier];
export const clock = player => start + player.clock.simulatedMs;

export function fightFor(core, content, player, tier, autoPush = false) {
  const result = core.applyCommand(player, content, { type: "startBoss", tier, autoPush }, { contentTimeMs: clock(player) });
  assert(result.ok, result.error);
  const active = player.ashenKing.active;
  assert.equal(active.record.encounter.tier, tier);
  assert.equal(active.record.startHp100, null);
  assert.equal(active.record.build.artifactAttackBp ?? 0, crown(tier - 1));
  return core.prepareBossFight(content, active, true);
}

export function settle(core, content, player, fight) {
  const remaining = fight.summary.durationMs - player.ashenKing.active.elapsedMs;
  core.advanceGame(player, content, remaining, { offline: false, contentTimeMs: clock(player) });
  const { highestClearedTier, lastResult } = player.ashenKing;
  const tier = fight.record.encounter.tier;
  assert.equal(lastResult.outcome, fight.summary.outcome);
  assert.equal(highestClearedTier, lastResult.outcome === "victory" ? tier : tier - 1);
  assert.equal(core.currentBuild(player).artifactAttackBp ?? 0, crown(highestClearedTier));
  assert.equal(core.ashenCrownAt(highestClearedTier)?.attackBp ?? 0, crown(highestClearedTier));
  return lastResult;
}

export function fixture(cls = "monk", tier = 1, seed = 1, build = veteran) {
  assert(Number.isInteger(tier) && tier >= 1 && tier <= 5);
  const profile = playerFor(candidate, study, cls, seed, build);
  for (let i = 1; i < tier; i++) {
    const fight = fightFor(candidate, study, profile, i);
    assert.equal(settle(candidate, study, profile, fight).outcome, "victory");
  }
  return { profile, fight: fightFor(candidate, study, profile, tier) };
}
