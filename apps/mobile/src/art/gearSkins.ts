import { activeRegalia, canUseItem, findInstance, type ContentIndex, type Profile } from "@emberbound/game-core";
import type { ItemDef, ItemInstance, SlotId, WeaponForm } from "@emberbound/shared-types";
import { darkwoodIllustration } from "./darkwoodBenchmark";
import { ancientCut } from "./ancientGear";
import { roadCut } from "./roadGear";
import { namedGearDesign, WARDROBE_DYES, type GearDesign } from "./gearDesigns";

/** Cosmetic data only: never stored in a save or used by the simulation. */
export const GEAR_SLOTS = ["weapon", "head", "chest", "gloves", "boots", "ring"] as const;
export const HERO_CLASSES = ["monk", "mage", "warrior", "ranger"] as const;
export type HeroClass = typeof HERO_CLASSES[number];
export function isHeroClass(name: string): name is HeroClass { return (HERO_CLASSES as readonly string[]).includes(name); }
export interface GearSkin {
  id: string;
  slot: SlotId;
  classId: HeroClass;
  tier: number;
  family: string;
  illustration: string;
  ancientTile?: number;
  roadTile?: number;
  classWeapon?: true;
  aurora?: true;
  firstlight?: true;
  nativeOverride?: string;
  weaponForm?: WeaponForm;
  dyed?: true;
  quarryMark?: readonly string[];
  base: string;
  shade: string;
  light: string;
  trim: string;
  design: GearDesign;
}
export interface HeroAppearance {
  classId: HeroClass;
  key: string;
  regalia?: true;
  slots: Partial<Record<SlotId, GearSkin>>;
}

/** The worn weapon selects basic-attack presentation; gloves alone are not a weapon. */
export function heroAttackName(appearance?: HeroAppearance): HeroClass | "unarmed" {
  return appearance?.slots.weapon?.classId ?? "unarmed";
}
const tiers: Record<string, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
const quarryMaterials: Record<string, { colors: [string, string, string, string]; mark: readonly string[] }> = {
  briar_vault: { colors: ["#53797a","#233d48","#a5ccbd","#e6bd77"], mark:[".#.","#.#","###",".#."] },
  greenfields: { colors: ["#78864c", "#394634", "#c5cd90", "#f0c470"], mark: [".#.", "#.#", ".#.", ".#."] },
  darkwood: { colors: ["#685575", "#322e48", "#b2a1bf", "#b8dc8f"], mark: ["#.#", ".#.", "#.#"] },
  ashen_mountains: { colors: ["#9a5843", "#453337", "#db9871", "#ffcb68"], mark: [".#.", "##.", ".##", ".#."] },
  wisp_fen: { colors: ["#4c8383", "#2c4b5c", "#9acbcc", "#d9ffd5"], mark: [".#.", "###", "#.#", "###"] },
  cinder_spire: { colors: ["#987557", "#523c40", "#dabb87", "#f08d5f"], mark: [".#.", "###", "###", ".#."] },
  worldtree: { colors: ["#aa4336", "#351b29", "#ffd273", "#ffe2ab"], mark: ["#.#", "###", ".#.", "#.#"] },
  hollow_realm: { colors: ["#8766a0", "#2c203d", "#f7d282", "#dfb6fe"], mark: ["###", ".#.", ".#.", "###"] },
  sunken_kingdom: { colors: ["#269695", "#172944", "#ffe4ac", "#ff8668"], mark: [".#.", "#.#", "#.#", ".#."] },
  frostveil_peaks: { colors: ["#528ab9", "#25345b", "#d0f4ff", "#64f0d7"], mark: ["#.#", ".#.", "###", ".#."] },
  hunt_mossfang: { colors: ["#65784f", "#343f36", "#a9b685", "#d8c49b"], mark: ["#.#", "#.#", ".#."] },
  hunt_barkbreaker: { colors: ["#86634b", "#423536", "#bc9271", "#d5b75f"], mark: ["#..", "##.", ".##", "..#"] },
  hunt_ashrunner: { colors: ["#705761", "#35333f", "#b7999a", "#ed945e"], mark: ["..#", ".##", "##.", "..."] },
  hunt_rift_cairn: { colors: ["#6d777e", "#353b49", "#a8bab2", "#a7e1cc"], mark: [".#.", "#.#", "###"] },
  hunt_rift_emberveil: { colors: ["#985763", "#442f44", "#db9485", "#f5c271"], mark: [".#.", ".##", "###", ".#."] },
};
/** Every named item has an authored class cut; rarity never selects its artwork. */
export function gearSkin(item: ItemDef, classId: HeroClass): GearSkin {
  const tier = tiers[item.rarity] ?? 0;
  const ancient = ancientCut(item, classId);
  const road = roadCut(item,classId);
  const family = road?.cut ?? ancient?.cut ?? (item.artworkBase ?? item.promotionBase ?? item.id).replace(/_(monk|mage|warrior|ranger)$/, "");
  const cut = namedGearDesign(family, classId, item.slot);
  const source = item.dungeonId ?? item.uniqueZoneId ?? item.huntId ??
    (item.signature?.source === "frostveil_peaks" || item.signature?.source === "sunken_kingdom" || item.signature?.source === "worldtree" || item.signature?.source === "hollow_realm" ? item.signature.source : undefined);
  const quarry = road ?? ancient ?? (source ? quarryMaterials[source] : undefined);
  const dye = quarry?.colors ?? WARDROBE_DYES[item.id.split("_", 1)[0]!];
  const design = dye ? { ...cut, base: dye[0], shade: dye[1], light: dye[2], trim: dye[3] } : cut;
  const nativeOverride = darkwoodIllustration(classId, item.id);
  return { id: classId + "/" + item.id, slot: item.slot, classId, tier, family: design.shape, illustration: family, nativeOverride,
    ...(ancient ? { ancientTile: ancient.tile } : {}),
    ...(road ? { roadTile: road.tile } : {}),
    ...(ancient && item.slot === "weapon" && !item.gearSetId ? { classWeapon:true } : {}),
    ...(item.weaponForm ? { weaponForm: item.weaponForm } : {}), ...(dye ? { dyed: true } : {}), ...(quarry ? { quarryMark: quarry.mark } : {}), design,
    base: design.base, shade: design.shade, light: design.light, trim: design.trim };
}

