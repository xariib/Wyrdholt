import type { ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex, Profile } from "@emberbound/game-core";

export function playableZones(content: ContentIndex): ZoneDef[] {
  return content.snapshot.zones.filter((z) => z.implemented && !z.hidden).sort((a, b) => a.order - b.order);
}

/**
 * The safe Farm target after a failed Push: the highest cleared zone, or the first
 * zone's trail when nothing is cleared yet (the same choice offline catch-up makes).
 */
export function safeFarmZone(profile: Profile, content: ContentIndex): ZoneDef {
  const zones = playableZones(content);
  const cleared = zones.filter((z) => profile.adventure.zones[z.id]?.cleared);
  return cleared[cleared.length - 1] ?? zones[0]!;
}
