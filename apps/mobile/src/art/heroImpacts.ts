import type { ArtAsset } from "./types";

export function heroImpact(name: string, crit: boolean) {
  const base = name === "monk" ? "monk_impact" : name === "ranger" ? "arrow_hit" : name === "mage" ? "arcane_bolt_hit" : null;
  return base && (crit ? `${base}_crit` : base);
}

// One contact strip, with normal/critical rows for each hero. The generator and
// renderer share these rectangles, pivots and frame holds. Playback begins at HIT.
const rows = ["monk", "ranger", "mage"].flatMap(name => [false, true].map(crit => ({ name, crit })));
const width = 52, height = 44, anchor = { x: 26, y: 28 };
export const heroImpacts: ArtAsset[] = rows.map(({ name, crit }, row) => {
  const frames = Array.from({ length: crit ? 10 : 8 }, (_, i) =>
    ({ x: i * width, y: row * height, durationMs: crit ? 34 : 30 }));
  const clip = { frames: frames.map((_, i) => i), loop: false };
  return {
    id: `vfx/heroes/${heroImpact(name, crit)}`, file: "art/refined-pixel/vfx/hero-impacts.png",
    width, height, anchor, atlasWidth: 10 * width, atlasHeight: rows.length * height,
    approved: true, pixelsPerUnit: 1, facing: "right",
    attachments: { head: anchor, chest: anchor, feet: anchor }, frames,
    clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
