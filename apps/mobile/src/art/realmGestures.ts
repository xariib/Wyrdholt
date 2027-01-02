import type { ArtAsset, ArtId } from "./types";
import { realmCuts } from "./realmCuts";
import { refinedEnemyActors } from "./refinedEnemies";

export type RealmCut = typeof realmCuts[number];
export const gestureId = (cut: RealmCut): ArtId => `vfx/realm/${cut.region}/${cut.sprite}`;
export const chargeId = (region: string): ArtId => `vfx/realm/${region}/charge`;

// These sheets contain only the moving parts behind the body. The body's
// existing production clip owns the clock, including haste and impact holds.
export const realmGestures = realmCuts.map<ArtAsset>(cut => {
  const { width, height, anchorX, anchorY } = cut;
  const anchor = { x: anchorX, y: anchorY };
  const clips = refinedEnemyActors[cut.sprite]!.animations;
  const durations = [...clips.idle.ms, ...clips.attack.ms.flatMap(ms => [Math.floor(ms / 2), Math.ceil(ms / 2)]),
    ...clips.hit.ms, 90, 90, 90, 90];
  return {
    id: gestureId(cut), file: `art/realm-gestures/${cut.region}-${cut.sprite}.png`, width, height,
    atlasWidth: width * 6, atlasHeight: height * 3, anchor,
    approved: true, pixelsPerUnit: 2, facing: "left",
    attachments: { head: anchor, chest: anchor, feet: anchor },
    frames: durations.map((durationMs, k) => ({ x: k % 6 * width, y: Math.floor(k / 6) * height, durationMs })),
    clips: {
      idle: { frames: [0,1,2,3], loop: true },
      attack: { frames: [4,5,6,7,8,9,10,11], loop: false },
      hit: { frames: [12,13], loop: false },
      death: { frames: [14,15,16,17], loop: false },
    },
  };
});

const regions = [...new Set(realmCuts.map(c => c.region))];
export const realmCharges = regions.map<ArtAsset>((region, row) => {
  const size = 32, anchor = { x: size / 2, y: size / 2 };
  const frames = Array.from({ length: 10 }, (_, k) => ({ x: k * size, y: row * size, durationMs: 65 }));
  const clip = { frames: frames.map((_, i) => i), loop: false };
  return {
    id: chargeId(region), file: "art/realm-gestures/charges.png", width: size, height: size,
    atlasWidth: frames.length * size, atlasHeight: regions.length * size, anchor,
    approved: true, pixelsPerUnit: 1, facing: "left", frames,
    attachments: { head: anchor, chest: anchor, feet: anchor },
    clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
