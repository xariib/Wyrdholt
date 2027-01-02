import type { ElderId } from "@emberbound/shared-types";
import type { Profile } from "../profile/types";

/** Permanent ranks. All effects describe one rank. Neither an upgrade nor
 * crossing the unlock gate changes a clock's phase or purchased period. */
export const TEMPERED_COSTS = [10, 15, 20, 25, 30] as const;
export const ASCENSION_COSTS = [100, 150, 225, 325, 450] as const;
export const ASCENSIONS = {
  worldtree: { name: "Golden Bough", effect: "+4% Adventure stage Gold during the blessing. Excludes milestones and caches." },
  treasure: { name: "Star Gate", effect: "+3 percentage points to XP and Mastery when the Rift overlaps Starfall’s mark." },
  starfall: { name: "Skybreaker", effect: "Meteor impacts ignore 10% of the target’s remaining armor." },
  storm: { name: "Thunderclap", effect: "The first bolt adds 20% of attack against a foe at or above half HP." },
  eclipse: { name: "Umbra Mantle", effect: "Take 1% less direct damage during the eclipse." },
  inferno: { name: "Funeral Pyre", effect: "Burn ticks deal 8% more damage to foes at or below 35% HP." },
  guardian: { name: "Thornwall", effect: "Deal 2% more direct damage while the shield still holds." },
  winter: { name: "Diamond Dust", effect: "+5 percentage points to critical damage while Winter’s Grasp is active." },
  blood: { name: "Red Tithe", effect: "Restore 2% of missing HP when Bloodreaver activates." },
  pack: { name: "Pack Leader", effect: "The final wolf adds 15% of attack per living enemy." },
} as const satisfies Record<ElderId, { name: string; effect: string }>;

export function ascensionQuote(p: Profile, id: ElderId) {
  const rank = p.elder?.owned[id]?.ascension ?? 0;
  const cost = (p.elder?.tempered ? TEMPERED_COSTS : ASCENSION_COSTS)[rank] ?? null;
  const locked = p.elder?.order.length !== 10 || !p.elder.owned[id];
  const affordable = !locked && cost !== null && (p.elderSparks ?? 0) >= cost;
  return { rank, cost, locked, affordable };
}

export function validAscension(rank: unknown): rank is number {
  return typeof rank === "number" && Number.isSafeInteger(rank) && rank >= 1 && rank <= ASCENSION_COSTS.length;
}
