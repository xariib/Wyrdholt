import { chosenTalentPath, TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, talentPoints } from "@emberbound/game-core";
import type { Profile } from "@emberbound/game-core";
import type { TalentTreeDef } from "@emberbound/shared-types";

export function skillTreeProgress(profile: Profile, tree: TalentTreeDef, ids: string[]) {
  const { level, huntTalentClasses } = profile.character;
  const huntPoint = huntTalentClasses?.includes(tree.classId);
  const path = chosenTalentPath(tree, ids);
  const skillTotal = talentPoints(level, huntPoint);
  const statSpent = ids.filter(id => id.includes("_stat_")).length;
  const skillAvailable = skillTotal - (ids.length - statSpent);
  const statAvailable = level - statSpent;
  const nextPath = path ?? tree.branches[0]!;
  const nextIndex = nextPath.nodes.findIndex(node => !ids.includes(node.id));
  const nextSkill = nextIndex < 0 ? undefined : {
    name: path ? nextPath.nodes[nextIndex]!.name : "Combat paths",
    level: TALENT_TIER_LEVELS[nextIndex]!,
  };
  const skillReady = !!nextSkill && level >= nextSkill.level && skillAvailable > 0;
  const statsReady = statAvailable > 0 && (tree.statTracks ?? []).some(track => track.ranks.some(rank => !ids.includes(rank.id)));

  return {
    path, huntPoint, skillTotal, statSpent, skillAvailable, statAvailable, nextSkill, skillReady, statsReady,
    nextSkillPointLevel: TALENT_POINT_LEVELS.find(required => required > level),
  };
}

export function pointsLabel(count: number, kind: "skill" | "stat"): string {
  return `${count} ${kind} point${count === 1 ? "" : "s"}`;
}
