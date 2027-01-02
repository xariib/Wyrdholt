import meta from "../../public/art/darkwood/animation_meta.json";
import { pacedClip, type ProductionActor, type ProductionClip } from "./darkwood";
import { DARKWOOD_ENEMY_ART } from "./darkwoodBenchmark";
import type { ArtAsset, Point, Pose } from "./types";

/** Existing enemy identities, illustrated on the same two-pixel grid as the heroes. */
export const ENEMY_SOURCES = {
  greenfields: { file: "art/refined-pixel/enemies/greenfields-source-v1.png", width: 1086, height: 1448, columns: 3, rows: 4 },
  darkwood: { file: "art/refined-pixel/enemies/darkwood-source-v1.png", width: 1086, height: 1448, columns: 3, rows: 4 },
  ashen: { file: "art/refined-pixel/enemies/ashen-source-v1.png", width: 793, height: 1983, columns: 2, rows: 5 },
  uniques: { file: "art/refined-pixel/enemies/zone-uniques-source-v1.png", width: 1024, height: 1536, columns: 2, rows: 5 },
} as const;
export const ENEMY_DESIGNS = [
  // Native frames from tools/art/road-art.py.
  { name: "slag_beetle", zone: "ironroot_pass", cell: [0, 0], height: 64 },
  { name: "coal_hound", zone: "ironroot_pass", cell: [1, 0], height: 77 },
  { name: "rivet_guard", zone: "ironroot_pass", cell: [2, 0], height: 84 },
  { name: "anvil_warden", zone: "ironroot_pass", cell: [0, 1], height: 109 },
  { name: "iron_colossus", zone: "ironroot_pass", cell: [1, 1], height: 107 },
  { name: "brass_ram", zone: "ironroot_pass", cell: [2, 1], height: 102 },
  // Native frames from tools/art/road-art.py.
  { name: "reed_toad", zone: "moonveil_marsh", cell: [0, 0], height: 67 },
  { name: "veil_moth", zone: "moonveil_marsh", cell: [1, 0], height: 85 },
  { name: "fen_lancer", zone: "moonveil_marsh", cell: [2, 0], height: 93 },
  { name: "mire_knight", zone: "moonveil_marsh", cell: [0, 1], height: 110 },
  { name: "mire_queen", zone: "moonveil_marsh", cell: [1, 1], height: 113 },
  { name: "moon_heron", zone: "moonveil_marsh", cell: [2, 1], height: 110 },
  // Native frames from tools/art/draw-worldtree.mjs.
  { name: "thorn_rat", zone: "worldtree", cell: [0, 0], height: 72 },
  { name: "wake_crow", zone: "worldtree", cell: [1, 0], height: 80 },
  { name: "briar_squire", zone: "worldtree", cell: [2, 0], height: 74 },
  { name: "gallows_knight", zone: "worldtree", cell: [0, 1], height: 96 },
  { name: "aldren", zone: "worldtree", cell: [1, 1], height: 114 },
  { name: "golden_hare", zone: "worldtree", cell: [2, 1], height: 92 },
  // Native frames from tools/art/draw-hollow.mjs.
  { name: "shardling", zone: "hollow", cell: [0, 0], height: 80 },
  { name: "glass_fox", zone: "hollow", cell: [1, 0], height: 66 },
  { name: "mirror_echo", zone: "hollow", cell: [2, 0], height: 82 },
  { name: "veil_knight", zone: "hollow", cell: [0, 1], height: 96 },
  { name: "orren", zone: "hollow", cell: [1, 1], height: 110 },
  { name: "vesper_moth", zone: "hollow", cell: [2, 1], height: 90 },
  // Native frames from tools/art/draw-sunken.mjs.
  { name: "reef_crab", zone: "sunken", cell: [0, 0], height: 74 },
  { name: "shoal_ray", zone: "sunken", cell: [1, 0], height: 66 },
  { name: "tide_lancer", zone: "sunken", cell: [2, 0], height: 94 },
  { name: "reef_warden", zone: "sunken", cell: [0, 1], height: 98 },
  { name: "vaelora", zone: "sunken", cell: [1, 1], height: 114 },
  { name: "pearl_nautilus", zone: "sunken", cell: [2, 1], height: 88 },
  // Procedural native frames in tools/art/draw-frostveil.mjs, separate from the painted source sheets.
  { name: "firn_wolf", zone: "frostveil", cell: [0, 0], height: 74 },
  { name: "rime_light", zone: "frostveil", cell: [1, 0], height: 78 },
  { name: "icebound", zone: "frostveil", cell: [2, 0], height: 92 },
  { name: "pass_guard", zone: "frostveil", cell: [0, 1], height: 102 },
  { name: "skadiir", zone: "frostveil", cell: [1, 1], height: 114 },
  { name: "aurora_stag", zone: "frostveil", cell: [2, 1], height: 108 },
  { name: "slime", zone: "greenfields", cell: [0, 0], height: 42 },
  { name: "boar", zone: "greenfields", cell: [1, 0], height: 72 },
  { name: "wolf", zone: "greenfields", cell: [2, 0], height: 72 },
  { name: "boar_elite", zone: "greenfields", cell: [0, 2], height: 82 },
  { name: "root_boss", zone: "greenfields", cell: [1, 2], height: 110 },
  { name: "sprout", zone: "greenfields", cell: [2, 2], height: 62 },
  { name: "spider", zone: "darkwood", cell: [0, 0], height: 58 },
  { name: "wisp", zone: "darkwood", cell: [1, 0], height: 86 },
  { name: "brute", zone: "darkwood", cell: [2, 0], height: 100 },
  { name: "warden", zone: "darkwood", cell: [0, 2], height: 104 },
  { name: "matron", zone: "darkwood", cell: [1, 2], height: 110 },
  { name: "imp", zone: "ashen", cell: [0, 0], height: 72 },
  { name: "hound", zone: "ashen", cell: [0, 1], height: 70 },
  { name: "golem", zone: "ashen", cell: [0, 2], height: 104 },
  { name: "warlord", zone: "ashen", cell: [0, 3], height: 108 },
  { name: "drake", zone: "ashen", cell: [0, 4], height: 98 },
  { name: "harvest_hart", zone: "uniques", cell: [0, 0], height: 106 },
  { name: "shuttlewidow", zone: "uniques", cell: [0, 1], height: 84 },
  { name: "kilnback", zone: "uniques", cell: [0, 2], height: 88 },
  { name: "marsh_lantern", zone: "uniques", cell: [0, 3], height: 96 },
  { name: "bell_keeper", zone: "uniques", cell: [0, 4], height: 104 },
] as const;
export type RefinedEnemy = typeof ENEMY_DESIGNS[number]["name"];
export const isRefinedEnemy = (name: string): name is RefinedEnemy => ENEMY_DESIGNS.some(d => d.name === name);
export const ENEMY_PIXEL_SCALE = 2;
export const ENEMY_ATLAS = { columns: 4, cellWidth: 144, cellHeight: 128, width: 576, height: 512 } as const;
const poses: Pose[] = ["idle", "attack", "hit", "death"];
const defaults: Record<Pose, number[]> = { idle: [200, 200, 200, 200], attack: [150, 60, 110, 150], hit: [80, 120], death: [100, 140, 170, 1] };
// Native frame coordinates for silhouettes that leave the frame centre exposed.
// One solid patch per creature keeps the impact steady through attack, recoil and the lethal hit.
const chestSockets: Partial<Record<RefinedEnemy, Point>> = {
  slag_beetle: { x: 64, y: 88 },
  coal_hound: { x: 64, y: 80 },
  rivet_guard: { x: 64, y: 82 },
  anvil_warden: { x: 64, y: 64 },
  iron_colossus: { x: 64, y: 66 },
  brass_ram: { x: 64, y: 68 },
  reed_toad: { x: 64, y: 86 },
  veil_moth: { x: 66, y: 78 },
  fen_lancer: { x: 64, y: 74 },
  mire_knight: { x: 64, y: 64 },
  mire_queen: { x: 64, y: 62 },
  moon_heron: { x: 64, y: 64 },
  thorn_rat: { x: 64, y: 90 }, golden_hare: { x: 64, y: 90 }, briar_squire: { x: 64, y: 78 },
  glass_fox: { x: 60, y: 90 }, veil_knight: { x: 64, y: 72 },
  reef_crab: { x: 64, y: 84 },
  firn_wolf: { x: 64, y: 88 }, icebound: { x: 64, y: 78 }, aurora_stag: { x: 60, y: 74 },
  slime: { x: 64, y: 98 }, sprout: { x: 60, y: 88 },
  spider: { x: 56, y: 60 }, warden: { x: 72, y: 76 }, matron: { x: 64, y: 80 },
  imp: { x: 58, y: 80 }, hound: { x: 60, y: 86 },
  harvest_hart: { x: 56, y: 84 }, shuttlewidow: { x: 64, y: 92 },
  kilnback: { x: 64, y: 82 }, marsh_lantern: { x: 44, y: 90 },
};
// Long pauses let heavy silhouettes settle. Scouts sniff in short double beats.
const restCadence: Partial<Record<RefinedEnemy, number[]>> = {
  slag_beetle: [170,120,92,155],
  coal_hound: [168,90,90,141],
  rivet_guard: [212,107,130,211],
  anvil_warden: [267,159,187,226],
  iron_colossus: [345,195,170,270],
  brass_ram: [230,155,100,172],
  reed_toad: [210,120,110,180],
  veil_moth: [155,120,138,150],
  fen_lancer: [188,101,129,160],
  mire_knight: [295,140,165,220],
  mire_queen: [310,175,155,242],
  moon_heron: [228,105,95,206],
  firn_wolf: [165,90,90,175], rime_light: [185,165,155,185], icebound: [290,205,170,215],
  thorn_rat: [153,97,128,165], wake_crow: [190,148,174,128], briar_squire: [205,152,134,182],
  gallows_knight: [261,128,166,224], aldren: [335,202,165,258], golden_hare: [215,96,113,216],
  shardling: [235,130,120,193], glass_fox: [165,125,115,176], mirror_echo: [250,155,145,228],
  veil_knight: [282,164,154,215], orren: [315,176,174,248], vesper_moth: [156,124,145,160],
  reef_crab: [250,120,110,210], shoal_ray: [158,135,135,155], tide_lancer: [235,148,98,220],
  reef_warden: [300,165,155,238], vaelora: [325,180,185,240], pearl_nautilus: [265,155,155,200],
  pass_guard: [275,140,105,230], skadiir: [340,170,165,260], aurora_stag: [205,95,85,200],
  slime: [230, 105, 165, 100], boar: [210, 105, 85, 180],
  boar_elite: [235, 125, 100, 195], root_boss: [265, 150, 210, 155], sprout: [155, 75, 120, 110],
  wisp: [125, 145, 130, 155], brute: [230, 110, 150, 160],
  warden: [250, 140, 190, 160], matron: [200, 80, 115, 145], imp: [145, 65, 80, 110],
  hound: [165, 70, 60, 115], golem: [270, 165, 195, 175], warlord: [240, 110, 135, 160], drake: [195, 125, 160, 115],
  harvest_hart: [215, 90, 100, 245], shuttlewidow: [120, 75, 120, 185], kilnback: [310, 190, 160, 230],
  marsh_lantern: [140, 180, 160, 145], bell_keeper: [265, 150, 200, 190],
};
export const refinedEnemyActors: Record<string, ProductionActor> = {};
export const refinedEnemyAssets: ArtAsset[] = [];

