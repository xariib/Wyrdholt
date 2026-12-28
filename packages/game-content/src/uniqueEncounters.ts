import type { ContentSnapshot, ItemDef, UniqueZoneEncounterDef } from "@emberbound/shared-types";
import { withMechanicId } from "./mechanicTemplate";

type Gear = Omit<ItemDef, "uniqueEncounterId" | "rarity" | "minEncounterLevel"> & { effect: NonNullable<ItemDef["effect"]> };
type ZoneHunt = {
  enemy: Omit<UniqueZoneEncounterDef, "lootPool" | "sprite">;
  /** Original pair, in draw order, retained for encounters saved under content 0.17. */
  gear: Gear[];
  /** The additions in Android 0.14.0, kept in draw order for saved fights. */
  additionalGear: Gear[];
  newGear: Gear[];
  rarity: string;
};

const roster: Record<string, ZoneHunt> = {
  greenfields: {
    additionalGear: [
      { id: "sheafguard_vest", name: "Sheafguard Vest", slot: "chest", icon: "tunic", artworkBase: "rootwoven_coat",
        stats: { hp: 22, armor: 3 }, tags: ["DEFENSE"],
        effect: { name: "Bound Sheaf", description: "Reduce the first incoming basic strike by 30% before ward. The binding regrows after 8 seconds and protects one strike at a time.",
          mechanics: [{ kind: "periodic_guard", id: "bound_sheaf", reductionBp: 3_000, cooldownMs: 8_000 }] } },
      { id: "gleaners_gloves", name: "Gleaner's Gloves", slot: "gloves", icon: "gloves", artworkBase: "duelist_gloves",
        stats: { attack: 2, attackRateMilli: 35 }, tags: ["HASTE", "GROUP DAMAGE"],
        effect: { name: "Fresh Furrow", description: "Changing basic-attack targets in a fight grants 16% attack speed for 2.4 seconds. The first target gives no haste. Subsequent switches refresh the duration.",
          mechanics: [{ kind: "new_target_haste", id: "fresh_furrow", hasteBp: 1_600, durationMs: 2_400 }] } },
    ],
    enemy: {
      id: "harvest_hart", name: "Harvest Hart", hpBp: 15_000, damageBp: 14_100,
      description: "A bronze stag carries ears of golden grain in its antlers. It pauses to gather speed before every fourth blow, then charges for double damage.",
      behavior: { kind: "charge", every: 4, windupMs: 1_600, hitBp: 20_000 },
    },
    rarity: "rare",
    newGear: [
      { id: "reapers_mask", name: "Reaper's Mask", slot: "head", icon: "hood", artworkBase: "seers_circlet",
        stats: { hp: 17, armor: 2 }, tags: ["KILL", "SUSTAIN"],
        effect: { name: "Field Rations", description: "Landing a killing blow with a basic attack heals 45% of Attack. Four-second cooldown. Extra strikes and damage over time cannot trigger it.",
          mechanics: [{ kind: "basic_finish", id: "field_rations", healBp: 4_500, cooldownMs: 4_000 }] } },
      { id: "dawnseed_signet", name: "Dawnseed Signet", slot: "ring", icon: "ring", artworkBase: "amber_ring",
        stats: { attack: 2, hp: 8 }, tags: ["MAGIC", "HIGH HEALTH"],
        effect: { name: "First Light", description: "Above 85% health, every fifth basic hit adds 50% of Attack as magic damage. Healing can bring this effect back.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "first_light", every: 5, requiresHeroHpAboveBp: 8_500, potencyBp: 5_000, damageType: "magic" }] } },
    ],
    gear: [
      { id: "fallowstep_boots", name: "Fallowstep Boots", slot: "boots", icon: "boots", artworkBase: "huntsmans_stride",
        stats: { hp: 16, armor: 2 }, tags: ["SUSTAIN"],
        effect: { name: "Second Harvest", description: "At half health or less, every third basic hit heals 30% of Attack. Five-second cooldown.",
          mechanics: [{ kind: "nth_hit_heal", id: "second_harvest", every: 3, potencyBp: 3_000, cooldownMs: 5_000, requiresHpBelowBp: 5_000 }] } },
      { id: "tine_band", name: "Tine Band", slot: "ring", icon: "ring", artworkBase: "amber_ring",
        stats: { attack: 2, critBp: 150 }, tags: ["GROUP DAMAGE"],
        effect: { name: "Forked Tines", description: "Every fourth basic attack strikes up to two other enemies for 45% of Attack as physical damage.",
          mechanics: [{ kind: "nth_attack_split", id: "forked_tines", every: 4, targets: 2, potencyBp: 4_500, damageType: "physical", appliesDots: 0 }] } },
    ],
  },
  darkwood: {
    additionalGear: [
      { id: "spindlewalk_boots", name: "Spindlewalk Boots", slot: "boots", icon: "boots", artworkBase: "ghostwalk",
        stats: { hp: 22, armor: 4 }, tags: ["DOT", "SUSTAIN"],
        effect: { name: "Draw Silk", description: "Every fourth basic hit unravels one stack of your oldest damaging status on its target to heal 35% of Attack. Four-second cooldown. Other stacks keep ticking.",
          mechanics: [{ kind: "weave_heal", id: "draw_silk", every: 4, potencyBp: 3_500, cooldownMs: 4_000 }] } },
      { id: "broodveil_coat", name: "Broodveil Coat", slot: "chest", icon: "tunic", artworkBase: "ironbark_mantle",
        stats: { hp: 32, armor: 7 }, tags: ["AMBUSH", "MAGIC"],
        effect: { name: "Silken Ambush", description: "Your first basic attack against each new target adds a magic strike for 60% of Attack if the target survives. The extra strike cannot trigger on-hit effects.",
          mechanics: [{ kind: "opening_strike", id: "silken_ambush", potencyBp: 6_000, damageType: "magic" }] } },
    ],
    enemy: {
      id: "shuttlewidow", name: "Shuttlewidow", hpBp: 14_000, damageBp: 11_600,
      description: "A silver spider trails threads between the trees. Every third bite webs the hero, delaying their next basic attack by 0.45 seconds.",
      behavior: { kind: "web", every: 3, delayMs: 450 },
    },
    rarity: "epic",
    newGear: [
      { id: "loomstone_ring", name: "Loomstone Ring", slot: "ring", icon: "ring", artworkBase: "moonlit_loop",
        stats: { attack: 4, hp: 16 }, tags: ["DOT", "MAGIC"],
        effect: { name: "Threaded Hex", description: "Every fourth basic hit adds 75% of Attack as magic damage against a target carrying at least three stacks of your own damaging statuses.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "threaded_hex", every: 4, requiresOwnDotStacks: 3, potencyBp: 7_500, damageType: "magic" }] } },
      { id: "cocoon_mitts", name: "Cocoon Mitts", slot: "gloves", icon: "gloves", artworkBase: "venom_grips",
        stats: { hp: 24, armor: 4 }, tags: ["CLEANSE"],
        effect: { name: "Shed Silk", description: "Every fourth basic hit sheds one enemy damage-over-time effect from you, including its stacks. Six-second cooldown. Other hostile effects keep their timing.",
          mechanics: [{ kind: "purge_dot", id: "shed_silk", every: 4, cooldownMs: 6_000 }] } },
    ],
    gear: [
      { id: "shuttlegrips", name: "Shuttlegrips", slot: "gloves", icon: "gloves", artworkBase: "venom_grips",
        stats: { attack: 3, attackRateMilli: 55 }, tags: ["DOT", "BURST"],
        effect: { name: "Snap Thread", description: "Each basic hit ties a thread for 3 seconds, dealing 7% of Attack per second per thread. The third thread snaps all three for twice their combined tick.",
          mechanics: [
            { kind: "on_hit_dot", id: "bind_thread", statusId: "shuttle_thread", chanceBp: 10_000, maxStacks: 3, tickMs: 1_000, durationMs: 3_000, potencyBp: 700 },
            { kind: "stack_burst", id: "snap_thread", statusId: "shuttle_thread", minStacks: 3, potencyBp: 20_000 },
          ] } },
      { id: "silkshroud_hood", name: "Silkshroud Hood", slot: "head", icon: "hood", artworkBase: "seers_circlet",
        stats: { hp: 30, armor: 5 }, tags: ["RETALIATION", "DOT"],
        effect: { name: "Silk Barb", description: "An enemy basic attack that wounds you draws a barb for 40% of Attack as physical damage. The barb can apply your class's on-hit damage-over-time effects. Five-second cooldown.",
          mechanics: [{ kind: "on_damaged_retaliate", id: "silk_barb", chanceBp: 10_000, cooldownMs: 5_000, potencyBp: 4_000, damageType: "physical", appliesDots: 1 }] } },
    ],
  },
  ashen_mountains: {
    additionalGear: [
      { id: "bellows_grips", name: "Bellows Grips", slot: "gloves", icon: "gloves", artworkBase: "flowing_wraps",
        stats: { attack: 4, critBp: 240 }, tags: ["CRIT", "DOT"],
        effect: { name: "Bellows Brand", description: "A critical basic hit brands its target for 18% of Attack each second for 4 seconds. One brand per wearer per target. Reapplication refreshes duration. Three-second cooldown.",
          mechanics: [{ kind: "on_hit_dot", id: "bellows_brand", statusId: "bellows_brand", criticalOnly: true, cooldownMs: 3_000,
            chanceBp: 10_000, maxStacks: 1, tickMs: 1_000, durationMs: 4_000, potencyBp: 1_800 }] } },
      { id: "cinderlid_helm", name: "Cinderlid Helm", slot: "head", icon: "hood", artworkBase: "crown_of_thorns",
        stats: { hp: 36, armor: 7 }, tags: ["HASTE", "DEFENSE"],
        effect: { name: "Cooling Vent", description: "An enemy basic strike that leaves you wounded at half health or less vents 20% attack speed for 2.5 seconds. Six-second cooldown. A fully warded strike cannot trigger it.",
          mechanics: [{ kind: "wounded_haste", id: "cooling_vent", thresholdBp: 5_000, hasteBp: 2_000, durationMs: 2_500, cooldownMs: 6_000 }] } },
    ],
    enemy: {
      id: "kilnback", name: "Kilnback", hpBp: 14_000, damageBp: 13_300,
      description: "A mountain tortoise carries a glowing kiln. Its shell closes for the first two seconds of every six, reducing direct strikes by 30%. Damage over time passes through.",
      behavior: { kind: "shell", cycleMs: 6_000, closedMs: 2_000, reductionBp: 3_000 },
    },
    rarity: "epic",
    newGear: [
      { id: "crucible_band", name: "Crucible Band", slot: "ring", icon: "ring", artworkBase: "oath_of_embers",
        stats: { attack: 4, armor: 4 }, tags: ["WARD", "MAGIC"],
        effect: { name: "Banked Heat", description: "While you have ward, every fourth basic hit adds 75% of Attack as magic damage. The strike preserves your ward.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "banked_heat", every: 4, requiresWard: true, potencyBp: 7_500, damageType: "magic" }] } },
      { id: "tempered_carapace", name: "Tempered Carapace", slot: "chest", icon: "tunic", artworkBase: "cinderweave",
        stats: { hp: 38, armor: 10 }, tags: ["WARD", "DEFENSE"],
        effect: { name: "Quenched Shell", description: "Once per fight, surviving an enemy basic strike that takes you from above 60% health to 60% or less grants ward equal to 6% of maximum health, up to your shared ward cap.",
          mechanics: [{ kind: "health_threshold", id: "quenched_shell", thresholdBp: 6_000, wardBp: 600 }] } },
    ],
    gear: [
      { id: "kilnplate", name: "Kilnplate", slot: "chest", icon: "tunic", artworkBase: "cinderweave",
        stats: { hp: 42, armor: 9 }, tags: ["WARD"],
        effect: { name: "Fired Glaze", description: "Start with ward equal to 3% of maximum health. Every fourth basic attack refills an empty ward by 32% of Attack. Shares the highest equipped ward cap, at least 5% of maximum health.",
          mechanics: [{ kind: "ward", id: "fired_glaze", startBp: 300, capBp: 500, every: 4, potencyBp: 3_200, onlyWhenEmpty: true }] } },
      { id: "coalwalk_treads", name: "Coalwalk Treads", slot: "boots", icon: "boots", artworkBase: "pilgrims_pace",
        stats: { hp: 18, attackRateMilli: 60 }, tags: ["HASTE", "MAGIC"],
        effect: { name: "Hot Coals", description: "Every fifth basic hit grants 12% attack speed for 2 seconds. Every third basic hit during that window also deals 50% of Attack as magic damage. The window refreshes.",
          mechanics: [
            { kind: "nth_hit_haste", id: "hot_coals", statusId: "coalwalk", every: 5, durationMs: 2_000, hasteBp: 1_200 },
            { kind: "nth_hit_extra_damage", id: "flying_coal", every: 3, potencyBp: 5_000, damageType: "magic", requiresStatus: "coalwalk" },
          ] } },
    ],
  },
  wisp_fen: {
    additionalGear: [
      { id: "bogglass_mantle", name: "Bogglass Mantle", slot: "chest", icon: "tunic", artworkBase: "last_light_vest",
        stats: { hp: 48, armor: 8 }, tags: ["HEALING", "WARD"],
        effect: { name: "Bottled Light", description: "Healing above maximum health converts 60% of the excess into ward, up to 4% of maximum health. Other ward effects use the same pool. Stored ward ends with the fight.",
          mechanics: [{ kind: "overheal_ward", id: "bottled_light", potencyBp: 6_000, capBp: 400 }] } },
      { id: "fenferry_sandals", name: "Fenferry Sandals", slot: "boots", icon: "boots", artworkBase: "windstep_boots",
        stats: { hp: 24, attackRateMilli: 75 }, tags: ["GROUP COMBAT", "SUSTAIN"],
        effect: { name: "Ferry Lights", description: "Every fifth basic hit heals 18% of Attack per enemy still alive, up to three enemies. Four-second cooldown.",
          mechanics: [{ kind: "nth_hit_heal", id: "ferry_lights", every: 5, perLivingEnemy: true, potencyBp: 1_800, cooldownMs: 4_000 }] } },
    ],
    enemy: {
      id: "marsh_lantern", name: "Marsh Lantern", hpBp: 14_000, damageBp: 12_000,
      description: "A drowned lantern floats above the reeds. Once per fight, on its first attack at half health or less, its wick rekindles for 8% of its maximum health.",
      behavior: { kind: "rekindle", thresholdBp: 5_000, healBp: 800 },
    },
    rarity: "legendary",
    newGear: [
      { id: "lamplighters_mitts", name: "Lamplighter's Mitts", slot: "gloves", icon: "gloves", artworkBase: "hands_of_the_dawn",
        stats: { attack: 5, critBp: 180 }, tags: ["KILL", "HASTE"],
        effect: { name: "Pass the Flame", description: "Landing a killing blow with a basic attack grants 22% attack speed for 3 seconds. Five-second cooldown. Extra strikes and damage over time cannot trigger it.",
          mechanics: [{ kind: "basic_finish", id: "pass_the_flame", haste: { potencyBp: 2_200, durationMs: 3_000 }, cooldownMs: 5_000 }] } },
      { id: "ferryglass_signet", name: "Ferryglass Signet", slot: "ring", icon: "ring", artworkBase: "moonlit_loop",
        stats: { hp: 31, attack: 4 }, tags: ["SUSTAIN"],
        effect: { name: "Second Wick", description: "Once per fight, surviving an enemy basic strike that takes you from above 35% health to 35% or less relights the wick and heals 9% of maximum health.",
          mechanics: [{ kind: "health_threshold", id: "second_wick", thresholdBp: 3_500, healBp: 900 }] } },
    ],
    gear: [
      { id: "wickglass_loop", name: "Wickglass Loop", slot: "ring", icon: "ring", artworkBase: "moonlit_loop",
        stats: { attack: 5, critBp: 280 }, tags: ["MAGIC", "DOT"],
        effect: { name: "Ghostlight", description: "Every third basic hit deals another 52% of Attack as magic damage if the target carries a damaging status.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "ghostlight", every: 3, potencyBp: 5_200, damageType: "magic", requiresTargetDot: true }] } },
      { id: "reedlight_crown", name: "Reedlight Crown", slot: "head", icon: "hood", artworkBase: "cinder_crown",
        stats: { hp: 42, critBp: 380 }, tags: ["CRIT", "SUSTAIN"],
        effect: { name: "Marsh Balm", description: "A critical basic hit heals 38% of Attack. Four-second cooldown. Extra strikes cannot trigger the heal.",
          mechanics: [{ kind: "critical_heal", id: "marsh_balm", potencyBp: 3_800, cooldownMs: 4_000 }] } },
    ],
  },
  cinder_spire: {
    additionalGear: [
      { id: "belfry_greaves", name: "Belfry Greaves", slot: "boots", icon: "boots", artworkBase: "pilgrims_pace",
        stats: { hp: 26, armor: 8 }, tags: ["ARMOR", "PHYSICAL"],
        effect: { name: "Iron Peal", description: "Every fifth basic hit adds a physical strike for 40% of Attack plus 35% of Armor. Armor can add up to another 30% of Attack. Extra strikes cannot ring the bell again.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "iron_peal", every: 5, potencyBp: 4_000,
            armorBonus: { potencyBp: 3_500, attackCapBp: 3_000 }, damageType: "physical" }] } },
      { id: "vesper_helm", name: "Vesper Helm", slot: "head", icon: "hood", artworkBase: "cinder_crown",
        stats: { hp: 54, armor: 7 }, tags: ["DEFENSE"],
        effect: { name: "Last Vesper", description: "Once per fight, survive a lethal enemy basic strike at 1 HP if your pre-hit health exceeds 20% of maximum. Ward absorbs first. Damage-over-time ticks bypass this protection.",
          mechanics: [{ kind: "survive_strike", id: "last_vesper", thresholdBp: 2_000 }] } },
    ],
    enemy: {
      id: "bell_keeper", name: "The Bell Keeper", hpBp: 15_000, damageBp: 9_200,
      description: "This knight wears a bell for a helm and wields its clapper as a mace. Every third blow leaves a knell that burns twice, a second apart, for 18% of its strike power each time.",
      behavior: { kind: "knell", every: 3, tickBp: 1_800, ticks: 2, tickMs: 1_000 },
    },
    rarity: "legendary",
    newGear: [
      { id: "belltower_cuirass", name: "Belltower Cuirass", slot: "chest", icon: "tunic", artworkBase: "last_light_vest",
        stats: { hp: 48, armor: 9 }, tags: ["WARD", "MAGIC"],
        effect: { name: "Shattered Bronze", description: "Every fifth basic hit consumes ward up to 60% of Attack. If it spends any ward, it adds a magic strike for 50% of Attack plus the ward spent.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "shattered_bronze", every: 5, spendWardBp: 6_000, potencyBp: 5_000, damageType: "magic" }] } },
      { id: "dissonant_crown", name: "Dissonant Crown", slot: "head", icon: "hood", artworkBase: "cinder_crown",
        stats: { attack: 4, critBp: 310 }, tags: ["CRIT", "CONTROL"],
        effect: { name: "Broken Cadence", description: "A critical basic hit delays the struck enemy's next basic attack by 0.8 seconds. Seven-second cooldown. Damage-over-time ticks keep their timing.",
          mechanics: [{ kind: "critical_delay", id: "broken_cadence", delayMs: 800, cooldownMs: 7_000 }] } },
    ],
    gear: [
      { id: "tollkeepers_gauntlets", name: "Tollkeeper's Gauntlets", slot: "gloves", icon: "gloves", artworkBase: "hands_of_the_dawn",
        stats: { attack: 7, critBp: 200 }, tags: ["EXECUTE", "MAGIC"],
        effect: { name: "Last Toll", description: "Every fourth basic hit rings a toll against a target at or below 35% health, dealing 110% of Attack as magic damage.",
          mechanics: [{ kind: "nth_hit_extra_damage", id: "last_toll", every: 4, requiresTargetHpBelowBp: 3_500, potencyBp: 11_000, damageType: "magic" }] } },
      { id: "clapper_band", name: "Clapper Band", slot: "ring", icon: "ring", artworkBase: "oath_of_embers",
        stats: { armor: 8, attack: 4 }, tags: ["CONTROL"],
        effect: { name: "Stolen Beat", description: "Every sixth basic hit delays the struck enemy's next basic attack by 0.5 seconds. Six-second cooldown. Damage-over-time ticks keep their timing.",
          mechanics: [{ kind: "nth_hit_delay", id: "stolen_beat", every: 6, delayMs: 500, cooldownMs: 6_000 }] } },
    ],
  },
};

export function withUniqueEncounters(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const items = [...prior.items];
  const pools: Record<string, string[]> = {};
  const preparedPools: Record<string, string[]> = {};
  const offlinePools: Record<string, string[]> = {};
  const tiers = [...prior.rarities].sort((a, b) => b.order - a.order);
  const rarityOrder = new Map(tiers.map(tier => [tier.id, tier.order]));
  const lootTables = new Map(prior.lootTables.map(table => [table.id, table]));
  const zones = prior.zones.map(zone => {
    if (!zone.implemented || zone.hidden) return zone;
    const hunt = roster[zone.id];
    if (!hunt) throw new Error("Missing unique encounter for " + zone.id);
    const minEncounterLevel = zone.stages.find(stage => stage.role === "boss")!.level;
    pools[zone.id] = hunt.gear.map(gear => gear.id);
    preparedPools[zone.id] = [...hunt.gear, ...hunt.additionalGear].map(piece => piece.id);
    const gear = [...hunt.gear, ...hunt.additionalGear, ...hunt.newGear];
    offlinePools[zone.id] = gear.map(piece => piece.id);
    const tables = [zone.lootTableId, zone.bossLootTableId, zone.cacheLootTableId ?? zone.bossLootTableId, zone.id + "_elite"]
      .flatMap(id => lootTables.get(id) ?? []);
    const rarity = tiers.find(tier => tables.some(table =>
      table.dropChanceBp > 0 && (table.weights[tier.id] ?? 0) > 0 && tier.order <= (rarityOrder.get(table.maxRarity) ?? -1)));
    if (!rarity) throw new Error("Missing drop rarity for " + zone.id);
    const legacy = gear.map(piece => ({ ...piece, rarity: hunt.rarity, uniqueEncounterId: hunt.enemy.id, minEncounterLevel }));
    items.push(...legacy);
    const lootPool = rarity.id === hunt.rarity ? offlinePools[zone.id]! : legacy.map(piece => {
      // Separate IDs keep already-earned copies at their original rarity and out
      // of the new loot pool. The ID is independent of the Forge promotion path.
      const id = piece.id + "_encounter_" + rarity.id;
      items.push({ ...piece, id, rarity: rarity.id,
        stats: Object.fromEntries(Object.entries(piece.stats).map(([stat, value]) => [stat, Math.ceil(value * 120 / 100)])),
        effect: { ...piece.effect, mechanics: piece.effect.mechanics.map(m => withMechanicId(m, m.id + "_" + rarity.id)) },
      });
      return id;
    });
    return { ...zone, uniqueEncounter: { ...hunt.enemy, sprite: hunt.enemy.id, lootPool } };
  });
  const tuning = { intervalMs: 60_000, chanceBp: 100, durationMs: 90_000 };
  const preparation = { ...tuning, preparationMs: 300_000 };
  return { ...prior, previousEncounterVersion: prior.contentVersion, contentVersion, zones, items,
    previousUniquePools: { contentVersion: "emberbound-content/0.17.0-unique-encounters", pools, tuning },
    previousPreparedUniquePools: { contentVersion: "emberbound-content/0.18.0-encounter-preparation", pools: preparedPools, tuning: preparation },
    previousOfflineUniquePools: { contentVersion: "emberbound-content/0.19.0-offline-encounters", pools: offlinePools, tuning: preparation },
    config: { ...prior.config, uniqueEncounters: preparation } };
}
