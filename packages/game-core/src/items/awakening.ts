import type { ItemDef, ItemInstance, StatBlock } from "@emberbound/shared-types";
import { mulDivRound } from "../math/fixed";

/** Preserve the catalog definition and its base rarity. Awakened is a property
 * of one owned copy, not a new output tier for ordinary drops or fusion. */
export function awakenedItem(item: ItemDef): ItemDef {
  if (item.rarity !== "legendary" && item.rarity !== "mythic") throw Error("Invalid Awakened rarity.");
  const stats: StatBlock = { ...item.stats };
  for (const key of Object.keys(stats) as (keyof StatBlock)[]) {
    const n = stats[key]!;
    if (n > 0) stats[key] = Math.max(n + 1, mulDivRound(n, 115, 100));
  }
  return { ...item, stats };
}

/** Capacity is independent of Workshop tempering and item locks. */
export function socketCapacity(item: ItemDef, copy?: Pick<ItemInstance, "awakened">): number {
  const ordinary = item.rarity === "mythic" ? 2 : item.rarity === "legendary" ? 1 : 0;
  return ordinary && copy?.awakened ? 3 : ordinary;
}
