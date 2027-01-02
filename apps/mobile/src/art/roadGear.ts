import type { ItemDef } from "@emberbound/shared-types";
import type { HeroClass } from "./gearSkins";

// Atlas order matches tools/art/road-gear.py. Dress the measured base cuts
// without changing socket positions, grip, motion or the acquired item's ID.
export const ROAD_ATLAS = {file:"art/regional-gear.png",columns:48,size:28};
const classes = ["warrior","mage","ranger","monk"];
const slots = ["weapon","head","chest","gloves","boots","ring"];
const families = {
  moonveil_marsh: {
    index:0,colors:["#406b99","#282748","#9adfe9","#fcdb97"],mark:[".##","#..","#..",".##"],
    arms:["briar_edge","willow_focus","gale_bow","reedweave_wraps"],
    armor:["seers_circlet","trail_tunic","flowing_wraps","ghostwalk","moonlit_loop"],
  },
  ironroot_pass: {
    index:1,colors:["#527462","#253438","#b3cd92","#f3ac50"],mark:[".#.","###",".#.","#.#"],
    arms:["iron_vow","coalheart_staff","viper_bow","iron_palm_wraps"],
    armor:["crown_of_thorns","ironbark_mantle","venom_grips","huntsmans_stride","amber_ring"],
  },
} as const;

export function roadCut(item:ItemDef,cls:HeroClass) {
  const id = item.roadZoneId;
  if (id!=="moonveil_marsh" && id!=="ironroot_pass") return;
  const family = families[id];
  const slot = slots.indexOf(item.slot), role = classes.indexOf(cls);
  return {tile:family.index*24+role*6+slot,
    cut:slot===0 ? family.arms[role]! : family.armor[slot-1]!,
    colors:family.colors,mark:family.mark};
}
