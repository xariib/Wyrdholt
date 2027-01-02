import type { ItemDef, ItemInstance } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { canDiscoverItem, createInstance } from "../items/inventory";
import { BP, mulDivFloor } from "../math/fixed";
import { Prng } from "../math/prng";
import type { Profile } from "../profile/types";

const eligibleCache = new WeakMap<ContentIndex, Map<string, ItemDef[]>>();

export function eligibleItems(content: ContentIndex, rarityId: string, encounterLevel: number, classId: string, characterLevel: number): readonly ItemDef[] {
  let byKey = eligibleCache.get(content);
  if (!byKey) {
    byKey = new Map();
    eligibleCache.set(content, byKey);
  }
  const key = `${rarityId}|${encounterLevel}|${classId}|${characterLevel}`;
  let list = byKey.get(key);
  if (!list) {
    list = content.snapshot.items.filter(i => i.rarity === rarityId && i.minEncounterLevel <= encounterLevel
      && canDiscoverItem(i, classId, characterLevel));
    byKey.set(key, list);
  }
  return list;
}

/**
 * One loot roll. Order of draws: drop chance, rarity, item.
 * The table's maxRarity is enforced in code; unavailable rarities fall back downward.
 */
export function rollLoot(
  profile: Profile,
  content: ContentIndex,
  tableId: string,
  encounterLevel: number,
  seed: number,
  provenance: NonNullable<ItemInstance["provenance"]>,
  /** Share of the table's drop chance (basis points, default 100%). */
  chanceScaleBp: number = BP,
  classId = profile.character.activeClassId,
  characterLevel = profile.character.level,
  /** Pathfinder adds percentage points before the existing short-fight scaling. */
  bonusChanceBp = 0,
  multiplierBp = BP,
): ItemInstance | null {
  if (!Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) return null;
  const table = content.lootTable(tableId);
  const rng = new Prng(seed);
  const chanceBp = Math.min(BP, mulDivFloor(table.dropChanceBp + bonusChanceBp, multiplierBp, BP));
  if (!rng.rollBp(mulDivFloor(chanceBp, chanceScaleBp, BP))) return null;
  const cap = content.rarity(table.maxRarity).order;
  const rarities = content.raritiesByOrder;
  const weights = rarities.map((r) => (r.order <= cap ? (table.weights[r.id] ?? 0) : 0));
  let index = rng.pickWeighted(weights);
  if (index < 0) return null;
  for (; index >= 0; index -= 1) {
    const rarity = rarities[index];
    if (!rarity) continue;
    const candidates = eligibleItems(content, rarity.id, encounterLevel, classId, characterLevel);
    if (candidates.length === 0) continue;
    const item = candidates[rng.nextInt(candidates.length)];
    if (!item) continue;
    return createInstance(profile, item.id, { isNew: true, provenance });
  }
  return null;
}
