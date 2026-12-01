import { selectedUniqueGear } from "../adventure/unique";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { checkRecordCompatibility, executeRecord } from "../replay/replay";

/** Content-dependent recovery gate, after the save codec's structural checks. */
export function uniqueEncounterContentValid(profile: Profile, content: ContentIndex): boolean {
  const state = profile.uniqueEncounters;
  if (!state) return true;
  const current = content.forFightVersion(profile.contentVersion);
  const tuning = current.snapshot.config.uniqueEncounters;
  if (!tuning || state.eligibleMs >= tuning.intervalMs) return false;
  const last = state.lastResult;
  if (last) {
    const source = current.zones.get(last.zoneId)?.uniqueEncounter;
    if (!source || last.uniqueId !== source.id || (last.reward && !source.lootPool.includes(last.reward.baseId))) return false;
  }
  const active = state.active;
  if (!active) return true;
  const record = active.record;
  const catalog = content.forFightVersion(record.contentVersion);
  const zone = catalog.zones.get(record.encounter.zoneId);
  const source = zone?.uniqueEncounter;
  if (!source || record.encounter.uniqueId !== source.id || zone.stages[record.encounter.stageIndex]?.role !== "boss"
    || selectedUniqueGear(source.lootPool, profile.masterSeed, active.occurrenceId) !== active.rewardBaseId) return false;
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
