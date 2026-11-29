import type { StatTrackDef, TalentDef } from "@emberbound/shared-types";

const basics: TalentDef[] = [
  { id: "health", name: "Health", description: "+15 maximum HP per rank.", stats: { hp: 15 } },
  { id: "attack", name: "Attack", description: "+2 Attack per rank.", stats: { attack: 2 } },
  { id: "armor", name: "Armor", description: "+2 Armor per rank.", stats: { armor: 2 } },
];

const specialties: Record<string, TalentDef[]> = {
  warrior: [
    { id: "bleed_damage", name: "Bleed damage", description: "Each Bleeding Strikes stack deals an extra 2% of Attack per tick per rank.",
      techniqueBonus: { mechanicId: "bleeding_strikes", field: "potencyBp", amount: 200 } },
    { id: "bleed_duration", name: "Bleed duration", description: "Bleeding Strikes lasts 1 second longer per rank.",
      techniqueBonus: { mechanicId: "bleeding_strikes", field: "durationMs", amount: 1000 } },
  ],
  monk: [
    { id: "rhythm_healing", name: "Rhythm healing", description: "Restoring Rhythm heals for an extra 5% of Attack per rank.",
      techniqueBonus: { mechanicId: "restoring_rhythm", field: "potencyBp", amount: 500 } },
    { id: "rhythm_cooldown", name: "Rhythm cooldown", description: "Restoring Rhythm recovers 0.5 seconds faster per rank.",
      techniqueBonus: { mechanicId: "restoring_rhythm", field: "cooldownMs", amount: -500 } },
  ],
  mage: [
    { id: "burn_damage", name: "Burn damage", description: "Each Ignition stack deals an extra 3% of Attack per tick per rank.",
      techniqueBonus: { mechanicId: "ignition", field: "potencyBp", amount: 300 } },
    { id: "ward_strength", name: "Ward strength", description: "Arcane Ward absorbs an extra 3% of Attack each time it recharges per rank.",
      techniqueBonus: { mechanicId: "arcane_ward", field: "potencyBp", amount: 300 } },
  ],
  ranger: [
    { id: "poison_damage", name: "Poison damage", description: "Each Poisoned Shots stack deals an extra 2% of Attack per tick per rank.",
      techniqueBonus: { mechanicId: "poisoned_shots", field: "potencyBp", amount: 200 } },
    { id: "poison_duration", name: "Poison duration", description: "Poisoned Shots lasts 1 second longer per rank.",
      techniqueBonus: { mechanicId: "poisoned_shots", field: "durationMs", amount: 1000 } },
  ],
};

export function statTracksFor(classId: string): StatTrackDef[] {
  return [...basics, ...specialties[classId]!].map(stat => ({
    name: stat.name,
    group: stat.techniqueBonus ? "class" : "basic",
    ranks: [1, 2, 3].map(rank => ({
      ...stat, id: `${classId}_stat_${stat.id}_${rank}`, name: `${stat.name} ${rank}`,
    })),
  }));
}
