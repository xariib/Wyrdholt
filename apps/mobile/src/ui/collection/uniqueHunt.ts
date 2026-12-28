import type { ContentIndex, Profile } from "@emberbound/game-core";
import type { ItemDef } from "@emberbound/shared-types";

/** Credit belongs to the character. It advances on settled wins, never on a UI timer.
 * The pool, by contrast, belongs to one class and one region. */
export function uniqueHunt(profile: Profile, content: ContentIndex, item: ItemDef) {
  if (!item.uniqueZoneId || !item.classId) return null;
  const zone = content.zone(item.uniqueZoneId);
  const config = content.snapshot.config.uniqueEncounters;
  const enemy = zone.uniqueEncounter;
  if (!config || !enemy) return null;
  const pool = content.uniqueRewardPool(zone.id, item.classId);
  if (!pool.includes(item.id)) return null;
  const found = new Set(pool.filter(id => profile.gearHistory?.includes(id) || (profile.discoveries?.[id]?.copies ?? 0) > 0));
  if (found.size < pool.length) {
    for (const copy of profile.inventory.instances) {
      if (pool.includes(copy.baseId)) found.add(copy.baseId);
    }
  }
  const credit = profile.uniqueEncounters?.eligibleMs ?? 0;
  const remaining = Math.ceil((config.intervalMs - credit) / 1000);
  return { zone, enemy, count: pool.length, found: found.size, config, credit, remaining };
}
