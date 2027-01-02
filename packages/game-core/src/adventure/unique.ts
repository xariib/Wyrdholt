import type { ItemInstance } from "@emberbound/shared-types";
import { grantDust } from "../library/profile";
import type { ContentIndex } from "../content";
import { elderClocks, remainingShield } from "../elder/arms";
import { currentBuild, equippedInstances, findInstance } from "../items/inventory";
import { setItemLock } from "../items/locks";
import { recordDesign } from "../items/gearHistory";
import { Prng, deriveSeed } from "../math/prng";
import type { Profile, RunState, UniqueEncounterAttempt, UniqueEncounterPreparation, UniqueEncounterResult } from "../profile/types";
import { beginBestiary, recordUniqueDefeat } from "../bestiary/knowledge";
import { executeRecord } from "../replay/replay";
import { resolveActiveRuleIds } from "../rules/modifiers";
import { UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION } from "../rules/version";
import { adventureFightRecord } from "./record";
import type { AdvanceOptions, FightCache, PreparedFight } from "./run";

type UniqueRewardReservation = Omit<UniqueEncounterPreparation, "remainingMs" | "announced">;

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
  classId?: string,
): void {
  if (!classId) content = content.forFightVersion(profile.contentVersion);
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
    const lockedClassId = def.classLootPools ? classId ?? profile.character.activeClassId : undefined;
    const reservation: UniqueRewardReservation = {
      occurrenceId: n, zoneId, uniqueId: def.id, contentVersion: content.snapshot.contentVersion,
      rewardBaseId: selectedUniqueGear(lockedClassId ? content.uniqueRewardPool(zoneId, lockedClassId) : def.lootPool, profile.masterSeed, n),
      reservedInstanceId: profile.inventory.nextInstanceId++,
      ...(lockedClassId ? { classReward: { classId: lockedClassId, contentVersion: content.snapshot.contentVersion, algorithm: 1 } } : {}),
    };
    if (cfg.preparationMs !== undefined) {
      profile.schema = Math.max(profile.schema, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION);
      state.preparation = { ...reservation, remainingMs: cfg.preparationMs, announced: true };
      options.onEvent?.({ type: "uniqueWarning", zoneId, occurrenceId: n });
    } else {
      enterUniqueEncounter(profile, content, reservation, options);
    }
    return;
  }
}

function enterUniqueEncounter(profile: Profile, content: ContentIndex, reservation: UniqueRewardReservation, options: AdvanceOptions): void {
  const { zoneId, uniqueId, occurrenceId, reservedInstanceId, rewardBaseId, classReward } = reservation;
  const zone = content.zone(zoneId);
  const boss = zone.stages.find(stage => stage.role === "boss")!;
  const build = currentBuild(profile);
  const elder=elderClocks(profile);
  if(elder.length)build.elder=elder;
  const record = adventureFightRecord(profile, content, build,
    { zoneId, stageIndex: boss.index, uniqueId }, null,
    resolveActiveRuleIds(content, zone, boss, options.contentTimeMs),
    uniqueEncounterSeed(profile.masterSeed, occurrenceId, "combat"));
  if (classReward && record.build.classId !== classReward.classId) {
    throw new Error("Unique encounter class changed before entry");
  }
  const state = profile.uniqueEncounters!;
  state.active = { record, occurrenceId, elapsedMs: 0, rewardBaseId, reservedInstanceId,
    ...(classReward ? { classReward } : {}) };
  delete state.preparation;
  options.onEvent?.({ type: "uniqueStarted", zoneId, occurrenceId });
}

export function advanceUniquePreparation(profile: Profile, content: ContentIndex, run: RunState, deltaMs: number, options: AdvanceOptions): number {
  const warning = profile.uniqueEncounters!.preparation!;
  // Carry old reservations into battle immediately on builds with no preparation phase.
  warning.announced = true;
  const waiting = content.snapshot.config.uniqueEncounters?.preparationMs !== undefined;
  const step = waiting ? Math.min(deltaMs, warning.remainingMs) : 0;
  warning.remainingMs -= step;
  profile.clock.simulatedMs += step;
  if (step > 0) options.onTime?.(run.mode, run.zoneId, step);
  if (!waiting || warning.remainingMs === 0) {
    const pinned = content.forFightVersion(warning.contentVersion);
    const equipped = equippedInstances(profile, currentBuild(profile));
    // Keep the reserved reward pool when a newer catalog is needed for equipped gear.
    const needsNewGear = [...equipped.values()].some(item => !pinned.items.has(item.baseId));
    enterUniqueEncounter(profile, needsNewGear ? content.forUniquePreparation(warning.contentVersion) : pinned, warning, options);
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
function deliverGear(profile: Profile, attempt: UniqueEncounterAttempt, bindLegacy: boolean): ItemInstance {
  const id = attempt.reservedInstanceId;
  if (findInstance(profile, id)) throw new Error("Unique reward reservation has already been consumed");
  const item: ItemInstance = {
    id, acquiredSeq: id, baseId: attempt.rewardBaseId, isNew: true,
    provenance: { source: attempt.record.encounter.uniqueId!, zoneId: attempt.record.encounter.zoneId },
    ...(bindLegacy && !attempt.classReward ? { boundClassId: attempt.record.build.classId } : {}),
  };
  const instances = profile.inventory.instances;
  if ((instances.at(-1)?.id ?? 0) < id) instances.push(item);
  else instances.splice(instances.findIndex(i => i.id > id), 0, item);
  setItemLock(profile, id, true);
  recordDesign(profile, item.baseId);
  const discovery = (profile.discoveries ??= {})[item.baseId] ??= { misses: 0, copies: 0 };
  discovery.copies = Math.min(Number.MAX_SAFE_INTEGER, discovery.copies + 1);
  return item;
}

function finish(profile: Profile, attempt: UniqueEncounterAttempt, outcome: UniqueEncounterResult["outcome"], bindLegacy = false): UniqueEncounterResult {
  const state = profile.uniqueEncounters!;
  const result: UniqueEncounterResult = {
    occurrenceId: attempt.occurrenceId, zoneId: attempt.record.encounter.zoneId,
    uniqueId: attempt.record.encounter.uniqueId!, outcome,
  };
  if (outcome === "victory") {
    grantDust(profile,"unique");
    const item = deliverGear(profile, attempt, bindLegacy);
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
    remainingShield(profile,attempt.record.build.elder,end,fight.summary.guardianLeft100);
    // Read the previous receipt first, so a first-time unique victory is credited once.
    const book = options.worldRules === 2 ? beginBestiary(profile, content) : undefined;
    const result = finish(profile, attempt, fight.summary.outcome, !!content.snapshot.previousSharedUniqueCatalog);
    if (book && result.outcome === "victory") recordUniqueDefeat(book, result.uniqueId);
    options.onEvent?.({ type: "uniqueSettled", result });
  }
  return step;
}
