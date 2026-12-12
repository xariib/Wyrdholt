import type { GearSetDef, ItemDef, ItemEffectDef, MechanicDef } from "@emberbound/shared-types";

type Rule = { [K in MechanicDef["kind"]]: Omit<Extract<MechanicDef, { kind: K }>, "id"> }[MechanicDef["kind"]];

function trait(id: string, name: string, description: string, rule: Rule): ItemEffectDef {
  return { name, description, mechanics: [{ ...rule, id: "set_" + id }] };
}

export const GEAR_SETS: GearSetDef[] = [
  {
    id: "precision", name: "Precision",
    four: trait("sighting", "True Aim", "Direct hits ignore 8% of enemy armor.", { kind: "armor_pierce", pierceBp: 800 }),
    six: trait("weak_point", "Weak Point", "Direct hits deal 10% more damage below 35% enemy health.", { kind: "execute", thresholdBp: 3500, bonusBp: 1000 }),
    complete: trait("last_word", "Last Word", "Every third basic hit against an enemy at or below 35% health adds a strike for 65% of Attack.",
      { kind: "nth_hit_extra_damage", every: 3, requiresTargetHpBelowBp: 3500, potencyBp: 6500, damageType: "physical" }),
  }, {
    id: "tempo", name: "Tempo",
    four: trait("count_in", "Count In", "Every fifth hit grants 8% attack speed for two seconds.", { kind: "nth_hit_haste", every: 5, statusId: "count_in", hasteBp: 800, durationMs: 2000 }),
    six: trait("overtone", "Overtone", "Basic hits have a 15% chance to echo for 25% of Attack.", { kind: "on_hit_echo", chanceBp: 1500, potencyBp: 2500, damageType: "magic" }),
    complete: trait("final_measure", "Final Measure", "Every sixth attack sends a shockwave through all enemies for 45% of Attack.", { kind: "nth_attack_splash", every: 6, potencyBp: 4500, damageType: "magic" }),
  }, {
    id: "bulwark", name: "Bulwark",
    four: trait("rampart", "Rampart", "Start each fight with ward equal to 3% of maximum health.", { kind: "ward", startBp: 300, every: 1, potencyBp: 0, capBp: 300 }),
    six: trait("iron_hide", "Iron Hide", "Every fifth hit heals for 24% of Attack. Four-second cooldown.", { kind: "nth_hit_heal", every: 5, potencyBp: 2400, cooldownMs: 4000 }),
    complete: trait("counterweight", "Counterweight", "Every fourth basic hit adds 30% of Attack plus 60% of Armor as damage. Armor contributes up to 40% of Attack.",
      { kind: "nth_hit_extra_damage", every: 4, potencyBp: 3000, armorBonus: { potencyBp: 6000, attackCapBp: 4000 }, damageType: "physical" }),
  }, {
    id: "stillbell", name: "Stillbell",
    four: trait("still_water", "Still Water", "Every fifth hit heals for 18% of Attack. Four-second cooldown.", { kind: "nth_hit_heal", every: 5, potencyBp: 1800, cooldownMs: 4000 }),
    six: trait("bell_guard", "Bell Guard", "Start each fight with ward equal to 4% of maximum health.", { kind: "ward", startBp: 400, every: 1, potencyBp: 0, capBp: 400 }),
    complete: trait("bell_peal", "Bell Peal", "While warded, every third basic hit adds a strike for 40% of Attack.", { kind: "nth_hit_extra_damage", every: 3, requiresWard: true, potencyBp: 4000, damageType: "physical" }),
  }, {
    id: "anvilwatch", name: "Anvilwatch",
    four: trait("hard_temper", "Hard Temper", "Every fourth attack adds 12% of Attack as ward, up to 5% of maximum health.", { kind: "ward", startBp: 0, every: 4, potencyBp: 1200, capBp: 500 }),
    six: trait("rivets", "Hot Rivets", "Direct hits ignore 10% of enemy armor.", { kind: "armor_pierce", pierceBp: 1000 }),
    complete: trait("hammer_fall", "Hammer Fall", "Every fourth basic hit against an enemy taking damage over time adds a strike for 60% of Attack.",
      { kind: "nth_hit_extra_damage", every: 4, requiresTargetDot: true, potencyBp: 6000, damageType: "physical" }),
  }, {
    id: "glassfire", name: "Glassfire",
    four: trait("glass_veil", "Glass Veil", "Start each fight with ward equal to 3% of maximum health.", { kind: "ward", startBp: 300, every: 1, potencyBp: 0, capBp: 300 }),
    six: trait("spark", "Stray Spark", "Basic hits have a 15% chance to echo for 30% of Attack.", { kind: "on_hit_echo", chanceBp: 1500, potencyBp: 3000, damageType: "magic" }),
    complete: trait("kiln_bloom", "Kiln Bloom", "Every fourth attack deals magic damage equal to 42% of Attack to all enemies.", { kind: "nth_attack_splash", every: 4, potencyBp: 4200, damageType: "magic" }),
  }, {
    id: "thornrunner", name: "Thornrunner",
    four: trait("thorn_point", "Thorn Point", "Direct hits ignore 8% of enemy armor.", { kind: "armor_pierce", pierceBp: 800 }),
    six: trait("briar_net", "Briar Net", "Every fifth basic hit delays the target's next basic attack by 0.3 seconds. Five-second cooldown.", { kind: "nth_hit_delay", every: 5, delayMs: 300, cooldownMs: 5000 }),
    complete: trait("greenflight", "Greenflight", "Every third attack strikes a second enemy for 45% of Attack and applies class damage over time.", { kind: "nth_attack_split", every: 3, targets: 1, potencyBp: 4500, damageType: "physical", appliesDots: 1 }),
  },
];

export function withGearSets(items: readonly ItemDef[]): ItemDef[] {
  return items.map(item => {
    const set = GEAR_SETS.find(set => (item.promotionBase ?? item.id).startsWith(set.id + "_"));
    return set ? { ...item, gearSetId: set.id } : item;
  });
}
