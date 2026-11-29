import type { SoloBossDef } from "@emberbound/shared-types";

export const PREVIOUS_SOLO_BOSSES: SoloBossDef[] = [
  {
    id: "ashen_king",
    name: "Ashen King",
    unlockZoneId: "ashen_mountains",
    attackRateMilli: 800,
    armor: 14,
    damageType: "physical",
    sprite: "warlord",
    tiers: [
      { hpBudget: 12_000, dpsBudget100: 1_500 },
      { hpBudget: 14_500, dpsBudget100: 1_650 },
      { hpBudget: 18_500, dpsBudget100: 1_900 },
      { hpBudget: 26_500, dpsBudget100: 2_380 },
      { hpBudget: 39_000, dpsBudget100: 3_160 },
    ],
  },
];

const king = PREVIOUS_SOLO_BOSSES[0]!;
export const SOLO_BOSSES: SoloBossDef[] = [{
  ...king,
  tiers: [
    ...king.tiers.slice(0, 2),
    { ...king.tiers[2]!, levelPressure: { level: 22, damageBpPerLevel: 2_500 } },
    { ...king.tiers[3]!, levelPressure: { level: 26, damageBpPerLevel: 4_000 } },
    { ...king.tiers[4]!, levelPressure: { level: 30, damageBpPerLevel: 6_500 } },
  ],
}];
