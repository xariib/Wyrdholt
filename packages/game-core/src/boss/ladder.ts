import { awardTarget, selectedTarget } from "../loot/targets";
import type { BossFightRecord } from "@emberbound/shared-types";
import { applyPendingBuild, leaveCurrentRun, offlineFallback, startRun } from "../adventure/run";
import type { ContentIndex } from "../content";
import { remainingShield } from "../elder/arms";
import { economyAt } from "../elder/timeline";
import { applyBp } from "../math/fixed";
import { masteryRank } from "../character/progression";
import type { BossEncounterSetup } from "../encounter/budget";
import { createInstance } from "../items/inventory";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import type { BossAttempt, BossProgress, BossResult, Profile } from "../profile/types";
import { checkRecordCompatibility, executeRecord, ReplayMismatchError, type ExecutedFight } from "../replay/replay";
import { grantRewards } from "../progression/rewards";
import { shrineMastery } from "../paths/shrine";
import { BOSS_SAVE_SCHEMA_VERSION, LONG_TERM_SAVE_SCHEMA_VERSION, RIFT_SAVE_SCHEMA_VERSION, TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { createBossFightRecord } from "./attempt";
import { ASHEN_KING_ID, activeBossAttempt, bossProgress, dailyHuntsAt, legacyRiftWindowAt, huntWeekAt, riftUnlocked, riftWindowAt, seasonTierOpenAt } from "./progress";

export interface PreparedBossFight extends ExecutedFight<BossEncounterSetup> {
  key: string;
  record: BossFightRecord;
}

export type BossFightCache = WeakMap<BossFightRecord, PreparedBossFight>;

export function prepareBossFight(
  content: ContentIndex,
  attempt: BossAttempt,
  recordEvents: boolean,
  cache?: BossFightCache,
): PreparedBossFight | null {
  const { record } = attempt;
  const cached = cache?.get(record);
  if (cached && (!recordEvents || cached.events !== null)) return cached;
  try {
    checkRecordCompatibility(content, record);
  } catch (error) {
    if (error instanceof ReplayMismatchError) return null;
    throw error;
  }
  const fight = { ...executeRecord(content, record, { recordEvents }), key: sha256Hex(canonicalJson(record)), record };
  cache?.set(record, fight);
  return fight;
}

export function startBossAttempt(profile: Profile, content: ContentIndex, tier: number, autoPush: boolean, bossId = ASHEN_KING_ID, atMs = 0, targetFarm?: string): string | null {
  const boss = content.soloBosses.get(bossId);
  const hunt = content.hunts.get(bossId);
  if (!boss || (bossId !== ASHEN_KING_ID && !bossId.startsWith("trial_") && !content.seasons.has(bossId) && !hunt)) return "Unknown challenge.";
  const progress = bossProgress(profile, bossId);
  if (hunt?.rift) {
    if (!riftUnlocked(profile)) return "Defeat the Greenfields stage 5 elite to enter a Rift.";
  } else if (!profile.adventure.zones[boss.unlockZoneId]?.cleared) return `Clear ${content.zone(boss.unlockZoneId).name} to challenge ${boss.name}.`;
  if (activeBossAttempt(profile)) return "A challenge attempt is already in progress.";
  const nextTier = (progress?.highestClearedTier ?? 0) + 1;
  const classAtEntry = profile.pending?.activeClassId ?? profile.character.activeClassId;
  if (targetFarm && (targetFarm !== selectedTarget(profile, content, bossId, classAtEntry)?.id
    || (hunt ? (progress?.huntCompletedDay ?? progress?.huntCompletedWeek) === undefined || tier !== 1 : tier !== progress?.highestClearedTier || tier < 1))) return "Clear this activity tier before farming its target.";
  if (!targetFarm && !boss.endless && nextTier > boss.tiers.length) return `You have cleared ${boss.name}.`;
  if ((!targetFarm && tier !== nextTier) || typeof autoPush !== "boolean" || (autoPush && bossId !== ASHEN_KING_ID)) return "Choose the next available challenge tier.";
  if (progress?.attemptCount === Number.MAX_SAFE_INTEGER) return "The challenge attempt counter is full.";

  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const promotion = content.promotions.get(classId);
  if (bossId.startsWith("trial_") && (promotion?.boss.id !== bossId
    || profile.character.level < promotion.level
    || masteryRank(content, classId, profile.character.masteryXp[classId] ?? 0) < promotion.mastery)) {
    return "Meet the trial requirements and make that class active first.";
  }
  const season = content.seasons.get(bossId);
  const time = Math.max(atMs, profile.clock.lastSettledWallMs);
  const daily = hunt?.dailySlot !== undefined;
  const schedule = daily ? riftWindowAt(time) : legacyRiftWindowAt(time);
  const period = daily ? schedule.index : huntWeekAt(time);
  if (hunt) {
    if (!Number.isSafeInteger(time) || time < 0) return "The Hunt clock is unavailable.";
    if (!dailyHuntsAt(content, time).includes(hunt)) return "This challenge is closed.";
    const entered = daily ? progress?.huntDay : progress?.huntWeek;
    const claimed = daily ? progress?.huntCompletedDay : progress?.huntCompletedWeek;
    if ((entered ?? -1) > period || (!targetFarm && (claimed ?? -1) >= period)) return "This Hunt reward has already been claimed.";
    if (hunt.rift && schedule.index < (profile.rift?.latestWindow ?? -1)) return "This Rift is closed.";
    if (hunt.rift && !Number.isSafeInteger((profile.rift?.shards ?? 0) + hunt.rift.shards)) return "Rift Shard balance is full.";
  }
  if (hunt && (!hunt.rewards[classId] || !Number.isSafeInteger(profile.inventory.nextInstanceId + 1))) return "The Hunt reward cannot be added.";
  if (season && (!Number.isSafeInteger(time) || time < seasonTierOpenAt(season, tier) || time >= season.endMs)) {
    return "This seasonal tier is currently closed.";
  }

  leaveCurrentRun(profile);
  profile.adventure.lastResult = null;
  applyPendingBuild(profile, content);
  const state = progress ?? { version: 1, highestClearedTier: 0, attemptCount: 0, active: null, lastResult: null };
  if (bossId === ASHEN_KING_ID) {
    profile.ashenKing = state;
    profile.schema = Math.max(profile.schema, BOSS_SAVE_SCHEMA_VERSION);
  } else {
    const longTerm = profile.longTerm ??= { version: 1, ladders: {} };
    longTerm.ladders[bossId] = state;
    profile.schema = Math.max(profile.schema, hunt ? TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION : LONG_TERM_SAVE_SCHEMA_VERSION);
  }
  if (!targetFarm && hunt) {
    if (daily) state.huntDay = period;
    else state.huntWeek = period;
  }
  if (hunt?.rift) {
    const rift = profile.rift ??= { shards: 0, latestWindow: schedule.index, ranks: {}, equipped: {} };
    rift.latestWindow = schedule.index;
    profile.schema = Math.max(profile.schema, RIFT_SAVE_SCHEMA_VERSION);
  }
  beginAttempt(profile, content, state, bossId, tier, autoPush);
  if (targetFarm) {
    state.active!.targetFarm = targetFarm;
    state.active!.startedAtMs = time;
    state.active!.closesAtMs = season?.endMs ?? (hunt ? schedule.endsAtMs : Number.MAX_SAFE_INTEGER);
  }
  return null;
}

function beginAttempt(profile: Profile, content: ContentIndex, state: BossProgress, bossId: string, tier: number, autoPush: boolean): void {
  const attemptIndex = state.attemptCount + 1;
  const record = createBossFightRecord(profile, content, { bossId, tier, attemptIndex });
  state.active = { record, autoPush, elapsedMs: 0 };
  state.attemptCount = attemptIndex;
}

import { grantDust } from "../library/profile";
interface AdvanceBossOptions {
  onBossTime?: (ms:number)=>void;
  offline: boolean;
  recordEvents?: boolean;
  bossCache?: BossFightCache;
  onBossResult?: (result: BossResult) => void;
}

/** Consume time on the active boss ladder and return the time available to Adventure. */
export function advanceBoss(profile: Profile, content: ContentIndex, deltaMs: number, options: AdvanceBossOptions): number {
  const bossId = activeBossAttempt(profile)?.record.encounter.bossId;
  if (!bossId) return deltaMs;
  const state = bossProgress(profile, bossId);
  let remaining = deltaMs;
  while (remaining > 0 && state?.active) {
    const attempt = state.active;
    const fight = prepareBossFight(content, attempt, options.recordEvents === true, options.bossCache);
    const elapsed = fight ? Math.min(remaining, Math.max(0, fight.summary.durationMs - attempt.elapsedMs)) : 0;
    attempt.elapsedMs += elapsed;
    profile.clock.simulatedMs += elapsed;
    remaining -= elapsed;
    options.onBossTime?.(elapsed);
    if (fight && attempt.elapsedMs < fight.summary.durationMs) break;
    if (fight) remainingShield(profile,attempt.record.build.elder,fight.summary.durationMs,fight.summary.guardianLeft100);

    const tier = attempt.record.encounter.tier;
    const outcome = fight?.summary.outcome ?? "interrupted";
    const enemies = fight?.summary.enemies ?? [];
    const result: BossResult = { tier, outcome, enemyHp100: enemies.reduce((n, e) => n + e.hp100, 0), enemyMaxHp100: enemies.reduce((n, e) => n + e.maxHp100, 0) };
    if (!attempt.targetFarm) state.lastResult = result;
    state.active = null;
    if (fight) {
      profile.stats.fights += 1;
      if (outcome === "victory") {
        profile.stats.victories += 1;
        const fightContent = content.forFightVersion(attempt.record.contentVersion);
        const hunt = fightContent.hunts.get(bossId);
        const target = selectedTarget(profile, fightContent, bossId, attempt.record.build.classId);
        const entered = state.huntDay ?? state.huntWeek;
        const claimed = state.huntDay === undefined ? state.huntCompletedWeek : state.huntCompletedDay;
        const payoutDue = hunt && !attempt.targetFarm && entered !== undefined && (claimed ?? -1) < entered;
        if ((!payoutDue || Number.isSafeInteger(profile.inventory.nextInstanceId + 2)) && target && tier >= target.signature!.minTier && (!attempt.targetFarm || attempt.targetFarm === target.id)) {
          const id = awardTarget(profile, target, attempt.record.seed);
          if (id !== undefined) { result.signatureId = id; profile.stats.itemsFound++; }
        }
        if (!hunt && !attempt.targetFarm) {
          state.highestClearedTier = tier;
          const boss = fightContent.soloBosses.get(bossId)!;
          if (boss.endless && tier > boss.tiers.length) grantRewards(profile, content, { xp: 0, mastery: 0, gold: boss.endless.goldStep * Math.min(tier, 100000) }, attempt.record.build.classId);
        }
        else if (payoutDue) {
          grantDust(profile,"hunt");
          const classId = attempt.record.build.classId;
          if (hunt.rift) {
            profile.rift!.shards += hunt.rift.shards;
            const bests = state.riftBests ??= {};
            const best = bests[classId], level = attempt.record.build.characterLevel, durationMs = fight.summary.durationMs;
            if (!best || level > best.level || level === best.level && durationMs < best.durationMs) bests[classId] = { level, durationMs };
          }
          const mastery = shrineMastery(profile, classId, hunt.mastery, attempt.record.build.shrine?.wisdom, attempt.record.build.research?.mastery);
          const {xp}=economyAt(attempt.record.build.elder,attempt.elapsedMs);
          grantRewards(profile, fightContent, { xp: applyBp(hunt.xp,xp), gold: hunt.gold, mastery: applyBp(mastery,xp) }, classId);
          result.huntRewardId = createInstance(profile, hunt.rewards[classId]!, { isNew: true, provenance: { source: bossId } }).id;
          if (fightContent.snapshot.previousCatalog) {
            const id = hunt.rewards[classId]!;
            const history = (profile.discoveries ??= {})[id] ??= { misses:0, copies:0 };
            history.copies++;
          }
          profile.stats.itemsFound += 1;
          if (state.huntDay !== undefined) state.huntCompletedDay = state.huntDay;
          else state.huntCompletedWeek = state.huntWeek;
          const trained = profile.character.huntTalentClasses ?? [];
          if (!hunt.rift && fightContent.talentTrees.has(classId) && !trained.includes(classId)) {
            profile.character.huntTalentClasses = [...trained, classId].sort();
          }
        }
      } else {
        profile.stats.defeats += 1;
      }
    }
    applyPendingBuild(profile, content);
    const boss = content.soloBosses.get(bossId);
    const endTime = (attempt.startedAtMs ?? 0) + attempt.elapsedMs;
    if (attempt.targetFarm && outcome === "victory" && result.signatureId === undefined && endTime < attempt.closesAtMs!
      && state.attemptCount < Number.MAX_SAFE_INTEGER && selectedTarget(profile, content, bossId, profile.character.activeClassId)?.id === attempt.targetFarm) {
      beginAttempt(profile, content, state, bossId, tier, false);
      Object.assign(state.active!, { targetFarm: attempt.targetFarm, startedAtMs: endTime, closesAtMs: attempt.closesAtMs });
    } else if (bossId === ASHEN_KING_ID && !attempt.targetFarm && outcome === "victory" && attempt.autoPush && !options.offline && boss && (boss.endless || tier < boss.tiers.length)
      && state.attemptCount < Number.MAX_SAFE_INTEGER) {
      beginAttempt(profile, content, state, bossId, tier + 1, true);
    } else {
      const farm = offlineFallback(profile, content, { mode: "push", zoneId: boss?.unlockZoneId ?? profile.adventure.zoneId });
      if (farm) startRun(profile, content, farm.zoneId, farm.mode, content.snapshot.config.restMs);
    }
    options.onBossResult?.(result);
  }
  return remaining;
}
