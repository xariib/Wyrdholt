import {
  chosenTalentPath, plannedTalentIds, TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, talentPoints,
  type ContentIndex, type Profile,
} from "@emberbound/game-core";
import type { TalentTreeDef } from "@emberbound/shared-types";

export function skillTreeProgress(profile: Pick<Profile, "character">, tree: TalentTreeDef, ids: string[]) {
  const { level, huntTalentClasses } = profile.character;
  const huntPoint = huntTalentClasses?.includes(tree.classId);
  const path = chosenTalentPath(tree, ids);
  const statSpent = ids.filter(id => id.includes("_stat_")).length;
  const utility = path?.hunt?.some(n=>ids.includes(n.id));
  const skillUnspent = talentPoints(level) - (ids.length - statSpent - Number(!!utility));
  const missing = (n: typeof tree.branches[number]["nodes"][number]) => !ids.includes(n.id) && !(n.alternative && ids.includes(n.alternative.id));
  const statAvailable = level - statSpent;
  const nextPath = path ?? tree.branches[0]!;
  const nextIndex = nextPath.nodes.findIndex(missing);
  const nextSkill = nextIndex < 0 ? undefined : {
    name: path ? nextPath.nodes[nextIndex]!.name : "Combat paths",
    level: TALENT_TIER_LEVELS[nextIndex]!,
  };
  const unlocked = TALENT_TIER_LEVELS.filter(required => required <= level).length;
  const skillSpendable = Math.min(skillUnspent, nextPath.nodes.slice(0, unlocked).filter(missing).length) + Number(!!path && !!huntPoint && !utility);
  const skillReady = skillSpendable > 0;
  const statsReady = statAvailable > 0 && (tree.statTracks ?? []).some(track => track.ranks.some(rank => !ids.includes(rank.id)));

  return {
    path, huntPoint, skillSpendable, statAvailable, nextSkill, skillReady, statsReady,
    nextSkillPointLevel: TALENT_POINT_LEVELS.find(required => required > level),
  };
}

export function readySkillCount(profile: Profile, content: ContentIndex): number {
  const tree = content.talentTrees.get(profile.character.activeClassId);
  return tree ? skillTreeProgress(profile, tree, plannedTalentIds(profile, tree)).skillSpendable : 0;
}

export function readySkillsLabel(count: number): string {
  return `${count} skill${count === 1 ? "" : "s"} ready`;
}

export function pointsLabel(count: number, kind: "skill" | "stat"): string {
  return `${count} ${kind} point${count === 1 ? "" : "s"}`;
}
