import type { WorldEvent } from "@emberbound/game-core";
import type { RefinedEnemy } from "./refinedEnemies";
import type { ArtAsset, ArtId } from "./types";

type Theme = WorldEvent["id"];
const emblems = {
  bloodMoon: "blood_sickle", greatHunt: "hart_skull", winterArrival: "rime_crown",
  fallingStars: "comet_spindle", festival: "ember_lantern", awakening: "apple_blossom",
} as const satisfies Record<Theme, string>;

/** Centre of each crest, measured from the foot pivot in the enemy's 2× grid.
 * The short shaft enters the back 23 px left and 28 px below this point.
 * Leave the front of the silhouette free for melee, projectiles and tells. */
export const crestSockets = {
  slag_beetle: [36,-84],
  coal_hound: [38,-82],
  rivet_guard: [32,-90],
  anvil_warden: [36,-90],
  iron_colossus: [36,-112],
  brass_ram: [36,-90],
  reed_toad: [36,-84],
  veil_moth: [30,-102],
  fen_lancer: [34,-90],
  mire_knight: [36,-90],
  mire_queen: [38,-90],
  moon_heron: [36,-86],
  thorn_rat: [34,-68], wake_crow: [23,-87], briar_squire: [30,-72],
  gallows_knight: [33,-109], aldren: [44,-116], golden_hare: [31,-68],
  shardling: [25,-69], glass_fox: [29,-62], mirror_echo: [32,-80],
  veil_knight: [22,-105], orren: [44,-97], vesper_moth: [24,-94],
  reef_crab: [27,-80], shoal_ray: [24,-86], tide_lancer: [28,-77],
  reef_warden: [40,-99], vaelora: [44,-88], pearl_nautilus: [40,-91],
  firn_wolf: [25,-69], rime_light: [25,-97], icebound: [28,-81],
  pass_guard: [38,-104], skadiir: [41,-119], aurora_stag: [22,-74],
  slime: [23,-53], boar: [28,-78], wolf: [24,-71],
  boar_elite: [41,-89], root_boss: [44,-101], sprout: [24,-64],
  spider: [21,-66], wisp: [32,-86], brute: [35,-94],
  warden: [39,-111], matron: [44,-69], imp: [34,-80],
  hound: [30,-75], golem: [42,-101], warlord: [43,-98],
  drake: [20,-99], harvest_hart: [28,-65], shuttlewidow: [31,-68],
  kilnback: [34,-65], marsh_lantern: [30,-69], bell_keeper: [26,-80],
} as const satisfies Record<RefinedEnemy, readonly [number, number]>;

export const trophyId = (theme: Theme): ArtId => `vfx/events/${emblems[theme]}`;

export const worldTrophies = (Object.keys(emblems) as Theme[]).map<ArtAsset>(theme => {
  const width = 48, height = 48, anchor = { x: 27, y: 16 };
  const frames = Array.from({ length: 8 }, (_, i) => ({ x: i * width, y: 0, durationMs: 135 }));
  const clip = { frames: frames.map((_, i) => i), loop: true };
  return {
    id: trophyId(theme), file: `art/events/trophies/${emblems[theme]}.png`, approved: true,
    width, height, atlasWidth: width * frames.length, atlasHeight: height,
    anchor, attachments: { chest: anchor, head: anchor, feet: anchor }, facing: "left", pixelsPerUnit: 2,
    frames, clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
