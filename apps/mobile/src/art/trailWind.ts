import { sceneryIds } from "./scenery";
import type { ArtAsset } from "./types";

// Each regional strip stores a rooted Wet Pixels plant and a PixelFX light.
// The wind holds twice as long as the light, with independent loop clocks.
const pivot = { x: 24, y: 40 };
const middle = { x: 24, y: 24 };
const bank = { frames: Array.from({ length: 16 }, (_, i) => i), loop: true };
const lamp = { frames: bank.frames.map(i => i + 16), loop: true };
export const trailAssets: ArtAsset[] = sceneryIds.map(zone => ({
  id: `backgrounds/${zone}_wind`, file: `art/trails/${zone}.png`, approved: true,
  width: 48, height: 48, atlasWidth: 768, atlasHeight: 96, pixelsPerUnit: 1,
  facing: "right", anchor: pivot, attachments: { head: middle, chest: middle, feet: pivot },
  frames: [
    ...bank.frames.map(i => ({ x: i * 48, y: 0, durationMs: 250 })),
    ...bank.frames.map(i => ({ x: i * 48, y: 48, durationMs: 125 })),
  ],
  clips: { idle: bank, attack: lamp, hit: bank, death: bank },
}));
