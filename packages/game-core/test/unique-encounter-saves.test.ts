import { describe, expect, it } from "vitest";
import {
  DEFAULT_SAVE_PATHS, MemorySaveFs, cloneProfile, createInstance, loadSaveSafely, parseSave, prepareUniqueEncounter,
  serializeSave, startRun, uniqueEncounterContentValid, type Profile, type UniqueEncounterAttempt,
} from "../src";
import { creditUniqueEncounterTime } from "../src/adventure/unique";
import { content, newProfile, setLevel } from "./helpers";

function activeSave() {
  const p = newProfile(93);
  setLevel(p, 20);
  p.equipment.weapon = createInstance(p, "wayfarer_wraps", { isNew: false }).id;
  startRun(p, content, "greenfields", "push", 1200);
  for (let i = 0; i < 2048 && !p.uniqueEncounters?.active; i++)
    creditUniqueEncounterTime(p, content, "greenfields", 60_000, { offline: false, contentTimeMs: 0 });
  if (!p.uniqueEncounters?.active) throw new Error("Expected seeded Hart encounter");
  p.uniqueEncounters.active.elapsedMs = 1520;
  return p;
}

describe("unique encounter save recovery", () => {
  it("falls back to the last valid file when an attempt references an already-owned reserved ID", async () => {
    const p = activeSave();
    const fs = new MemorySaveFs();
    const backup = serializeSave(p, 100);
    fs.files.set(DEFAULT_SAVE_PATHS.backup, backup);
    p.uniqueEncounters!.active!.reservedInstanceId = p.equipment.weapon!;
    fs.files.set(DEFAULT_SAVE_PATHS.main, serializeSave(p, 110));
    const found = await loadSaveSafely(fs);
    expect(found).toMatchObject({ status: "loaded", source: "backup" });
    if (found.status === "loaded") expect(uniqueEncounterContentValid(found.result.profile, content)).toBe(true);
  });

  it("rejects malformed or contradictory attempts before rehydration", () => {
    const original = activeSave();
    const edits: ((active: UniqueEncounterAttempt, p: Profile) => void)[] = [
      a => { a.elapsedMs = -1; },
      a => { a.record.seed++; },
      a => { a.record.encounter.zoneId = "darkwood"; },
      a => { a.record.itemInstances = []; },
      (a, p) => { a.occurrenceId = p.uniqueEncounters!.rollIndex + 1; },
      (a, p) => { p.uniqueEncounters!.lastResult = { zoneId: "greenfields", uniqueId: "harvest_hart", occurrenceId: a.occurrenceId, outcome: "left" }; },
      (_, p) => { p.adventure.activity = "idle"; },
      (_, p) => { p.schema = 1; },
    ];
    for (const edit of edits) {
      const p = cloneProfile(original);
      edit(p.uniqueEncounters!.active!, p);
      expect(parseSave(serializeSave(p, 0)).ok).toBe(false);
    }
  });

  it("matches the pinned catalog, reward roll and live combat cursor before simulating a restored fight", () => {
    const saved = parseSave(serializeSave(activeSave(), 0));
    if (!saved.ok) throw new Error(saved.reason);
    expect(uniqueEncounterContentValid(saved.profile, content)).toBe(true);
    const edits: ((a: UniqueEncounterAttempt) => void)[] = [
      a => { a.rewardBaseId = content.zone("greenfields").uniqueEncounter!.lootPool.find(id => id !== a.rewardBaseId)!; },
      a => { a.record.encounter.uniqueId = "shuttlewidow"; },
      a => { a.record.contentHash = "0".repeat(64); },
      a => { a.record.encounter.stageIndex = 0; },
      a => { a.elapsedMs = prepareUniqueEncounter(content, a, false).summary.durationMs; },
    ];
    for (const edit of edits) {
      const p = cloneProfile(saved.profile);
      edit(p.uniqueEncounters!.active!);
      expect(uniqueEncounterContentValid(p, content)).toBe(false);
    }
  });
});
