import { DELVE_IDS, type DelveId } from "@emberbound/game-core";
import type { ProductionActor, ProductionClip } from "./darkwood";
import type { ArtAsset, ArtId, Pose } from "./types";

// buried-forge.py and delve-actors.py share a 4×4 grid. The second row lifts the
// weapon and strikes on its third cel. Recovery finishes on the next row.
const forgePoses = {
  idle: [600, 600, 600, 600], attack: [250, 190, 110, 150, 280],
  hit: [90, 110], death: [95, 105, 115, 115], flash: [50],
};
const enemies: [string, number, number, number][] = [
  ["hollow_smith", 21, 64, 61],
  ["cinder_mite", 72, 61, 93],
  ["bellows_wight", 22, 65, 60],
  ["slagbound_guard", 19, 62, 70],
];
export function delveScene(id: string): id is DelveId {
  return DELVE_IDS.includes(id as DelveId);
}
for (const id of DELVE_IDS) {
  const airborne = id === "silent_kiln" || id === "drowned_lanterns" || id === "mirror_kingdom";
  enemies.push(
    [id + "_scout", airborne ? 57 : 78, id === "city_below" ? 52 : 61, airborne ? 78 : 95],
    [id + "_guard", 43, 62, 70],
    id === "city_below" ? [id + "_boss", 26, 43, 46] : [id + "_boss", 20, 61, 58],
  );
}
export const buriedActors: Record<string, ProductionActor> = {};
export const buriedAssets: ArtAsset[] = [];

for (const [name, head, cx, cy] of enemies) {
  const file = `art/refined-pixel/enemies/${name}-v1.png`;
  const animations = {} as Record<Pose, ProductionClip>;
  let first = 0;
  for (const pose of ["idle", "attack", "hit", "death", "flash"] as const) {
    const ms = forgePoses[pose];
    const id: ArtId = pose === "idle" ? `enemies/${name}` : `enemies/${name}/${pose}`;
    const loop = pose === "idle";
    const cut = { frames: ms.map((_, i) => i), loop };
    const anchor = { x: 64, y: 120 };
    buriedAssets.push({
      id, file, approved: true, atlasWidth: 512, atlasHeight: 512,
      width: 128, height: 128, anchor, facing: "left", pixelsPerUnit: 2,
      attachments: { head: { x: 64, y: head }, chest: { x: cx, y: cy }, feet: anchor },
      frames: ms.map((durationMs, i) => ({
        x: ((first + i) % 4) * 128, y: Math.floor((first + i) / 4) * 128, durationMs,
      })),
      clips: { idle: cut, attack: cut, hit: cut, death: cut },
    });
    if (pose !== "flash") animations[pose] = {
      frame: [64, 64], anchor: [32, 60], loop, ms,
      frames: ms.map(t => ({ file, ms: t })), sprite_strip: file,
      ...(pose === "attack" && { impact_frame: 2, min_ms: [100, 85, 80, 90, 140], hold_frame: 2, crit_hold_ms: 140 }),
    };
    first += ms.length;
  }
  buriedActors[name] = { animations, hit_flash: file };
}

const hearth = { x: 192, y: 330 };
const still = { frames: [0], loop: false };
buriedAssets.push({
  id: "backgrounds/buried_forge_combat_plate", file: "art/buried-forge/kiln.png", approved: true,
  width: 384, height: 416, atlasWidth: 384, atlasHeight: 416, pixelsPerUnit: 1,
  facing: "right", anchor: hearth, attachments: { head: hearth, chest: hearth, feet: hearth },
  frames: [{ x: 0, y: 0, durationMs: 1 }],
  clips: { idle: still, attack: still, hit: still, death: still },
});
