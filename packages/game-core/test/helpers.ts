import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex,
  applyCommand,
  createProfile,
  createInstance,
  type Command,
  type Profile,
} from "@emberbound/game-core";

export const content = new ContentIndex(CONTENT);

export function newProfile(seed = 1, active = "monk", alternate = "mage"): Profile {
  return createProfile(content, {
    name: "Tester",
    activeClassId: active,
    alternateClassId: alternate,
    masterSeed: seed,
    nowWallMs: 0,
  });
}

/** Explicit historical loadout for ownership/geared-combat fixtures. New profiles stay empty. */
export function withLegacyStarterGear(profile: Profile): Profile {
  const classId = profile.character.activeClassId;
  const weapons: Record<string, string> = { monk: "wayfarer_wraps", mage: "apprentice_staff", warrior: "wayfarer_blade", ranger: "trail_bow" };
  for (const id of [weapons[classId]!, "linen_hood", "trail_tunic", "worn_grips", "road_boots", "copper_band"]) {
    const template = content.item(id), item = content.item(template.classVariants?.[classId] ?? id);
    profile.equipment[item.slot] = createInstance(profile, item.id, { isNew: false, provenance: { source: "starter" } }).id;
  }
  return profile;
}

/** Fixed six-slot veteran build shared by the solo boss and promotion fixtures. */
export function withLegendaryLadderGear(profile: Profile): Profile {
  const cls = profile.character.activeClassId;
  const ids = [`cinder_spire_sweep_${cls}_legendary`, ...["cinder_crown", "last_light_vest", "hands_of_the_dawn", "ghostwalk", "oath_of_embers"].map(id => `${id}_${cls}`)];
  for (const id of ids) profile.equipment[content.item(id).slot] = createInstance(profile, id, { isNew: false }).id;
  return profile;
}

/** Endgame build for testing payout against the stronger Bell Keeper. */
export function withMythicTempoGear(profile: Profile): void {
  const cls = profile.character.activeClassId;
  const weapons: Record<string, string> = { monk: "stillwater_fists", mage: "starfall_spire", warrior: "kingsfall", ranger: "venomstring" };
  const armor = ["cinder_crown", "last_light_vest", "hands_of_the_dawn", "ghostwalk", "oath_of_embers"];
  for (const id of [weapons[cls]!, ...armor.map(id => id + "_" + cls)]) {
    const item = content.item(`tempo_${id}_mythic`);
    profile.equipment[item.slot] = createInstance(profile, item.id, { isNew: false }).id;
  }
}

export function run(profile: Profile, command: Command, offline = false) {
  return applyCommand(profile, content, command, { contentTimeMs: 0, offline });
}

export function setLevel(profile: Profile, level: number): void {
  profile.character.xp = content.levelTotals[level - 1] ?? 0;
  profile.character.level = level;
}

export function setMastery(profile: Profile, classId: string, rank: number): void {
  const track = content.classDef(classId).masteryTrackId;
  profile.character.masteryXp[classId] = content.masteryTotals(track)[rank - 1] ?? 0;
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
