import { RESOLVE_TRAINING, resolveRank, creditPractice, recordSetback } from "./resolve";
import { roadGearFor, rollRoadGear } from "../loot/roadGear";
import { handleLootDrop } from "../items/lootRules";
import { beginBestiary, monsterStageGold, recordDefeats } from "../bestiary/knowledge";
import { createInstance } from "../items/inventory";
import { awardTarget, firstZoneSignature, grantSignature, milestoneGear, selectedTarget, zoneMilestoneGold } from "../loot/targets";
import type { CombatEvent, FightRecord, ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { masteryRank } from "../character/progression";
import { resolveHeroStats, type HeroStats } from "../character/stats";
import type { FightSummary } from "../combat/engine";
import type { EncounterSetup } from "../encounter/budget";
import { bindLegacyEncounterGear, buildKey, canUseItem, currentBuild, equippedInstances, equippedKey, findInstance, reconcileEquipment, upgradeClassGear } from "../items/inventory";
import { creditLegend } from "./legends";
import { elderClocks, remainingShield } from "../elder/arms";
import { economyAt } from "../elder/timeline";
import { rollLoot } from "../loot/loot";
import { BP, applyBp, mulDivFloor } from "../math/fixed";
import { Prng, deriveSeed } from "../math/prng";
import { grantRewards, journeyRate, roadRates, stageReward } from "../progression/rewards";
import { applyFieldReward } from "../progression/fieldMissions";
import { shrineAdventureXp, shrineMastery } from "../paths/shrine";
import { restoreRelicGear } from "../items/relicGear";
import { normalDropBonusBp } from "../library/bonuses";
import type { Profile, RewardTotals, RunMode, RunResult, RunState, UniqueEncounterResult, ZoneProgress } from "../profile/types";
import { executeRecord } from "../replay/replay";
import { resolveActiveRuleIds } from "../rules/modifiers";
import { activeBossAttempt } from "../boss/progress";
import { adventureFightRecord } from "./record";
import { advanceUniqueEncounter, advanceUniquePreparation, creditUniqueEncounterTime, leaveUniqueEncounter } from "./unique";

// ---------------------------------------------------------------------------
// Seeds
// ---------------------------------------------------------------------------

export function fightSeed(masterSeed: number, runIndex: number, stageIndex: number): number {
  return deriveSeed(masterSeed, `run/${runIndex}/stage/${stageIndex}/fight`);
}

/** Independent chance roll on its own seed (no draw when the chance is 0% or 100%). */
function rollChance(chanceBp: number, seed: number): boolean {
  return new Prng(seed).rollBp(chanceBp);
}

/**
 * Share of a stage table's drop chance for a victory of `durationMs`: 100% at
 * `fullChanceMs` or longer, proportionally less below (0 disables the scaling).
 */
export function lootChanceScaleBp(fullChanceMs: number, durationMs: number): number {
  if (fullChanceMs <= 0 || durationMs >= fullChanceMs) return BP;
  return mulDivFloor(Math.max(0, durationMs), BP, fullChanceMs);
}

export function lootSeed(masterSeed: number, runIndex: number, stageIndex: number, label: string): number {
  return deriveSeed(masterSeed, `run/${runIndex}/stage/${stageIndex}/${label}`);
}

// ---------------------------------------------------------------------------
// Prepared fights (cached so per-frame advancing is cheap)
// ---------------------------------------------------------------------------

export interface PreparedFight {
  key: string;
  record: FightRecord;
  hero: HeroStats;
  setup: EncounterSetup;
  summary: FightSummary;
  /** Full event log, when requested (foreground rendering, replay). */
  events: CombatEvent[] | null;
}

export class FightCache {
  private readonly entries: PreparedFight[] = [];
  private readonly heroStats = new Map<string, HeroStats>();

  constructor(private readonly capacity = 4) {}

  get(key: string, needEvents: boolean): PreparedFight | undefined {
    const hit = this.entries.find((e) => e.key === key);
    if (hit && needEvents && hit.events === null) return undefined;
    return hit;
  }

  /** Look up a fight without requiring events. */
  peek(key: string): PreparedFight | undefined {
    return this.entries.find((e) => e.key === key);
  }

  /** Invalidate all profile-derived data after replacement (restore/reset/catch-up). */
  clearFights(): void {
    this.entries.length = 0;
    // Instance IDs are unique only within a profile. Another save can reuse them
    // for different items, so its build key must not inherit the old item's stats.
    this.heroStats.clear();
  }

  put(entry: PreparedFight): void {
    const existing = this.entries.findIndex((e) => e.key === entry.key);
    if (existing >= 0) this.entries.splice(existing, 1);
    this.entries.unshift(entry);
    if (this.entries.length > this.capacity) this.entries.length = this.capacity;
  }

  hero(key: string, make: () => HeroStats): HeroStats {
    let stats = this.heroStats.get(key);
    if (!stats) {
      if (this.heroStats.size > 32) this.heroStats.clear();
      stats = make();
      this.heroStats.set(key, stats);
    }
    return stats;
  }
}

export function heroStatsFor(profile: Profile, content: ContentIndex, cache?: FightCache, build = currentBuild(profile)): HeroStats {
  content = content.forFightVersion(profile.contentVersion);
  const instances = equippedInstances(profile, build);
  return resolveCachedHero(content, build, instances, cache, cache ? equippedKey(instances) : "");
}

function resolveCachedHero(content: ContentIndex, build: ReturnType<typeof currentBuild>,
  instances: ReturnType<typeof equippedInstances>, cache: FightCache | undefined, gear: string): HeroStats {
  const make = (): HeroStats => resolveHeroStats(content, build, instances);
  if (!cache) return make();
  const rank = masteryRank(content, build.classId, build.masteryXp);
  return cache.hero(content.hash + "|" + buildKey(build, rank) + gear, make);
}

export function prepareFight(
  profile: Profile,
  content: ContentIndex,
  run: RunState | Pick<RunState, "zoneId" | "stageIndex" | "runIndex" | "hp100" | "surgeAtMs" | "shrine" | "research" | "masteryAtStart" | "elder" | "relicGear"> & Partial<Pick<RunState, "elapsedMs">>,
  options: { contentTimeMs: number; recordEvents: boolean; cache?: FightCache; reuseFights?: boolean; extraRuleIds?: readonly string[] },
): PreparedFight {
  content = content.forFightVersion(profile.contentVersion);
  const zone = content.zone(run.zoneId);
  const stage = zone.stages[run.stageIndex];
  if (!stage) throw new Error(`Run points at missing stage ${run.stageIndex}`);
  const aid=zone.resolve && stage.role!=="normal" ? profile.adventure.zones[zone.id]?.resolve : undefined;
  const rank=aid && aid.stage===run.stageIndex+1 ? resolveRank(aid) : 0;
  const fire = stage.role !== "normal" && !profile.adventure.zones[zone.id]?.cleared
    && zone.watchfires?.some(w=>w.stage===run.stageIndex+1 && (!w.hpPressureBp || (profile.adventure.zones[zone.id]?.milestone??0)<w.stage));
  const training=fire && rank===5 && aid?.practice===RESOLVE_TRAINING;
  const build = currentBuild(profile, run.shrine, run.research);
  const clocks=run.elder??elderClocks(profile,profile.clock.simulatedMs-(run.elapsedMs??0));
  if (clocks.length) build.elder=clocks;
  if (run.masteryAtStart !== undefined) build.masteryXp = run.masteryAtStart;
  const instances = equippedInstances(profile, build);
  if (run.relicGear) restoreRelicGear(run.relicGear,build,instances);
  const gear = options.cache ? equippedKey(instances) : "";
  const seed = fightSeed(profile.masterSeed, run.runIndex, run.stageIndex);
  const ruleIds = resolveActiveRuleIds(content, zone, stage, options.contentTimeMs, options.extraRuleIds);
  // Offline catch-up passes `reuseFights: false`: every fight is new, so skip the fight-cache key.
  const useFightCache = options.cache !== undefined && options.reuseFights !== false;
  const key = useFightCache
    ? `${content.hash}|${fire?"fire":""}:${rank}:${training?1:0}|${seed}|${buildKey(build)}${gear}|${run.hp100 ?? "full"}|${zone.id}|${stage.index}|${ruleIds.join(",")}`
      + (run.surgeAtMs === undefined ? "" : `|surge@${run.surgeAtMs}`)
    : "";
  if (useFightCache) {
    const cached = options.cache?.get(key, options.recordEvents);
    if (cached) return cached;
  }

  const hero = resolveCachedHero(content, build, instances, options.cache, gear);
  const record = adventureFightRecord(profile, content, build, { zoneId: zone.id, stageIndex: stage.index, ...(fire && {watchfire:true as const}), ...(rank && {resolveRank:rank}), ...(training && {resolveTraining:true as const}) },
    run.hp100, ruleIds, seed, run.surgeAtMs, instances);
  // Same execution path as the replay tool: live results are replayable by construction.
  const executed = executeRecord(content, record, { recordEvents: options.recordEvents, hero });
  const prepared: PreparedFight = {
    key,
    record,
    hero,
    setup: executed.setup,
    summary: executed.summary,
    events: executed.events,
  };
  if (useFightCache) options.cache?.put(prepared);
  return prepared;
}

// ---------------------------------------------------------------------------
// Run lifecycle
// ---------------------------------------------------------------------------

export function emptyTotals(): RewardTotals {
  return { xp: 0, gold: 0, mastery: 0, items: 0 };
}

export function zoneProgress(profile: Profile, zoneId: string): ZoneProgress {
  let zp = profile.adventure.zones[zoneId];
  if (!zp) {
    zp = { unlocked: false, cleared: false, bestStage: 0, completions: 0, checkpoint: null };
    profile.adventure.zones[zoneId] = zp;
  }
  return zp;
}

export function startRun(
  profile: Profile,
  content: ContentIndex,
  zoneId: string,
  mode: RunMode,
  restMs: number,
): RunState {
  const zone = content.zone(zoneId);
  leaveUniqueEncounter(profile);
  return beginRun(profile, zone, mode, restMs);
}

function beginRun(profile: Profile, zone: ZoneDef, mode: RunMode, restMs: number): RunState {
  const zoneId = zone.id;
  const zp = zoneProgress(profile, zoneId);
  const adv = profile.adventure;
  let run: RunState;
  if (mode === "push" && zp.checkpoint) {
    run = {
      zoneId,
      mode,
      runIndex: zp.checkpoint.runIndex,
      stageIndex: zp.checkpoint.stageIndex,
      hp100: zp.checkpoint.hp100,
      phase: "rest",
      elapsedMs: 0,
      restMs,
      runElapsedMs: 0,
      bestAtStart: zp.bestStage,
      totals: emptyTotals(),
    };
    zp.checkpoint = null;
  } else {
    adv.runCounter += 1;
    profile.stats.runsStarted += 1;
    run = {
      zoneId,
      mode,
      runIndex: adv.runCounter,
      stageIndex: mode === "trail" ? zone.trailStageIndex : 0,
      hp100: null,
      phase: "rest",
      elapsedMs: 0,
      restMs,
      runElapsedMs: 0,
      bestAtStart: zp.bestStage,
      totals: emptyTotals(),
    };
  }
  adv.zoneId = zoneId;
  adv.activity = mode === "push" ? "push" : "farm";
  adv.run = run;
  if (mode !== "trail") zp.bestStage = Math.max(zp.bestStage, run.stageIndex + 1);
  return run;
}

/** Leave the current attempt cleanly. A Push keeps its stage checkpoint. */
export function leaveCurrentRun(profile: Profile): void {
  leaveUniqueEncounter(profile);
  const adv = profile.adventure;
  const run = adv.run;
  if (run && run.mode === "push") {
    zoneProgress(profile, run.zoneId).checkpoint = {
      runIndex: run.runIndex,
      stageIndex: run.stageIndex,
      hp100: run.hp100,
    };
  }
  adv.run = null;
  adv.activity = "idle";
}

export function isFightActive(profile: Profile): boolean {
  if (profile.uniqueEncounters?.preparation) return false;
  const adv = profile.adventure;
  return Boolean(profile.uniqueEncounters?.active || activeBossAttempt(profile))
    || (adv.activity !== "idle" && adv.run !== null && adv.run.phase === "fight");
}

export function upgradeClassGearIfSafe(profile: Profile, content: ContentIndex): void {
  bindLegacyEncounterGear(profile, content);
  if (!isFightActive(profile)) upgradeClassGear(profile, content);
}

/** Apply queued class/gear changes. Only called at safe fight boundaries. */
export function applyPendingBuild(profile: Profile, content: ContentIndex): boolean {
  const upgraded = upgradeClassGear(profile, content);
  const pending = profile.pending;
  if (!pending || profile.uniqueEncounters?.active || (profile.uniqueEncounters?.preparation && pending.activeClassId
    && content.snapshot.previousSharedUniqueCatalog)) return upgraded;
  const character = profile.character;
  const previousClassId = character.activeClassId;
  for (const [id, value] of Object.entries(pending.tempering ?? {})) {
    const copy = findInstance(profile, Number(id));
    if (!copy) continue;
    if (value) copy.tempering = value;
    else delete copy.tempering;
  }
  if (pending.activeClassId !== undefined && pending.activeClassId !== character.activeClassId) {
    if (pending.activeClassId === character.alternateClassId) {
      character.alternateClassId = character.activeClassId;
      character.activeClassId = pending.activeClassId;
    }
  }
  for (const [slot, id] of Object.entries(pending.equipment ?? {})) {
    const key = slot as keyof Profile["equipment"];
    if (id === null || id === undefined) delete profile.equipment[key];
    else {
      const instance = findInstance(profile, id);
      const item = instance && content.items.get(instance.baseId);
      if (item?.slot === key && canUseItem(item, character.activeClassId, instance)) profile.equipment[key] = id;
    }
  }
  if (character.activeClassId !== previousClassId) reconcileEquipment(profile, content);
  for (const [classId, ids] of Object.entries(pending.talents ?? {})) {
    (character.talents ??= {})[classId] = ids;
  }
  if (profile.rift) for (const [cls, art] of Object.entries(pending.riftArts ?? {})) {
    if (art) profile.rift.equipped[cls] = art;
    else delete profile.rift.equipped[cls];
  }
  profile.pending = null;
  return true;
}

function clampHpToBuild(hp100: number | null, maxHp100: number): number | null {
  if (hp100 === null) return null;
  return Math.min(hp100, maxHp100);
}

// ---------------------------------------------------------------------------
// Advancing time
// ---------------------------------------------------------------------------

export type AdventureEvent =
  | { type: "lootHandled"; salvaged: number; merges: number; scrap: number }
  | { type: "uniqueWarning"; occurrenceId: number; zoneId: string }
  | { type: "uniqueStarted"; occurrenceId: number; zoneId: string }
  | { type: "uniqueSettled"; result: UniqueEncounterResult }
  | {
      type: "fightSettled";
      zoneId: string;
      stageIndex: number;
      /** Stage role and fight length (telemetry). */
      role: "normal" | "elite" | "boss";
      durationMs: number;
      mode: RunMode;
      outcome: FightSummary["outcome"];
      xp: number;
      gold: number;
      mastery: number;
      levelsGained: number;
      itemIds: number[];
      buildChanged: boolean;
    }
  | { type: "runStarted"; zoneId: string; mode: RunMode; runIndex: number; stageIndex: number }
  | { type: "zoneCleared"; zoneId: string; firstClear: boolean; unlockedZoneIds: string[]; mode: RunMode; cacheXp?: number;
      /** Actual first-clear cache credit, after account caps, excluding the boss drop. */
      firstCache?: { xp: number; gold: number } }
  | { type: "runEnded"; result: RunResult; record: FightRecord }
  | { type: "fallback"; fromMode: RunMode; toMode: RunMode; zoneId: string }
  | { type: "stopped"; reason: string };

export interface AdvanceOptions {
  /** Optional for historical journals and isolated simulations. */
  worldRules?:1|2;
  /** Offline catch-up: a failed Push falls back to safe Farm instead of stopping. */
  offline: boolean;
  /** Time used to evaluate content availability windows. */
  contentTimeMs: number;
  /** Keep full event logs for the current fight (foreground rendering). */
  recordEvents?: boolean;
  cache?: FightCache;
  /** false for offline catch-up: fights are never revisited, so skip fight caching. */
  reuseFights?: boolean;
  onEvent?: (event: AdventureEvent) => void;
  onTime?: (mode: RunMode, zoneId: string, ms: number) => void;
}

/**
 * Advance the Adventure by `deltaMs` of simulation time.
 * Deterministic: the same profile + content + delta always gives the same result,
 * independent of how the delta is split into calls.
 */
export function advanceAdventure(
  profile: Profile,
  content: ContentIndex,
  deltaMs: number,
  options: AdvanceOptions,
): void {
  if (!Number.isSafeInteger(deltaMs) || deltaMs < 0) throw new Error(`Invalid delta ${deltaMs}`);
  bindLegacyEncounterGear(profile, content);
  let remaining = deltaMs;
  let guard = 0;
  while (remaining > 0) {
    guard += 1;
    if (guard > 10_000_000) throw new Error("advanceAdventure: runaway loop");
    const adv = profile.adventure;
    const run = adv.run;
    if (adv.activity === "idle" || !run) break;

    if (profile.uniqueEncounters?.preparation) {
      remaining -= advanceUniquePreparation(profile, content, run, remaining, options);
      continue;
    }

    if (profile.uniqueEncounters?.active) {
      remaining -= advanceUniqueEncounter(profile, content, run, remaining, options);
      if (!profile.uniqueEncounters.active && applyPendingBuild(profile, content)) {
        run.hp100 = clampHpToBuild(run.hp100, heroStatsFor(profile, content, options.cache).maxHp100);
      }
      continue;
    }

    if (run.phase === "rest") {
      const need = run.restMs - run.elapsedMs;
      if (remaining < need) {
        consume(profile, run, remaining, options);
        remaining = 0;
        break;
      }
      consume(profile, run, need, options);
      remaining -= need;
      // Fight boundary: queued build changes apply before the fight starts.
      if (applyPendingBuild(profile, content)) {
        run.hp100 = clampHpToBuild(run.hp100, heroStatsFor(profile, content, options.cache).maxHp100);
      }
      run.phase = "fight";
      run.elapsedMs = 0;
      if(profile.elder?.order.length)run.elder=elderClocks(profile);
      continue;
    }

    const fight = prepareFight(profile, content, run, {
      contentTimeMs: options.contentTimeMs,
      recordEvents: options.recordEvents === true,
      ...(options.cache ? { cache: options.cache } : {}),
      ...(options.reuseFights === false ? { reuseFights: false } : {}),
    });
    const need = fight.summary.durationMs - run.elapsedMs;
    if (remaining < need) {
      consume(profile, run, remaining, options);
      remaining = 0;
      break;
    }
    consume(profile, run, need, options);
    remaining -= need;
    // Unknown historical catalog IDs can replay through the compatibility
    // fallback, but the stage predates unique encounter eligibility.
    const earnsUniqueTime = fight.record.contentVersion === profile.contentVersion
      && fight.summary.outcome === "victory" && fight.setup.stage.role !== "boss" && fight.setup.zone.uniqueEncounter;
    const classPools = earnsUniqueTime && content.zone(fight.setup.zone.id).uniqueEncounter?.classLootPools;
    let arrival: AdventureEvent | undefined;
    settleFight(profile, content, run, fight, options, classPools ? () => {
      creditUniqueEncounterTime(profile, content, fight.setup.zone.id, fight.summary.durationMs,
        { ...options, onEvent: event => { arrival = event; } }, fight.record.build.classId);
    } : undefined);
    if (arrival) options.onEvent?.(arrival);
    if (earnsUniqueTime && !classPools) {
      creditUniqueEncounterTime(profile, content, fight.setup.zone.id, fight.summary.durationMs, options);
    }
  }
}

function consume(profile: Profile, run: RunState, ms: number, options: AdvanceOptions): void {
  if (ms <= 0) return;
  run.elapsedMs += ms;
  run.runElapsedMs += ms;
  profile.clock.simulatedMs += ms;
  options.onTime?.(run.mode, run.zoneId, ms);
}

function settleFight(
  profile: Profile,
  content: ContentIndex,
  run: RunState,
  fight: PreparedFight,
  options: AdvanceOptions,
  reserveEncounter?: () => void,
): void {
  const fightContent = content.forFightVersion(fight.record.contentVersion);
  const cfg = fightContent.snapshot.config;
  const { zone, stage } = fight.setup;
  const zp = zoneProgress(profile, zone.id);
  const summary = fight.summary;
  const fightClassId = fight.record.build.classId;
  if (options.worldRules === 2) recordDefeats(beginBestiary(profile, content), fight);
  const { shrine, research, elder } = fight.record.build;
  remainingShield(profile, elder, summary.durationMs, summary.guardianLeft100);
  const economy=economyAt(elder,summary.durationMs);
  if (run.elder) delete run.elder;
  if (run.research) delete run.research;
  if (run.relicGear) delete run.relicGear;
  delete run.surgeAtMs;
  if (run.shrine) delete run.shrine;
  delete run.masteryAtStart;
  profile.stats.fights += 1;
  if(options.worldRules)creditLegend(profile,content,summary.durationMs);

  if (summary.outcome === "victory") {
    profile.stats.victories += 1;
    if(zp.resolve?.stage===stage.index+1 && run.mode==="push") delete zp.resolve;
    const lateXp = cfg.lateAdventureXp;
    const level = fight.record.build.characterLevel;
    const rates = roadRates(zone, level);
    const xpRate = journeyRate(zone, level, fightClassId) ?? (lateXp && level >= lateXp.fromLevel ? lateXp.rateBp : rates?.xp ?? BP);
    const reward = stageReward(fightContent, zone, stage, level);
    reward.xp = applyBp(reward.xp, xpRate);
    if (rates) reward.mastery = applyBp(reward.mastery, rates.mastery);
    applyFieldReward(profile, reward);
    reward.gold = monsterStageGold(profile, fight.record, reward.gold);
    if (economy.goldBp) reward.gold = applyBp(reward.gold, BP + economy.goldBp);
    reward.xp = shrineAdventureXp(profile, reward.xp, shrine?.scholar, research?.adventure);
    reward.mastery = shrineMastery(profile, fightClassId, reward.mastery, shrine?.wisdom, research?.mastery);
    reward.xp = applyBp(reward.xp, economy.xp);
    reward.mastery = applyBp(reward.mastery, economy.xp);
    const goldBefore = profile.gold;
    const itemIds: number[] = [];
    if (fight.record.encounter.watchfire && !zp.cleared &&
        (stage.role==="boss" || (zp.milestone??0)<stage.index+1)) {
      const fire = zone.watchfires!.find(w=>w.stage===stage.index+1)!;
      reward.gold += fire.gold;
      reward.mastery += fire.mastery;
    }
    if (zone.stages.length === 20 && stage.role === "elite" && (zp.milestone ?? 0) < stage.index + 1) {
      zp.milestone = stage.index + 1;
      const gear = milestoneGear(fightContent, zone.order, zp.milestone, fightClassId);
      if (gear && Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) {
        itemIds.push(createInstance(profile, gear.id, { isNew: true, provenance: { source: "milestone", zoneId: zone.id, stageIndex: stage.index } }).id);
        run.totals.items++; profile.stats.itemsFound++;
      }
      reward.xp += zone.road?.eliteXp ?? 0;
      reward.gold += zoneMilestoneGold(zone.rewardOrder ?? zone.order, zp.milestone);
    }
    const firstZoneCache = !zp.cleared && run.mode !== "trail" && stage.role === "boss" && !!selectedTarget(profile, fightContent, zone.id, fightClassId);
    const promised = firstZoneCache ? firstZoneSignature(profile, fightContent, zone.id, fightClassId) : undefined;
    if (firstZoneCache && !promised) reward.gold += 1500;
    const levels = grantRewards(profile, content, reward, fightClassId, run.totals);
    const stageGold = profile.gold - goldBefore;
    const target = selectedTarget(profile, fightContent, zone.id, fightClassId);
    if (target && stage.index + 1 >= target.signature!.minTier && stage.role !== "normal") {
      const id = awardTarget(profile, target, lootSeed(profile.masterSeed, run.runIndex, stage.index, "signature"));
      if (id !== undefined) { itemIds.push(id); run.totals.items++; profile.stats.itemsFound++; }
    }
    if (promised && !(profile.discoveries?.[promised.id]?.copies)) {
      const id = grantSignature(profile, promised);
      if (id !== undefined) { itemIds.push(id); run.totals.items++; profile.stats.itemsFound++; }
    }
    const elite = zone.stages.length === 20 && stage.role === "elite";
    const table = elite ? zone.id + "_elite" : stage.role === "boss" ? zone.bossLootTableId : zone.lootTableId;
    const drop = rollLoot(
      profile,
      fightContent,
      table,
      stage.level,
      lootSeed(profile.masterSeed, run.runIndex, run.stageIndex, "loot"),
      { source: "stage", zoneId: zone.id, stageIndex: stage.index, runIndex: run.runIndex },
      elite ? BP : lootChanceScaleBp(cfg.lootFullChanceMs, summary.durationMs),
      fightClassId,
      fight.record.build.characterLevel,
      stage.role === "normal" ? normalDropBonusBp(shrine, research) + (economy.discoveryBp ?? 0) : 0,
      stage.role === "normal" ? economy.loot : BP,
    );
    if (drop) {
      const handled = handleLootDrop(profile, content, drop.id, fightClassId);
      if (handled) options.onEvent?.(handled);
      itemIds.push(drop.id);
      run.totals.items += 1;
      profile.stats.itemsFound += 1;
    }

    if (stage.role === "boss" && run.mode !== "trail") {
      const slot = !zp.cleared ? "boots" : zone.crossingRewards?.find(r => r.clears === zp.completions + 1)?.slot;
      const gift = slot && roadGearFor(fightContent, zone.id, fightClassId, slot);
      if (gift && Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) {
        itemIds.push(createInstance(profile, gift.id, {isNew:true, provenance:{source:"road-gear",zoneId:zone.id,stageIndex:stage.index}}).id);
        run.totals.items++; profile.stats.itemsFound++;
      }
      const extra = rollRoadGear(profile, fightContent, zone.id, fightClassId,
        lootSeed(profile.masterSeed, run.runIndex, stage.index, "set"), stage.index, 1000);
      if (extra) {
        const handled = handleLootDrop(profile,content,extra.id,fightClassId);
        if (handled) options.onEvent?.(handled);
        itemIds.push(extra.id); run.totals.items++; profile.stats.itemsFound++;
      }
    }

    // A ten-stage encounter can finish after the update has been installed.
    // Grant precisely the elite credits that this just-settled fight establishes.
    if (zone.stages.length === 10 && content.zone(zone.id).stages.length === 20 && !zp.cleared && run.mode !== "trail") {
      const credit = stage.role === "boss" ? 15 : stage.role === "elite" ? 5 : 0;
      for (const n of [5, 10, 15]) {
        if (n <= (zp.milestone ?? 0) || n > credit) continue;
        const gear = milestoneGear(content, content.zone(zone.id).order, n, fightClassId);
        if (gear && Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) {
          itemIds.push(createInstance(profile, gear.id, {isNew:true, provenance:{source:"milestone",zoneId:zone.id,stageIndex:n-1}}).id);
          run.totals.items++; profile.stats.itemsFound++;
        }
        grantRewards(profile, content, {xp:0,mastery:0,gold:zoneMilestoneGold(zone.rewardOrder ?? zone.order,n)}, fightClassId,run.totals);
        zp.milestone=n;
      }
      if (credit === 15) zp.bestStage = 20;
    }
    // Reserve after awarding stage loot and before applying a queued class switch.
    reserveEncounter?.();
    const buildChanged = applyPendingBuild(profile, content);
    const maxHp100 = heroStatsFor(profile, content, options.cache).maxHp100;
    const endHp = Math.min(summary.hero.hp100, maxHp100);
    const isFinal = run.stageIndex >= zone.stages.length - 1;
    const isTrail = run.mode === "trail";

    let cacheLevels = 0;
    const clearedEvents: AdventureEvent[] = [];
    if (isFinal && !isTrail) {
      const cache = zone.cache;
      const cacheXp = shrineAdventureXp(profile, applyBp(rates ? zone.road?.training?.cacheXp ?? cache.xp : cache.xp, xpRate), shrine?.scholar, research?.adventure);
      const cacheMastery = shrineMastery(profile, fightClassId, rates ? applyBp(cache.mastery, rates.mastery) : cache.mastery, shrine?.wisdom, research?.mastery);
      const cacheGold = research?.cacheAppraisal ? applyBp(cache.gold,BP + research.cacheAppraisal*400) : cache.gold;
      const beforeGold = profile.gold, beforeXp = profile.character.xp;
      cacheLevels = grantRewards(
        profile,
        content,
        { xp: applyBp(cacheXp, economy.xp) + (zp.cleared ? 0 : zone.road?.bossXp ?? 0), gold: cacheGold + (zp.cleared ? 0 : zone.firstClearGold), mastery: applyBp(cacheMastery, economy.xp) },
        fightClassId,
        run.totals,
      );
      const withCache = fight.setup.enemies[1]?.rootHeal ||
        fight.setup.enemies[0]?.cocoon || fight.setup.enemies[0]?.drakeEruption || fight.setup.enemies[0]?.frostMantle ||
        fight.setup.enemies[0]?.tidalSurge || fight.setup.enemies[0]?.mirrorGuard;
      const credit = !zp.cleared && withCache
        ? { xp: profile.character.xp - beforeXp, gold: profile.gold - beforeGold } : undefined;
      // First clears always roll; repeat clears roll with repeatRollChanceBp (own seed stream).
      const cacheRolls =
        !zp.cleared ||
        rollChance(
          cache.repeatRollChanceBp ?? 10_000,
          lootSeed(profile.masterSeed, run.runIndex, run.stageIndex, "cache/gate"),
        );
      for (let i = 0; cacheRolls && i < cache.rolls; i += 1) {
        const cacheDrop = rollLoot(
          profile,
          fightContent,
          zone.cacheLootTableId ?? zone.bossLootTableId,
          stage.level,
          lootSeed(profile.masterSeed, run.runIndex, run.stageIndex, `cache/${i}`),
          { source: "cache", zoneId: zone.id, stageIndex: stage.index, runIndex: run.runIndex },
          BP,
          fightClassId,
          fight.record.build.characterLevel,
        );
        if (cacheDrop) {
          const handled = handleLootDrop(profile, content, cacheDrop.id, fightClassId);
          if (handled) options.onEvent?.(handled);
          itemIds.push(cacheDrop.id);
          run.totals.items += 1;
          profile.stats.itemsFound += 1;
        }
      }
      const firstClear = !zp.cleared;
      const unlocked: string[] = [];
      if (firstClear) {
        zp.cleared = true;
        for (const next of content.zone(zone.id).unlocks) {
          const np = zoneProgress(profile, next);
          if (!np.unlocked) {
            np.unlocked = true;
            unlocked.push(next);
          }
        }
      }
      zp.completions += 1;
      if(run.mode==="farm")creditPractice(profile,zone);
      zp.checkpoint = null;
      profile.stats.runsCompleted += 1;
      const result: RunResult = {
        kind: "cleared",
        zoneId: zone.id,
        mode: run.mode,
        stage: zone.stages.length,
        stagesTotal: zone.stages.length,
        enemyHp100: 0,
        enemyMaxHp100: sumMaxHp(fight),
        enemiesAlive: 0,
        heroHp100: endHp,
        newBest: false,
        firstClear,
        unlockedZoneIds: unlocked,
        runElapsedMs: run.runElapsedMs,
        totals: { ...run.totals },
      };
      profile.adventure.lastResult = result;
      clearedEvents.push({ type: "zoneCleared", zoneId: zone.id, firstClear, unlockedZoneIds: unlocked, mode: run.mode,
        ...(credit && { firstCache: credit }),
        ...(cacheXp === cache.xp ? {} : { cacheXp }) });
      clearedEvents.push({ type: "runEnded", result, record: fight.record });
    }

    options.onEvent?.({
      type: "fightSettled",
      zoneId: zone.id,
      stageIndex: run.stageIndex,
      role: stage.role,
      durationMs: summary.durationMs,
      mode: run.mode,
      outcome: summary.outcome,
      xp: reward.xp,
      gold: stageGold,
      mastery: reward.mastery,
      levelsGained: levels + cacheLevels,
      itemIds,
      buildChanged,
    });
    for (const e of clearedEvents) options.onEvent?.(e);

    if (isTrail) {
      // The pre-clear trail repeats one encounter; every repeat is a fresh run.
      zp.bestStage = Math.max(zp.bestStage, 1);
      const next = beginRun(profile, content.zone(zone.id), "trail", cfg.restMs);
      options.onEvent?.({ type: "runStarted", zoneId: zone.id, mode: "trail", runIndex: next.runIndex, stageIndex: next.stageIndex });
      return;
    }
    if (isFinal) {
      // Push success farms the zone just completed. Never enters the unlocked zone.
      const next = startRun(profile, content, zone.id, "farm", cfg.completionRestMs);
      options.onEvent?.({ type: "runStarted", zoneId: zone.id, mode: "farm", runIndex: next.runIndex, stageIndex: 0 });
      return;
    }
    const recovery = applyBp(maxHp100, (zone.recoveryBp ?? cfg.recoveryBp) + 100*(research?.campRecovery ?? 0));
    run.hp100 = Math.min(maxHp100, endHp + recovery);
    run.stageIndex += 1;
    run.phase = "rest";
    run.elapsedMs = 0;
    run.restMs = cfg.restMs;
    zp.bestStage = Math.max(zp.bestStage, run.stageIndex + 1);
    return;
  }

  // Defeat or timeout: the run ends. Earned rewards stay; this fight grants nothing.
  profile.stats.defeats += 1;
  const buildChanged = applyPendingBuild(profile, content);
  const alive = summary.enemies.filter((e) => e.alive);
  const stageNumber = run.stageIndex + 1;
  if(run.mode==="push" && stage.role!=="normal")recordSetback(zp,zone,stageNumber);
  const result: RunResult = {
    kind: summary.outcome === "timeout" ? "timeout" : "defeat",
    zoneId: zone.id,
    mode: run.mode,
    stage: stageNumber,
    stagesTotal: zone.stages.length,
    enemyHp100: alive.reduce((sum, e) => sum + e.hp100, 0),
    enemyMaxHp100: sumMaxHp(fight),
    enemiesAlive: alive.length,
    heroHp100: summary.hero.hp100,
    newBest: run.mode !== "trail" && stageNumber > run.bestAtStart,
    firstClear: false,
    unlockedZoneIds: [],
    runElapsedMs: run.runElapsedMs,
    totals: { ...run.totals },
  };
  profile.adventure.lastResult = result;
  if (run.mode === "push") zp.checkpoint = null;
  options.onEvent?.({
    type: "fightSettled",
    zoneId: zone.id,
    stageIndex: run.stageIndex,
    role: stage.role,
    durationMs: summary.durationMs,
    mode: run.mode,
    outcome: summary.outcome,
    xp: 0,
    gold: 0,
    mastery: 0,
    levelsGained: 0,
    itemIds: [],
    buildChanged,
  });
  options.onEvent?.({ type: "runEnded", result, record: fight.record });

  if (!options.offline) {
    profile.adventure.run = null;
    profile.adventure.activity = "idle";
    options.onEvent?.({ type: "stopped", reason: "defeat" });
    return;
  }

  // Offline: never retry risky content. Fall back to safer cleared content.
  const fallback = offlineFallback(profile, content, run);
  if (!fallback) {
    profile.adventure.run = null;
    profile.adventure.activity = "idle";
    options.onEvent?.({ type: "stopped", reason: "no-safe-content" });
    return;
  }
  const next = startRun(profile, content, fallback.zoneId, fallback.mode, cfg.defeatRestMs);
  options.onEvent?.({ type: "fallback", fromMode: run.mode, toMode: fallback.mode, zoneId: fallback.zoneId });
  options.onEvent?.({ type: "runStarted", zoneId: fallback.zoneId, mode: fallback.mode, runIndex: next.runIndex, stageIndex: next.stageIndex });
}

function sumMaxHp(fight: PreparedFight): number {
  return fight.summary.enemies.reduce((sum, e) => sum + e.maxHp100, 0);
}

/**
 * Offline fallback after a failure:
 * - Push failed  -> Farm the strongest cleared zone, else the first zone's trail.
 * - Farm failed  -> step down to a weaker cleared zone, else the trail.
 * - Trail failed -> stop.
 */
export function offlineFallback(
  profile: Profile,
  content: ContentIndex,
  failed: Pick<RunState, "mode" | "zoneId">,
): { zoneId: string; mode: RunMode } | null {
  if (failed.mode === "trail") return null;
  const playable = content.snapshot.zones
    .filter((z) => z.implemented && !z.hidden)
    .sort((a, b) => a.order - b.order);
  const failedOrder = content.zone(failed.zoneId).order;
  const cleared = playable.filter((z) => profile.adventure.zones[z.id]?.cleared === true);
  const candidates =
    failed.mode === "push" ? cleared : cleared.filter((z) => z.order < failedOrder);
  const best = candidates[candidates.length - 1];
  if (best) return { zoneId: best.id, mode: "farm" };
  const first = playable[0];
  return first ? { zoneId: first.id, mode: "trail" } : null;
}
