import { SLOT_ORDER, type ItemDef, type SlotId } from "@emberbound/shared-types";
import { canUseItem, findInstance, isItemLocked, previewSalvage, type ContentIndex, type Profile } from "@emberbound/game-core";
import { displayCopy, filterGearGroups, isEquippedDuplicate, type GearFilters, type ItemGroup } from "./gearModel";

export interface InventoryFilters extends GearFilters {
  slot: SlotId | "";
  setId: string;
  salvage: "" | "eligible" | "protected";
}
export const EMPTY_INVENTORY_FILTERS: InventoryFilters = { search: "", slot: "", setId: "", rarityId: "", newOnly: false, salvage: "" };
export const INVENTORY_PAGE_SIZE = 20;

export interface InventoryGroup extends ItemGroup {
  equippedItem: ItemDef | null;
  copies: { id: number; isNew: boolean; salvageEligible: boolean; equippedDuplicate: boolean }[];
  totalCount: number;
  awakenedCount?: number;
  lockedCount: number;
  eligibleCount: number;
}

/** One grouped overview of ownership. Quotes stay authoritative in the existing core. */
export function inventoryGroups(profile: Profile, content: ContentIndex): InventoryGroup[] {
  const groups = new Map<string, InventoryGroup>();
  const equipped = new Map(SLOT_ORDER.map(slot => [slot, findInstance(profile, profile.equipment[slot] ?? 0)]));
  for (const instance of profile.inventory.instances) {
    const item = content.item(instance.baseId);
    if (!canUseItem(item, profile.character.activeClassId, instance)) continue;
    let group = groups.get(item.id);
    if (!group) {
      const worn = equipped.get(item.slot);
      group = { baseId: item.id, item, equippedItem: worn ? displayCopy(content,worn) : null,
        ids: [], copies: [], totalCount: 0, newCount: 0,
        lockedCount: 0, eligibleCount: 0, equippedHere: false, queuedHere: false };
      groups.set(item.id, group);
    }
    const salvageEligible = previewSalvage(profile, content, instance.id).ok;
    group.ids.push(instance.id);
    group.copies.push({ id: instance.id, isNew: instance.isNew, salvageEligible, equippedDuplicate: isEquippedDuplicate(instance, equipped.get(item.slot)) });
    group.totalCount++;
    if (instance.awakened) group.awakenedCount=(group.awakenedCount??0)+1;
    if (instance.isNew) group.newCount++;
    if (isItemLocked(profile, instance.id)) group.lockedCount++;
    if (salvageEligible) group.eligibleCount++;
    if (profile.equipment[item.slot] === instance.id) group.equippedHere = true;
    if (profile.pending?.equipment?.[item.slot] === instance.id) group.queuedHere = true;
  }
  return [...groups.values()].sort((a, b) =>
    SLOT_ORDER.indexOf(a.item.slot) - SLOT_ORDER.indexOf(b.item.slot)
    || content.rarity(b.item.rarity).order - content.rarity(a.item.rarity).order
    || a.item.name.localeCompare(b.item.name)
    || a.baseId.localeCompare(b.baseId));
}

/** Include empty sets for this class. Keep all tiers for the missing-piece source picker. */
export function inventorySets(content: ContentIndex, classId: string) {
  const catalog = new Map<string, ItemDef[]>();
  for (const item of content.snapshot.items) {
    if (!item.gearSetId || !canUseItem(item, classId)) continue;
    const pieces = catalog.get(item.gearSetId) ?? [];
    pieces.push(item);
    catalog.set(item.gearSetId, pieces);
  }
  return [...content.gearSets.values()].filter(set => catalog.has(set.id)).map(set => ({
    ...set, pieces: catalog.get(set.id)!.sort((a,b) => content.rarity(a.rarity).order - content.rarity(b.rarity).order),
  }));
}

/** Count slots in the whole bag, independent of filters, duplicate copies and tier. */
export function setCoverage(groups: InventoryGroup[], setId: string) {
  const pieces = groups.filter(group => group.item.gearSetId === setId);
  return SLOT_ORDER.map(slot => {
    const owned = pieces.filter(group => group.item.slot === slot);
    return { slot, owned: !!owned.length, worn: owned.some(group => group.equippedHere), queued: owned.some(group => group.queuedHere) };
  });
}

/** NEW/eligibility intersect on the SAME copy; no ownership or selection mutation. */
export function filterInventoryGroups(groups: InventoryGroup[], filters: InventoryFilters): InventoryGroup[] {
  const matchingTypes = new Set(filterGearGroups(groups, filters).map(g => g.baseId));
  return groups.flatMap(group => {
    if (!matchingTypes.has(group.baseId) || (filters.slot && group.item.slot !== filters.slot)
      || (filters.setId && group.item.gearSetId !== filters.setId)) return [];
    const copies = group.copies.filter(copy => (!filters.newOnly || copy.isNew)
      && (!filters.salvage || (filters.salvage === "eligible" ? copy.salvageEligible : !copy.salvageEligible)));
    if (!copies.length) return [];
    return [{ ...group, copies, ids: copies.map(copy => copy.id), newCount: copies.filter(copy => copy.isNew).length }];
  });
}

/** Counts include every matching page and keep stale/missing selected IDs visible as hidden. */
export function inventorySelectionCounts(ids: ReadonlySet<number>, visible: InventoryGroup[]) {
  let matching = 0;
  for (const group of visible) for (const id of group.ids) if (ids.has(id)) matching++;
  return { total: ids.size, matching, hidden: ids.size - matching };
}

export function inventoryPage<T>(rows: readonly T[], requested: number, pageSize = INVENTORY_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.max(0, Math.min(requested, pages - 1));
  return { page, pages, rows: rows.slice(page * pageSize, (page + 1) * pageSize) };
}
