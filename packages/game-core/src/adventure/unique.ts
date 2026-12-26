import type { ItemInstance } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { currentBuild } from "../items/inventory";
import { setItemLock } from "../items/locks";
import { Prng, deriveSeed } from "../math/prng";
import type { Profile, RunState, UniqueEncounterAttempt, UniqueEncounterPreparation, UniqueEncounterResult } from "../profile/types";
import { executeRecord } from "../replay/replay";
import { resolveActiveRuleIds } from "../rules/modifiers";
import { UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION } from "../rules/version";
import { adventureFightRecord } from "./record";
import type { AdvanceOptions, FightCache, PreparedFight } from "./run";

export function uniqueEncounterSeed(masterSeed: number, occurrenceId: number, stream: "appearance" | "combat" | "gear"): number {
  return deriveSeed(masterSeed, `unique/${occurrenceId}/${stream}`);
}

export function selectedUniqueGear(pool: readonly string[], masterSeed: number, occurrenceId: number): string {
  return pool[new Prng(uniqueEncounterSeed(masterSeed, occurrenceId, "gear")).nextInt(pool.length)]!;
}

/** Only completed, victorious non-boss stages earn time. Partial stages already
 * persist in the normal run checkpoint and cannot be cashed in by leaving. */
export function creditUniqueEncounterTime(
  profile: Profile, content: ContentIndex, zoneId: string, durationMs: number, options: AdvanceOptions,
): void {
  content = content.forFightVersion(profile.contentVersion);
  const cfg = content.snapshot.config.uniqueEncounters;
  const zone = content.zone(zoneId);
  const def = zone.uniqueEncounter;
  if (!cfg || !def || !durationMs || profile.uniqueEncounters?.active || profile.uniqueEncounters?.preparation) return;
  const state = profile.uniqueEncounters ??= { rollIndex: 0, eligibleMs: 0, active: null, lastResult: null };
  profile.schema = Math.max(profile.schema, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION);
  const credit = state.eligibleMs + durationMs;
  const intervals = Math.floor(credit / cfg.intervalMs);
  state.eligibleMs = credit % cfg.intervalMs;
  if (!intervals) return;
  const first = state.rollIndex + 1;
  state.rollIndex = Math.min(Number.MAX_SAFE_INTEGER, state.rollIndex + intervals);
  for (let n = first; n <= state.rollIndex; n++) {
    if (!new Prng(uniqueEncounterSeed(profile.masterSeed, n, "appearance")).rollBp(cfg.chanceBp)) continue;
    // At most one arrival at a stage boundary. Even at the numeric limit a
    // fight can only start once a deliverable instance ID has been reserved.
    if (!Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) return;
    const preparation: UniqueEncounterPreparation = {
      occurrenceId: n, zoneId, uniqueId: def.id, contentVersion: content.snapshot.contentVersion,
      remainingMs: cfg.preparationMs ?? 0, announced: !options.offline,
      rewardBaseId: selectedUniqueGear(def.lootPool, profile.masterSeed, n),
      reservedInstanceId: profile.inventory.nextInstanceId++,
    };
    if (preparation.remainingMs > 0) {
      if (deliveryMatches(preparation, options) && options.warningDelivery!.atSimulatedMs <= profile.clock.simulatedMs) {
        preparation.announced = true;
      }
      profile.schema = Math.max(profile.schema, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION);
      state.preparation = preparation;
      options.onEvent?.({ type: "uniqueWarning", zoneId, occurrenceId: n });
    } else {
      enterUniqueEncounter(profile, content, preparation, options);
    }
    return;
  }
}

function enterUniqueEncounter(profile: Profile, content: ContentIndex, warning: UniqueEncounterPreparation, options: AdvanceOptions): void {
  const { zoneId, uniqueId, occurrenceId, reservedInstanceId, rewardBaseId } = warning;
  const zone = content.zone(zoneId);
  const boss = zone.stages.find(stage => stage.role === "boss")!;
  const record = adventureFightRecord(profile, content, currentBuild(profile),
    { zoneId, stageIndex: boss.index, uniqueId }, null,
    resolveActiveRuleIds(content, zone, boss, options.contentTimeMs),
    uniqueEncounterSeed(profile.masterSeed, occurrenceId, "combat"), true);
  const state = profile.uniqueEncounters!;
  state.active = { record, occurrenceId, elapsedMs: 0, rewardBaseId, reservedInstanceId };
  delete state.preparation;
  options.onEvent?.({ type: "uniqueStarted", zoneId, occurrenceId });
}

/** Acknowledgment only starts the preparation clock; repeated/stale messages cannot reset it. */
export function announceUniqueWarning(profile: Profile, occurrenceId: number): boolean {
  const warning = profile.uniqueEncounters?.preparation;
  if (!warning || warning.occurrenceId !== occurrenceId || warning.announced) return false;
  warning.announced = true;
  return true;
}

function deliveryMatches(warning: UniqueEncounterPreparation, options: AdvanceOptions): boolean {
  const delivery = options.warningDelivery;
  return !!delivery && warning.occurrenceId === delivery.occurrenceId && warning.zoneId === delivery.zoneId
    && warning.uniqueId === delivery.uniqueId;
}

