import { canUseItem, findInstance, type ContentIndex, type Profile } from "@emberbound/game-core";
import type { ItemInstance } from "@emberbound/shared-types";
import { gearDifferences, isEquippedDuplicate } from "./gearModel";

/** Highlight one actual wearable copy. Empty slots and higher rarity take
 * precedence, without promising that a different build will win. */
export function returnFind(profile: Profile, content: ContentIndex, firstId: number, endId: number, reserved: Set<number>) {
  const { activeClassId } = profile.character;
  const worn = new Map<number, ItemInstance>();
  for (const id of Object.values(profile.equipment)) {
    const item = findInstance(profile, id);
    if (item) worn.set(id, item);
  }
  let best: ItemInstance | undefined;
  let bestGroup = -1;
  let bestOrder = -1;
  for (const copy of profile.inventory.instances) {
    if ((copy.id < firstId || copy.id >= endId) && !reserved.has(copy.id)) continue;
    const item = content.item(copy.baseId);
    if (worn.has(copy.id) || !canUseItem(item, activeClassId, copy)) continue;
    const current = worn.get(profile.equipment[item.slot] ?? -1);
    const order = content.rarity(item.rarity).order;
    const group = !current ? 3 : order > content.rarity(content.item(current.baseId).rarity).order ? 2
      : isEquippedDuplicate(copy, current) ? 0 : 1;
    if (group > bestGroup || (group === bestGroup && order > bestOrder)) {
      best = copy;
      bestGroup = group;
      bestOrder = order;
    }
  }
  if (!best) return null;
  const item = content.item(best.baseId);
  const current = worn.get(profile.equipment[item.slot] ?? -1);
  const diff = gearDifferences(current ? content.item(current.baseId) : null, item);
  const change = diff.stats.find(s => s.delta > 0);
  const hint = change ? `${change.value} ${change.label}` : diff.gainedEffect?.name ?? (current ? "Compare stats" : "Empty slot");
  return { item, instanceId: best.id, hint: bestGroup === 0 ? "Spare copy" : hint, duplicate: bestGroup === 0 };
}
