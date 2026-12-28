import { selectedUniqueGear } from "../adventure/unique";
import { temperingOptions } from "../items/tempering";
import { canWearDesign } from "../items/appearance";
import type { ContentIndex } from "../content";
import type { Profile, UniqueEncounterAttempt, UniqueEncounterPreparation } from "../profile/types";
import { checkRecordCompatibility, executeRecord } from "../replay/replay";

/** Content-dependent recovery gate, after the save codec's structural checks. */
export function uniqueEncounterContentValid(profile: Profile, content: ContentIndex): boolean {
  if (profile.gearHistory?.some(id => !content.items.has(id))) return false;
  for (const [cls,outfit] of Object.entries(profile.outfits ?? {})) {
    if (Object.entries(outfit).some(([slot,id])=>!canWearDesign(profile,content,cls,slot,id))) return false;
  }
  for (const copy of profile.inventory.instances) {
    const next = profile.pending?.tempering?.[copy.id];
    if (copy.tempering || next) {
      const def = content.items.get(copy.baseId);
      if (!def || (copy.tempering && !temperingOptions(def).includes(copy.tempering))
        || (next && !temperingOptions(def).includes(next))) return false;
    }
    if (!copy.boundClassId) continue;
    const item = content.items.get(copy.baseId);
    if (!item?.uniqueEncounterId || item.classId || !content.classes.get(copy.boundClassId)?.implemented) return false;
  }
  const state = profile.uniqueEncounters;
  if (!state) return true;
  const current = content.forFightVersion(profile.contentVersion);
  const tuning = current.snapshot.config.uniqueEncounters;
  if (!tuning || state.eligibleMs >= tuning.intervalMs) return false;
  const last = state.lastResult;
  if (last) {
    const source = current.zones.get(last.zoneId)?.uniqueEncounter;
    if (!source || last.uniqueId !== source.id || (last.reward && !content.isUniqueEncounterReward(last.zoneId, last.reward.baseId))) return false;
  }
  const active = state.active;
  const pending = state.preparation;
  if (pending) {
    const pinned = content.forFightVersion(pending.contentVersion);
    const limit = pinned.snapshot.config.uniqueEncounters?.preparationMs;
    const source = pinned.zones.get(pending.zoneId)?.uniqueEncounter;
    return pinned.snapshot.contentVersion === pending.contentVersion && !!limit && pending.remainingMs <= limit
      && (pending.announced || pending.remainingMs === limit) && !!source && pending.uniqueId === source.id
      && rewardValid(profile, pinned, pending, pending.zoneId, profile.character.activeClassId);
  }
  if (!active) return true;
  const record = active.record;
  const catalog = content.forFightVersion(record.contentVersion);
  const zone = catalog.zones.get(record.encounter.zoneId);
  const source = zone?.uniqueEncounter;
  if (!source || record.encounter.uniqueId !== source.id || zone.stages[record.encounter.stageIndex]?.role !== "boss"
    || catalog.snapshot.contentVersion !== record.contentVersion
    || !rewardValid(profile, catalog, active, zone.id, record.build.classId)
    || (active.classReward && record.build.classId !== profile.character.activeClassId)) return false;
  try {
    checkRecordCompatibility(catalog, record);
    // The timer and both health bars are reconstructed from this immutable fight.
    // A persisted active attempt must still have combat left to simulate.
    const { summary } = executeRecord(catalog, record, { recordEvents: false });
    return active.elapsedMs < summary.durationMs;
  } catch {
    return false;
  }
}

function rewardValid(profile: Profile, catalog: ContentIndex, occurrence: UniqueEncounterAttempt | UniqueEncounterPreparation,
  zoneId: string, classId: string): boolean {
  const encounter = catalog.zone(zoneId).uniqueEncounter!;
  const lock = occurrence.classReward;
  if (encounter.classLootPools) {
    if (!lock || lock.algorithm !== 1 || lock.classId !== classId || lock.contentVersion !== catalog.snapshot.contentVersion
      || !encounter.classLootPools[classId]) return false;
  } else if (lock) return false;
  return selectedUniqueGear(catalog.uniqueRewardPool(zoneId, classId), profile.masterSeed, occurrence.occurrenceId) === occurrence.rewardBaseId;
}
