import type { ContentIndex, Profile } from "@emberbound/game-core";
import { playableZones } from "./adventureModel";

// These lights are a view of permanent discoveries. No campaign write, claim
// or clock. Only the two side fires vary with the class being displayed.
export function beaconTrail(profile: Profile, content: ContentIndex) {
  const classId = profile.character.activeClassId;
  const found = new Set(profile.gearHistory);
  for (const [id, entry] of Object.entries(profile.discoveries ?? {})) {
    if (entry.copies > 0) found.add(id);
  }
  for (const item of profile.inventory.instances) found.add(item.baseId);
  return playableZones(content).map(zone => {
    const state = profile.adventure.zones[zone.id];
    const pool = content.uniqueRewardPool(zone.id, classId);
    const pieces = pool.map(id => ({ item: content.item(id), found: found.has(id) }));
    const count = pieces.filter(piece => piece.found).length;
    const half = Math.ceil(pieces.length / 2);
    const lights = !state?.cleared ? 0 : !half || count < half ? 1 : count < pieces.length ? 2 : 3;
    return { zone, state, pieces, count, half, lights };
  });
}

export type Beacon = ReturnType<typeof beaconTrail>[number];

export function nextBeacon(trail: Beacon[], requested?: string) {
  return trail.find(b => b.zone.id === requested) ??
    trail.find(b => b.state?.unlocked && !b.state.cleared) ??
    trail.find(b => b.state?.cleared && b.lights < 3) ?? trail[0]!;
}

export const letters: Record<string, readonly [string, string, string]> = {
  greenfields: ["A girl left a lantern on the fence. Her father was three nights late.",
    "She had cut a hart into the handle.", "By dawn every gate bore the same mark."],
  darkwood: ["We found his cart in a web of silver thread.",
    "The wheels were dry beneath the rain.", "Someone had pitched a silk tent over the flour."],
  moonveil_marsh: ["The flour ran out where the road sank beneath the reeds.",
    "We followed a white heron across the water.", "At dawn its tracks turned into a child’s bare footprints."],
  ironroot_pass: ["Six brass bells rang under the mountain.",
    "We followed the sound to a ram caught in a snare.", "When we cut it loose, the gates swung open."],
  ashen_mountains: ["Boot prints led from the pass to a kiln.",
    "Each step was smaller than the last.", "He had given his boots to a child on the road."],
  wisp_fen: ["A ferryman took our names instead of coin.",
    "He read them back to the marsh lights.", "One little flame turned and followed us home."],
  cinder_spire: ["At the tower we heard the tap of a spoon on bronze.",
    "A dozen travellers were sharing a pot.", "At the bottom lay a carved wooden hart."],
  frostveil_peaks: ["The snow took our footprints before we could turn back.",
    "A blue light climbed the ridge behind us.", "Someone was carrying a lantern on a pole."],
  sunken_kingdom: ["Under the tide a street of lamps still burned.",
    "One house had a dry doorstep.", "A pair of borrowed boots stood by the door."],
  hollow_realm: ["We called his name into the dark.",
    "The echo came back in a girl’s voice.", "This time a second voice answered."],
  worldtree: ["The roots met above a gate we knew.",
    "The lantern was still warm from her hand.", "Her father hung his coat beside it. The road was lit all the way home."],
};
