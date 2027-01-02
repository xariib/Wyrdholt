import type { ItemDef } from "@emberbound/shared-types";

type Kind = "Unique" | "Dungeon" | "Hunt" | "Signature" | "Power" | "Path" | "Crafted";
type Mark = { kind: Kind; name: string; color: string; path: string };

// Original 12-unit insignia. The drop family survives promotion and class
// variants. A signature weapon has its own cut even on a familiar hunt.
const marks: Record<string, Mark> = {};
function mark(kind: Kind, id: string, name: string, color: string, path: string) {
  marks[kind + "/" + id] = { kind, name, color, path };
}

mark("Path", "stand", "The Last Stand", "#85edb4", "M6 0l2 3-2 3-2-3zM0 2l4 4v2h4V6l4-4-1 6-5 4-5-4z");
mark("Crafted", "oathbreaker", "Ancient Forge", "#acdaff", "M6 0l2 3v4l3-1-2 3H7v3H5V9H3L1 6l3 1V3z");
mark("Crafted", "starweaver", "Ancient Forge", "#d9bcff", "M7 0l1 3 4 1-4 1-1 3-1-3-3-1 3-1zM1 4l4 3 3 3-4-1-2 3H0l3-4z");
mark("Crafted", "moonpiercer", "Ancient Forge", "#8bf6ff", "M0 0h5l4 3 3 4v5l-3-5-4-4zM1 10l5-5 1 1-5 6H0z");
mark("Crafted", "hands_of_eternity", "Ancient Forge", "#ffe191", "M0 4l3-2 3 2 3-2 3 2v4l-3 2-3-2-3 2-3-2zM2 5v2l2-1zM10 5 8 6l2 1z");
mark("Crafted", "dawncoil", "Ancient Forge", "#ffc270", "M1 2l4-2 4 2v5L5 9 1 7zM3 3v3l2 1 2-1V3L5 2zM10 4l2 1v5l-4 2-3-1 3-1 2-1z");
mark("Unique", "harvest_hart", "Harvest Hart", "#ffcb68", "M0 1h2v3h1V0h2v5l1 2 1-2V0h2v4h1V1h2v5H9l-2 3v3H5V9L3 6H0z");
mark("Unique", "brass_ram", "Brass Ram", "#ffd28c", "M0 0h4l2 4 2-4h4v6l-2 2-2-2V3L6 7 4 3v3L2 8 0 6zM4 8h4l-2 4z");
mark("Unique", "moon_heron", "Moon Heron", "#8ff9ed", "M0 4h4l2-4h3l3 2H8L7 5l3 3-5 2v2H3v-2L0 8l5-2 1-3z");
mark("Unique", "shuttlewidow", "Shuttlewidow", "#d4bcff", "M4 3l2-2 2 2v1l3-4v3L9 5h3v2H9l3 2v3L8 9l-2 3-2-3-4 3V9l3-2H0V5h3L0 3V0l4 4z");
mark("Unique", "kilnback", "Kilnback", "#ff9267", "M0 9V5l3-4h6l3 4v4H8V6L6 4 4 6v3zM6 7l2 5H4z");
mark("Unique", "marsh_lantern", "Marsh Lantern", "#89ffdf", "M4 0h4v2h3v2H1V2h3zM2 5h2v4h4V5h2v6H2zM6 4l1 3-1 1-1-1z");
mark("Unique", "bell_keeper", "Bell Keeper", "#ffb46f", "M5 0h2v1l3 2v4l2 2H0l2-2V3l3-2zM4 10h4l-1 2H5z");
mark("Unique", "aurora_stag", "Aurora Stag", "#abe8ff", "M0 0l4 3v2L0 3zM12 0 8 3v2l4-2zM6 3l4 5-4 4-4-4zM6 6 5 8l1 2 1-2z");
mark("Unique", "pearl_nautilus", "Pearl Nautilus", "#ffc9ea", "M12 10l-4 2-5-1-3-3V4l3-4h6l3 3v4l-3 2H5L3 7V5l2-2h3v3H6V5H5v2h4V3L7 2H4L2 5v2l3 3z");
mark("Unique", "vesper_moth", "Vesper Moth", "#e7b4ff", "M0 1l5 3 1-3 1 3 5-3v5l-3 1 2 3-4 1-1-3-1 3-4-1 2-3-3-1z");
mark("Unique", "golden_hare", "Golden Hare", "#ffe394", "M1 0h2l3 5 2-5h3L8 6l3 2-4 4H4L1 8l3-2zM7 7v2h2V7z");
mark("Dungeon", "briar_vault", "Briar Vault", "#caef90", "M1 11V4l5-4 5 4v7H8V5L6 3 4 5v6zM6 5l2 3-2 2-2-2z");

