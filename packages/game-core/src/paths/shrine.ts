import type { ShrineRanks } from "@emberbound/shared-types";
import { BP } from "../math/fixed";
import type { Profile } from "../profile/types";

export const SHRINE = {
  oak: ["Heart of Oak", "HP", 1, 10],
  edge: ["Hunter's Edge", "Attack", 0.5, 10],
  roots: ["Iron Roots", "Armor", 1, 10],
  scholar: ["Scholar's Flame", "Adventure XP", 2, 10],
  wisdom: ["Ancient Wisdom", "Mastery", 2, 10],
  pathfinder: ["Pathfinder", "Drop chance (pp)", 1, 5],
} as const satisfies Record<keyof ShrineRanks, readonly [string, string, number, number]>;
export type ShrineId = keyof typeof SHRINE;

export function validShrine(value: unknown): value is ShrineRanks {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.entries(value).every(([id, rank]) => Object.hasOwn(SHRINE, id)
      && Number.isSafeInteger(rank) && rank >= 1 && rank <= SHRINE[id as ShrineId][3]);
}

/** Call immediately before purchasing. Path, Solo Boss and unique fights
 * already hold a detached record. Adventure reconstructs from the live build. */
export function pinShrine(profile: Profile): void {
  const run = profile.adventure.run;
  if (run?.phase === "fight") run.shrine ??= { ...profile.paths?.shrine };
}

function masteryBonus(profile: Profile, classId: string, mastery: number, rank: number, research: number): number {
  return mastery * (200 * rank + 100 * research) + (profile.paths?.shrineRemainders?.mastery?.[classId] ?? 0);
}

/** Project a new Hunt or Rift without consuming this class's fractional credit. */
export function previewShrineMastery(profile: Profile, classId: string, mastery: number): number {
  const bonus = masteryBonus(profile, classId, mastery, profile.paths?.shrine.wisdom ?? 0, profile.library?.levels.mastery ?? 0);
  return mastery + Math.floor(bonus / BP);
}

/** Carry fractions between victories. Rounding each 2–4 Mastery award would
 * otherwise erase the first several levels of Ancient Wisdom in Greenfields. */
export function shrineMastery(profile: Profile, classId: string, mastery: number, rank = 0, research = 0): number {
  if ((!rank && !research) || !mastery || !profile.paths) return mastery;
  const remainders = profile.paths.shrineRemainders ??= {};
  const byClass = remainders.mastery ??= {};
  const bonus = masteryBonus(profile, classId, mastery, rank, research);
  byClass[classId] = bonus % BP;
  return mastery + Math.floor(bonus / BP);
}

export function shrineAdventureXp(profile: Profile, xp: number, rank = 0, research = 0): number {
  if ((!rank && !research) || !xp || !profile.paths) return xp;
  const remainders = profile.paths.shrineRemainders ??= {};
  const bonus = xp * (200 * rank + 100 * research) + (remainders.xp ?? 0);
  remainders.xp = bonus % BP;
  return xp + Math.floor(bonus / BP);
}
