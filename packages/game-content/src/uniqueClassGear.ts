import type { ContentSnapshot, ItemDef, SlotId, StatBlock } from "@emberbound/shared-types";
import { classUniqueRecipes, type UniqueRecipe } from "./uniqueClassRecipes";
import { withMechanicId } from "./mechanicTemplate";

type ClassId = "monk" | "mage" | "warrior" | "ranger";
const silhouettes: Record<ClassId, readonly string[]> = {
  monk: ["iron_palm_wraps", "reedweave_wraps", "seers_circlet", "temple_vest", "rootwoven_coat", "hands_of_the_dawn", "flowing_wraps", "courtyard_sandals", "amber_ring", "moonlit_loop"],
  mage: ["coalheart_staff", "willow_focus", "scribe_hood", "spellweave_robe", "cinderweave", "duelist_gloves", "flowing_wraps", "ghostwalk", "ember_seal", "moonlit_loop"],
  warrior: ["bloodletter", "iron_vow", "watch_helm", "bastion_mail", "ironbark_mantle", "duelist_gloves", "hands_of_the_dawn", "road_boots", "oath_of_embers", "copper_band"],
  ranger: ["gale_bow", "viper_bow", "scout_hood", "trail_tunic", "ironbark_mantle", "fletchers_gloves", "venom_grips", "thorntrail_boots", "amber_ring", "moonlit_loop"],
};
const slots: readonly SlotId[] = ["weapon", "weapon", "head", "chest", "chest", "gloves", "gloves", "boots", "ring", "ring"];
const icons: Record<SlotId, string> = { weapon: "weapon", head: "hood", chest: "tunic", gloves: "gloves", boots: "boots", ring: "ring" };
const factors: Record<string, number> = { rare: 100, epic: 155, legendary: 215, mythic: 270 };

export function makeItem(zoneId: string, encounterId: string, classId: ClassId, rarity: string, minEncounterLevel: number,
  index: number, [key, name, effect, buildRole, values, active]: UniqueRecipe): ItemDef {
  const id = `unique_${zoneId}_${classId}_${key}`;
  const slot = slots[index]!;
  const [attack, hp, armor, attackRateMilli, critBp] = values;
  const stats: StatBlock = {};
  const raw = { attack, hp, armor, attackRateMilli, critBp };
  for (const stat of Object.keys(raw) as (keyof StatBlock)[]) {
    const value = raw[stat] ?? 0;
    if (value) stats[stat] = Math.round(value * factors[rarity]! / 100);
  }
  return {
    id, name, classId, slot, rarity, minEncounterLevel, stats, tags: [buildRole],
    icon: slot === "weapon" ? { monk: "gloves", mage: "staff", warrior: "blade", ranger: "bow" }[classId] : icons[slot],
    artworkBase: silhouettes[classId][index]!, uniqueEncounterId: encounterId, uniqueZoneId: zoneId, buildRole,
    effect: { name: effect, description: active.description,
      mechanics: active.mechanics.map((mechanic, i) => withMechanicId(
        mechanic.kind === "nth_hit_haste" ? { ...mechanic, statusId: `${id}_haste` } : mechanic, `${id}_${i + 1}`)) },
  };
}

export function withClassUniqueRewards(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const items = [...prior.items];
  const zones = prior.zones.map(zone => {
    const encounter = zone.uniqueEncounter;
    if (!encounter) return zone;
    const source = prior.items.find(item => item.id === encounter.lootPool[0])!;
    const recipes = classUniqueRecipes(zone.id);
    const classLootPools = Object.fromEntries(prior.classes.filter(cls => cls.implemented).map(cls => {
      const classId = cls.id as ClassId;
      const pool = recipes?.[classId];
      if (!pool || !silhouettes[classId]) throw new Error(`Missing unique gear for ${zone.id}/${classId}`);
      return [classId, pool.map((recipe, i) => {
        const item = makeItem(zone.id, encounter.id, classId, source.rarity, source.minEncounterLevel, i, recipe);
        items.push(item);
        return item.id;
      })];
    }));
    return { ...zone, uniqueEncounter: { ...encounter, lootPool: [], classLootPools } };
  });
  return { ...prior, contentVersion, items, zones, previousSharedUniqueCatalog: prior };
}
