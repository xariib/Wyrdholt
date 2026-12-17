import type { DungeonDef, RaidDef } from "@emberbound/shared-types";

const dungeons: DungeonDef[] = [{
  id: "briar_vault", name: "Briar Vault", unlockZoneId: "greenfields", rewardGold: 75, guildMarks: 20,
  waves: [
    { enemies: ["meadow_slime", "field_wolf", "meadow_slime"], hpBudget: 1_100, dpsBudget100: 780 },
    { enemies: ["field_wolf", "field_wolf", "field_wolf"], hpBudget: 1_600, dpsBudget100: 900 },
    { enemies: ["thornback_boar", "meadow_slime", "field_wolf"], hpBudget: 2_100, dpsBudget100: 1_100 },
  ],
}];

const raids: RaidDef[] = [{
  id: "cinder_breach", name: "Cinder Breach", durationMs: 3 * 24 * 60 * 60 * 1_000, rewardGold: 300,
  phases: [
    { enemies: ["ember_warlord", "field_wolf", "meadow_slime"], hpBudget: 10_000, dpsBudget100: 3_000, damageGoal100: 750_000, addGoal: 2 },
    { enemies: ["ember_warlord", "ash_hound", "ash_hound"], hpBudget: 18_000, dpsBudget100: 4_000, damageGoal100: 1_400_000, addGoal: 3 },
    { enemies: ["caldera_drake", "ash_hound", "basalt_golem"], hpBudget: 30_000, dpsBudget100: 5_000, damageGoal100: 2_000_000, addGoal: 4 },
  ],
}];

export const SOCIAL = { dungeons, raids };

export function vaultEquipment(items: readonly import("@emberbound/shared-types").ItemDef[]) {
  return ["monk","mage","ranger","warrior"].flatMap(classId => (["ring","boots"] as const).map(slot => {
    const model = items.find(i=>i.classId===classId && i.rarity==="rare" && i.slot===slot && !i.artworkBase && !i.signature && !i.huntId)!;
    const id = "vault_" + classId + "_" + slot;
    return {
      id, classId, slot, dungeonId:"briar_vault", rarity:"rare", tags:["Briar Vault","Dungeon"],
      artworkBase:model.id, icon:model.icon, stats:{...model.stats}, minEncounterLevel:1,
      name:slot==="ring" ? "Briarheart Seal" : "Wayfarer’s Treads",
      effect:slot==="ring" ? {name:"Stored Thorn",description:"Every fourth basic hit spends up to 2% max HP in ward to strike the surviving target for the amount spent, capped at 35% Attack.",
        mechanics:[{id,kind:"nth_hit_extra_damage" as const,every:4,spendMaxHpBp:200,spendWardBp:3500,potencyBp:0,damageType:"magic" as const}]}
        : {name:"Second Wind",description:"Changing basic targets after a defeat restores 2% max HP and grants 10% haste for 2s. 5s cooldown. No opening trigger.",
          mechanics:[{id,kind:"new_target_haste" as const,healMaxHpBp:200,hasteBp:1000,durationMs:2000,cooldownMs:5000}]},
    };
  }));
}
