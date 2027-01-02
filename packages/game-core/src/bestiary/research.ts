import type { MonsterResearchId, ResearchRanks } from "@emberbound/shared-types";
export type { MonsterResearchId } from "@emberbound/shared-types";

function study(zone: string, label: string, name: string, baseGold: number) {
  return {
    category: "Monster" as const, zone, name, baseGold, maxLevel: 5,
    effect: label + " · +2% stage Gold and +10% relative variant chance",
  };
}

export const MONSTER_PROJECTS = {
  rootAnatomy: study("greenfields", "Greenfields", "Root Anatomy", 300),
  broodPatterns: study("darkwood", "Darkwood", "Brood Patterns", 500),
  drakeScales: study("ashen_mountains", "Ashen Mountains", "Drake Scales", 800),
  lanternLore: study("wisp_fen", "Wisp Fen", "Lantern Lore", 1200),
  basaltHearts: study("cinder_spire", "Cinder Spire", "Basalt Hearts", 1800),
  iceTracks: study("frostveil_peaks", "Frostveil Peaks", "Ice Tracks", 2500),
  tidalSigns: study("sunken_kingdom", "Sunken Kingdom", "Tidal Signs", 3500),
  veilSight: study("hollow_realm", "The Hollow Realm", "Veil Sight", 5000),
  firstBark: study("worldtree", "Worldtree", "First Bark", 7500),
} as const satisfies Record<MonsterResearchId, ReturnType<typeof study>>;

export const MONSTER_IDS = Object.keys(MONSTER_PROJECTS) as MonsterResearchId[];
const byZone = new Map(MONSTER_IDS.map(id => [MONSTER_PROJECTS[id].zone, id]));

export function monsterResearchId(zoneId: string): MonsterResearchId | undefined {
  return byZone.get(zoneId);
}

export function monsterProject(id: string): string | undefined {
  return Object.hasOwn(MONSTER_PROJECTS, id) ? MONSTER_PROJECTS[id as MonsterResearchId].zone : undefined;
}

export function monsterRank(zoneId: string, research?: ResearchRanks): number {
  const id = monsterResearchId(zoneId);
  return id ? research?.[id] ?? 0 : 0;
}