export function bareAppearance(classId: HeroClass): HeroAppearance { return { classId, key: `${classId}:bare`, slots: {} }; }

/** Class selection shows the actual starter outfit, never an endgame costume. */
export function starterAppearance(classId: HeroClass, content: ContentIndex): HeroAppearance {
  const slots: HeroAppearance["slots"] = {};
  for (const id of [content.snapshot.starterWeapons?.[classId], ...content.snapshot.starterItems]) {
    const base = id ? content.items.get(id) : undefined;
    const item = base?.classVariants?.[classId] ? content.items.get(base.classVariants[classId]!) : base;
    if (item && (!item.classId || item.classId === classId)) slots[item.slot] = gearSkin(item, classId);
  }
  return { classId, slots, key: `${classId}:${GEAR_SLOTS.map(s => slots[s]?.id ?? "-").join("|")}` };
}

/** A class look dresses an occupied slot only. It never replaces an equipped instance. */
export function equippedAppearance(profile: Profile, content: ContentIndex,
  equipment = profile.equipment, classId = profile.character.activeClassId, snapshotItems?: readonly ItemInstance[]): HeroAppearance {
  const hero = isHeroClass(classId) ? classId : "monk";
  const slots: HeroAppearance["slots"] = {};
  for (const slot of GEAR_SLOTS) {
    const id = equipment[slot];
    if (id === undefined) continue;
    const instance = snapshotItems ? snapshotItems.find(copy => copy.id === id) : findInstance(profile, id);
    const item = instance && content.items.get(instance.baseId);
    if (!item || item.slot !== slot || !canUseItem(item, classId, instance)) continue;
    const design = profile.outfits?.[hero]?.[slot];
    const skin = design && content.items.get(design);
    slots[slot] = gearSkin(skin && skin.slot === slot && canUseItem(skin,hero) && profile.gearHistory?.includes(skin.id)
      ? skin : item, hero);
    if (slot === "weapon" && profile.ancient?.aurora) {
      slots.weapon!.aurora = true;
      slots.weapon!.id += "/aurora";
    }
    if (slot === "weapon" && profile.firstDays?.firstlight) {
      slots.weapon!.firstlight = true;
      slots.weapon!.id += "/firstlight";
    }
  }
  const look = { classId: hero, slots, key: `${hero}:${GEAR_SLOTS.map(s => slots[s]?.id ?? "-").join("|")}` };
  return activeRegalia(profile) === hero ? regaliaLook(look) : look;
}

/** The shop preview and the purchased costume use the same atlas cache key. */
export function regaliaLook(look: HeroAppearance): HeroAppearance {
  return look.regalia ? look : { ...look, regalia: true, key: look.key + ":regalia" };
}
