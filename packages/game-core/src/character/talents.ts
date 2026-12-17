import type { BuildSnapshot, TalentDef, TalentTreeDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { masteryRank } from "./progression";

export const TALENT_POINT_LEVELS = [2,5,8,11,14,17,20,23,26,29,32,35,38,40] as const;
export const TALENT_TIER_LEVELS = TALENT_POINT_LEVELS;
export const MAX_TALENT_POINTS = TALENT_POINT_LEVELS.length + 1;
export const talentPoints = (level: number, huntPoint = false): number =>
  TALENT_POINT_LEVELS.filter(required => level >= required).length + Number(huntPoint);

function resolveBranches(tree: TalentTreeDef | undefined, ids: readonly string[], budget: number, tiers: number): TalentDef[] {
  if (!tree || ids.length > budget || ids.length !== new Set(ids).size) return [];
  const wanted = new Set(ids);
  const paths = tree.branches.filter(path => wanted.has(path.nodes[0]!.id));
  if (tree.statTracks && paths.length > 1) return [];
  const lines = paths.map(path => path.nodes.slice(0, tiers));
  for (const track of tree.statTracks ?? []) lines.push(track.ranks);
  const selected: TalentDef[] = [];
  for (const nodes of lines) {
    for (const node of nodes) {
      if (!wanted.has(node.id)) break;
      selected.push(node);
    }
  }
  return selected.length === ids.length ? selected : [];
}

export function selectedTalents(tree: TalentTreeDef | undefined, level: number, ids: readonly string[], huntPoint = false): TalentDef[] {
  const stats = tree?.statTracks?.some(t => t.ranks.length > 3) ? ids.filter(id => id.includes("_stat_")).length : 0;
  if (stats > level) return [];
  if (!tree?.branches[0]?.hunt) {
    const points = [2,5,8,16,23,30].filter(l=>l<=level).length + Number(huntPoint);
    return resolveBranches(tree,ids,stats+points,[2,8,16,30,32,36,40].filter(l=>l<=level).length);
  }
  if (new Set(ids).size !== ids.length) return [];
  const selected: TalentDef[] = [];
  for (const track of tree.statTracks ?? []) {
    for (const rank of track.ranks) {
      if (!ids.includes(rank.id)) break;
      selected.push(rank);
    }
  }
  const path = chosenTalentPath(tree,ids);
  if (path) {
    let gap = false;
    for (const [index,node] of path.nodes.entries()) {
      const chosen = ids.includes(node.id) ? node : node.alternative && ids.includes(node.alternative.id) ? node.alternative : null;
      if (!chosen) { gap = true; continue; }
      // Old IDs keep their original effects without auto-selecting a new fork.
      if (level < TALENT_TIER_LEVELS[index]! || (gap && !path.legacy?.includes(chosen.id))) return [];
      if (gap && path.legacy) {
        const oldTier=path.legacy.indexOf(chosen.id);
        if (level<[2,8,16,30,32,36,40][oldTier]! ||
          path.legacy.slice(0,oldTier).some(id=>!ids.includes(id))) return [];
      }
      selected.push(chosen);
    }
    const utility = path.hunt?.find(n=>ids.includes(n.id));
    if (utility && huntPoint) selected.push(utility);
  }
  return selected.length === ids.length ? selected : [];
}

export function chosenTalentPath(tree: TalentTreeDef, ids: readonly string[]) {
  return tree.branches.find(path => ids.includes(path.nodes[0]!.id));
}

/** What the next fight will use, including a saved reset or the refund of an old mixed tree. */
export function plannedTalentIds(profile: Pick<Profile, "character" | "pending">, tree: TalentTreeDef): string[] {
  const classId = tree.classId;
  const ids = profile.pending?.talents?.[classId] ?? profile.character.talents?.[classId] ?? [];
  const { level, huntTalentClasses } = profile.character;
  return selectedTalents(tree, level, ids, huntTalentClasses?.includes(classId)).map(node => node.id);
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

/** Refund incompatible trees at the fight boundary. A valid queued edit survives the upgrade. */
export function refundRetiredTalents(profile: Profile, content: ContentIndex): boolean {
  let refunded = false;
  for (const allocations of [profile.character.talents, profile.pending?.talents]) {
    if (!allocations) continue;
    for (const [classId, ids] of Object.entries(allocations)) {
      const tree = content.talentTrees.get(classId);
      if (selectedTalents(tree, profile.character.level, ids, profile.character.huntTalentClasses?.includes(classId)).length !== ids.length) {
        // Keep the queued refund so an older, valid active path cannot reappear at settlement.
        if (allocations === profile.pending?.talents) allocations[classId] = [];
        else delete allocations[classId];
        refunded = true;
      }
    }
  }
  return refunded;
}

export function setTalents(profile: Profile, content: ContentIndex, classId: string, ids: string[], queued: boolean, resetPath=false): { error: string } | { queued: boolean } {
  const character = profile.character;
  if (classId !== character.activeClassId && classId !== character.alternateClassId) return { error: "That class is not learned." };
  const tree = content.talentTrees.get(classId);
  if (!tree) return { error: "That class has no skill tree." };
  const huntPoint = character.huntTalentClasses?.includes(classId) ?? false;
  if (!Array.isArray(ids) || ids.length > MAX_TALENT_POINTS + character.level) return { error: "Invalid skill selection." };
  if (tree.statTracks && ids.length) {
    const path = chosenTalentPath(tree, plannedTalentIds(profile, tree));
    if (resetPath && ids.some(id=>!id.includes("_stat_"))) return {error:"A path reset can only retain stats."};
    if (!resetPath && path && !ids.includes(path.nodes[0]!.id)) return { error: `Reset the skill tree to leave ${path.name}.` };
    if (tree.branches.filter(branch => ids.includes(branch.nodes[0]!.id)).length > 1) {
      return { error: "Choose only one combat path." };
    }
  }
  const branch = chosenTalentPath(tree,ids);
  if (branch?.hunt) {
    const existing = plannedTalentIds(profile,tree);
    let gap = false;
    for (const node of branch.nodes) {
      const learned = [node.id,node.alternative?.id].find(id=>id && ids.includes(id));
      if (!learned) gap = true;
      else if (gap && !existing.includes(learned)) return {error:"Learn the preceding tier first."};
    }
  }
  if (selectedTalents(tree, character.level, ids, huntPoint).length !== ids.length) {
    return { error: "Spend available points on unlocked skills and stat ranks in order." };
  }
  const ordered = [...ids].sort();
  profile.schema = Math.max(profile.schema, TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION);
  if (queued) {
    const pending = profile.pending ??= {};
    (pending.talents ??= {})[classId] = ordered;
  } else {
    (character.talents ??= {})[classId] = ordered;
    if (profile.pending?.talents) delete profile.pending.talents[classId];
  }
  return { queued };
}
