import type { ElderId } from "@emberbound/shared-types";
import type { ArtAsset } from "./types";

/** Shared by the combat plates and the native UI insignia, in column order. */
export const elderOrder = ["worldtree", "treasure", "starfall", "storm", "eclipse", "inferno", "guardian", "winter", "blood", "pack"] as const satisfies readonly ElderId[];
export const elderFrameMs = 40;
export const elderLeadMs = 2 * elderFrameMs;
export const elderFrames = 12;
const still = { frames: [0], loop: false };

function cut(id: string, file: string, row: number, anchorY: number, size: number, count: number): ArtAsset {
  const anchor = { x: size / 2, y: anchorY };
  const frames = Array.from({ length: count }, (_, i) =>
    ({ x: i * size, y: row * size, durationMs: elderFrameMs }));
  return {
    id: `vfx/elder/${id}`, file: `art/refined-pixel/vfx/elder-${file}.png`,
    approved: true, atlasWidth: size * count, atlasHeight: size * (file === "sigils" ? 1 : elderOrder.length),
    width: size, height: size, anchor, facing: "right", pixelsPerUnit: 1, frames,
    attachments: { head: anchor, chest: anchor, feet: anchor },
    clips: { idle: still, attack: { frames: frames.map((_, i) => i), loop: false }, hit: still, death: still },
  };
}

export const elderSigils = cut("sigils", "sigils", 0, 8, 16, elderOrder.length);
export const elderClips = elderOrder.map((id, row) =>
  cut(id, "arms", row, ["worldtree", "treasure", "eclipse", "guardian", "blood"].includes(id) ? 58 : 50, 64, elderFrames));
export const ascendedClips = elderOrder.map((id, row) =>
  cut("ascended/" + id, "ascended", row, elderClips[row]!.anchor.y, 64, elderFrames));
