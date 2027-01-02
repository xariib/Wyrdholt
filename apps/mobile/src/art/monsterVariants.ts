import type { MonsterVariant } from "@emberbound/game-core";
import type { Graphics } from "pixi.js";

// Eight material steps follow the original bevels and shadows. Warm eye,
// horn and crystal accents get a second pigment instead of a uniform tint.
const pigments = {
  ancient:   [0x142329, 0x1d3f37, 0x2d594d, 0x417456, 0x65a969, 0x9eca69, 0xe7ee9c, 0xffffce],
  corrupted: [0x200f27, 0x3a1836, 0x672042, 0x9b2844, 0xd33942, 0xf6634a, 0xffaa76, 0xffdf96],
  ethereal:  [0x202449, 0x304276, 0x246e90, 0x2ba6b7, 0x59d5cc, 0x89e9de, 0xbcfcf5, 0xf0ffff],
  gilded:    [0x251824, 0x64402e, 0x9e5e30, 0xd7802c, 0xfbac32, 0xffdf62, 0xffea8a, 0xfffddc],
  albino:    [0x34263f, 0x736886, 0x9c92b4, 0xd1c4cf, 0xede0de, 0xf4eae7, 0xfff3e7, 0xfffff8],
} as const;
const accents = {
  ancient:   [0x905126, 0xd58e3e, 0xffcc5c, 0xffed9c],
  corrupted: [0x832747, 0xda3f69, 0xff8a59, 0xffde9c],
  ethereal:  [0x525593, 0x918ee9, 0xd5bfff, 0xfde9ff],
  gilded:    [0x534135, 0x408783, 0x7ed2ae, 0xfffcab],
  albino:    [0x902451, 0xcc3660, 0xf16482, 0xffb5c5],
} as const;

/** Remap one prepared pose in place. Do not touch alpha, transparent texels or hit flashes. */
export function variantPose(variant: MonsterVariant, image: ImageData, origin: number, width: number, height: number) {
  const ramp = pigments[variant], accent = accents[variant], data = image.data;
  for (let y = 0; y < height; y++) {
    let i = origin + y * image.width * 4;
    for (const end = i + width * 4; i < end; i += 4) {
      if (!data[i + 3]) continue;
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
      const value = (r * 3 + g * 4 + b) >> 3;
      if (value < 30) continue; // keep the original ink line
      const vivid = (r > 223 && g < 143 && r > b + 95) || (b > 179 && g > 153 && b > r + 77);
      const color = vivid ? accent[value >> 6]! : ramp[value >> 5]!;
      // Leave some of the source's hue and value at every step.
      data[i] = ((color >> 16) * 7 + r) >> 3;
      data[i + 1] = (((color >> 8) & 255) * 7 + g) >> 3;
      data[i + 2] = ((color & 255) * 7 + b) >> 3;
    }
  }
}

const marks = {
  ancient:   ["..x..", ".x.x.", "x.o.x", "x.o.x", "x...x", "xxxxx"],
  corrupted: [".....", ".xxx.", "x.o.x", "x.o.x", ".xxx.", "....."],
  ethereal:  ["...x.", "..xx.", "x.x.x", "xx.ox", "x.oxx", ".xxx."],
  gilded:    ["..o..", "x.x.x", "xxxxx", ".xox.", ".xxx.", "....."],
  albino:    ["x...x", "xx.xx", "xxxxx", "xo.ox", ".xxx.", "..x.."],
};

/** A second, shape-based cue at native scale. Drawn with the existing HP trim. */
export function variantTrim(g: Graphics, id: MonsterVariant, x: number, y: number) {
  const glyph = marks[id];
  g.rect(x - 1, y - 1, 7, 8).fill(0x171527);
  for (let j = 0; j < glyph.length; j++) for (let i = 0; i < 5; i++) {
    const p = glyph[j]![i];
    if (p !== ".") g.rect(x + i, y + j, 1, 1).fill(p === "x" ? pigments[id][5] : accents[id][2]);
  }
}
