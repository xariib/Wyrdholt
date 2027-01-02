import { DELVE_IDS } from "@emberbound/game-core";
import type { ArtAsset } from "./types";

const guardians = {
  secret_path: "gloom_spider",
  secret_stand: "thornwarden",
  secret_forge: "basalt_golem",
  secret_vault: "mirror_echo",
} as const;
export type ChamberId = keyof typeof guardians;
export const CHAMBERS = Object.keys(guardians) as ChamberId[];

/** Match both room and actor. The same archetype elsewhere keeps its original art. */
export function guardianMaterial(region: string, archetype: string): ChamberId | undefined {
  const room = region as ChamberId;
  return guardians[room] === archetype ? room : undefined;
}

const anchor = { x: 128, y: 184 };
const still = { frames: [0], loop: false };
export const indoorScenes = [...CHAMBERS, ...DELVE_IDS];
export const chamberAssets = indoorScenes.map<ArtAsset>(id => ({
  id: `backgrounds/${id}_combat_plate`,
  file: `art/${id.startsWith("secret_") ? "four-paths" : "delves"}/${id}.png`, approved: true,
  width: 256, height: 232, atlasWidth: 256, atlasHeight: 232, pixelsPerUnit: 1,
  facing: "right", anchor, attachments: { head: anchor, chest: anchor, feet: anchor },
  frames: [{ x: 0, y: 0, durationMs: 1 }],
  clips: { idle: still, attack: still, hit: still, death: still },
}));
