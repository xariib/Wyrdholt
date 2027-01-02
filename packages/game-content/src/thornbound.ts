import type { ContentSnapshot, ItemDef } from "@emberbound/shared-types";

/** Standalone effect until a full set and its unlock rules are available. */
export function withThornbound(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const rings = ["warrior", "mage", "ranger", "monk"].map((classId): ItemDef => ({
    id: "thornbound_ring_" + classId, classId, name: "Thornbound Ring", slot: "ring",
    icon: "ring", artworkBase: "thornbound_ring", pathId: "stand", rarity: "epic",
    stats: { attack: 3, hp: 18, armor: 2 }, minEncounterLevel: 9, tags: ["RETALIATION", "LAST STAND"],
    effect: {
      name: "Briar Reprisal",
      description: "When an enemy attack damages your health, strike back for 35% Attack as physical damage. 3s cooldown.",
      mechanics: [{ kind: "on_damaged_retaliate", id: "briar_reprisal_" + classId, chanceBp: 10_000,
        potencyBp: 3_500, damageType: "physical", cooldownMs: 3_000, appliesDots: 0 }],
    },
  }));
  return {
    ...prior, contentVersion, items: [...prior.items, ...rings],
    previousEnemyCatalog: { contentVersion: prior.contentVersion, zones: prior.zones, items: prior.items,
      lootTables: prior.lootTables, enemies: prior.enemies, previousEnemyCatalog: prior.previousEnemyCatalog },
  };
}