export function advanceUniquePreparation(profile: Profile, content: ContentIndex, run: RunState, deltaMs: number, options: AdvanceOptions): number {
  const warning = profile.uniqueEncounters!.preparation!;
  if (!warning.announced) {
    if (options.offline) {
      if (!deliveryMatches(warning, options)) return 0;
      const delay = options.warningDelivery!.atSimulatedMs - profile.clock.simulatedMs;
      if (delay > 0) {
        // The character was waiting to be notified. Remove that part of the
        // absence from the time budget without advancing either simulation clock.
        const waiting = Math.min(deltaMs, delay);
        if (waiting === delay) announceUniqueWarning(profile, warning.occurrenceId);
        return waiting;
      }
    }
    announceUniqueWarning(profile, warning.occurrenceId);
    if (!options.offline) options.onEvent?.({ type: "uniqueWarning", zoneId: warning.zoneId, occurrenceId: warning.occurrenceId });
  }
  const step = Math.min(deltaMs, warning.remainingMs);
  warning.remainingMs -= step;
  profile.clock.simulatedMs += step;
  options.onTime?.(run.mode, run.zoneId, step);
  if (warning.remainingMs === 0) {
    // A wardrobe-only update keeps the reserved drop and encounter intact.
    // The fight starts now, so gear fitted during the countdown must resolve.
    const catalog = content.snapshot.previousEquipmentCatalog?.contentVersion === warning.contentVersion
      ? content : content.forFightVersion(warning.contentVersion);
    enterUniqueEncounter(profile, catalog, warning, options);
  }
  return step;
}

export function prepareUniqueEncounter(
  content: ContentIndex, attempt: UniqueEncounterAttempt, recordEvents: boolean, cache?: FightCache,
): PreparedFight {
  const record = attempt.record;
  const key = `unique/${record.encounter.uniqueId}/${attempt.occurrenceId}/${record.seed}`;
  const hit = cache?.get(key, recordEvents);
  if (hit?.record === record) return hit;
  const fight = { ...executeRecord(content, record, { recordEvents }), record, key };
  cache?.put(fight);
  return fight;
}

/** Deliver exactly the copy reserved for this occurrence, including when a
 * later Forge/loot copy has already been inserted into the sorted inventory. */
function deliverGear(profile: Profile, attempt: UniqueEncounterAttempt): ItemInstance {
  const id = attempt.reservedInstanceId;
  const item: ItemInstance = {
    id, acquiredSeq: id, baseId: attempt.rewardBaseId, isNew: true,
    provenance: { source: attempt.record.encounter.uniqueId!, zoneId: attempt.record.encounter.zoneId },
  };
  const instances = profile.inventory.instances;
  if ((instances.at(-1)?.id ?? 0) < id) instances.push(item);
  else instances.splice(instances.findIndex(i => i.id > id), 0, item);
  setItemLock(profile, id, true);
  const discovery = (profile.discoveries ??= {})[item.baseId] ??= { misses: 0, copies: 0 };
  discovery.copies += 1;
  return item;
}

function finish(profile: Profile, attempt: UniqueEncounterAttempt, outcome: UniqueEncounterResult["outcome"]): UniqueEncounterResult {
  const state = profile.uniqueEncounters!;
  const result: UniqueEncounterResult = {
    occurrenceId: attempt.occurrenceId, zoneId: attempt.record.encounter.zoneId,
    uniqueId: attempt.record.encounter.uniqueId!, outcome,
  };
  if (outcome === "victory") {
    const item = deliverGear(profile, attempt);
    result.reward = { baseId: item.baseId, instanceId: item.id };
    profile.stats.itemsFound += 1;
    profile.adventure.run!.totals.items += 1;
  }
  if (outcome !== "left") {
    profile.stats.fights += 1;
    if (outcome === "victory") profile.stats.victories += 1;
    else profile.stats.defeats += 1;
  }
  // Delivery, receipt and closing the attempt form a single profile mutation.
  // No result callback, save or subsequent advance can see an unpaid victory.
  state.lastResult = result;
  state.active = null;
  return result;
}

export function leaveUniqueEncounter(profile: Profile): void {
  const state = profile.uniqueEncounters;
  if (state?.active) finish(profile, state.active, "left");
  else if (state?.preparation) {
    const { occurrenceId, uniqueId, zoneId } = state.preparation;
    state.lastResult = { occurrenceId, uniqueId, zoneId, outcome: "left" };
    delete state.preparation;
  }
}

export function advanceUniqueEncounter(
  profile: Profile, content: ContentIndex, run: RunState, deltaMs: number, options: AdvanceOptions,
): number {
  const attempt = profile.uniqueEncounters!.active!;
  const fight = prepareUniqueEncounter(content, attempt, options.recordEvents === true, options.cache);
  // The event scheduler applies escape before all events at the deadline.
  // Settlement follows the same result used for the HUD and offline replay.
  const end = fight.summary.durationMs;
  const step = Math.min(deltaMs, Math.max(0, end - attempt.elapsedMs));
  attempt.elapsedMs += step;
  profile.clock.simulatedMs += step;
  options.onTime?.(run.mode, run.zoneId, step);
  if (attempt.elapsedMs >= end) {
    const result = finish(profile, attempt, fight.summary.outcome);
    options.onEvent?.({ type: "uniqueSettled", result });
  }
  return step;
}
