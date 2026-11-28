import type { BuildSnapshot, TalentDef, TalentTreeDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { masteryRank } from "./progression";

export const TALENT_POINT_LEVELS = [2, 5, 8, 16, 23, 30] as const;
export const TALENT_TIER_LEVELS = [2, 8, 16, 30] as const;
export const MAX_TALENT_POINTS = TALENT_POINT_LEVELS.length + 1;
export const talentPoints = (level: number, huntPoint = false): number =>
  TALENT_POINT_LEVELS.filter(required => level >= required).length + Number(huntPoint);

function resolveBranches(tree: TalentTreeDef | undefined, ids: readonly string[], budget: number, tiers: number): TalentDef[] {
  if (!tree || ids.length > budget || ids.length !== new Set(ids).size) return [];
  const wanted = new Set(ids);
  const selected: TalentDef[] = [];
  for (const { nodes } of tree.branches) {
    for (const node of nodes.slice(0, tiers)) {
      if (!wanted.has(node.id)) break;
      selected.push(node);
    }
  }
  return selected.length === ids.length ? selected : [];
}

export function selectedTalents(tree: TalentTreeDef | undefined, level: number, ids: readonly string[], huntPoint = false): TalentDef[] {
  return resolveBranches(tree, ids, talentPoints(level, huntPoint), TALENT_TIER_LEVELS.filter(required => level >= required).length);
}

export function talentsForBuild(content: ContentIndex, build: BuildSnapshot): TalentDef[] {
  const ids = build.talentIds;
  if (!ids?.length) return [];
  const tree = content.talentTrees.get(build.classId);
  if (content.usesMasteryTalents) {
    const rank = masteryRank(content, build.classId, build.masteryXp);
    return resolveBranches(tree, ids, Math.min(4, Math.floor(rank / 3)) + Number(!!build.huntTalentPoint), 3);
  }
  return selectedTalents(tree, build.characterLevel, ids, build.huntTalentPoint);
}

/** Retired allocations are refunded. A queued edit from the new sheet can survive an old fight. */
export function refundRetiredTalents(profile: Profile, content: ContentIndex): boolean {
  let refunded = false;
  for (const allocations of [profile.character.talents, profile.pending?.talents]) {
    if (!allocations) continue;
    for (const [classId, ids] of Object.entries(allocations)) {
      const tree = content.talentTrees.get(classId);
      if (ids.some(id => !tree?.branches.some(branch => branch.nodes.some(node => node.id === id)))) {
        delete allocations[classId];
        refunded = true;
      }
    }
  }
  return refunded;
}

export function setTalents(profile: Profile, content: ContentIndex, classId: string, ids: string[], queued: boolean): { error: string } | { queued: boolean } {
  const character = profile.character;
  if (classId !== character.activeClassId && classId !== character.alternateClassId) return { error: "That class is not learned." };
  const tree = content.talentTrees.get(classId);
  if (!tree) return { error: "That class has no skill tree." };
  const huntPoint = character.huntTalentClasses?.includes(classId) ?? false;
  if (!Array.isArray(ids) || ids.length > MAX_TALENT_POINTS || selectedTalents(tree, character.level, ids, huntPoint).length !== ids.length) {
    return { error: "Choose unlocked skills in branch order within this class's point budget." };
  }
  const ordered = [...ids].sort();
  profile.schema = TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION;
  if (queued) {
    const pending = profile.pending ??= {};
    (pending.talents ??= {})[classId] = ordered;
  } else {
    (character.talents ??= {})[classId] = ordered;
    if (profile.pending?.talents) delete profile.pending.talents[classId];
  }
  return { queued };
}
