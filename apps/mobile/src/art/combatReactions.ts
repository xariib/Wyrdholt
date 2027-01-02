import type { ArtAsset } from "./types";

const cuts = ["storm", "split", "hammer", "bloom", "fall"] as const;
export type ReactionCut = typeof cuts[number];

/** Only confirmed secondary hits. A missed roll or a carried passive never animates. */
export function reactionCut(via: unknown): ReactionCut | undefined {
  switch (via) {
    case "stormcall": return "storm";
    case "split_arrow": case "gale_arrow": case "talent_ricochet": case "set_greenflight": return "split";
    case "set_hammer_fall": return "hammer";
    case "set_kiln_bloom": return "bloom";
    default: return;
  }
}

// One shared sheet. Four contact rows and one anchored to the last footprint.
const width = 40, height = 36;
export const combatReactions = cuts.map<ArtAsset>((cut, row) => {
  const anchor = { x: 20, y: cut === "fall" ? 31 : cut === "split" || cut === "bloom" ? 18 : 23 };
  const durationMs = cut === "fall" ? 45 : cut === "split" ? 30 : 36;
  const frames = Array.from({ length: 8 }, (_, i) => ({ x: i * width, y: row * height, durationMs }));
  const clip = { frames: frames.map((_, i) => i), loop: false };
  return {
    id: `vfx/reaction/${cut}`, file: "art/refined-pixel/vfx/combat-reactions.png",
    width, height, anchor, atlasWidth: width * frames.length, atlasHeight: height * cuts.length,
    approved: true, pixelsPerUnit: 1, facing: "right", frames,
    attachments: { head: anchor, chest: anchor, feet: anchor }, clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
