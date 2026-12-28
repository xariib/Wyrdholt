import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, advanceAdventure, applyCommand, cloneProfile, createProfile, prepareFight } from "@emberbound/game-core";

export const now = Date.UTC(2026, 11, 16, 19);
export const content = new ContentIndex(CONTENT);
export function elderRoot({ level = 12, seed = 1, classId = "monk", elapsedMs = 0, index = 19, catalog = content } = {}) {
  const hero = createProfile(catalog, {
    name: "Willow", activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage", masterSeed: seed, nowWallMs: now,
  });
  hero.character.level = level;
  hero.character.xp = catalog.levelTotals[level - 1];
  const options = { offline: false, contentTimeMs: now };
  assert(applyCommand(hero, catalog, { type: "startPush", zoneId: "greenfields" }, options).ok);
  const probe = cloneProfile(hero);
  let at;
  advanceAdventure(probe, catalog, 600_000, {
    ...options,
    onEvent(event) {
      if (event.type === "fightSettled" && event.stageIndex === index) at ??= probe.clock.simulatedMs - event.durationMs;
    },
  });
  assert(at > 0, "Stage not reached by this build");
  advanceAdventure(hero, catalog, at + elapsedMs, options);
  const run = hero.adventure.run;
  assert.equal(run.stageIndex, index);
  assert.equal(run.elapsedMs, elapsedMs);
  const fight = prepareFight(hero, catalog, run, { contentTimeMs: now, recordEvents: true });
  return { hero, fight };
}
