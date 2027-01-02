import type { WorldEvent, MonsterVariant } from "@emberbound/game-core";
import type { Graphics } from "pixi.js";
import type { ChamberId } from "./chambers";

export type EnemyMaterial = MonsterVariant | ChamberId | WorldEvent["id"];

// Eight material steps follow the original bevels and shadows. Warm eye,
// horn and crystal accents get a second pigment instead of a uniform tint.
const pigments = {
  bloodMoon: [0x1c1323, 0x3c1429, 0x6e2737, 0x943444, 0xc8484d, 0xe76655, 0xfba470, 0xffe5aa],
  greatHunt: [0x111b22, 0x243731, 0x48553d, 0x797241, 0xb57845, 0xd99d58, 0xf0cc7f, 0xfff0cd],
  winterArrival: [0x172635, 0x1d435a, 0x316585, 0x568fa9, 0x76bdd3, 0xa5e8ed, 0xd6f4f4, 0xf6ffff],
  fallingStars: [0x171630, 0x27264b, 0x4a4178, 0x635da9, 0x9482d7, 0xcda1fb, 0xf7cdf6, 0xfef2ff],
  festival: [0x1a1b29, 0x383032, 0x754134, 0xa85333, 0xdc7d39, 0xffaa48, 0xfde67d, 0xfff7ce],
  awakening: [0x142433, 0x1c413d, 0x26614b, 0x3f885e, 0x70b573, 0xa7d77f, 0xe5e894, 0xfbfabb],
  secret_path:  [0x23233e, 0x383e66, 0x5c5b88, 0x8176ac, 0xa595d9, 0xcbbded, 0xf2e5fc, 0xffffff],
  secret_stand: [0x142232, 0x243b53, 0x2a5a72, 0x518493, 0xb88555, 0xffb348, 0xffd883, 0xffedbf],
  secret_forge: [0x1d192c, 0x3c2a43, 0x42355e, 0xa94445, 0xe26937, 0xff973e, 0xffc859, 0xffeda2],
  secret_vault: [0x2a1322, 0x531635, 0x88223f, 0xb8334d, 0xe94355, 0xff7181, 0xffb0b0, 0xffede8],
  ancient:   [0x142329, 0x1d3f37, 0x2d594d, 0x417456, 0x65a969, 0x9eca69, 0xe7ee9c, 0xffffce],
  corrupted: [0x200f27, 0x3a1836, 0x672042, 0x9b2844, 0xd33942, 0xf6634a, 0xffaa76, 0xffdf96],
  ethereal:  [0x202449, 0x304276, 0x246e90, 0x2ba6b7, 0x59d5cc, 0x89e9de, 0xbcfcf5, 0xf0ffff],
  gilded:    [0x251824, 0x64402e, 0x9e5e30, 0xd7802c, 0xfbac32, 0xffdf62, 0xffea8a, 0xfffddc],
  albino:    [0x34263f, 0x736886, 0x9c92b4, 0xd1c4cf, 0xede0de, 0xf4eae7, 0xfff3e7, 0xfffff8],
} as const;
const accents = {
  bloodMoon: [0x450e1d, 0xa21a3a, 0xff5145, 0xffd17d],
  greatHunt: [0x713516, 0xdd752e, 0xf8b834, 0xfff5a9],
  winterArrival: [0x225697, 0x4e99c7, 0x73edff, 0xfcffff],
  fallingStars: [0x5d478a, 0xac6cc6, 0xf895df, 0xfff785],
  festival: [0x770d25, 0xc22339, 0xff4e41, 0xffd338],
  awakening: [0x7b284c, 0xb85159, 0xf5888d, 0xfdddc6],
  secret_path:  [0x358598, 0x60cece, 0x9ffbe9, 0xe5ffef],
  secret_stand: [0x781f32, 0xee5035, 0xff7b38, 0xffdf8f],
  secret_forge: [0xf87534, 0xffac38, 0xffec6c, 0xffffce],
  secret_vault: [0x734987, 0xb390d3, 0xff92ac, 0xffecf6],
  ancient:   [0x905126, 0xd58e3e, 0xffcc5c, 0xffed9c],
  corrupted: [0x832747, 0xda3f69, 0xff8a59, 0xffde9c],
  ethereal:  [0x525593, 0x918ee9, 0xd5bfff, 0xfde9ff],
  gilded:    [0x534135, 0x408783, 0x7ed2ae, 0xfffcab],
  albino:    [0x902451, 0xcc3660, 0xf16482, 0xffb5c5],
} as const;

