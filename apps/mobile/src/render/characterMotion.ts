import type { Pose } from "../art/types";
import { CLASS_BODIES } from "../art/classBodies";
import type { HeroClass } from "../art/gearSkins";
import { actorPack, type ProductionClip } from "../art/darkwood";

/** A readable full-body step and return; haste never turns the travel into a flicker. */
const unarmedPhases = [440, 200, 240, 440] as const;
export const UNARMED_ATTACK: ProductionClip = {
  ...actorPack.monk!.animations.attack,
  ms: [...unarmedPhases], min_ms: [210, 120, 140, 220], crit_hold_ms: 300, min_cycle_ms: unarmedPhases.reduce((sum, ms) => sum + ms, 0),
};

// Visual weight comes from the silhouette and footing. A caster remains planted,
// a hunter recoils before a long leap, a heavy shell has a late follow-through.
const heavy=[-3,4,6,0], pounce=[-4,10,6,0], channel=[-1,1,1,0];
const strike=[-1,-3,6,5,0], leap=[-2,-4,9,6,0], focus=[0,-1,1,1,0];
const strides:Record<string,number[]> = {
  slag_beetle:heavy,
  coal_hound:pounce,
  rivet_guard:heavy,
  anvil_warden:heavy,
  iron_colossus:heavy,
  brass_ram:pounce,
  reed_toad:pounce,
  veil_moth:channel,
  fen_lancer:pounce,
  mire_knight:heavy,
  mire_queen:channel,
  moon_heron:pounce,
  forgotten_watch_scout:focus, forgotten_watch_guard:strike, forgotten_watch_boss:strike,
  silent_kiln_scout:focus, silent_kiln_guard:strike, silent_kiln_boss:focus,
  drowned_lanterns_scout:focus, drowned_lanterns_guard:strike, drowned_lanterns_boss:focus,
  broken_crown_scout:leap, broken_crown_guard:focus, broken_crown_boss:strike,
  white_silence_scout:leap, white_silence_guard:strike, white_silence_boss:focus,
  city_below_scout:leap, city_below_guard:strike, city_below_boss:strike,
  mirror_kingdom_scout:focus, mirror_kingdom_guard:strike, mirror_kingdom_boss:focus,
  first_root_scout:focus, first_root_guard:strike, first_root_boss:focus,
  hollow_smith:[-1,-3,6,6,0], cinder_mite:[-2,-4,10,5,0],
  bellows_wight:[0,-1,1,1,0], slagbound_guard:[-2,-3,7,5,0],
  thorn_rat:pounce,wake_crow:channel,briar_squire:heavy,gallows_knight:heavy,aldren:channel,golden_hare:pounce,
  shardling:heavy,glass_fox:pounce,mirror_echo:channel,veil_knight:heavy,orren:channel,vesper_moth:channel,
  shoal_ray:pounce,reef_crab:pounce,firn_wolf:pounce,wolf:pounce,hound:pounce,boar:pounce,aurora_stag:pounce,
  vaelora:channel,pearl_nautilus:channel,root_boss:channel,skadiir:channel,matron:channel,wisp:channel,rime_light:channel,marsh_lantern:channel,
  reef_warden:heavy,tide_lancer:heavy,golem:heavy,icebound:heavy,pass_guard:heavy,boar_elite:heavy,warden:heavy,kilnback:heavy,
  brute:heavy,warlord:heavy,bell_keeper:heavy,
  slime:[-1,5,3,0],drake:[-4,5,6,0],shuttlewidow:[-3,6,2,0],harvest_hart:[-3,8,7,0],
};