mark("Hunt", "hunt_brambleback", "Brambleback", "#f7c373", "M0 1l3 4h6l3-4v5l-2 4H2L0 6zM3 6v2h2V6zM7 6v2h2V6z");
mark("Hunt", "hunt_gloamweaver", "Gloamweaver", "#c5a5ff", "M6 0l6 6-6 6-6-6zM6 2 2 6l4 4 4-4zM6 4l2 2-2 2-2-2z");
mark("Hunt", "hunt_cindermaw", "Cindermaw", "#ff945f", "M0 1h12L9 9 8 4 6 7 4 4 3 9zM3 11l3-3 3 3z");
mark("Hunt", "hunt_rift_ironroot", "Ironroot Sentinel", "#b4e6d8", "M4 0h4v5l4 4v3L7 8v4H5V8l-5 4V9l4-4z");
mark("Hunt", "hunt_rift_glasswing", "Glasswing Wisp", "#b0f3ff", "M0 1l5 3v7L2 8l2-1-3-2zM12 1 7 4v7l3-3-2-1 3-2z");
mark("Hunt", "hunt_mossfang", "Mossfang", "#d0ed8d", "M0 1h6L1 12l1-7zM7 1h5L8 9z");
mark("Hunt", "hunt_barkbreaker", "Barkbreaker", "#ffd793", "M0 3h7l-4 8H1zM8 1h4l-1 9H6l3-5-3 1z");
mark("Hunt", "hunt_ashrunner", "Ashrunner", "#ffb28e", "M1 0h3L2 7H0zM5 1h3L5 10H3zM10 3h2l-3 9H7z");
mark("Hunt", "hunt_rift_cairn", "Cairn Colossus", "#c6d9fc", "M4 0h4v3H4zM3 4h6l1 3H2zM1 8h10l1 3H0z");
mark("Hunt", "hunt_rift_emberveil", "Emberveil Seer", "#ffb2b7", "M0 6l4-4h4l4 4-4 4H4zM2 6l3 2V4zM10 6 7 4v4z");

mark("Signature", "hunt_brambleback", "Brambleback", "#ffe58d", "M0 3l4 2 2-5 2 5 4-2-2 5-4 4-4-4zM6 5 4 7l2 2 2-2z");
mark("Signature", "hunt_gloamweaver", "Gloamweaver", "#dbb9ff", "M1 1h10L8 6l3 5H1l3-5zM4 3l2 2 2-2zM4 9h4L6 7z");
mark("Signature", "hunt_cindermaw", "Cindermaw", "#ffc080", "M1 6l3 1L3 0l5 5 2-2 1 5-3 4H4zM6 6 4 9l2 2 2-2z");
mark("Signature", "hunt_rift_ironroot", "Ironroot Sentinel", "#98ffcf", "M0 2h3v3h2V0h2v5h2V2h3v4L7 8v4H5V8L0 6z");
mark("Signature", "hunt_rift_glasswing", "Glasswing Wisp", "#96eeff", "M0 1l7 3v3L2 6zM12 1l-4 7-6 3 2-3h4V4z");
mark("Signature", "ashen_king", "Ashen King", "#ffba77", "M0 1l4 3 2-4 2 4 4-3-2 7H2zM2 9h8v2H2z");
mark("Signature", "season_hollow_frost", "Rime Sentinel", "#a9efff", "M5 0h2v4l4-2 1 2-4 2 4 2-1 2-4-2v4H5V8l-4 2-1-2 4-2-4-2 1-2 4 2z");
mark("Signature", "season_ember_wake", "Cinder Sentinel", "#ff8e69", "M5 0h2v3H5zM0 1l4 3v3L0 4zM12 1 8 4v3l4-3zM0 6l6 3 6-3-6 6z");
mark("Signature", "trial_warrior", "Vanguard Trial", "#ffa593", "M6 0l2 3-1 4h3v2H7v3H5V9H2V7h3L4 3z");
mark("Signature", "trial_monk", "Ascendant Trial", "#f0d384", "M0 7l3 1-1-5 3 2 1-5 1 5 3-2-1 5 3-1-5 5H5z");
mark("Signature", "trial_mage", "Arcanist Trial", "#dfb0ff", "M0 2l6 2 6-2v7l-6 2-6-2zM2 5v2l3 1V6zM10 5 7 6v2l3-1z");
mark("Signature", "trial_ranger", "Warden Trial", "#baf189", "M0 0l8 3 4 9-5-6-5 6-2-2 5-5z");
mark("Signature", "wisp_fen", "Wisp Fen", "#94fcd7", "M8 0l3 4-3 4-3-4zM4 3 2 8l4 2 4-1-4 3-6-2V7z");
mark("Signature", "cinder_spire", "Cinder Spire", "#ff9d73", "M6 0l2 4-1 3 4-3v7H1V4l4 3-1-3z");
mark("Signature", "frostveil_peaks", "Frostveil Peaks", "#a9d8ff", "M0 10 5 0l3 5 2-2 2 7zM5 4 3 8h4z");
mark("Signature", "sunken_kingdom", "Sunken Kingdom", "#85efef", "M0 0l3 3v3h2V1h2v5h2V3l3-3v6L9 8H7v4H5V8H3L0 6z");
mark("Signature", "hollow_realm", "Hollow Realm", "#d6b8ff", "M0 2l5-2-2 6h3l-5 6zM7 0l5 2-2 9-3-4 2-2z");
mark("Signature", "worldtree", "Worldtree", "#bce877", "M6 0l5 3-1 1 2 3H7v2l3 2H2l3-2V7H0l2-3-1-1z");

