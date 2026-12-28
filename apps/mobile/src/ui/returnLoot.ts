import type { OfflineSummary } from "@emberbound/game-core";

interface Hunt {
  zoneId: string;
  wins: number;
  drops: Map<string, number>;
  escapes: { timeout: number; left: number; defeat: number };
}

/** The settlement already counts delivered gear. These stacks only describe
 * its encounter receipts, never additional loot or the player's whole bag. */
export function returnLoot(results: OfflineSummary["uniqueResults"], notable: { baseId: string }[], featured?: string) {
  const hunts = new Map<string, Hunt>();
  let exclusive = 0;
  for (const { zoneId, outcome, reward } of results ?? []) {
    let hunt = hunts.get(zoneId);
    if (!hunt) {
      hunt = { zoneId, wins: 0, drops: new Map(), escapes: { timeout: 0, left: 0, defeat: 0 } };
      hunts.set(zoneId, hunt);
    }
    if (outcome !== "victory") hunt.escapes[outcome]++;
    else hunt.wins++;
    if (reward) {
      hunt.drops.set(reward.baseId, (hunt.drops.get(reward.baseId) ?? 0) + 1);
      exclusive++;
    }
  }
  const encounters = [...hunts.values()];
  const items = new Set(encounters.flatMap(h => [...h.drops.keys()]));
  const other = notable.filter(i => !items.has(i.baseId));
  const preview = [...new Set([...(featured ? [featured] : []), ...items, ...other.map(i => i.baseId)])].slice(0, 3);
  return { encounters, exclusive, other, preview };
}
