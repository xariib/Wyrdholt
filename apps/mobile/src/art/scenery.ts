import type { ZoneDef } from "@emberbound/shared-types";
import type { ArtAsset } from "./types";

// Each anchor marks the landmark's horizontal position and the walkable trail row.
const anchors = {
  greenfields: { x: 115, y: 214 },
  darkwood: { x: 252, y: 207 },
  ashen: { x: 112, y: 206 },
  wisp_fen: { x: 137, y: 216 },
  cinder_spire: { x: 252, y: 220 },
};
export type SceneryId = keyof typeof anchors;
export const sceneryIds = Object.keys(anchors) as SceneryId[];
export function sceneryFile(id: SceneryId) { return `art/scenery/${id}.png`; }

export function zoneScenery(zone: Pick<ZoneDef, "id" | "background">): SceneryId {
  return sceneryIds.find(id => id === zone.id) ?? sceneryIds.find(id => id === zone.background) ?? "greenfields";
}

const still = { frames: [0], loop: false };
export const sceneryAssets: ArtAsset[] = sceneryIds.map(id => ({
  id: `backgrounds/${id}_trail`, file: sceneryFile(id), approved: true,
  width: 384, height: 256, atlasWidth: 384, atlasHeight: 256, pixelsPerUnit: 1,
  facing: "right", anchor: anchors[id],
  attachments: { head: anchors[id], chest: anchors[id], feet: anchors[id] },
  frames: [{ x: 0, y: 0, durationMs: 1 }],
  clips: { idle: still, attack: still, hit: still, death: still },
}));

// The regional card uses the wide landscape. Combat uses this native plate.
const trail = sceneryAssets.find(a => a.id === "backgrounds/darkwood_trail")!;
const combatGround = { x: 192, y: 342 };
sceneryAssets.push({ ...trail, id: "backgrounds/darkwood_combat_plate", file: "art/scenery/darkwood-combat.png",
  height: 416, atlasHeight: 416, anchor: combatGround,
  attachments: { head: combatGround, chest: combatGround, feet: combatGround },
});
