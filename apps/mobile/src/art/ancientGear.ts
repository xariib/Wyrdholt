import type { ItemDef } from "@emberbound/shared-types";
import type { HeroClass } from "./gearSkins";

// All four fitted cuts keep their measured wrists, ankle rows and bow strings.
// The forged material and its rune are shared with the illustrated slot icon.
const sets = [
  ["wayfarer", "scout_hood", "trail_tunic", "duelist_gloves", "windstep_boots", "amber_ring"],
  ["thornbound", "crown_of_thorns", "ironbark_mantle", "venom_grips", "huntsmans_stride", "thornbound_ring"],
  ["molten", "cinder_crown", "cinderweave", "hands_of_the_dawn", "road_boots", "ember_seal"],
  ["crimson", "seers_circlet", "last_light_vest", "flowing_wraps", "ghostwalk", "moonlit_loop"],
];
const weapons: Record<HeroClass, string[]> = {
  warrior: ["wayfarer_blade", "briar_edge", "iron_vow", "bloodletter", "kingsfall"],
  mage: ["apprentice_staff", "willow_focus", "coalheart_staff", "stormcaller", "starfall_spire"],
  ranger: ["trail_bow", "viper_bow", "yew_shortbow", "venomstring", "gale_bow"],
  monk: ["wayfarer_wraps", "reedweave_wraps", "iron_palm_wraps", "thunder_palm_wraps", "stillwater_fists"],
};
const classes = ["warrior", "mage", "ranger", "monk"];
const slots = ["weapon", "head", "chest", "gloves", "boots", "ring"];
const blades = ["oathbreaker", "starweaver", "moonpiercer", "hands_of_eternity"];
const materials = [
  { colors: ["#24787b", "#193442", "#8cebd9", "#ffcb68"], mark: [".#.", "###", ".#."] },
  { colors: ["#47715a", "#213539", "#a9d576", "#e7ff9f"], mark: ["#.#", "#.#", ".#."] },
  { colors: ["#8b4e43", "#29253c", "#ff8c43", "#ffe473"], mark: [".#.", ".##", "##.", ".#."] },
  { colors: ["#962644", "#391832", "#e5cec1", "#ff7179"], mark: [".#.", ".#.", "###", ".#."] },
  { colors: ["#7154bd", "#312857", "#c5b9fc", "#83eaf3"], mark: ["#.#", ".#.", "###"] },
  { colors: ["#7155ba", "#352851", "#c385fe", "#ffeb90"], mark: [".#.", "###", ".#."] },
  { colors: ["#6985bd", "#2d3955", "#c2eeff", "#ffce75"], mark: [".##", "#..", ".##"] },
  { colors: ["#ba7c41", "#583139", "#ffdd71", "#91efe8"], mark: [".#.#.", "#.#.#", ".#.#."] },
  { colors: ["#ce7041", "#5d2935", "#ffe37d", "#fff4a8"], mark: ["#.#", ".#.", "#.#"] },
] as const;

export const ANCIENT_ATLAS = { file: "art/four-paths/ancient.png", columns: 30, size: 28 };

export function ancientCut(item: ItemDef, cls: HeroClass) {
  if (!item.ancient) return;
  const slot = slots.indexOf(item.slot);
  const family = sets.findIndex(row => row[0] + "_" + item.slot === item.artworkBase);
  if (family >= 0) return {
    tile: family * 6 + slot,
    cut: slot === 0 ? weapons[cls][family]! : sets[family]![slot]!,
    ...materials[family]!,
  };
  if (item.artworkBase === "dawncoil" && item.slot === "ring") {
    return { tile: 28, cut: "oath_of_embers", ...materials[8] };
  }
  const i = classes.indexOf(cls);
  if (item.slot === "weapon" && blades[i] === item.artworkBase) {
    return { tile: 24 + i, cut: weapons[cls][4]!, ...materials[4 + i]! };
  }
  throw new Error("Missing Ancient Forge illustration for " + item.id);
}
