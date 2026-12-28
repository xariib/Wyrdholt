import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { playerFor, start } from "./veteran.mjs";

export const now = start;
export const content = new core.ContentIndex(CONTENT);
export function bellEncounter(cls, seed = 1, catalog = content) {
  const profile = playerFor(core, catalog, cls, seed, { level: 40, rank: 20, rarity: "legendary" });
  for (const id of ["wisp_fen", "cinder_spire"]) {
    Object.assign(profile.adventure.zones[id], { unlocked: true, cleared: true, bestStage: 20, completions: 1 });
  }
  const run = core.startRun(profile, catalog, "cinder_spire", "farm", 0);
  const { intervalMs, chanceBp } = catalog.snapshot.config.uniqueEncounters;
  let roll = 1;
  while (!new core.Prng(core.uniqueEncounterSeed(seed, roll, "appearance")).rollBp(chanceBp)) roll++;
  profile.schema = Math.max(profile.schema, core.UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION);
  profile.uniqueEncounters = { rollIndex: roll - 1, eligibleMs: intervalMs - 1, active: null, lastResult: null };
  const options = { contentTimeMs: now, offline: false };
  const farm = core.prepareFight(profile, catalog, run, options);
  assert.equal(farm.summary.outcome, "victory");
  core.advanceAdventure(profile, catalog, farm.summary.durationMs, options);
  const wait = profile.uniqueEncounters.preparation?.remainingMs;
  if (wait) core.advanceAdventure(profile, catalog, wait, options);
  const active = profile.uniqueEncounters.active;
  assert.equal(active.record.encounter.uniqueId, "bell_keeper");
  return { profile, fight: core.prepareUniqueEncounter(catalog, active, true), active };
}
