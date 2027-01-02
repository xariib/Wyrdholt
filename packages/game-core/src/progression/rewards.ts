import type { StageDef, ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { characterLevelFromXp } from "../character/progression";
import { mulDivRound } from "../math/fixed";
import type { Profile, RewardTotals } from "../profile/types";

export interface StageReward {
  xp: number;
  gold: number;
  mastery: number;
}

/** Apply a server-issued dungeon or raid credit without changing XP or Mastery. */
export function grantPartyGold(profile: Profile, gold: number): boolean {
  if (!Number.isSafeInteger(gold) || gold <= 0 || !Number.isSafeInteger(profile.gold + gold)) return false;
  profile.gold += gold;
  return true;
}

/** Applies to stages and caches. Flat, one-time milestones are added after multipliers. */
export function roadRates(zone: ZoneDef, level: number) {
  if (!zone.road || level >= 25) return undefined;
  return { xp: level < 18 ? 15000 : 30000, mastery: 15000 };
}

/** Both stage and cache settle against the class and level locked at fight start. */
export function journeyRate(zone: ZoneDef, level: number, classId: string): number | undefined {
  const curve = zone.journeyXp;
  if (!curve) return undefined;
  const rank = level - curve.from;
  const rate = curve.rates[rank];
  if (rate === undefined) return undefined;
  const bonus = (curve.classBp[classId] ?? 10000) - 10000;
  const fade = Math.min(5, curve.rates.length - rank);
  return mulDivRound(rate, 50000 + bonus * fade, 50000);
}

export function stageReward(content: ContentIndex, zone: ZoneDef, stage: StageDef, level?: number): StageReward {
  const cfg = content.snapshot.config;
  const r = zone.stageRewards;
  const base10 = r.masteryBase10 ?? cfg.masteryStageBase10;
  const perLevel10 = r.masteryPerLevel10 ?? cfg.masteryStagePerLevel10;
  let mastery = mulDivRound(base10 + perLevel10 * stage.level, 1, 10);
  const training = level !== undefined && roadRates(zone, level) ? zone.road?.training : undefined;
  let xp = (training?.xpBase ?? r.xpBase) + r.xpPerLevel * stage.level;
  let gold = r.goldBase + r.goldPerLevel * stage.level;
  if (stage.role === "boss") {
    const m = r.bossMultiplier ?? 1;
    xp *= m;
    gold *= m;
    mastery *= cfg.masteryBossMultiplier;
  } else if (stage.role === "elite") {
    const m = r.eliteMultiplier ?? 1;
    xp *= m;
    gold *= m;
    mastery *= m;
  }
  return { xp, gold, mastery };
}

/**
 * Grant XP, gold and Class Mastery XP. Mastery goes to the class that fought.
 * Level-ups never restore HP. Returns the number of levels gained.
 */
export function grantRewards(
  profile: Profile,
  content: ContentIndex,
  reward: StageReward,
  masteryClassId: string,
  totals?: RewardTotals,
): number {
  const character = profile.character;
  const before = character.level;
  const cap = content.levelTotals[content.levelTotals.length - 1] ?? 0;
  character.xp = Math.min(cap, character.xp + reward.xp);
  character.level = characterLevelFromXp(content, character.xp);
  const gold = Math.min(reward.gold, Number.MAX_SAFE_INTEGER - profile.gold);
  profile.gold += gold;
  const cls = content.classDef(masteryClassId);
  const masteryTotals = content.masteryTotals(cls.masteryTrackId);
  const masteryCap = masteryTotals[masteryTotals.length - 1] ?? 0;
  character.masteryXp[masteryClassId] = Math.min(
    masteryCap,
    (character.masteryXp[masteryClassId] ?? 0) + reward.mastery,
  );
  if (totals) {
    totals.xp += reward.xp;
    totals.gold += gold;
    totals.mastery += reward.mastery;
  }
  return character.level - before;
}
