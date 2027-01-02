import { canUseItem, collectionRegions, collectionSource, type ContentIndex, type Profile } from "@emberbound/game-core";
import { SLOT_LABELS } from "../format";

export const sources = { ancient:"Ancient Forge", signature: "Signature", unique: "Unique", hunt: "Hunt", vault: "Dungeon", path: "Paths", ordinary: "Adventure" };

export function gearIndex(content: ContentIndex, classId: string, level: number) {
  return content.snapshot.items.flatMap(item => {
    if (!canUseItem(item, classId) || (item.uniqueEncounterId && !item.uniqueZoneId)) return [];
    const { kind, label } = collectionSource(content, item);
    const regions = collectionRegions(content, item, classId, level);
    const rarity = content.rarity(item.rarity);
    const slot = SLOT_LABELS[item.slot] ?? item.slot;
    const search = [item.name, rarity.name, slot, content.classDef(classId).name, sources[kind], label,
      item.effect?.name, item.effect?.description, item.buildRole, ...item.tags, ...regions.map(id => content.zone(id).name)]
      .join(" ").toLowerCase();
    return [{ item, rarity, slot, kind, label, search, regions }];
  });
}

export function gearRecords(index: ReturnType<typeof gearIndex>, profile: Profile) {
  const counts = new Map<string, number>();
  const history = new Set(profile.gearHistory);
  for (const { baseId } of profile.inventory.instances) counts.set(baseId, (counts.get(baseId) ?? 0) + 1);
  return index.map(entry => {
    const id = entry.item.id;
    const owned = counts.get(id) ?? 0;
    // Misses only count unsuccessful rolls. An upgraded item is a separate design.
    const unlocked = history.has(id);
    const found = unlocked || owned > 0 || (profile.discoveries?.[id]?.copies ?? 0) > 0;
    return { ...entry, owned, found, unlocked };
  });
}
