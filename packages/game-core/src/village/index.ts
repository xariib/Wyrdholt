import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";

const zones = ["greenfields", "darkwood", "ashen_mountains", "wisp_fen", "cinder_spire", "frostveil_peaks", "sunken_kingdom", "hollow_realm", "worldtree"] as const;
type VillageZone = typeof zones[number];

/** The furthest clear includes earlier chapters, even on sparse legacy saves. */
export function villageLevel(profile: Profile): number {
  for (let i = zones.length - 1; i >= 0; i--) {
    if (profile.adventure.zones[zones[i]!]?.cleared) return i + 1;
  }
  return 0;
}

/** Read durable achievements only. Viewing or skipping a scene changes nothing. */
export function villageVisit(profile: Profile, content: ContentIndex, zoneId: VillageZone) {
  const index = zones.indexOf(zoneId);
  const level = villageLevel(profile);
  const progress = profile.adventure.zones[zoneId];
  const cleared = level > index;
  const discovered = cleared || (progress?.milestone ?? 0) >= 10;
  const required = zoneId === "greenfields" ? 2 : zoneId === "wisp_fen" ? 3 : 1;
  let achieved = 0;
  if (cleared) {
    switch (zoneId) {
      case "greenfields":
      case "wisp_fen":
        achieved = Math.max(1, progress?.completions ?? 0);
        break;
      case "darkwood": {
        const hunt = profile.longTerm?.ladders.hunt_gloamweaver;
        achieved = Number(hunt?.huntCompletedDay !== undefined || hunt?.huntCompletedWeek !== undefined);
        break;
      }
      case "ashen_mountains":
        achieved = profile.ashenKing?.highestClearedTier ?? 0;
        break;
      case "cinder_spire":
      case "worldtree":
      case "hollow_realm":
      case "sunken_kingdom":
      case "frostveil_peaks":
        // The discovery survives salvage and includes both old shared and new class drops.
        achieved = Number(Object.entries(profile.discoveries ?? {}).some(([id, record]) =>
          record.copies > 0 && content.items.get(id)?.uniqueEncounterId === content.zone(zoneId).uniqueEncounter?.id));
        break;
    }
  }
  return {
    available: level >= index, discovered, cleared, required,
    achieved: Math.min(achieved, required), complete: achieved >= required,
  };
}
