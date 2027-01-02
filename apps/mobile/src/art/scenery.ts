import type { ZoneDef } from "@emberbound/shared-types";
import type { ArtAsset } from "./types";

// Each anchor marks the landmark's horizontal position and the walkable trail row.
const anchors = {
  greenfields: { x: 115, y: 214 },
  ironroot_pass: { x: 192, y: 214 },
  moonveil_marsh: { x: 192, y: 214 },
  darkwood: { x: 252, y: 207 },
  ashen: { x: 112, y: 206 },
  wisp_fen: { x: 137, y: 216 },
  cinder_spire: { x: 252, y: 220 },
  frostveil_peaks: { x: 204, y: 214 },
  worldtree: { x: 192, y: 232 },
  hollow_realm: { x: 192, y: 227 },
  sunken_kingdom: { x: 199, y: 222 },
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

// X selects the landmark crop. Y is the walkable row in the authored combat plate.
const combatGrounds: Record<SceneryId, ArtAsset["anchor"]> = {
  greenfields: { x: 112, y: 330 },
  ironroot_pass: { x: 192, y: 330 },
  moonveil_marsh: { x: 192, y: 330 },
  darkwood: { x: 192, y: 342 },
  ashen: { x: 102, y: 330 },
  wisp_fen: { x: 119, y: 330 },
  cinder_spire: { x: 296, y: 330 },
  frostveil_peaks: { x: 204, y: 330 },
  worldtree: { x: 192, y: 285 },
  hollow_realm: { x: 192, y: 298 },
  sunken_kingdom: { x: 199, y: 312 },
};
export const combatSceneryAssets: ArtAsset[] = sceneryAssets.map((trail, i) => {
  const scenery = sceneryIds[i]!;
  const ground = combatGrounds[scenery];
  return { ...trail, id: `backgrounds/${scenery}_combat_plate`,
    file: scenery === "greenfields" ? "art/greenfields-reference/meadow.png" : `art/scenery/${scenery}-combat.png`,
    height: 416, atlasHeight: 416, anchor: ground,
    attachments: { head: ground, chest: ground, feet: ground },
  };
});

const sails = { frames: Array.from({ length: 16 }, (_, i) => i), loop: true };
const hub = { x: 32, y: 32 };
export const windmill: ArtAsset = {
  id: "backgrounds/greenfields_mill", file: "art/greenfields-reference/mill.png", approved: true,
  width: 64, height: 64, atlasWidth: 1024, atlasHeight: 64, pixelsPerUnit: 1,
  facing: "right", anchor: hub, attachments: { head: hub, chest: hub, feet: hub },
  frames: sails.frames.map(i => ({ x: i * 64, y: 0, durationMs: 150 })),
  clips: { idle: sails, attack: sails, hit: sails, death: sails },
};
