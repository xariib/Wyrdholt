import type { ForgeConfig } from "@emberbound/shared-types";
export const FORGE_V1: ForgeConfig = {
  version: "wyrdholt-forge-content/2", provisional: false,
  rarities: ["common", "uncommon", "rare", "epic", "legendary", "mythic"],
  recipes: {
    common: { count: 5, gold: 100, criticalBp: 0 },
    uncommon: { count: 5, gold: 300, criticalBp: 0 },
    rare: { count: 6, gold: 1200, criticalBp: 0 },
    legendary: { count: 4, gold: 50000, criticalBp: 0 },
    epic: { count: 10, gold: 4000, criticalBp: 0 },
  },
  gates: [
    { zoneId: "greenfields", maxRarity: "rare" },
    { zoneId: "darkwood", maxRarity: "epic" },
    { zoneId: "ashen_mountains", maxRarity: "mythic" },
  ],
  outputPolicy: "uniform-catalog-by-slot-rarity",
};
