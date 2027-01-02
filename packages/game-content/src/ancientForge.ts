import type { ContentSnapshot, GearSetDef, ItemDef, ItemEffectDef, MechanicDef, SlotId, StatBlock, WeaponForm } from "@emberbound/shared-types";

type Trait = MechanicDef extends infer M ? M extends MechanicDef ? Omit<M, "id"> : never : never;
type Piece = { name: string; stats: StatBlock; title: string; description: string; rule: Trait };
const classes = ["warrior", "mage", "ranger", "monk"] as const;
const forms: Partial<Record<typeof classes[number], WeaponForm>> = {
  warrior: "greatsword", monk: "knuckles",
};
function effect(id: string, name: string, description: string, rule: Trait): ItemEffectDef {
  return { name, description, mechanics: [{ ...rule, id } as MechanicDef] };
}
function piece(name: string, stats: StatBlock, title: string, description: string, rule: Trait): Piece {
  return { name, stats, title, description, rule };
}

const sets: GearSetDef[] = [
  {
    id: "wayfarer", name: "Wayfarer's Oath",
    four: effect("ancient_wayfarer_four", "Long Stride", "Every fourth hit grants 12% attack speed for 2s.",
      { kind: "nth_hit_haste", every: 4, statusId: "long_stride", hasteBp: 1200, durationMs: 2000 }),
    six: effect("ancient_wayfarer_six", "Roadside Rest", "Every fifth hit heals 22% Attack. 3s cooldown.",
      { kind: "nth_hit_heal", every: 5, potencyBp: 2200, cooldownMs: 3000 }),
    complete: effect("ancient_wayfarer_talent", "Horizon Step", "During Long Stride, every second hit adds 50% Attack as magic damage.",
      { kind: "nth_hit_extra_damage", requiresStatus: "long_stride", every: 2, potencyBp: 5000, damageType: "magic" }),
  },
  {
    id: "thornbound", name: "Thornbound",
    four: effect("ancient_thornbound_four", "Briar Wall", "Block 25% of a damaging hit every 5s.",
      { kind: "periodic_guard", reductionBp: 2500, cooldownMs: 5000 }),
    six: effect("ancient_thornbound_six", "Thick Roots", "Start with Ward equal to 8% max HP. Restore 10% Attack every four attacks, up to 12% max HP.",
      { kind: "ward", startBp: 800, capBp: 1200, every: 4, potencyBp: 1000 }),
    complete: effect("ancient_thornbound_talent", "Crown of Thorns", "Every third hit adds 45% Attack plus 90% Armor as physical damage. Armor adds up to 35% Attack.",
      { kind: "nth_hit_extra_damage", every: 3, potencyBp: 4500, damageType: "physical",
        armorBonus: { potencyBp: 9000, attackCapBp: 3500 } }),
  },
  {
    id: "molten", name: "Molten Legacy",
    four: effect("ancient_molten_four", "Furnace Heart", "Each hit applies a 4s Cinder. Each of three stacks deals 5% Attack per second.",
      { kind: "on_hit_dot", chanceBp: 10000, maxStacks: 3, potencyBp: 500, tickMs: 1000, durationMs: 4000, statusId: "furnace_cinder" }),
    six: effect("ancient_molten_six", "Heat Bloom", "Every third attack deals 36% Attack as magic damage to all enemies.",
      { kind: "nth_attack_splash", every: 3, potencyBp: 3600, damageType: "magic" }),
    complete: effect("ancient_molten_talent", "Kiln Collapse", "Consume three Furnace Heart stacks to deal five ticks of damage immediately.",
      { kind: "stack_burst", minStacks: 3, potencyBp: 50000, statusId: "furnace_cinder" }),
  },
  {
    id: "crimson", name: "Crimson Pact",
    four: effect("ancient_crimson_four", "Last Light", "At 45% HP, gain 18% attack speed for 5s. 12s cooldown.",
      { kind: "wounded_haste", thresholdBp: 4500, hasteBp: 1800, durationMs: 5000, cooldownMs: 12000 }),
    six: effect("ancient_crimson_six", "Life Debt", "Critical hits heal 28% Attack. 2s cooldown.",
      { kind: "critical_heal", potencyBp: 2800, cooldownMs: 2000 }),
    complete: effect("ancient_crimson_talent", "Red Covenant", "Every fourth hit while above 45% HP adds 95% Attack as magic damage.",
      { kind: "nth_hit_extra_damage", every: 4, requiresHeroHpAboveBp: 4500, potencyBp: 9500, damageType: "magic" }),
  },
];