// Named Adventure powers use their mechanic identity, never the translated
// item name, rarity or icon. Plain stat-only items keep a bare frame.
const powers: Record<string, [string,string]> = {
  rend: ["#ff907c", "M4 1h3L3 11H0zM9 1h3L8 11H5z"],
  wraps_flow: ["#94eed9", "M0 1h9l3 2-3 2H3L0 3h8V2H0zM0 7h9l3 2-3 2H3L0 9h8V8H0z"],
  kindling: ["#ffbc68", "M5 0h2v5H5zM0 2l4 3v3L0 5zM12 2 8 5v3l4-3zM3 9h6v2H3z"],
  stormcall: ["#9be7ff", "M5 0h6L7 5h4L2 12l3-6H1z"],
  thornbound: ["#d0ec86", "M1 0l4 4v3l2-2V1l3 3-1 4 3 1-7 3-5-4h3z"],
  cinder_guard: ["#ff9b70", "M0 3l6-3 6 3-6 3zM1 5l4 3v4L1 9zM11 5 7 8v4l4-3z"],
  poison_touch: ["#bdeb81", "M6 0l5 7-2 4H3L1 7zM4 6 3 8l3 2v-2z"],
  second_wind: ["#9ce5df", "M0 4h7L6 2l3-2 3 3-2 3H0zM1 7h8l1 3-3 2-1-2H2z"],
  moon_echo: ["#dcb8ff", "M8 0 5 3v4l4 2 3-1-3 4H4L0 8V4l4-4z"],
  venom_thread: ["#b2f689", "M1 0h9l2 3-2 4H4l-1 2h6l-3 3H1L0 8l2-3h7V3H4z"],
  cinder_nova: ["#ffa467", "M6 0l2 4 4-2-2 4 2 4-4-2-2 4-2-4-4 2 2-4-2-4 4 2z"],
  last_light: ["#fff196", "M5 0h2v3H5zM0 2l4 3-1 2-3-3zM12 2v2L9 7 8 5zM2 11l2-4h4l2 4z"],
  dawn_strike: ["#ffcd79", "M6 0l6 6-6-2-6 2zM2 7l4-1 4 1v2L6 8 2 9zM5 9h2v3H5z"],
  ghost_step: ["#b5caff", "M6 0l4 2 1 8-3-2-2 4-2-4-3 2 1-8zM3 4v2h2V4zM7 4v2h2V4z"],
  ember_oath: ["#ff9b7f", "M2 0h8v3l2 3-2 5H2L0 6l2-3zM4 4 2 7l2 2h4l2-2-2-3z"],
  iron_palm: ["#d9ddfa", "M1 3h2v3h1V0h2v5h1V1h2v5h1V3h2v5l-4 4H4L0 8z"],
  palm_shockwave: ["#aedcff", "M0 5h3L5 0l2 8 2-3h3v2h-2l-4 5-1-7-1 2H0z"],
  stillwater_rhythm: ["#84ecde", "M0 4l3-3 3 3 3-3 3 3v3L9 4 6 7 3 4 0 7zM1 8l5 1 5-1-5 4z"],
  coal_spark: ["#ff9a68", "M1 2h3v3H1zM8 0h3v3H8zM2 8l4-4 4 4-4 4z"],
  starfall: ["#efd89a", "M0 0l6 3 4-3-1 4 3 2-4 1-2 5-2-5-4 1 3-4z"],
  iron_vow_riposte: ["#b5e3ff", "M0 4l3-4 2 4-1 3 6-6 2 2-6 6 1 2-5-1z"],
  final_cut: ["#ff9b88", "M12 0 8 7l-4 1-3 4-1-2 3-4zM5 10l5-2-1 3z"],
  viper_sting: ["#def48b", "M0 1h12L8 5l-2 7-2-7zM3 2l3 3 3-3z"],
  gale_arrow: ["#94f0f3", "M0 5h6V1l6 5-6 5V7H0zM0 1h4v2H0zM0 9h4v2H0z"],
};

export function specialMark(item: ItemDef | null | undefined): Mark | undefined {
  if (!item || item.gearSetId) return;
  if (item.ancient) return marks["Crafted/" + item.artworkBase];
  if (item.pathId) return marks["Path/" + item.pathId];
  if (item.uniqueEncounterId) return marks["Unique/" + item.uniqueEncounterId];
  if (item.dungeonId) return marks["Dungeon/" + item.dungeonId];
  if (item.signature) return marks["Signature/" + item.signature.source];
  if (item.huntId) return marks["Hunt/" + item.huntId];
  const power = item.effect?.mechanics[0]?.id;
  const cut = power && powers[power];
  if (cut && item.effect) return { kind:"Power", name:item.effect.name, color:cut[0], path:cut[1] };
}
