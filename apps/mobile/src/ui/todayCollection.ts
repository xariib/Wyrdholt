import { canUseItem, type ContentIndex, type Profile } from "@emberbound/game-core";
import { SLOT_ORDER, type SlotId } from "@emberbound/shared-types";
import { SLOT_LABELS } from "./format";

export interface TodayCollection {
  newCount: number;
  closest?: { id: string; name: string; owned: number; total: number; missing: string[] };
}

/** Match Inventory's copy and slot counts without preparing salvage quotes for the whole bag. */
export function todayCollection(profile: Profile, content: ContentIndex): TodayCollection {
  const classId = profile.character.activeClassId;
  const bySet = new Map<string, Set<SlotId>>();
  let newCount = 0;
  for (const copy of profile.inventory.instances) {
    const item = content.items.get(copy.baseId);
    if (!item || !canUseItem(item, classId, copy)) continue;
    if (copy.isNew) newCount++;
    if (!item.gearSetId) continue;
    const slots = bySet.get(item.gearSetId);
    if (slots) slots.add(item.slot);
    else bySet.set(item.gearSetId, new Set([item.slot]));
  }

  // Resolve ties in Inventory's catalog order, independent of when pieces dropped.
  let closest: TodayCollection["closest"];
  for (const set of content.gearSets.values()) {
    const slots = bySet.get(set.id);
    if (!slots || slots.size === SLOT_ORDER.length || slots.size <= (closest?.owned ?? 0)) continue;
    closest = {
      id: set.id, name: set.name, owned: slots.size, total: SLOT_ORDER.length,
      missing: SLOT_ORDER.filter(slot => !slots.has(slot)).map(slot => SLOT_LABELS[slot] ?? slot),
    };
  }
  return closest ? { newCount, closest } : { newCount };
}