/** Pixel offsets only: attacks and damage still belong to the prepared combat log. */
export function characterOffset(name: string, pose: Pose, frame: number, elapsed: number, _phase = 0, attackName = name): readonly [number, number] {
  if (pose === "death") return [0, 0];
  if (pose === "hit") return [-Math.round((name === "warrior" ? 2 : 3) * Math.max(0, 1 - elapsed / 180)), 0];
  if (pose === "attack") {
    // Anticipation, contact, follow-through, recovery. Preserve the native sprite scale.
    // Bow and staff users brace in place. The atlas carries their upper-body
    // recoil, and melee foot lifts are local to one leg of the illustration.
    if (attackName === "ranger" || attackName === "mage") return [0, 0];
    const species = strides[name];
    if (species) return [species[frame] ?? 0,0];
    const stride = attackName === "spider" ? [-1, 0, 1, 0]
      : name === "warrior" ? [-3, 6, 5, 0] : [-2, name === "monk" ? 9 : 7, 4, 0];
    return [stride[frame] ?? 0, 0];
  }
  // Breathing and weight shifts live in the illustrated sprites. Every species
  // rests on the same ground plane, including spirits and the middle enemy slot.
  return [0, 0];
}

export function smoothAttackOffset(name: string, attackName: string, frame: number, elapsed: number, timing: readonly number[]): readonly [number, number] {
  const start = timing.slice(0, frame).reduce((total, ms) => total + ms, 0);
  const linear = Math.max(0, Math.min(1, (elapsed - start) / Math.max(1, timing[frame] ?? 1)));
  const t = linear * linear * (3 - 2 * linear);
  const [x, y] = characterOffset(name, "attack", frame - 1, elapsed, 0, attackName);
  const [nextX, nextY] = characterOffset(name, "attack", frame, elapsed, 0, attackName);
  return [x + (nextX - x) * t, Math.round(y + (nextY - y) * t)];
}

/** Close the visual distance for a bare-handed strike; HUD and simulation positions stay fixed. */
export function unarmedApproach(distance: number, elapsed: number, durations: readonly number[], classId: string = "monk"): number {
  const reach = Math.max(0, distance - (CLASS_BODIES[classId as HeroClass]?.reach ?? 26));
  const [windupMs = unarmedPhases[0], contactMs = unarmedPhases[1], followThroughMs = unarmedPhases[2], returnMs = unarmedPhases[3]] = durations;
  const t = Math.min(1, Math.max(0, elapsed / Math.max(1, windupMs)));
  const weight = classId === "warrior" ? t * t : classId === "mage" ? t * t * (3 - 2 * t)
    : classId === "ranger" ? 1 - (1 - t) * (1 - t) : t * t * (3 - 2 * t);
  if (elapsed < windupMs) return reach * weight;
  const recovery = Math.min(1, Math.max(0, (elapsed - windupMs - contactMs) / Math.max(1, followThroughMs + returnMs)));
  // Interpolate across both recovery poses instead of teleporting at frame boundaries.
  return reach * (1 - recovery * recovery * (3 - 2 * recovery));
}

// Leftmost solid texel of the solo contact cel measured from the 64px foot pin.
// These two-texel units include the spear tip, beak, mandibles and gauntlet.
// Casters stay planted. Only solo attacks close the distance.
const roadReach: Partial<Record<string, number>> = {
  reed_toad: 31, fen_lancer: 31.5, mire_knight: 31.5, moon_heron: 30,
  slag_beetle: 30.5, coal_hound: 29, rivet_guard: 28.5, anvil_warden: 30, iron_colossus: 31.5, brass_ram: 29,
};

export function roadAttackStep(name: string, stride: number, distance: number, elapsed: number, timing: readonly number[]) {
  const edge = roadReach[name];
  if (edge === undefined) return stride;
  const [wind = 1, hit = 1, follow = 1, recover = 1] = timing;
  const remaining = Math.max(0, distance - edge - 6);
  const approach = elapsed < wind ? (elapsed / wind - .4) / .6 : 1 - (elapsed - wind - hit) / (follow + recover);
  const t = Math.max(0, Math.min(1, approach));
  // Blend from the ordinary recoil, then give ground if the hero also steps in.
  return stride + (remaining - stride) * t * t * (3 - 2 * t);
}
