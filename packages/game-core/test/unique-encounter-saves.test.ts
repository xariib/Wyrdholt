import { describe, expect, it } from "vitest";
import {
  DEFAULT_SAVE_PATHS, MemorySaveFs, advanceAdventure, cloneProfile, createInstance, loadSaveSafely, parseSave, prepareUniqueEncounter,
  serializeSave, setItemLock, startRun, uniqueEncounterContentValid, type Profile, type UniqueEncounterAttempt,
} from "../src";
import { creditUniqueEncounterTime, selectedUniqueGear } from "../src/adventure/unique";
import { content, newProfile, setLevel } from "./helpers";

const prepared = content.forFightVersion(content.snapshot.previousPreparedClassUniques!.contentVersion);

function warningSave() {
  const p = newProfile(93);
  p.contentVersion = prepared.snapshot.contentVersion;
  setLevel(p, 20);
  p.equipment.weapon = createInstance(p, "wayfarer_wraps", { isNew: false }).id;
  startRun(p, prepared, "greenfields", "push", 1200);
  for (let i = 0; i < 2048 && !p.uniqueEncounters?.preparation; i++)
    creditUniqueEncounterTime(p, prepared, "greenfields", 60_000, { offline: false, contentTimeMs: 0 });
  return p;
}

function activeSave() {
  const p = warningSave();
  advanceAdventure(p, content, 1, { offline: false, contentTimeMs: 0 });
  if (!p.uniqueEncounters?.active) throw new Error("Expected seeded Hart encounter");
  p.uniqueEncounters.active.elapsedMs = 1520;
  return p;
}

describe("unique encounter save recovery", () => {
  it("accepts a legacy Legendary Bell Keeper reward on current saves alongside the Mythic pool", () => {
    const p = warningSave();
    const reward = createInstance(p, "clapper_band", { isNew: true, provenance: { source: "bell_keeper", zoneId: "cinder_spire" } });
    setItemLock(p, reward.id, true);
    const state = p.uniqueEncounters!;
    state.lastResult = { occurrenceId: state.preparation!.occurrenceId - 1, zoneId: "cinder_spire", uniqueId: "bell_keeper",
      outcome: "victory", reward: { baseId: reward.baseId, instanceId: reward.id } };
    const restored = parseSave(serializeSave(p, 0));
    if (!restored.ok) throw new Error(restored.reason);
    expect(uniqueEncounterContentValid(restored.profile, content)).toBe(true);
    expect(restored.profile.inventory.instances).toContainEqual(expect.objectContaining({ id: reward.id, baseId: reward.baseId }));
    expect(restored.profile.itemLocks?.lockedInstanceIds).toContain(reward.id);
    expect(content.item(reward.baseId).rarity).toBe("legendary");
    expect(content.zone("cinder_spire").uniqueEncounter!.lootPool).not.toContain(reward.baseId);
  });
  it("preserves the reserved warning and rejects incompatible, conflicting or impossible warning cursors", () => {
    const original = warningSave();
    advanceAdventure(original, prepared, 45_000, { offline: false, contentTimeMs: 0 });
    const pending = original.uniqueEncounters!.preparation!;
    const parsed = parseSave(serializeSave(original, 100));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.profile.uniqueEncounters?.preparation).toEqual(pending);
    expect(uniqueEncounterContentValid(parsed.profile, content)).toBe(true);
    for (const edit of [
      (p: Profile) => { p.uniqueEncounters!.preparation!.remainingMs = 0; },
      (p: Profile) => { p.uniqueEncounters!.preparation!.remainingMs = 300_001; },
      (p: Profile) => { p.uniqueEncounters!.preparation!.announced = false; },
      (p: Profile) => { p.uniqueEncounters!.preparation!.contentVersion = "missing"; },
      (p: Profile) => { p.uniqueEncounters!.preparation!.uniqueId = "shuttlewidow"; },
      (p: Profile) => { p.uniqueEncounters!.preparation!.rewardBaseId = "shuttlegrips"; },
      (p: Profile) => { p.uniqueEncounters!.active = activeSave().uniqueEncounters!.active; },
      (p: Profile) => { p.schema = 9; },
    ]) {
      const p = cloneProfile(original);
      edit(p);
      const saved = parseSave(serializeSave(p, 0));
      expect(saved.ok && uniqueEncounterContentValid(saved.profile, content)).toBe(false);
    }
  });
  it.each([
    content.snapshot.previousPreparedUniquePools!.contentVersion,
    content.snapshot.previousOfflineUniquePools!.contentVersion,
    content.snapshot.previousEquipmentCatalog!.contentVersion,
    content.snapshot.previousSharedUniqueCatalog!.contentVersion,
  ])("honors a warning from %s when newly available gear is worn at entry", version => {
    const p = warningSave(), warning = p.uniqueEncounters!.preparation!;
    const pool = content.forFightVersion(version).zone(warning.zoneId).uniqueEncounter!.lootPool;
    warning.contentVersion = version;
    delete warning.classReward;
    warning.rewardBaseId = selectedUniqueGear(pool, p.masterSeed, warning.occurrenceId);
    expect(uniqueEncounterContentValid(p, content)).toBe(true);
    p.equipment.weapon = createInstance(p, "stillbell_wraps", { isNew: false }).id;
    advanceAdventure(p, content, 1, { offline: false, contentTimeMs: 0 });
    const fight = p.uniqueEncounters!.active!;
    expect(fight.elapsedMs).toBe(1);
    expect(fight.rewardBaseId).toBe(warning.rewardBaseId);
    expect(fight.reservedInstanceId).toBe(warning.reservedInstanceId);
    expect(fight.record.itemInstances.map(copy => copy.baseId)).toContain("stillbell_wraps");
    expect(uniqueEncounterContentValid(p, content)).toBe(true);
  });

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
      a => { a.rewardBaseId = content.uniqueRewardPool("greenfields", "monk").find(id => id !== a.rewardBaseId)!; },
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
