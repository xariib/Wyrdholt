import { SLOT_ORDER, type ItemDef, type ItemInstance, type SlotId } from "@emberbound/shared-types";
import { awakenedItem, autoForgeReady, canUseItem, canonicalJson, itemBonuses, findInstance, heroStatsFor, type ContentIndex, type Profile } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";

import { SLOT_LABELS } from "./format";
import { activeEffectDetails, classEffectDetails } from "./activeEffects";

export interface SlotView {
  slot: SlotId;
  equipped: { instance: ItemInstance; item: ItemDef } | null;
  queued: { instance: ItemInstance; item: ItemDef } | null;
  newCount: number;
  candidates: ItemInstance[];
}

export interface ItemGroup {
  baseId: string;
  item: ItemDef;
  ids: number[];
  newCount: number;
  equippedHere: boolean;
  queuedHere: boolean;
}

export interface GearFilters {
  search: string;
  rarityId: string;
  newOnly: boolean;
}

/** View-only filtering: retain grouped copies, identities and the existing order. */
export function filterGearGroups(groups: ItemGroup[], filters: GearFilters): ItemGroup[] {
  const terms = filters.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return groups.filter((group) => {
    if (filters.rarityId && group.item.rarity !== filters.rarityId) return false;
    if (filters.newOnly && group.newCount === 0) return false;
    const text = [group.item.name, group.item.slot, group.item.gearSetId ?? (group.item.effect ? "standalone" : ""),
      group.item.uniqueZoneId?.replaceAll("_", " "), group.item.uniqueEncounterId?.replaceAll("_", " "),
      group.item.dungeonId?.replaceAll("_"," "), group.item.huntId, group.item.signature?.source, group.item.effect?.mechanics.map(m => m.kind.replaceAll("_", " ")).join(" "),
      group.item.effect?.name, group.item.effect?.description, ...group.item.tags].join(" ").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

/** Comparison views show the base stats of this copy. Never change the catalog or combat inputs. */
export function displayCopy(content:ContentIndex, copy:ItemInstance):ItemDef {
  const item=content.item(copy.baseId);
  return copy.awakened?{...awakenedItem(item),name:"Awakened "+item.name}:item;
}

export function slotViews(profile: Profile, content: ContentIndex): SlotView[] {
  const newBySlot = new Map<SlotId, ItemInstance[]>();
  for (const inst of profile.inventory.instances) {
    if (!inst.isNew) continue;
    const item = content.item(inst.baseId);
    if (!canUseItem(item, profile.character.activeClassId, inst)) continue;
    const slot = item.slot;
    if (!newBySlot.has(slot)) newBySlot.set(slot, []);
    newBySlot.get(slot)!.push(inst);
  }
  return SLOT_ORDER.map((slot) => {
    const id = profile.equipment[slot];
    const instance = id !== undefined ? findInstance(profile, id) : undefined;
    const qid = profile.pending?.equipment?.[slot];
    const queuedInstance = qid !== undefined && qid !== null ? findInstance(profile, qid) : undefined;
    const rarity = (copy: ItemInstance) => content.rarity(content.item(copy.baseId).rarity).order;
    const floor = Math.max(-1, ...[instance, queuedInstance].flatMap(copy =>
      copy && canUseItem(content.item(copy.baseId), profile.character.activeClassId, copy) ? [rarity(copy)] : []));
    const fresh = newBySlot.get(slot) ?? [];
    const candidates = fresh.filter(copy => copy.id !== id && copy.id !== qid && rarity(copy) > floor)
      .sort((a,b) => rarity(b) - rarity(a) || a.id - b.id);
    return {
      slot, candidates,
      equipped: instance && canUseItem(content.item(instance.baseId), profile.character.activeClassId, instance) ? { instance, item: displayCopy(content,instance) } : null,
      queued: queuedInstance && canUseItem(content.item(queuedInstance.baseId), profile.character.activeClassId, queuedInstance) ? { instance: queuedInstance, item: displayCopy(content,queuedInstance) } : null,
      newCount: fresh.length,
    };
  });
}

/** Copies with the same catalog definition and instance bonuses play identically. */
export function isEquippedDuplicate(candidate: ItemInstance, equipped: ItemInstance | undefined): boolean {
  return !!equipped && candidate.id !== equipped.id && candidate.baseId === equipped.baseId
    && itemBonuses(candidate) === itemBonuses(equipped);
}

export { itemBonuses };

/** Keep other classes' copies and NEW state in the save, outside the active view. */
export function classInventory(profile: Profile, content: ContentIndex): ItemInstance[] {
  return profile.inventory.instances.filter(i => canUseItem(content.item(i.baseId), profile.character.activeClassId, i));
}

export function totalNew(profile: Profile, content: ContentIndex): number {
  let count = 0;
  for (const item of profile.inventory.instances) {
    if (item.isNew && canUseItem(content.item(item.baseId), profile.character.activeClassId, item)) count++;
  }
  return count;
}

export function gearAttention(profile: Profile, content: ContentIndex, devForge = false, slots = slotViews(profile, content)) {
  const names = slots.filter(view => view.candidates.length).map(view => SLOT_LABELS[view.slot]);
  if (names.length) return { kind: "upgrade", mark: "↑ " + names[0] + (names.length > 1 ? " +" + (names.length - 1) : ""),
    label: "Unseen higher rarity · " + names.join(", ") };
  if (autoForgeReady(profile, content, FORGE_V1, devForge)) return { kind: "forge", mark: "⚒", label: "Auto forge has a fusion ready" };
  return null;
}

/** Identical catalog items share one card with a copy count (LOOT_FORGE behaviour). */
export function groupsForSlot(profile: Profile, content: ContentIndex, slot: SlotId): ItemGroup[] {
  const groups = new Map<string, ItemGroup>();
  const equippedId = profile.equipment[slot];
  const queuedId = profile.pending?.equipment?.[slot];
  for (const inst of profile.inventory.instances) {
    const item = content.item(inst.baseId);
    if (item.slot !== slot || !canUseItem(item, profile.character.activeClassId, inst)) continue;
    const key = inst.baseId + "/" + itemBonuses(inst);
    let g = groups.get(key);
    if (!g) {
      g = { baseId: inst.baseId, item:displayCopy(content,inst), ids: [], newCount: 0, equippedHere: false, queuedHere: false };
      groups.set(key, g);
    }
    g.ids.push(inst.id);
    if (inst.isNew) g.newCount += 1;
    if (inst.id === equippedId) g.equippedHere = true;
    if (inst.id === queuedId) g.queuedHere = true;
  }
  return [...groups.values()].sort((a, b) => {
    if (a.equippedHere !== b.equippedHere) return a.equippedHere ? -1 : 1;
    if ((a.newCount > 0) !== (b.newCount > 0)) return a.newCount > 0 ? -1 : 1;
    const ra = content.rarity(a.item.rarity).order;
    const rb = content.rarity(b.item.rarity).order;
    return rb - ra || a.item.name.localeCompare(b.item.name);
  });
}

/** The instance to equip from a group: never the one already equipped. */
export function pickInstance(profile: Profile, group: ItemGroup, slot: SlotId): number {
  const equippedId = profile.equipment[slot];
  return group.ids.find((id) => id !== equippedId) ?? group.ids[0]!;
}

export interface StatRow {
  key: string;
  label: string;
  current: number;
  candidate: number;
  format: (v: number) => string;
}

export function statRows(current: ItemDef | null, candidate: ItemDef): StatRow[] {
  const c = current?.stats ?? {};
  const n = candidate.stats;
  const rows: StatRow[] = [
    { key: "attack", label: "Attack", current: c.attack ?? 0, candidate: n.attack ?? 0, format: String },
    { key: "hp", label: "Health", current: c.hp ?? 0, candidate: n.hp ?? 0, format: String },
    { key: "armor", label: "Armor", current: c.armor ?? 0, candidate: n.armor ?? 0, format: String },
    {
      key: "rate",
      label: "Attack rate",
      current: c.attackRateMilli ?? 0,
      candidate: n.attackRateMilli ?? 0,
      format: (v) => `${v / 1000}/s`,
    },
    { key: "crit", label: "Crit chance", current: c.critBp ?? 0, candidate: n.critBp ?? 0, format: (v) => `${v / 100}%` },
  ];
  return rows.filter((r) => r.current !== 0 || r.candidate !== 0);
}

export function gearDifferences(current: ItemDef | null, candidate: ItemDef) {
  const stats = statRows(current, candidate)
    .filter(row => row.candidate !== row.current)
    .map(row => {
      const delta = row.candidate - row.current;
      const amount = Math.abs(delta);
      const value = row.key === "crit" ? `${amount / 100} pp` : row.key === "rate" ? `${amount / 1000}/s` : String(amount);
      return { key: row.key, label: row.label, delta, value: `${delta > 0 ? "+" : "−"}${value}`,
        before: row.format(row.current), after: row.format(row.candidate) };
    });
  const wornEffect = current?.effect ?? null;
  const newEffect = candidate.effect ?? null;
  // Mechanic IDs identify event sources; a new source ID alone is no effect change.
  const effectValue = (effect: ItemDef["effect"] | null) => effect ? {
    ...effect, mechanics: effect.mechanics.map(({ id: _sourceId, ...parameters }) => parameters),
  } : null;
  const effectChanged = canonicalJson(effectValue(wornEffect)) !== canonicalJson(effectValue(newEffect));
  return {
    stats,
    gainedEffect: effectChanged ? newEffect : null,
    lostEffect: effectChanged ? wornEffect : null,
  };
}

export function buildSummary(profile: Profile, content: ContentIndex) {
  const stats = heroStatsFor(profile, content);
  const tags = new Set<string>();
  for (const slot of SLOT_ORDER) {
    const id = profile.equipment[slot];
    if (id === undefined) continue;
    const inst = findInstance(profile, id);
    if (inst) for (const t of content.item(inst.baseId).tags) tags.add(t);
  }
  return { stats, tags: [...tags], activeEffects: activeEffectDetails(profile, content), classEffects: classEffectDetails(content, stats) };
}
