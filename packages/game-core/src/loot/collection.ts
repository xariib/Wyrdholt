import type { ItemDef, StageDef, ZoneDef } from "@emberbound/shared-types";
import { lootChanceScaleBp } from "../adventure/run";
import type { ContentIndex } from "../content";
import { forgeCeiling } from "../items/forge";
import { forgeGoldCost, normalDropBonusBp } from "../library/bonuses";
import { canDiscoverItem, canUseItem } from "../items/inventory";
import { BP, mulDivFloor } from "../math/fixed";
import type { Profile } from "../profile/types";
import { eligibleItems } from "./loot";
import { milestoneGear } from "./targets";

type SourceKind = "ordinary" | "signature" | "unique" | "hunt" | "vault" | "path" | "ancient";

export function collectionSource(content: ContentIndex, item: ItemDef): {
  kind: SourceKind; label: string; base: ItemDef;
} {
  const base = item.promotionBase ? content.item(item.promotionBase) : item;
  const prefix = item.promotionBase ? "Forge · " : "";
  if (base.roadZoneId) return {kind:"ordinary",label:content.zones.get(base.roadZoneId)?.name ?? base.tags[0]!,base};
  if (base.pathId === "stand") return { kind: "path", label: "The Last Stand", base };
  if (base.ancient) return { kind: "ancient", label: "The Ancient Forge", base };
  if (base.dungeonId) return { kind: "vault", label: content.dungeons.get(base.dungeonId)!.name, base };
  if (base.uniqueEncounterId) {
    const zone = base.uniqueZoneId ? content.zone(base.uniqueZoneId) : undefined;
    return { kind: "unique", label: zone ? zone.name + " · " + zone.uniqueEncounter!.name : "Legacy encounter", base };
  }
  if (base.huntId) return { kind: "hunt", label: prefix + content.hunts.get(base.huntId)!.boss.name, base };
  if (base.signature) {
    const id = base.signature.source;
    const name = content.zones.get(id)?.name ?? content.soloBosses.get(id)!.name;
    return { kind: "signature", label: prefix + name, base };
  }
  return { kind: "ordinary", label: item.rarity === "mythic" ? "Cinder Spire · Forge" : "Adventure", base };
}

interface Roll {
  tableId: string;
  stage: StageDef;
  kind: StageDef["role"] | "cache";
  timed: boolean;
}

/** Match settleFight's stage table and the separate, unscaled completion roll. */
export function* collectionRolls(zone: ZoneDef): Generator<Roll> {
  for (const stage of zone.stages) {
    const elite = zone.stages.length === 20 && stage.role === "elite";
    const tableId = elite ? zone.id + "_elite" : stage.role === "boss" ? zone.bossLootTableId : zone.lootTableId;
    yield { stage, tableId, kind: stage.role, timed: !elite };
  }
  if (zone.cache.rolls > 0) {
    yield { stage: zone.stages[zone.stages.length - 1]!, tableId: zone.cacheLootTableId ?? zone.bossLootTableId,
      kind: "cache", timed: false };
  }
}

/** A rarity with no eligible items contributes its entire weight to the next
 * lower available rarity, even if the latter has no weight of its own. */
function pools(content: ContentIndex, tableId: string, encounterLevel: number, classId: string, level: number) {
  const table = content.lootTable(tableId);
  const cap = content.rarity(table.maxRarity).order;
  const groups: { weight: number; items: readonly ItemDef[] }[] = [];
  let total = 0, pending = 0;
  for (let i = content.raritiesByOrder.length - 1; i >= 0; i--) {
    const rarity = content.raritiesByOrder[i]!;
    if (rarity.order > cap) continue;
    const weight = table.weights[rarity.id] ?? 0;
    total += weight;
    pending += weight;
    if (!pending) continue;
    const items = eligibleItems(content, rarity.id, encounterLevel, classId, level);
    if (items.length) {
      groups.push({ weight: pending, items });
      pending = 0;
    }
  }
  return { groups, total, dropBp: table.dropChanceBp };
}

/** Exact per-item fraction, including any cache gate. Keep integers until
 * display so that rare individual items do not round down to zero bp. */
export interface ItemChance {
  numerator: number;
  denominator: number;
  poolSize: number;
  weight: number;
  totalWeight: number;
  dropBp: number;
  gateBp: number;
}

export function ordinaryDropChance(content: ContentIndex, item: ItemDef, roll: {
  tableId: string; encounterLevel: number; classId: string; characterLevel: number;
  chanceScaleBp?: number; gateBp?: number; bonusChanceBp?: number;
}): ItemChance | undefined {
  const { groups, total, dropBp } = pools(content, roll.tableId, roll.encounterLevel, roll.classId, roll.characterLevel);
  const group = groups.find(g => g.items.some(i => i.id === item.id));
  const scaled = mulDivFloor(Math.min(BP, dropBp + (roll.bonusChanceBp ?? 0)), roll.chanceScaleBp ?? BP, BP);
  const gate = roll.gateBp ?? BP;
  if (!group || !scaled || !gate) return undefined;
  return {
    numerator: scaled * gate * group.weight, denominator: BP * BP * total * group.items.length,
    poolSize: group.items.length, weight: group.weight, totalWeight: total, dropBp: scaled, gateBp: gate,
  };
}

