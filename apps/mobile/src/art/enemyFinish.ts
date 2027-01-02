import { variantPose, type EnemyMaterial } from "./monsterVariants";
import { ENEMY_ATLAS, ENEMY_DESIGNS, type RefinedEnemy } from "./refinedEnemies";
import type { ArtAsset } from "./types";

// The procedural sources use solid inks on a 64-unit rig. Carve the lit lip,
// main face and recessed edge of each named material on its 128-texel grid.
// Leave the authored outlines, seams and tiny accent colours alone.
type Ramps = Record<number, readonly [lip: number, face: number, recess: number]>;
const ironwood: Ramps = {
  0x3e344a: [0x88748b, 0x50445c, 0x282134],
  0x856879: [0xe3b995, 0x996c70, 0x603e59],
  0xb86838: [0xffd485, 0xc07b43, 0x813b30],
  0xffac49: [0xffefb8, 0xf6af56, 0xc6713d],
  0xe6c398: [0xffefd4, 0xe0c19e, 0x986955],
  0x932039: [0xe25947, 0x9e2939, 0x581832],
  0x643333: [0xac6646, 0x743c36, 0x422335],
  0x2d675f: [0x86c6a9, 0x39756a, 0x273c48],
};
const mirrorGlass: Ramps = {
  0x344163: [0x798fb7, 0x424e76, 0x262b4e],
  0x676795: [0xbdb9df, 0x7377a2, 0x464475],
  0xb2bde3: [0xfff5df, 0xc3cae0, 0x807eb8],
  0x79ebe7: [0xeefff4, 0x80e2e6, 0x378bad],
  0x46204a: [0x914074, 0x552557, 0x2f1e41],
  0x8851c3: [0xd591ff, 0x9056bd, 0x582e83],
  0xda99ff: [0xffedff, 0xd895ec, 0x955abc],
  0xa63856: [0xed776c, 0xb74355, 0x70274d],
  0xe79b54: [0xffdf8f, 0xf39e53, 0xb44d44],
  0xffda82: [0xfff0cc, 0xfbd380, 0xce824e],
};
const reef: Ramps = {
  0x854044: [0xf89a5f, 0xa25948, 0x632f47],
  0xe79650: [0xffdfa4, 0xec9e51, 0x9b4e47],
  0x34537a: [0x6799b3, 0x3c5a85, 0x25284e],
  0x286882: [0x53bfb8, 0x28738b, 0x273e65],
  0x19979a: [0x7de3ca, 0x2fa79e, 0x21637e],
  0x672c54: [0xc55571, 0x7a3259, 0x422643],
  0xc03c50: [0xff8960, 0xcf4451, 0x872d50],
  0xff7255: [0xffc18c, 0xf57856, 0xbe3e4e],
  0xffb697: [0xffecd0, 0xffb197, 0xdf766a],
  0x8054ba: [0xd797dc, 0x8760b3, 0x503b86],
};
const rime: Ramps = {
  0x263552: [0x57709a, 0x2c3c60, 0x1c2442],
  0x465882: [0x899fca, 0x4c5f8b, 0x31395e],
  0x789bc1: [0xc2e3e3, 0x83aacc, 0x465b91],
  0xb7d9ec: [0xf4ffec, 0xbcdbee, 0x6a9ec5],
  0x318eb8: [0x7dede4, 0x328bad, 0x255984],
  0x41949c: [0x9bead2, 0x4c9fa7, 0x29627b],
  0xb189ed: [0xf3ddfc, 0xb692e1, 0x7063be],
  0x246079: [0x479c9c, 0x2b6982, 0x263e65],
  // Skadiir's plate, inlaid gold and heavy plum tabard.
  0x26335a: [0x495d8d, 0x2f426d, 0x20203a],
  0x452653: [0x9b4570, 0x572c5b, 0x332045],
  0xc28046: [0xf9cb72, 0xd7904f, 0x7d463a],
  0x216d8e: [0x4ab4d6, 0x257a9c, 0x234067],
};