const parts: Record<string, Record<SlotId, Piece>> = {
  wayfarer: {
    weapon: piece("Crossroads", { attack: 35, attackRateMilli: 75 }, "First Mile", "Strike a fresh target for 65% Attack as physical damage.",
      { kind: "opening_strike", potencyBp: 6500, damageType: "physical" }),
    head: piece("Windwatch Hood", { hp: 43, armor: 9, critBp: 330 }, "Find the Gap", "Direct attacks ignore 5% Armor.",
      { kind: "armor_pierce", pierceBp: 500 }),
    chest: piece("Trailkeeper Coat", { hp: 76, armor: 13, attackRateMilli: 50 }, "Under Cover", "Start with 4% max HP as Ward. Refill 5% Attack every eight attacks.",
      { kind: "ward", startBp: 400, capBp: 400, every: 8, potencyBp: 500 }),
    gloves: piece("Ropeburn Grips", { attack: 9, attackRateMilli: 157, critBp: 195 }, "Quick Knot", "Every sixth hit gives 8% attack speed for 2s.",
      { kind: "nth_hit_haste", every: 6, statusId: "quick_knot", durationMs: 2000, hasteBp: 800 }),
    boots: piece("Milewalker Boots", { hp: 36, armor: 6, attackRateMilli: 174 }, "Second Wind", "Changing targets restores 2% max HP and grants 10% attack speed for 2s. 4s cooldown.",
      { kind: "new_target_haste", healMaxHpBp: 200, hasteBp: 1000, durationMs: 2000, cooldownMs: 4000 }),
    ring: piece("Compass Seal", { attack: 9, attackRateMilli: 90, critBp: 370 }, "Homeward", "A basic finishing blow heals 25% Attack. 2s cooldown.",
      { kind: "basic_finish", healBp: 2500, cooldownMs: 2000 }),
  },
  thornbound: {
    weapon: piece("Rootsplitter", { attack: 31, hp: 26, armor: 6 }, "Briar Hook", "Every fifth hit delays the target by 180ms. 3s cooldown.",
      { kind: "nth_hit_delay", every: 5, delayMs: 180, cooldownMs: 3000 }),
    head: piece("Barbed Circlet", { hp: 58, armor: 13, critBp: 180 }, "Barkskin", "Heal 4% max HP once at 60% HP.",
      { kind: "health_threshold", thresholdBp: 6000, healBp: 400 }),
    chest: piece("Blackthorn Plate", { hp: 96, armor: 19 }, "Heartroot", "Gain 6% max HP as Ward once at 40% HP.",
      { kind: "health_threshold", thresholdBp: 4000, wardBp: 600 }),
    gloves: piece("Thicket Gauntlets", { attack: 9, armor: 8, attackRateMilli: 116 }, "Iron Husk", "Every fourth hit adds 12% Attack plus 45% Armor as physical damage. Armor adds up to 20% Attack.",
      { kind: "nth_hit_extra_damage", every: 4, potencyBp: 1200, damageType: "physical", armorBonus: { potencyBp: 4500, attackCapBp: 2000 } }),
    boots: piece("Hedgerow Greaves", { armor: 11, hp: 46, attackRateMilli: 118 }, "Regrowth", "Every fifth hit below 60% HP heals 18% Attack. 4s cooldown.",
      { kind: "nth_hit_heal", every: 5, requiresHpBelowBp: 6000, potencyBp: 1800, cooldownMs: 4000 }),
    ring: piece("Thornbound Signet", { attack: 8, hp: 36, armor: 7, critBp: 290 }, "Briar Grasp", "After an enemy damages your health, return 42% Attack as physical damage. 3s cooldown.",
      { kind: "on_damaged_retaliate", chanceBp: 10000, potencyBp: 4200, damageType: "physical", cooldownMs: 3000, appliesDots: 0 }),
  },
  molten: {
    weapon: piece("Slagheart", { attack: 39, hp: 15 }, "Coal Spark", "Hits have a 20% chance to deal 35% Attack as magic damage.",
      { kind: "on_hit_echo", chanceBp: 2000, potencyBp: 3500, damageType: "magic" }),
    head: piece("Kiln Mask", { hp: 51, armor: 11, critBp: 310 }, "Heat Sight", "Every fifth hit against a target taking damage over time adds 30% Attack as magic damage.",
      { kind: "nth_hit_extra_damage", every: 5, requiresTargetDot: true, potencyBp: 3000, damageType: "magic" }),
    chest: piece("Cinder Shell", { attack: 6, hp: 77, armor: 13 }, "Fireproof", "Start with Ward equal to 4% max HP. Restore 4% Attack every six attacks, up to 8% max HP.",
      { kind: "ward", every: 6, startBp: 400, capBp: 800, potencyBp: 400 }),
    gloves: piece("Smelter Grips", { attack: 12, armor: 3, attackRateMilli: 133 }, "Spatter", "Every fifth attack deals 20% Attack as magic damage to all enemies.",
      { kind: "nth_attack_splash", every: 5, potencyBp: 2000, damageType: "magic" }),
    boots: piece("Ashwalkers", { hp: 40, armor: 7, attackRateMilli: 141 }, "Ash Cloud", "Critical hits delay the target by 150ms. 4s cooldown.",
      { kind: "critical_delay", delayMs: 150, cooldownMs: 4000 }),
    ring: piece("Forgeheart Loop", { attack: 13, attackRateMilli: 85, critBp: 297 }, "Coal Scatter", "Hits have a 12% chance to arc for 40% Attack as magic damage.",
      { kind: "on_hit_chain", chanceBp: 1200, potencyBp: 4000, damageType: "magic" }),
  },
  crimson: {
    weapon: piece("Red Promise", { attack: 35, critBp: 300 }, "Last Cut", "Direct damage increases by 9% against enemies at or below 30% HP.",
      { kind: "execute", thresholdBp: 3000, bonusBp: 900 }),
    head: piece("Vowkeeper Mask", { hp: 48, armor: 8, critBp: 460 }, "Blood Rush", "At 55% HP, gain 9% attack speed for 4s. 10s cooldown.",
      { kind: "wounded_haste", thresholdBp: 5500, hasteBp: 900, durationMs: 4000, cooldownMs: 10000 }),
    chest: piece("Vermilion Mail", { hp: 85, armor: 13, critBp: 150 }, "Blood Bank", "Heal 5% max HP once at 35% HP.",
      { kind: "health_threshold", thresholdBp: 3500, healBp: 500 }),
    gloves: piece("Bonded Grips", { attack: 10, attackRateMilli: 138, critBp: 310 }, "Feast", "Critical hits heal 15% Attack. 3s cooldown.",
      { kind: "critical_heal", potencyBp: 1500, cooldownMs: 3000 }),
    boots: piece("Bloodtrail Boots", { hp: 36, armor: 8, attackRateMilli: 125, critBp: 163 }, "Red Pursuit", "Basic finishing blows grant 15% attack speed for 3s. 4s cooldown.",
      { kind: "basic_finish", haste: { potencyBp: 1500, durationMs: 3000 }, cooldownMs: 4000 }),
    ring: piece("Bloodseal", { attack: 10, hp: 24, critBp: 475 }, "Blood Thread", "Every sixth hit heals 20% Attack while below half HP. 4s cooldown.",
      { kind: "nth_hit_heal", every: 6, requiresHpBelowBp: 5000, potencyBp: 2000, cooldownMs: 4000 }),
  },
};

