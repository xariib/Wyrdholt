import { greenfieldsClips } from "../render/greenfieldsClips";
import type { ArtAsset } from "./types";

const { size, clips } = greenfieldsClips;
export const effectFile = "art/greenfields-reference/effects.png";
export type MeadowEffect = keyof typeof clips;
const columns = Math.max(...Object.values(clips).map(c => c.frames));
export const greenfieldsEffects = Object.entries(clips).map(([name, c]): ArtAsset => {
  const anchor = { x: c.pivotX, y: c.pivotY };
  const clip = { frames: Array.from({ length: c.frames }, (_, i) => i), loop: false };
  return {
    id: `vfx/greenfields/${name}`, file: effectFile, approved: true, facing: "right",
    atlasWidth: columns * size, atlasHeight: Object.keys(clips).length * size,
    width: size, height: size, pixelsPerUnit: 1, anchor,
    attachments: { head: anchor, chest: anchor, feet: anchor },
    frames: clip.frames.map(i => ({ x: i * size, y: c.row * size, durationMs: c.frameMs })),
    clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
