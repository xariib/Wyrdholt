import type { HuntDef, SeasonDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { BossAttempt, BossProgress, Profile } from "../profile/types";

export const ASHEN_KING_ID = "ashen_king";
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

/** Monday 00:00 UTC starts a new reward window. */
export function huntWeekAt(atMs: number): number {
  return Math.floor((atMs + 3 * DAY_MS) / WEEK_MS);
}

export function huntResetAt(week: number): number {
  return (week + 1) * WEEK_MS - 3 * DAY_MS;
}

export function legacyRiftWindowAt(atMs: number): { index: number; half: 0 | 1; endsAtMs: number } {
  const week = huntWeekAt(atMs);
  const monday = huntResetAt(week);
  const thursday = monday - 4 * DAY_MS;
  const half = atMs < thursday ? 0 : 1;
  return { index: week * 2 + half, half, endsAtMs: half === 0 ? thursday : monday };
}

export function riftWindowAt(atMs: number) {
  const index = Math.floor(atMs / DAY_MS);
  return { index, endsAtMs: (index + 1) * DAY_MS };
}

export function dailyHuntsAt(content: ContentIndex, atMs: number) {
  const day = riftWindowAt(atMs).index;
  const rosters = new Map<string, HuntDef[]>();
  for (const hunt of content.hunts.values()) {
    const key = hunt.rift ? "rift" : hunt.boss.unlockZoneId;
    const roster = rosters.get(key) ?? [];
    roster.push(hunt);
    rosters.set(key, roster);
  }
  return [...rosters.values()].flatMap(roster => roster.filter(hunt =>
    hunt.dailySlot === undefined
      ? !hunt.rift || hunt.rift.half === legacyRiftWindowAt(atMs).half
      : hunt.dailySlot === day % roster.length));
}

export function riftUnlocked(profile: Profile): boolean {
  const fields = profile.adventure.zones.greenfields;
  return !!fields && (fields.cleared || fields.bestStage >= 6);
}

export function bossProgress(profile: Profile, bossId: string): BossProgress | undefined {
  return bossId === ASHEN_KING_ID ? profile.ashenKing : profile.longTerm?.ladders[bossId];
}

export function activeBossAttempt(profile: Profile): BossAttempt | undefined {
  if (profile.ashenKing?.active) return profile.ashenKing.active;
  for (const progress of Object.values(profile.longTerm?.ladders ?? {})) {
    if (progress.active) return progress.active;
  }
  return undefined;
}

export function promotionCleared(profile: Profile, classId: string): boolean {
  return profile.longTerm?.ladders[`trial_${classId}`]?.highestClearedTier === 1;
}

export function currentSeason(content: ContentIndex, atMs: number): SeasonDef | undefined {
  return [...content.seasons.values()].find(s => s.startMs <= atMs && atMs < s.endMs);
}

export function seasonTierOpenAt(season: SeasonDef, tier: number): number {
  return season.startMs + (tier - 1) * season.tierIntervalMs;
}
