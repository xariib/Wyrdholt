import type { ContentSnapshot, ItemDef, UniqueZoneEncounterDef } from "@emberbound/shared-types";

type ZoneHunt = {
  enemy: Omit<UniqueZoneEncounterDef, "lootPool" | "sprite">;
  gear: (Omit<ItemDef, "uniqueEncounterId" | "rarity" | "minEncounterLevel"> & { effect: NonNullable<ItemDef["effect"]> })[];
  rarity: string;
};

const roster: Record<string, ZoneHunt> = {
  greenfields: {
    enemy: {
      id: "harvest_hart", name: "Harvest Hart", hpBp: 15_000, damageBp: 14_100,
      description: "A bronze stag carries ears of golden grain in its antlers. It pauses to gather speed before every fourth blow, then charges for double damage.",
      behavior: { kind: "charge", every: 4, windupMs: 1_600, hitBp: 20_000 },
    },
    rarity: "rare",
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
    enemy: {
      id: "shuttlewidow", name: "Shuttlewidow", hpBp: 14_000, damageBp: 11_600,
      description: "A silver spider trails threads between the trees. Every third bite webs the hero, delaying their next basic attack by 0.45 seconds.",
      behavior: { kind: "web", every: 3, delayMs: 450 },
    },
    rarity: "epic",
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
    enemy: {
      id: "kilnback", name: "Kilnback", hpBp: 14_000, damageBp: 13_300,
      description: "A mountain tortoise carries a glowing kiln. Its shell closes for the first two seconds of every six, reducing direct strikes by 30%. Damage over time passes through.",
      behavior: { kind: "shell", cycleMs: 6_000, closedMs: 2_000, reductionBp: 3_000 },
    },
    rarity: "epic",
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
    enemy: {
      id: "marsh_lantern", name: "Marsh Lantern", hpBp: 14_000, damageBp: 12_000,
      description: "A drowned lantern floats above the reeds. Once per fight, on its first attack at half health or less, its wick rekindles for 8% of its maximum health.",
      behavior: { kind: "rekindle", thresholdBp: 5_000, healBp: 800 },
    },
    rarity: "legendary",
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
    enemy: {
      id: "bell_keeper", name: "The Bell Keeper", hpBp: 15_000, damageBp: 9_200,
      description: "This knight wears a bell for a helm and wields its clapper as a mace. Every third blow leaves a knell that burns twice, a second apart, for 18% of its strike power each time.",
      behavior: { kind: "knell", every: 3, tickBp: 1_800, ticks: 2, tickMs: 1_000 },
    },
    rarity: "legendary",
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
  const zones = prior.zones.map(zone => {
    if (!zone.implemented || zone.hidden) return zone;
    const hunt = roster[zone.id];
    if (!hunt) throw new Error("Missing unique encounter for " + zone.id);
    const minEncounterLevel = zone.stages.find(stage => stage.role === "boss")!.level;
    items.push(...hunt.gear.map(gear => ({ ...gear, rarity: hunt.rarity, uniqueEncounterId: hunt.enemy.id, minEncounterLevel })));
    return { ...zone, uniqueEncounter: { ...hunt.enemy, sprite: hunt.enemy.id, lootPool: hunt.gear.map(piece => piece.id) } };
  });
  return { ...prior, previousEncounterVersion: prior.contentVersion, contentVersion, zones, items,
    config: { ...prior.config, uniqueEncounters: { intervalMs: 60_000, chanceBp: 100, durationMs: 90_000 } } };
}