// The original illustrated creatures already have narrow bevels. Group the
// existing colour islands by material instead of adding another bevel to them.
type Inks = Record<number, number>;
const amber: Inks = {
  0x37242a: 0x30222e, 0x573339: 0x57303b, 0x794342: 0x834340,
  0xa45b4e: 0xb15b44, 0xc47a59: 0xdb8556, 0xe39c75: 0xf3b478, 0xf3c49e: 0xffde9d,
};
const resin: Inks = {
  0x4c3730: 0x382834, 0x6e4d38: 0x634133, 0x956945: 0x956336,
  0xb58a52: 0xce954a, 0xd6ac65: 0xf4c26c, 0xf1d38c: 0xffe6aa,
  0x394d42: 0x29433d, 0x546547: 0x456148, 0x758253: 0x819947, 0x9a9e69: 0xb9c36a,
};
const char: Inks = {
  0x353039: 0x242439, 0x393143: 0x303047, 0x51484b: 0x54475a, 0x74576e: 0x895e70,
  0x803c49: 0x972e3a, 0xbd5354: 0xe64635, 0xe87a49: 0xff8e32, 0xf5aa51: 0xffda7c,
  0xe39c75: 0xffb567, 0xf3c49e: 0xffe69d,
};
const silk: Inks = {
  0x393143: 0x302944, 0x514257: 0x52415f, 0x74576e: 0x885578, 0xa57994: 0xc58198,
  0x605075: 0x5b4984, 0x88749a: 0x9084bb, 0xb2a1be: 0xc4b9e2,
  0x53797a: 0x3d7680, 0x78a4a0: 0x64bab0, 0xa5ccbd: 0xacedd0, 0xd3e7d0: 0xf5ffda,
};
const illustrated: Partial<Record<RefinedEnemy, Inks>> = {
  slime: { ...resin, 0x758253: 0x5e904e, 0x9a9e69: 0x99b75a, 0xc1bd84: 0xdbe887, 0xffefd4: 0xfff8d4 },
  boar: amber, boar_elite: { ...amber, ...resin }, sprout: resin, root_boss: resin,
  wolf: { 0x514257: 0x3d3856, 0x71676a: 0x706b80, 0x74576e: 0x725877, 0xa57994: 0xb28e9d, 0xf3c49e: 0xffdda6, 0xe0d5bd: 0xffefd4 },
  spider: { 0x938481: 0x9a797c, 0x696060: 0x55516a, 0x3c3c45: 0x34304a, 0xbdb1a2: 0xe5cfaa, 0x9f7b93: 0xbd7897 },
  wisp: silk, brute: { ...silk, ...resin }, matron: silk, warden: resin,
  imp: { ...amber, ...char }, hound: char, golem: char, warlord: char, drake: { ...amber, ...char },
  harvest_hart: { ...amber, ...resin }, kilnback: char, bell_keeper: { ...resin, ...char },
  marsh_lantern: { ...silk, ...resin },
  shuttlewidow: { 0x39435b: 0x263752, 0x7787a7: 0x6b99b6, 0xaebccd: 0xd4e7e5, 0x53797a: 0x378480, 0xa5ccbd: 0x9bf9ca, 0xe0d5bd: 0xffe1a1 },
};
const fen: Inks = {
  0x242d30: 0x1c2a38, 0x455451: 0x385459, 0x545d4e: 0x527264, 0x6f7b63: 0x80966e,
  0x757566: 0x768d6b, 0x8d937b: 0xabc181, 0xa29978: 0xd8b972, 0xb4e4cc: 0xc1ffdb, 0x394d42: 0x356154,
};
const furnace: Inks = {
  0x48484e: 0x50435b, 0x363342: 0x302c45, 0x635769: 0x81586b, 0x87634e: 0xaa7547,
  0x905a51: 0xa95547, 0xab7560: 0xdb8054, 0x393143: 0x251e33, 0x956945: 0xbb7843,
};

const schools: Partial<Record<string, Ramps>> = { worldtree: ironwood, hollow: mirrorGlass, sunken: reef, frostveil: rime };

function write(data: Uint8ClampedArray, i: number, color: number) {
  data[i] = color >> 16;
  data[i + 1] = (color >> 8) & 255;
  data[i + 2] = color & 255;
}
function rgb(p: Uint8ClampedArray, i: number) {
  return (p[i]! << 16) | (p[i + 1]! << 8) | p[i + 2]!;
}

