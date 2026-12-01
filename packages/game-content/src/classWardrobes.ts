import type { ContentSnapshot, ItemDef, MechanicDef, StatBlock } from "@emberbound/shared-types";

type Rule = { [K in MechanicDef["kind"]]: Omit<Extract<MechanicDef, { kind: K }>, "id"> }[MechanicDef["kind"]];
type ClassId = "monk" | "warrior" | "mage" | "ranger";

export function withClassWardrobes(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const items = [...prior.items];
  function piece(classId: ClassId, sourceId: string, id: string, name: string, stats: StatBlock, tags: string[],
    effectName: string, description: string, rule: Rule) {
    const source = prior.items.find(item => item.id === sourceId && item.classId === classId);
    if (!source) throw new Error("Missing wardrobe source " + sourceId);
    items.push({ id, name, classId, slot: source.slot, icon: source.icon, artworkBase: source.id,
      rarity: source.rarity, minEncounterLevel: source.minEncounterLevel, stats, tags,
      effect: { name: effectName, description, mechanics: [{ ...rule, id: "gear_" + id }] } });
  }

  piece("monk", "iron_palm_wraps", "stillbell_wraps", "Stillbell Wraps", { attack: 8, critBp: 220 }, ["HEALING", "CRIT"],
    "Restoring Palm", "A critical basic hit heals for 42% of Attack. Four-second cooldown.",
    { kind: "critical_heal", potencyBp: 4200, cooldownMs: 4000 });
  piece("monk", "seers_circlet_monk", "stillbell_circlet", "Stillbell Circlet", { hp: 18, critBp: 240 }, ["WARD", "COMBO"],
    "Clear Mind", "While you have ward, every third basic hit adds a physical strike for 38% of Attack.",
    { kind: "nth_hit_extra_damage", every: 3, potencyBp: 3800, damageType: "physical", requiresWard: true });
  piece("monk", "tempo_cinderweave_monk", "stillbell_mantle", "Stillbell Mantle", { hp: 34, armor: 4 }, ["HEALING", "WARD"],
    "Quiet Reserve", "Store half of excess healing as ward, up to 6% of maximum health.",
    { kind: "overheal_ward", potencyBp: 5000, capBp: 600 });
  piece("monk", "flowing_wraps_monk", "stillbell_cuffs", "Stillbell Cuffs", { attack: 2, attackRateMilli: 55 }, ["HEALING", "COMBO"],
    "Deep Breath", "At or below half health, every third basic hit heals for 55% of Attack. Five-second cooldown.",
    { kind: "nth_hit_heal", every: 3, potencyBp: 5500, requiresHpBelowBp: 5000, cooldownMs: 5000 });
  piece("monk", "huntsmans_stride_monk", "stillbell_treads", "Stillbell Treads", { hp: 15, attackRateMilli: 50 }, ["WARD"],
    "Light Foot", "Start with 2% of maximum health as ward. Every fifth attack restores ward equal to 18% of Attack if the ward is empty. Cap 6% of maximum health.",
    { kind: "ward", startBp: 200, every: 5, potencyBp: 1800, capBp: 600, onlyWhenEmpty: true });
  piece("monk", "moonlit_loop_monk", "stillbell_band", "Stillbell Band", { attack: 3, critBp: 320 }, ["HASTE", "COMBO"],
    "Quick Breath", "Every sixth basic hit grants 18% attack speed for two seconds.",
    { kind: "nth_hit_haste", every: 6, statusId: "quick_breath", hasteBp: 1800, durationMs: 2000 });

  piece("warrior", "iron_vow", "anvilwatch_blade", "Anvilwatch Blade", { attack: 10, armor: 3 }, ["ARMOR", "COMBO"],
    "Anvil Blow", "Every third basic hit strikes for 28% of Attack plus 45% of Armor as physical damage. The armor contribution is capped at 25% of Attack.",
    { kind: "nth_hit_extra_damage", every: 3, potencyBp: 2800, damageType: "physical", armorBonus: { potencyBp: 4500, attackCapBp: 2500 } });
  piece("warrior", "precision_seers_circlet_warrior", "anvilwatch_helm", "Anvilwatch Helm", { hp: 22, armor: 4 }, ["RETALIATION", "BLEED"],
    "Barbed Rim", "Basic strikes that damage your health have a 30% chance to draw a physical counter for 35% of Attack. The counter applies class damage over time. Three-second cooldown.",
    { kind: "on_damaged_retaliate", chanceBp: 3000, potencyBp: 3500, damageType: "physical", appliesDots: 1, cooldownMs: 3000 });
  piece("warrior", "bulwark_cinderweave_warrior", "anvilwatch_cuirass", "Anvilwatch Cuirass", { hp: 32, armor: 6 }, ["DEFENSE"],
    "Brace", "Reduce one incoming basic strike by 24% before ward. Ready at the start of combat and every six seconds after use.",
    { kind: "periodic_guard", reductionBp: 2400, cooldownMs: 6000 });
  piece("warrior", "flowing_wraps_warrior", "anvilwatch_gauntlets", "Anvilwatch Gauntlets", { attack: 3, armor: 2 }, ["CONTROL"],
    "Hammer Lock", "Every fourth basic hit delays the target's next basic attack by 0.35 seconds. Four-second cooldown.",
    { kind: "nth_hit_delay", every: 4, delayMs: 350, cooldownMs: 4000 });
  piece("warrior", "huntsmans_stride_warrior", "anvilwatch_greaves", "Anvilwatch Greaves", { armor: 3, hp: 16 }, ["HASTE", "DEFENSE"],
    "Hold Ground", "A basic strike that wounds you at or below 60% health grants 16% attack speed for three seconds. Six-second cooldown.",
    { kind: "wounded_haste", thresholdBp: 6000, hasteBp: 1600, durationMs: 3000, cooldownMs: 6000 });
  piece("warrior", "moonlit_loop_warrior", "anvilwatch_signet", "Anvilwatch Signet", { armor: 3, attack: 3 }, ["BLEED", "SUSTAIN"],
    "Blood Price", "Every fifth basic hit consumes one of your damage-over-time stacks on its target to heal for 50% of Attack. Four-second cooldown.",
    { kind: "weave_heal", every: 5, potencyBp: 5000, cooldownMs: 4000 });

  piece("mage", "stormcaller", "glassfire_staff", "Glassfire Staff", { attack: 11, critBp: 220 }, ["WARD", "MAGIC"],
    "Prism Bolt", "While you have ward, every second basic hit adds a magic bolt for 32% of Attack.",
    { kind: "nth_hit_extra_damage", every: 2, potencyBp: 3200, damageType: "magic", requiresWard: true });
  piece("mage", "seers_circlet_mage", "glassfire_diadem", "Glassfire Diadem", { attack: 2, critBp: 260 }, ["CRIT", "DOT"],
    "Glass Scorch", "A critical basic hit scorches its target for 16% of Attack each second for five seconds. One stack. Three-second cooldown.",
    { kind: "on_hit_dot", statusId: "glass_scorch", criticalOnly: true, chanceBp: 10000, maxStacks: 1, tickMs: 1000, durationMs: 5000, potencyBp: 1600, cooldownMs: 3000 });
  piece("mage", "tempo_cinderweave_mage", "glassfire_robe", "Glassfire Robe", { hp: 28, armor: 4 }, ["WARD"],
    "Silver Lining", "Start with 5% of maximum health as ward. Every sixth attack adds 16% of Attack as ward. Cap 10% of maximum health.",
    { kind: "ward", startBp: 500, every: 6, potencyBp: 1600, capBp: 1000 });
  piece("mage", "flowing_wraps_mage", "glassfire_gloves", "Glassfire Gloves", { attack: 3, critBp: 170 }, ["DOT", "MAGIC"],
    "Heat Fracture", "Every fourth basic hit adds a magic strike for 48% of Attack against a target taking damage over time.",
    { kind: "nth_hit_extra_damage", every: 4, potencyBp: 4800, damageType: "magic", requiresTargetDot: true });
  piece("mage", "huntsmans_stride_mage", "glassfire_boots", "Glassfire Boots", { hp: 14, attackRateMilli: 55 }, ["CONTROL"],
    "Molten Step", "Every fifth basic hit delays the target's next basic attack by half a second. Five-second cooldown.",
    { kind: "nth_hit_delay", every: 5, delayMs: 500, cooldownMs: 5000 });
  piece("mage", "moonlit_loop_mage", "glassfire_loop", "Glassfire Loop", { attack: 4, hp: 12 }, ["MULTI-TARGET", "BURN"],
    "Scattered Sparks", "Every fourth attack strikes a second enemy for 35% of Attack as magic damage and applies class damage over time.",
    { kind: "nth_attack_split", every: 4, targets: 1, potencyBp: 3500, damageType: "magic", appliesDots: 1 });

  piece("ranger", "viper_bow", "thornrunner_bow", "Thornrunner Bow", { attack: 8, attackRateMilli: 50 }, ["MULTI-TARGET", "POISON"],
    "Briar Fork", "Every third attack strikes a second enemy for 24% of Attack as physical damage and applies class damage over time.",
    { kind: "nth_attack_split", every: 3, targets: 1, potencyBp: 2400, damageType: "physical", appliesDots: 1 });
  piece("ranger", "precision_seers_circlet_ranger", "thornrunner_hood", "Thornrunner Hood", { critBp: 220, hp: 16 }, ["OPENING", "PHYSICAL"],
    "First Barb", "The first basic hit on each new target adds a physical strike for 48% of Attack if the target survives.",
    { kind: "opening_strike", potencyBp: 4800, damageType: "physical" });
  piece("ranger", "ironbark_mantle_ranger", "thornrunner_cloak", "Thornrunner Cloak", { hp: 25, armor: 4 }, ["HEALING", "MULTI-TARGET"],
    "Green Shelter", "Every sixth basic hit heals for 15% of Attack per living enemy, up to three enemies. Six-second cooldown.",
    { kind: "nth_hit_heal", every: 6, potencyBp: 1500, perLivingEnemy: true, cooldownMs: 6000 });
  piece("ranger", "venom_grips_ranger", "thornrunner_grips", "Thornrunner Grips", { attack: 4, critBp: 210 }, ["CRIT", "DOT"],
    "Briar Sap", "Critical basic hits inflict sap for 12% of Attack per second for four seconds. Up to two stacks.",
    { kind: "on_hit_dot", statusId: "briar_sap", criticalOnly: true, chanceBp: 10000, maxStacks: 2, tickMs: 1000, durationMs: 4000, potencyBp: 1200 });
  piece("ranger", "huntsmans_stride_ranger", "thornrunner_treads", "Thornrunner Treads", { attackRateMilli: 60, hp: 12 }, ["HASTE", "MULTI-TARGET"],
    "Follow Through", "Changing targets after your first basic attack grants 20% attack speed for two seconds.",
    { kind: "new_target_haste", hasteBp: 2000, durationMs: 2000 });
  piece("ranger", "moonlit_loop_ranger", "thornrunner_band", "Thornrunner Band", { attack: 3, critBp: 280 }, ["DOT", "PHYSICAL"],
    "Twist the Thorn", "Every third basic hit adds a physical strike for 40% of Attack against a target taking damage over time.",
    { kind: "nth_hit_extra_damage", every: 3, potencyBp: 4000, damageType: "physical", requiresTargetDot: true });

  return { ...prior, contentVersion, items,
    previousEquipmentCatalog: { contentVersion: prior.contentVersion, itemCount: prior.items.length } };
}
