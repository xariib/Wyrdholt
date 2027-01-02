import type { ContentIndex } from "../content";
import { createInstance } from "../items/inventory";
import { deriveSeed, Prng } from "../math/prng";
import { createProfile } from "../profile/create";

/** Freeze the rules and equipment for the duration of a competition. */
export const CRUCIBLE_RULES = "emberbound-rules/crucible/1";
export const CRUCIBLE_CONTENT = "emberbound-content/0.33.0-four-paths";
export const CRUCIBLE_WAVES = 50;
export const CRUCIBLE_LEVEL = 7;
export const CRUCIBLE_MASTERY = 4;
const weapons = {
  warrior: "wayfarer_blade", monk: "wayfarer_wraps", ranger: "trail_bow", mage: "apprentice_staff",
};
export type CrucibleClass = keyof typeof weapons;
export const CRUCIBLE_CLASSES = Object.keys(weapons) as readonly CrucibleClass[];

/** No caller-supplied profile, loadout, gear rolls, progress or modifiers. */
export function contender(catalog: ContentIndex, classId: CrucibleClass, seed: number) {
  const profile = createProfile(catalog, {
    name: "Contender", activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    masterSeed: seed, nowWallMs: 0,
  });
  const track = catalog.classDef(classId).masteryTrackId;
  profile.character.level = CRUCIBLE_LEVEL;
  profile.character.xp = catalog.levelTotals[CRUCIBLE_LEVEL - 1]!;
  profile.character.masteryXp[classId] = catalog.masteryTotals(track)[CRUCIBLE_MASTERY - 1]!;
  const armor = ["linen_hood", "trail_tunic", "worn_grips", "road_boots", "copper_band"];
  for (const id of [weapons[classId], ...armor.map(item => item + "_" + classId)]) {
    profile.equipment[catalog.item(id).slot] = createInstance(profile, id, { isNew: false }).id;
  }
  return profile;
}

export const CRUCIBLE_BOONS = {
  edge: { name: "Keen Edge", attackBp: 1800 },
  hunt: { name: "Giantbane", eliteAttackBp: 2800 },
  roots: { name: "Ironbark", armorBp: 2600 },
  heart: { name: "Lionheart", vitalityBp: 2000 },
  renewal: { name: "Second Spring", recoveryBp: 200 },
  feast: { name: "Hearth Feast", healBp: 6000 },
} as const;
export type CrucibleBoon = keyof typeof CRUCIBLE_BOONS;
const pool = Object.keys(CRUCIBLE_BOONS) as CrucibleBoon[];

/** Generate each choice independently of all combat RNG and earlier decisions. */
export function crucibleOffers(week: number, completed: number): CrucibleBoon[] {
  if (!Number.isInteger(completed) || completed < 3 || completed >= CRUCIBLE_WAVES || completed % 3) return [];
  const random = new Prng(deriveSeed(week, CRUCIBLE_RULES + "/offers/" + completed));
  const remaining = pool.slice();
  return Array.from({ length: 3 }, () => remaining.splice(random.nextInt(remaining.length), 1)[0]!);
}

// Trial weapons charge on the running combat clock. Each charge powers one
// subsequent wave. Pausing on an offer neither advances nor resets a clock.
export const CRUCIBLE_ARMS = {
  eclipse: { name: "Eclipse Blade", cooldownMs: 45_000, attackBp: 4000 },
  guardian: { name: "Heartwood Guardian", cooldownMs: 50_000, armorBp: 7500 },
  blood: { name: "Bloodreaver", cooldownMs: 55_000, drainBp: 1200 },
} as const;
export type CrucibleArm = keyof typeof CRUCIBLE_ARMS;
const arms = Object.keys(CRUCIBLE_ARMS) as CrucibleArm[];

/** One queued charge per weapon per wave, even if a long fight passed multiple ticks. */
export function readyArms(elapsedMs: number, spent: Record<CrucibleArm, number>) {
  const active = arms.filter(id => (spent[id] + 1) * CRUCIBLE_ARMS[id].cooldownMs <= elapsedMs);
  for (const id of active) spent[id]++;
  return active;
}