// These pivots are in the same rig space as draw-worldtree, draw-hollow,
// draw-sunken and draw-frostveil. Highlights travel with their parent joint.
const marchX = [0,0,1,1,2,-4,-2,-1,3,2,2,1,0,0];
const marchY = [0,-1,-2,-1,-1,2,1,0,-1,1,0,0,0,0];
const tideX = [0,0,1,1,4,-5,-3,-1,4,2,1,2,1,0];
const tideY = [0,-1,-2,-1,-3,2,1,0,-1,1,0,2,3,4];
const frostX = [0,0,0,0,4,-7,-4,1,4,2,4,5,4,4];
const frostY = [0,-1,-2,-1,3,1,3,1,2,1,4,9,13,16];

function detail(name: RefinedEnemy, key: number, data: Uint8ClampedArray, stride: number, origin: number) {
  const fall = Math.max(0, key - 9);
  const glassWindup = key === 4 && ["glass_fox", "mirror_echo", "shardling", "veil_knight", "orren", "vesper_moth"].includes(name);
  const x = 32 + (glassWindup ? 3 : marchX[key]!);
  const dy = glassWindup ? -2 : marchY[key]!;
  // Set a local origin at rig scale. Each pen stroke steps in native texels.
  let u = 0, v = 0;
  function pivot(a: number, b: number) { u = Math.round(a * 2); v = Math.round(b * 2); }
  function dot(a: number, b: number, c: number, width = 1, height = 1) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const px = u + a + i, py = v + b + j;
      if (px < 0 || px >= 128 || py < 0 || py >= 128) continue;
      const at = origin + (py * stride + px) * 4;
      if (data[at + 3] === 255) write(data, at, c);
    }
  }
  const ivory = 0xfff0ce, ink = 0x171421, gold = 0xffc767, brass = 0xb2733c, mint = 0x94ffda;
  // A cut stone has a dark lower facet, a stepped shoulder and a single catchlight.
  function stone(a: number, b: number, c: number, shade: number) {
    dot(a - 2, b, shade, 5, 2); dot(a - 1, b + 2, shade, 3); dot(a, b + 3, shade);
    dot(a - 2, b - 1, c, 4, 2); dot(a - 1, b - 2, c, 2);
    dot(a - 1, b - 2, ivory, 1, 2); dot(a - 2, b - 1, ivory);
  }
  function eye(a: number, b: number, c: number) {
    if (fall > 1) return;
    dot(a - 1, b - 2, ink, 6, 4);
    dot(a, b - 1, c, 4, 2); dot(a + 3, b - 2, c, 2);
    dot(a, b - 1, ivory, 2); dot(a + 1, b, ivory);
  }
  switch (name) {
    case "thorn_rat": case "golden_hare": {
      const hare = name === "golden_hare";
      const y = 44 + dy + fall * (hare ? 1.5 : 2);
      pivot(x - 9, y - (key === 4 ? 6 : key === 5 ? 0 : 3));
      eye(-8, 0, hare ? mint : 0xff5029);
      dot(-10,-5,ivory,6); dot(-5,-4,ivory,3);
      dot(-11,4,0x502535,5); dot(-12,3,ink,2,2);
      dot(-11,5,ivory,3,3); dot(-7,6,ivory,2,2);
      pivot(x + 6, y - 1);
      for (let i = 0; i < 3; i++) {
        dot(-6 + i * 4, -5 + i, hare ? ivory : 0xceb08f, 4);
        dot(-7 + i * 4, -4 + i, hare ? 0xe9a552 : 0x61445c, 3, 2);
      }
      break;
    }
    case "wake_crow": {
      pivot(x,35 + dy + Math.round(fall * 3.5));
      eye(-13,-16,0xff653b);
      dot(-21,-14,0x91452d,4); dot(-24,-13,brass,4);
      dot(-6,-23,0x806479,5); dot(-4,-22,0x52455e,5,3);
      dot(-9,-12,0x212037,9,3); dot(-8,-11,0x584d68,7);
      // Indigo primaries hinge with the authored wing tips.
      const lift = [-8,-13,-18,-12,-23,7,3,-4,-4,-7,0,3,2,1][key]!;
      for (const d of [-1,1]) for (let j = 0; j < 4; j++) {
        const tip = 2 * ((key === 5 ? 15 : 11) + 5 - j);
        const height = 2 * (lift + j * 5 - fall * 3);
        for (let a = 11; a < tip - 1; a++) {
          const b = Math.round(6 + (a - 8) * (height - 6) / (tip - 8));
          dot(a * d, b, j % 2 ? 0x403750 : 0x31304a, 1, 3);
          if (a > tip - 9) dot(a * d,b,0x73698d);
        }
      }
      for (const d of [-1,1]) for (let j = 0; j < 3; j++) {
        const a = d * (9 + 3 * j), b = -3 - j * 2;
        dot(a,b,0x9ca5c5,3); dot(a - d,b + 1,0x53608c,3,2);
        dot(a - d * 2,b + 3,0x36324a,3,2);
      }
      stone(0,6,gold,0x9a2c31);
      break;
    }
    case "briar_squire": case "gallows_knight": case "aldren": {
      const king = name === "aldren", knight = name === "gallows_knight";
      const y = (king ? 28 : knight ? 33 : 39) + dy + Math.round(fall * (king ? 4.5 : knight ? 4 : 3));
      const radius = king ? 12 : knight ? 9 : 6;
      pivot(x - 1, y - (king ? 10 : 8));
      const left = king ? -10 : -6;
      eye(left, 1, 0xff7235);
      dot(left - 1,-4,ivory,5); dot(left + 4,-3,ivory,3);
      dot(4,-2,0x6d4545,2,5); dot(2,3,0x6d4545,3);
      dot(7,-3,brass,2,6); dot(7,-2,gold,2);
      if (king || knight) stone(0,-9,0xff854e,0x87333d);
      pivot(x,y);
      for(const d of [-1,1]) {
        const shoulder = d * radius * 2;
        dot(shoulder - 4,-4,king ? gold : 0xddbb94,7); dot(shoulder - 2,-3,brass,5);
        dot(shoulder - 2,0,ink,4,3); dot(shoulder - 1,0,gold,2);
        for(let j = 0; j < 3; j++) {
          const a = d * (radius * 2 - 7 - j * 2);
          dot(a,6 + 6 * j,ink,3,2); dot(a,6 + 6 * j,ivory,2);
        }
      }
      stone(0,6,name === "briar_squire" ? mint : gold,king ? 0xb53235 : 0x6f3a43);
      break;
    }
    case "glass_fox": {
      const y = 45 + dy + 2 * fall;
      pivot(x - 6, y - (key === 5 ? 1 : 6));
      eye(-8,0,mint); dot(-14,4,ivory,7); dot(-11,5,ivory,6);
      dot(1,-5,0xa63856,2,5); dot(3,-7,0xa63856,2,4);
      pivot(x,y); stone(6,0,mint,0x344163);
      break;
    }
    case "mirror_echo": case "shardling": {
      const ghost = name === "mirror_echo";
      pivot(x, (ghost ? 34 : 42) + dy + fall * (ghost ? 3 : 2));
      if (ghost) {
        dot(1,-25,0x9f83b8,2,5); dot(3,-21,0x9f83b8,3,2); dot(5,-20,0x9f83b8,2,4);
        dot(-4,-8,0x3c2144,2,3); dot(-7,-3,0x8074ab,8);
        if (!fall) { dot(-9,-12,0xff7595,2,2); dot(1,-12,0xff7595,2,2); }
      } else {
        for(const d of [-1,1]) {
          dot(9 * d,-15,0x306299,2,4); dot(9 * d,-18,0xeaffff,2);
        }
      }
      stone(-2,6,ghost ? 0xfcabe5 : mint,ghost ? 0x8b509f : 0x286285);
      break;
    }
    case "veil_knight": case "orren": {
      const king = name === "orren";
      pivot(x, (king ? 32 : 36) + dy + fall * 3);
      const trim = king ? gold : 0xadc9ef;
      for(const d of [-1,1]) {
        dot(-4 + d * 6,-22, trim,4); dot(-4 + d * 5,-21, brass,3);
        dot(-4 + d * 6,-14,trim,2,3); dot(-4 + d * 5,-11,trim,2);
        dot(d * 15,-3,trim,4); dot(d * 15,-2,0x5c507d,4,2);
      }
      dot(-4,-24,trim,1,5);
      stone(-4,-31,king ? 0xff815b : mint,0x5a4286);
      stone(0,6,king ? gold : mint,king ? 0xb64949 : 0x4f62a6);
      if (!king) stone(16,10,0xf2abff,0x743c9d);
      break;
    }
    case "vesper_moth": {
      const span = fall ? 23 : key === 5 ? 13 : key === 4 ? 24 : 21 + dy * 2;
      pivot(x,37 + dy + Math.round(fall * 2.5));
      for (const d of [-1,1]) {
        stone(Math.round(d * span * .62) * 2,-10,mint,0x382554);
        for(let j=0;j<4;j++) {
          const a = d * (16 + 3 * j);
          dot(a,4 + j * 2,0xa0437b,2,5); dot(a,4 + j * 2,0xffc57b,2);
        }
      }
      break;
    }
    case "reef_crab": case "shoal_ray": case "pearl_nautilus": case "tide_lancer": case "reef_warden": case "vaelora": {
      const tx = 32 + tideX[key]!, wave = tideY[key]!;
      if (name === "reef_crab") {
        pivot(32 + Math.round((tx - 32) * .59), 43 + (fall ? Math.round(fall * 1.5) : wave));
        for (const d of [-1,1]) {
          dot(-2 + d * 6,2,ink,2,4);
          dot(d * 7,-9,0x9e2642,3,3); dot(d * 7,-10,ivory,3);
        }
        dot(-4,9,0xffba70,6); dot(-2,10,0xcf4860,3);
      } else if (name === "shoal_ray") {
        pivot(32 + Math.round((tx - 32) * .61),34 + (fall ? fall * 2 : wave));
        for(let i=0;i<5;i++) dot(i * 3 - 6,1 + i % 2,0x193d58,1,5);
        dot(-15,0,ink,2,3);
      } else if (name === "pearl_nautilus") {
        pivot(tx + 5,35 + (fall ? fall * 2 : wave));
        for(let i=0;i<12;i++) {
          const a = Math.round(Math.cos(i * Math.PI / 6) * 26);
          const b = Math.round(Math.sin(i * Math.PI / 6) * 26);
          dot(a,b,0xc35759,4,3); dot(a,b,ivory,3); dot(a,b+1,0xffdca2,2);
        }
        dot(-7,-7,ivory,6,2); dot(-8,-5,ivory,3,3); dot(3,5,0x585098,5,2);
      } else {
        const queen = name === "vaelora", diver = name === "reef_warden";
        const scale = queen ? 1 : diver ? .72 : .65;
        const y = (queen ? 28 : diver ? 33 : 36) + (fall ? fall * (queen ? 5 : 3) : wave);
        pivot(32 + Math.round((tx - 32) * scale), y - 8);
        if (diver) {
          for(const d of [-1,1]) {
            dot(d * 12,-12,brass,4,3); dot(d * 12,-12,ivory,2);
            dot(d * 12,9,brass,4,3); dot(d * 12,9,gold,2);
          }
          dot(-6,-19,ivory,9); dot(-4,-18,0xffbd66,7);
        } else {
          if (!fall) eye(queen ? -15 : -10, 1, gold);
          dot(-2,4,0x643557,5); dot(-4,5,0xbd6b7c,5);
          if (queen) stone(-8,-8,mint,0x156578);
        }
      }
      break;
    }
    case "icebound": case "pass_guard": case "firn_wolf": case "aurora_stag": case "rime_light": {
      const rush = frostX[key]!, dip = frostY[key]!;
      if (name === "rime_light") {
        pivot(32 + rush, Math.min(37,29 + dip + fall * 2));
        if (fall < 3) {
          dot(-6,-9,mint,1,14); dot(-12,-2,mint,14); dot(-7,-3,ivory,3,3);
          dot(3,-4,0x274884,2,11); dot(5,-2,0x274884,2,7);
        }
      } else if (name === "aurora_stag" || name === "firn_wolf") {
        const stag = name === "aurora_stag";
        const y = Math.min(50,(stag ? 36 : 43) + dip + fall * 2);
        const h = Math.min(50,Math.max(stag ? 22 : 14,y - (stag ? 15 : 5) + (key === 5 ? 10 : 0) + fall * 4));
        pivot(Math.max(12,17 + rush + (fall ? 2 : 0)),h);
        eye(-8,0,stag ? mint : gold);
        dot(-14,6,0x243450,10,2); dot(-5,5,0x243450,3);
        dot(-10,8,ivory,2,2); dot(-6,8,ivory,2);
        for(let j=0;j<3;j++) {
          dot(1+j*2,-4+j*3,0x435479,4,2);
          dot(j*2,-5+j*3,0xd4e7e5,4);
        }
      } else {
        const guard = name === "pass_guard", y = Math.min(45,(guard ? 35 : 39) + dip + fall * 2);
        pivot(30 + rush, y - (guard ? 13 : 10));
        dot(-8,-7,0xeaf0ff,8); dot(0,-6,0x9fbdec,6);
        for (let j = 0; j < 3; j++) {
          dot(-7 + j*4,5,0x131833,2,6); dot(-5 + j*4,5,0x6288a6,1,4);
        }
        if (fall < 3) dot(-10,1,0xe5ffef,5,1);
        pivot(34 + rush,y);
        stone(-6,0,mint,0x4272a0);
        const span = guard ? 20 : 28;
        for (const d of [-1,1]) {
          dot(d * span - 3,-7,0x101a3c,6,4); dot(d * span - 2,-7,0xdcae61,4,3);
          dot(d * span - 2,-7,ivory,2);
        }
      }
      break;
    }
  }
}

