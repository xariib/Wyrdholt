import type { BuildSnapshot, ResearchRanks, ShrineRanks } from "@emberbound/shared-types";
import { CLASS_PROJECT_IDS, classProject, validClassStudies } from "./classes";
import { applyBp, BP } from "../math/fixed";
import type { Profile } from "../profile/types";
import { RESEARCH, researchEffects } from "./research";
import { MONSTER_IDS } from "../bestiary/research";
import { CHALLENGE_IDS } from "../paths/studies";
import { GENERAL_BUILD_IDS } from "./general";

const ranks = ["weapon", "haste", "precision", "vitality", "armor", "healing", "adventure", "mastery", "discovery",
  ...MONSTER_IDS, ...CLASS_PROJECT_IDS, ...GENERAL_BUILD_IDS] as const;
const allRanks = [...ranks, ...CHALLENGE_IDS];

/** Leave pre-research records byte-identical. Library operations and Forge prices
 * do not participate in combat and must not invalidate fight caches. */
export function fightResearch(levels?: ResearchRanks, classId?: string): ResearchRanks | undefined {
  if (!levels) return;
  const result: ResearchRanks = {};
  for (const id of ranks) if (levels[id]) {
    const cls = classProject(id);
    if (!cls || cls === classId) result[id] = levels[id];
  }
  if (Object.keys(result).length) return result;
}

export function validResearchRanks(value: unknown, build?: Pick<BuildSnapshot, "classId" | "masteryXp">): value is ResearchRanks {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.entries(value).every(([id, n]) => allRanks.includes(id as keyof ResearchRanks)
      && Number.isSafeInteger(n) && n > 0 && n <= RESEARCH[id as keyof ResearchRanks].maxLevel)
    && (!build || validClassStudies(value, build));
}

export function validOwnedResearch(profile: Profile, value: unknown, build?: Pick<BuildSnapshot, "classId" | "masteryXp">): boolean {
  const levels = profile.library?.levels;
  return !!levels && validResearchRanks(value, build) && allRanks.every(id => (value[id] ?? 0) <= (levels[id] ?? 0));
}

/** Solo, Path and unique fights already hold their own immutable records. */
export function pinResearch(profile: Profile): void {
  const run = profile.adventure.run;
  if (profile.library && run?.phase === "fight") run.research ??= fightResearch(profile.library.levels, profile.character.activeClassId) ?? {};
}

/** Forge spends Gold at transaction time. Existing receipts keep the amount paid. */
export function forgeGoldCost(profile: Profile, base: number): number {
  if (!profile.library?.levels.forge) return base;
  return applyBp(base, BP - researchEffects(profile.library).forgeDiscountBp);
}

export function normalDropBonusBp(shrine?: ShrineRanks, research?: ResearchRanks): number {
  return (shrine?.pathfinder ?? 0) * 100 + (research?.discovery ?? 0) * 10;
}