// The list needs all matching regions before a player has opened any one
// detail. Index once per class and find-level bracket, not once per item.
const regionCache = new WeakMap<ContentIndex, { levels: number[]; lists: Map<string, Map<string, string[]>> }>();

export function collectionRegions(content: ContentIndex, item: ItemDef, classId: string, characterLevel: number): string[] {
  if (!canUseItem(item, classId)) return [];
  if (item.roadZoneId) return content.zones.has(item.roadZoneId) ? [item.roadZoneId] : [];
  let cache = regionCache.get(content);
  if (!cache) {
    const levels = [...new Set(content.snapshot.items.map(i => i.minFindLevel ?? 1))].sort((a, b) => b - a);
    cache = { levels, lists: new Map() };
    regionCache.set(content, cache);
  }
  const level = cache.levels.find(n => n <= characterLevel) ?? 0;
  const key = classId + "/" + level;
  let index = cache.lists.get(key);
  if (!index) {
    index = new Map<string, string[]>();
    for (const zone of content.zones.values()) {
      if (!zone.implemented || zone.hidden) continue;
      const ids = new Set(zone.uniqueEncounter?.classLootPools?.[classId] ?? []);
      for (const i of content.snapshot.items) {
        if (i.signature?.source === zone.id && !i.promotionBase && i.classId === classId) ids.add(i.id);
      }
      for (const { tableId, stage, kind } of collectionRolls(zone)) {
        const { groups, dropBp } = pools(content, tableId, stage.level, classId, level);
        if (dropBp) for (const group of groups) for (const i of group.items) ids.add(i.id);
        if (zone.stages.length === 20 && kind === "elite") {
          const fixed = milestoneGear(content, zone.order, stage.index + 1, classId);
          if (fixed) ids.add(fixed.id);
        }
      }
      for (const id of ids) {
        const list = index.get(id) ?? [];
        list.push(zone.id);
        index.set(id, list);
      }
    }
    cache.lists.set(key, index);
  }
  return index.get(item.id)?.slice() ?? [];
}

export interface StageChance extends ItemChance {
  kind: Roll["kind"];
  stages: number[];
  timed: boolean;
}

/** Potential sources in this catalog, including regions yet to be unlocked.
 * Without durationMs, report the maximum for a single successful stage. */
export function ordinarySources(content: ContentIndex, item: ItemDef, profile: Profile, durationMs?: number) {
  const classId = item.classId ?? profile.character.activeClassId;
  const characterLevel = profile.character.level;
  const full = content.snapshot.config.lootFullChanceMs;
  const scale = durationMs === undefined ? BP : lootChanceScaleBp(full, durationMs);
  return collectionRegions(content, item, classId, characterLevel).flatMap(zoneId => {
    const zone = content.zone(zoneId);
    const progress = profile.adventure.zones[zoneId];
    const chances: StageChance[] = [];
    const milestones: number[] = [];
    for (const { tableId, stage, kind, timed } of collectionRolls(zone)) {
      const n = stage.index + 1;
      if (zone.stages.length === 20 && kind === "elite" && (progress?.milestone ?? 0) < n
        && milestoneGear(content, zone.order, n, classId)?.id === item.id) milestones.push(n);
      const chance = ordinaryDropChance(content, item, {
        tableId, encounterLevel: stage.level, classId, characterLevel, chanceScaleBp: timed ? scale : BP,
        bonusChanceBp: kind === "normal" ? normalDropBonusBp(profile.paths?.shrine, profile.library?.levels) : 0,
        gateBp: kind === "cache" && progress?.cleared ? zone.cache.repeatRollChanceBp : BP,
      });
      if (!chance) continue;
      const group = chances.find(row => row.kind === kind && row.numerator === chance.numerator
        && row.denominator === chance.denominator);
      if (group) group.stages.push(n);
      else chances.push({ kind, stages: [n], timed: timed && full > 0, ...chance });
    }
    if (!chances.length && !milestones.length) return [];
    return [{ zone, unlocked: !!progress?.unlocked, firstClear: !progress?.cleared, chances, milestones }];
  });
}

/** A promotion names the preceding copy. For a random result the denominator
 * counts the same-slot pool only when no selected material anchors a result. */
export function collectionForge(content: ContentIndex, item: ItemDef, profile: Profile) {
  const config = content.snapshot.forgeConfig;
  if (!config || item.pathId || item.uniqueEncounterId || item.dungeonId || item.classVariants) return;
  const rank = config.rarities.indexOf(item.rarity);
  const input = config.rarities[rank - 1];
  if (!input || !config.recipes[input]) return;
  const base = item.promotionBase ? content.item(item.promotionBase) : undefined;
  const anchor = base && (base.rarity === input ? base : content.items.get(base.id + "_" + input));
  const classId = item.classId ?? profile.character.activeClassId;
  const level = profile.character.level;
  const inPool = canDiscoverItem(item, classId, level);
  if (!anchor && !inPool) return;
  const poolSize = inPool ? content.snapshot.items.filter(other => other.slot === item.slot
    && other.rarity === item.rarity && canDiscoverItem(other, classId, level)).length : 0;
  const gate = config.gates.find(g => config.rarities.indexOf(g.maxRarity) >= rank);
  const recipe = config.recipes[input];
  return { input, recipe: { ...recipe, gold: forgeGoldCost(profile, recipe.gold) }, anchor, poolSize, gate: gate?.zoneId,
    unlocked: forgeCeiling(profile, config) >= rank };
}