for (const design of ENEMY_DESIGNS) {
  const original = design.name === "wolf" ? meta.enemies.dire_wolf : design.name === "spider" ? meta.enemies.gloom_spider : undefined;
  const animations = {} as Record<Pose, ProductionClip>;
  let offset = 0;
  const file = DARKWOOD_ENEMY_ART[design.name] ?? `art/refined-pixel/enemies/${design.name}-v1.png`;
  for (const pose of [...poses, "flash"] as const) {
    const old = original?.animations[pose === "flash" ? "hit" : pose];
    const size = old?.frame ?? [64, 64], anchor = old?.anchor ?? [32, 60];
    const timing = pose === "flash" ? undefined : pacedClip({
      ...old, frame: [...size], anchor: [...anchor], ms: [...(old?.ms ?? (pose === "idle" ? restCadence[design.name] : undefined) ?? defaults[pose])],
      loop: pose === "idle", frames: [], sprite_strip: file,
      ...(pose === "attack" && !old ? { impact_frame: 1, min_ms: [60, 60, 60, 60], hold_frame: 2, crit_hold_ms: 140 } : {}),
    }, pose);
    const ms = timing ? timing.ms.map(t => Math.max(1, t)) : [50];
    const indices = ms.map((_, i) => i), clip = { frames: indices, loop: pose === "idle" };
    refinedEnemyAssets.push({
      id: `enemies/${design.name}${pose === "idle" ? "" : `/${pose}`}`, file, approved: true,
      atlasWidth: ENEMY_ATLAS.width, atlasHeight: ENEMY_ATLAS.height,
      width: size[0]! * 2, height: size[1]! * 2, anchor: { x: anchor[0]! * 2, y: anchor[1]! * 2 },
      facing: "left", pixelsPerUnit: 2,
      attachments: {
        head: { x: anchor[0]! * 2, y: 16 },
        chest: chestSockets[design.name] ?? { x: anchor[0]! * 2, y: size[1]! },
        feet: { x: anchor[0]! * 2, y: anchor[1]! * 2 },
      },
      frames: ms.map((durationMs, i) => ({ x: ((offset + i) % 4) * 144, y: Math.floor((offset + i) / 4) * 128, durationMs })),
      clips: { idle: clip, attack: clip, hit: clip, death: clip },
    });
    if (pose !== "flash") animations[pose] = {
      ...timing!, ms,
      frames: ms.map(t => ({ file, ms: t })), sprite_strip: file,
    };
    offset += ms.length;
  }
  refinedEnemyActors[design.name] = { animations, hit_flash: file };
}
