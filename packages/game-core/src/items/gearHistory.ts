import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { GEAR_HISTORY_SAVE_SCHEMA_VERSION } from "../rules/version";

/** Explicit opt-in boundary. Never call while parsing an old save or replaying an old journal. */
export function startGearHistory(profile: Profile, content: ContentIndex): void {
  if (profile.gearHistory !== undefined) return;
  const ids = new Set(profile.inventory.instances.map(copy => copy.baseId));
  for (const [id, reward] of Object.entries(profile.discoveries ?? {})) {
    if (reward.copies > 0 && content.items.has(id)) ids.add(id);
  }
  profile.gearHistory = [...ids].sort();
  profile.schema = Math.max(profile.schema, GEAR_HISTORY_SAVE_SCHEMA_VERSION);
}

export function recordDesign(profile: Profile, id: string): void {
  const list = profile.gearHistory;
  if (!list) return;
  let lo = 0, hi = list.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (list[mid]! < id) lo = mid + 1;
    else hi = mid;
  }
  if (list[lo] !== id) list.splice(lo, 0, id);
}