const weapons = {
  warrior: ["oathbreaker", piece("Oathbreaker", { attack: 44, armor: 9, critBp: 160 }, "Break the Chain",
    "Every third hit against a target taking damage over time adds 80% Attack plus 75% Armor as physical damage. Armor adds up to 30% Attack.",
    { kind: "nth_hit_extra_damage", requiresTargetDot: true, every: 3, damageType: "physical", potencyBp: 8000, armorBonus: { potencyBp: 7500, attackCapBp: 3000 } })],
  mage: ["starweaver", piece("Starweaver", { attack: 42, hp: 34, attackRateMilli: 91 }, "Falling Constellation",
    "Every third attack scatters starfire for 85% Attack as magic damage to all enemies.",
    { kind: "nth_attack_splash", every: 3, damageType: "magic", potencyBp: 8500 })],
  ranger: ["moonpiercer", piece("Moonpiercer", { attack: 41, critBp: 440, attackRateMilli: 76 }, "Silver Line",
    "Every third hit against the same target adds 105% Attack as physical damage.",
    { kind: "nth_hit_extra_damage", consecutive: true, every: 3, damageType: "physical", potencyBp: 10500 })],
  monk: ["hands_of_eternity", piece("Hands of Eternity", { attack: 38, hp: 36, attackRateMilli: 140 }, "Endless Palm",
    "Every second hit adds 54% Attack as physical damage.",
    { kind: "nth_hit_extra_damage", every: 2, damageType: "physical", potencyBp: 5400 })],
} as const;

