import type { ContentIndex } from "../content";
import { FightCache, upgradeClassGearIfSafe, type AdventureEvent } from "../adventure/run";
import { ASHEN_KING_ID, activeBossAttempt } from "../boss/progress";
import { settleLibrary } from "../library/profile";
import { advanceGame } from "../game";
import { findInstance } from "../items/inventory";
import type { Activity, BossResult, Profile, RunMode, UniqueEncounterResult } from "../profile/types";

export interface OfflineOptions {
  worldRules?:1|2;
  onBossResult?: (result: BossResult)=>void;
  onEvent?: (event: AdventureEvent) => void;
}

export interface OfflineSummary {
  requestedMs: number;
  simulatedMs: number;
  capped: boolean;
  activityAtStart: Activity;
  zoneAtStart: string;
  push: { status: "none" | "cleared" | "failed"; zoneId: string | null; stage: number; stagesTotal: number; enemyHp100: number; enemyMaxHp100: number };
  boss?: { bossId?: string; tier: number; ms: number; result: BossResult | null };
  lootHandled?: { salvaged: number; merges: number; scrap: number };
  uniqueResults?: UniqueEncounterResult[];
  unlockedZoneIds: string[];
  /** Time spent per activity target, in order of first use. */
  segments: { mode: RunMode; zoneId: string; ms: number }[];
  fights: number;
  victories: number;
  defeats: number;
  xp: number;
  gold: number;
  mastery: number;
  riftShards?: number;
  research?: {completed:number; paidGold:number; dust:number};
  levelBefore: number;
  levelAfter: number;
  itemsFound: number;
  gearByRarity?: Record<string, number>;
  /** At most `notableOfflineMax` distinct notable finds (rarity first). */
  notableInstanceIds: number[];
  otherItems: number;
  stoppedReason: string | null;
}

/**
 * Simulate `elapsedMs` of absence, capped by content, with the same pipeline
 * as online play. Offline Push continues the current zone; on failure it stops
 * risky Push and farms safe content; on success it farms the completed zone and
 * never enters the newly unlocked zone.
 */
