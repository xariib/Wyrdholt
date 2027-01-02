import type { ArtAsset } from "./types";

const cuts = ["salve", "siphon", "guard", "bile", "brand", "dust"] as const;
export type PulseCut = typeof cuts[number];
const width = 40, height = 36;
export const combatPulses = cuts.map<ArtAsset>((name, row) => {
  const anchor = { x: 20, y: name === "dust" ? 30 : 22 };
  const durationMs = name === "dust" ? 32 : name === "guard" ? 34 : 43;
  const frames = Array.from({ length: 8 }, (_, i) => ({ x: i * width, y: row * height, durationMs }));
  const clip = { frames: frames.map((_, i) => i), loop: false };
  return {
    id: `vfx/pulse/${name}`, file: "art/refined-pixel/vfx/combat-pulses.png",
    width, height, anchor, atlasWidth: width * frames.length, atlasHeight: height * cuts.length,
    approved: true, pixelsPerUnit: 1, facing: "right", frames,
    attachments: { head: anchor, chest: anchor, feet: anchor },
    clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