const dawncoil = piece("Dawncoil", { attack: 13, hp: 41, armor: 5, critBp: 370 }, "Waking Light",
  "Every third hit heals 30% Attack. 3s cooldown.",
  { kind: "nth_hit_heal", every: 3, potencyBp: 3000, cooldownMs: 3000 });

/** The 0.33 archive must retain both its item definitions and its original set
 * list. Otherwise a legacy record's content hash changes on first replay. */
export function withAncientForge(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const items = prior.items.map(item => item.pathId === "stand" ? { ...item, gearSetId: "thornbound" } : item);
  for (const classId of classes) {
    function add(artworkBase: string, slot: SlotId, p: Piece, set?: GearSetDef) {
      const id = "ancient_" + artworkBase + "_" + classId;
      const item: ItemDef = {
        id, name: p.name, slot, icon: slot, classId, stats: { ...p.stats }, artworkBase, ancient: true,
        rarity: set ? "legendary" : "mythic", tags: ["ANCIENT FORGE", set?.name ?? p.title],
        minEncounterLevel: 1, effect: effect(id, p.title, p.description, p.rule),
        ...(set && { gearSetId: set.id }),
      };
      if (slot === "weapon" && forms[classId]) item.weaponForm = forms[classId];
      items.push(item);
    }
    for (const set of sets) {
      const pieces = parts[set.id]!;
      for (const slot of Object.keys(pieces) as SlotId[]) add(set.id + "_" + slot, slot, pieces[slot], set);
    }
    const [art, weapon] = weapons[classId];
    add(art, "weapon", weapon);
    add("dawncoil", "ring", dawncoil);
  }
  return {
    ...prior, contentVersion, items, gearSets: [...prior.gearSets ?? [], ...sets],
    previousEnemyCatalog: {
      contentVersion: prior.contentVersion, zones: prior.zones, items: prior.items,
      gearSets: prior.gearSets, lootTables: prior.lootTables, enemies: prior.enemies,
      previousEnemyCatalog: prior.previousEnemyCatalog,
    },
  };
}