/** One pass over a native atlas, or the same first frame in the field guide. */
export function finishEnemyPixels(asset: ArtAsset, image: ImageData, variant?: EnemyMaterial) {
  const parts = asset.id.split("/");
  const design = ENEMY_DESIGNS.find(d => d.name === parts[1] || d.name === parts[2]);
  if (!design) return;
  const ramps = schools[design.zone];
  // Both of the Matron’s small attendants use silk pigments. The full-size
  // Darkwood spider has a separate illustrated palette.
  const dyes = asset.id.startsWith("enemies/brood/") ? silk
    : asset.id.startsWith("enemies/wisp_fen/") ? fen
    : asset.id.startsWith("enemies/cinder_spire/") ? furnace : illustrated[design.name];
  const { data, width } = image;
  const stride = width * 4;
  const full = width === ENEMY_ATLAS.width;
  // The white flash at cell 14 and padding at 15 are kept byte-identical.
  const source = ramps ? data.slice() : data;
  for (let k = 0; k < (full ? 14 : 1); k++) {
    const origin = ((k % 4) * ENEMY_ATLAS.cellWidth + Math.floor(k / 4) * ENEMY_ATLAS.cellHeight * width) * 4;
    for (let y = 0; y < (full ? ENEMY_ATLAS.cellHeight : image.height); y++) {
      let i = origin + y * stride;
      const end = i + (full ? ENEMY_ATLAS.cellWidth : width) * 4;
      for (; i < end; i += 4) {
        if (!source[i + 3]) continue;
        const pigment = rgb(source,i);
        const ramp = ramps?.[pigment];
        if (ramp) {
          // A single worn edge per face. Keep thin lines readable without a bright outline.
          const top = rgb(source,i - stride) !== pigment;
          const left = rgb(source,i - 4) !== pigment;
          const bottom = rgb(source,i + stride) !== pigment;
          const right = rgb(source,i + 4) !== pigment;
          const lit = top && !right && (!bottom || left) || left && !bottom && rgb(source,i + 8) === pigment;
          write(data,i,ramp[lit ? 0 : bottom && !left || right && !top ? 2 : 1]);
        } else if (dyes?.[pigment]) write(data,i,dyes[pigment]!);
      }
    }
    if (ramps) detail(design.name,k,data,width,origin);
    if (variant) variantPose(variant, image, origin, full ? ENEMY_ATLAS.cellWidth : width, full ? ENEMY_ATLAS.cellHeight : image.height);
  }
}

export function finishEnemy(art: ArtAsset, image: HTMLImageElement | HTMLCanvasElement, variant?: EnemyMaterial) {
  if (!art.file.startsWith("art/refined-pixel/enemies/")) return image;
  const canvas = image instanceof HTMLCanvasElement ? image : document.createElement("canvas");
  if (canvas !== image) { canvas.width = art.atlasWidth; canvas.height = art.atlasHeight; }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return image;
  if (canvas !== image) ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  finishEnemyPixels(art, pixels, variant);
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