export function simulateOffline(
  profile: Profile,
  content: ContentIndex,
  elapsedMs: number,
  contentTimeMs: number,
  options?: OfflineOptions,
): OfflineSummary {
  const firstNewId = profile.inventory.nextInstanceId;
  const goldBefore = profile.gold;
  const dustBefore = profile.aetherDust??0;
  const priorHistory = profile.library?.history.length??0;
  const payments = () => profile.library ? profile.library.history.reduce((sum,row)=>sum+row.gold,0)
    + profile.library.slots.reduce((sum,slot)=>sum+(slot.job?.gold??0),0) : 0;
  const paidBefore=payments();
  upgradeClassGearIfSafe(profile, content);
  const cfg = content.snapshot.config;
  const simulatedMs = Math.max(0, Math.min(elapsedMs, cfg.offlineCapMs));
  const adv = profile.adventure;
  const summary: OfflineSummary = {
    requestedMs: elapsedMs,
    simulatedMs,
    capped: elapsedMs > cfg.offlineCapMs,
    activityAtStart: adv.activity,
    zoneAtStart: adv.zoneId,
    push: { status: "none", zoneId: null, stage: 0, stagesTotal: 0, enemyHp100: 0, enemyMaxHp100: 0 },
    unlockedZoneIds: [],
    segments: [],
    fights: 0,
    victories: 0,
    defeats: 0,
    xp: 0,
    gold: 0,
    mastery: 0,
    levelBefore: profile.character.level,
    levelAfter: profile.character.level,
    itemsFound: 0,
    notableInstanceIds: [],
    otherItems: 0,
    stoppedReason: null,
  };
  const found: number[] = [];

  const onEvent = (event: AdventureEvent): void => {
    options?.onEvent?.(event);
    switch (event.type) {
      case "lootHandled": {
        const totals = summary.lootHandled ??= { salvaged: 0, merges: 0, scrap: 0 };
        totals.salvaged += event.salvaged;
        totals.merges += event.merges;
        totals.scrap += event.scrap;
        break;
      }
      case "uniqueSettled":
        (summary.uniqueResults ??= []).push(event.result);
        summary.fights++;
        if (event.result.outcome === "victory") summary.victories++;
        else summary.defeats++;
        if (event.result.reward) found.push(event.result.reward.instanceId);
        break;
      case "fightSettled":
        summary.fights += 1;
        if (event.outcome === "victory") summary.victories += 1;
        else summary.defeats += 1;
        summary.xp += event.xp;
        summary.gold += event.gold;
        summary.mastery += event.mastery;
        for (const id of event.itemIds) found.push(id);
        break;
      case "zoneCleared":
        if (event.mode === "push") {
          summary.push.status = "cleared";
          summary.push.zoneId = event.zoneId;
        }
        for (const z of event.unlockedZoneIds) summary.unlockedZoneIds.push(z);
        break;
      case "runEnded": {
        const r = event.result;
        if (r.kind === "cleared") break;
        if (r.mode === "push" && summary.push.status === "none") {
          summary.push = {
            status: "failed",
            zoneId: r.zoneId,
            stage: r.stage,
            stagesTotal: r.stagesTotal,
            enemyHp100: r.enemyHp100,
            enemyMaxHp100: r.enemyMaxHp100,
          };
        }
        break;
      }
      case "stopped":
        summary.stoppedReason = event.reason;
        break;
      case "fallback":
      case "runStarted":
        break;
    }
  };
  const onTime = (mode: RunMode, zoneId: string, ms: number): void => {
    const last = summary.segments[summary.segments.length - 1];
    if (last && last.mode === mode && last.zoneId === zoneId) last.ms += ms;
    else summary.segments.push({ mode, zoneId, ms });
  };

  const xpBefore = profile.character.xp;
  const shardsBefore = profile.rift?.shards ?? 0;
  const masteryBefore = sumValues(profile.character.masteryXp);
  const activeBoss = activeBossAttempt(profile);
  if (simulatedMs > 0 && (activeBoss || adv.activity !== "idle")) {
    const bossId = activeBoss?.record.encounter.bossId;
    const boss = activeBoss ? {
      ...(bossId && bossId !== ASHEN_KING_ID ? { bossId } : {}),
      tier: activeBoss.record.encounter.tier, ms: 0, result: null as BossResult | null,
    } : null;
    const bossMs = advanceGame(profile, content, simulatedMs, {
      ...(options?.worldRules && {worldRules:options.worldRules}),
      offline: true,
      libraryThroughMs:contentTimeMs-(elapsedMs-simulatedMs),
      contentTimeMs,
      cache: new FightCache(2),
      reuseFights: false,
      onEvent,
      onTime,
      onBossResult: (result) => {
        options?.onBossResult?.(result);
        if (boss) boss.result = result;
        if (result.signatureId !== undefined) found.push(result.signatureId);
        if (result.huntRewardId !== undefined) found.push(result.huntRewardId);
        if (result.outcome === "interrupted") return;
        summary.fights += 1;
        if (result.outcome === "victory") summary.victories += 1;
        else summary.defeats += 1;
      },
    });
    if (boss) summary.boss = { ...boss, ms: bossMs };
  } else if (adv.activity === "idle") {
    summary.stoppedReason = "idle";
  }
  // Research continues even when Farm is idle or its offline cap has elapsed.
  if (profile.library) settleLibrary(profile,contentTimeMs);
  // Authoritative totals (include completion caches and first-clear gold).
  summary.xp = profile.character.xp - xpBefore;
  summary.gold = profile.gold - goldBefore;
  if (profile.library) {
    const completed=profile.library.history.length-priorHistory;
    const paidGold=payments()-paidBefore;
    const dust=(profile.aetherDust??0)-dustBefore;
    if (completed || paidGold || dust) summary.research={completed,paidGold,dust};
  }
  const shardsEarned = (profile.rift?.shards ?? 0) - shardsBefore;
  if (shardsEarned > 0) summary.riftShards = shardsEarned;
  summary.mastery = sumValues(profile.character.masteryXp) - masteryBefore;
  summary.levelAfter = profile.character.level;
  if (content.snapshot.previousCatalog) {
    // Include migration grants made at a safe boundary as well as fight drops.
    found.length = 0;
    // A fight suspended before catch-up reserved its ID before firstNewId.
    for (const result of summary.uniqueResults ?? []) {
      if (result.reward && result.reward.instanceId < firstNewId) found.push(result.reward.instanceId);
    }
    for (const copy of profile.inventory.instances) if (copy.id >= firstNewId) found.push(copy.id);
    summary.gearByRarity = {};
  }
  summary.itemsFound = found.length;
  for (const id of found) {
    const instance = findInstance(profile, id);
    if (!instance || !summary.gearByRarity) continue;
    const rarity = content.item(instance.baseId).rarity;
    summary.gearByRarity[rarity] = (summary.gearByRarity[rarity] ?? 0) + 1;
  }
  summary.notableInstanceIds = pickNotable(profile, content, found);
  summary.otherItems = found.length - summary.notableInstanceIds.length;
  profile.stats.offlineSettlements += 1;
  return summary;
}

/**
 * Settle wall-clock time since the last settlement. Idempotent: settling the
 * same moment twice grants nothing the second time. A clock that moved
 * backwards settles nothing.
 */
export function settleOffline(
  profile: Profile,
  content: ContentIndex,
  nowWallMs: number,
  contentTimeMs = nowWallMs,
  options?: OfflineOptions,
): OfflineSummary {
  const elapsed = Math.max(0, nowWallMs - profile.clock.lastSettledWallMs);
  const summary = simulateOffline(profile, content, elapsed, contentTimeMs, options);
  profile.clock.lastSettledWallMs = Math.max(profile.clock.lastSettledWallMs, nowWallMs);
  return summary;
}

function sumValues(record: Record<string, number>): number {
  let total = 0;
  for (const v of Object.values(record)) total += v;
  return total;
}

function pickNotable(profile: Profile, content: ContentIndex, ids: readonly number[]): number[] {
  const max = content.snapshot.config.notableOfflineMax;
  const candidates: { id: number; order: number; baseId: string }[] = [];
  for (const id of ids) {
    const instance = findInstance(profile, id);
    if (!instance) continue;
    const item = content.item(instance.baseId);
    const rarity = content.rarity(item.rarity);
    const fillsEmptySlot = profile.equipment[item.slot] === undefined;
    if (!rarity.notable && !fillsEmptySlot) continue;
    candidates.push({ id, order: rarity.notable ? rarity.order + 100 : rarity.order, baseId: instance.baseId });
  }
  candidates.sort((a, b) => b.order - a.order || a.id - b.id);
  const picked: number[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (seen.has(c.baseId)) continue;
    seen.add(c.baseId);
    picked.push(c.id);
    if (picked.length >= max) break;
  }
  return picked;
}