/** Remap one prepared pose in place. Do not touch alpha, transparent texels or hit flashes. */
export function variantPose(variant: EnemyMaterial, image: ImageData, origin: number, width: number, height: number) {
  const ramp = pigments[variant], accent = accents[variant], data = image.data;
  for (let y = 0; y < height; y++) {
    let i = origin + y * image.width * 4;
    for (const end = i + width * 4; i < end; i += 4) {
      if (!data[i + 3]) continue;
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
      const value = (r * 3 + g * 4 + b) >> 3;
      if (value < 30) continue; // keep the original ink line
      const vivid = (variant === "secret_path" && r > 165 && r > b + 5) || (r > 223 && g < 143 && r > b + 95) || (b > 179 && g > 153 && b > r + 77);
      const color = vivid ? accent[value >> 6]! : ramp[value >> 5]!;
      // Leave some of the source's hue and value at every step.
      data[i] = ((color >> 16) * 7 + r) >> 3;
      data[i + 1] = (((color >> 8) & 255) * 7 + g) >> 3;
      data[i + 2] = ((color & 255) * 7 + b) >> 3;
    }
  }
}

const marks = {
  bloodMoon: [".xxx.","xxx..","xx...","xxx..",".xxx.","...oo"],
  greatHunt: ["x...x","xo.ox","xx.xx",".xxx.","..x..","..o.."],
  winterArrival: ["..x..","x.x.x",".xox.","x.x.x","..x..","....."],
  fallingStars: ["..o..","..x..","xxoxx",".xxx.","x...x","....."],
  festival: [".xxx.","xooox","xooox","xooox",".xxx.","..o.."],
  awakening: ["..o..","oo.oo",".oxo.","..x.x",".xxx.","..x.."],
  secret_path:  ["x...x", ".xxx.", "xooox", ".xxx.", "x.x.x", "x...x"],
  secret_stand: [".xxx.", "x.o.x", ".xxx.", "..x..", "..xx.", "..x.."],
  secret_forge: ["..x..", "..xx.", "x.xxx", "xx.ox", "x.oox", ".xxx."],
  secret_vault: ["..x..", ".x.x.", "x.o.x", "xo..x", ".x.x.", "..x.."],
  ancient:   ["..x..", ".x.x.", "x.o.x", "x.o.x", "x...x", "xxxxx"],
  corrupted: [".....", ".xxx.", "x.o.x", "x.o.x", ".xxx.", "....."],
  ethereal:  ["...x.", "..xx.", "x.x.x", "xx.ox", "x.oxx", ".xxx."],
  gilded:    ["..o..", "x.x.x", "xxxxx", ".xox.", ".xxx.", "....."],
  albino:    ["x...x", "xx.xx", "xxxxx", "xo.ox", ".xxx.", "..x.."],
};

/** A second, shape-based cue at native scale. Drawn with the existing HP trim. */
export function variantTrim(g: Graphics, id: EnemyMaterial, x: number, y: number) {
  const glyph = marks[id];
  g.rect(x - 1, y - 1, 7, 8).fill(0x171527);
  for (let j = 0; j < glyph.length; j++) for (let i = 0; i < 5; i++) {
    const p = glyph[j]![i];
    if (p !== ".") g.rect(x + i, y + j, 1, 1).fill(p === "x" ? pigments[id][5] : accents[id][2]);
  }
}

/** Chamber lights also tint the guardian's windup, flanking motes and fragments. */
export function guardianLight(id?: EnemyMaterial): number | undefined {
  return id?.startsWith("secret_") ? accents[id][2] : undefined;
}
