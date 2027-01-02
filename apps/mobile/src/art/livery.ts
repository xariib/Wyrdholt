import type { GearSkin, HeroClass } from "./gearSkins";
import { enamels, sunmetal } from "./enamel";

// Shared cloth, brow mount and clasp. The class cut and its sockets stay intact.
// Each band runs from a deep dye through the outer fold to a polished jewel.
const dyes = {
  precision: ["#302432", "#763042", "#ba4a48", "#ffe4ac", "#c43035", "#ffae6c"],
  tempo: ["#19343e", "#206361", "#4b9e8d", "#e7d594", "#147c74", "#9dffd8"],
  bulwark: ["#20243c", "#313f66", "#636e96", "#dcab66", "#35599e", "#94dbff"],
  mythic: ["#182637", "#254758", "#438891", "#edbc71", "#008d90", "#8dffe6"],
} as const;

// Socket centers measured on the cropped 64px wardrobe cells. Each group
// is ordered broadhead, spiral, shield, followed by the unadorned Mythic cut.
// Keep the cut through promotion. Named dyes and regional marks take priority.
type Socket = readonly [number, number];
const sockets: Record<HeroClass, { head: readonly Socket[]; chest: readonly Socket[] }> = {
  monk: {
    head: [[39,7],[19,23],[30,15], [29,7],[30,19],[30,29], [42,27],[36,19],[36,17], [38,13]],
    chest: [[21,21],[15,17],[10,16], [19,20],[18,15],[32,17], [18,28],[21,26],[23,23], [14,18]],
  },
  warrior: {
    head: [[41,14],[12,34],[34,20], [21,19],[35,18],[27,19], [38,22],[38,17],[33,15], [30,18]],
    chest: [[22,11],[33,28],[23,14], [26,23],[30,18],[31,16], [30,20],[31,26],[29,26], [29,20]],
  },
  mage: {
    head: [[38,7],[30,8],[31,22], [29,6],[30,17],[29,20], [28,29],[31,17],[31,12], [33,21]],
    chest: [[34,13],[33,27],[18,13], [25,22],[29,14],[29,18], [23,15],[30,23],[28,23], [15,19]],
  },
  ranger: {
    head: [[19,23],[13,16],[19,22], [9,22],[25,19],[35,20], [44,24],[30,20],[29,20], [35,20]],
    chest: [[18,11],[20,19],[18,15], [26,19],[24,22],[31,19], [25,20],[28,24],[27,22], [29,18]],
  },
};

const styles = ["precision", "tempo", "bulwark"] as const;
const cuts = {
  head: ["seers_circlet", "crown_of_thorns", "cinder_crown"],
  chest: ["ironbark_mantle", "cinderweave", "last_light_vest"],
};

export function livery(s: GearSkin) {
  if (s.dyed || s.quarryMark || (s.slot !== "head" && s.slot !== "chest")) return;
  const style = styles.findIndex(prefix => s.illustration.startsWith(prefix + "_"));
  const family = style < 0 ? s.illustration : s.illustration.slice(styles[style]!.length + 1);
  const index = cuts[s.slot].indexOf(family);
  if (index < 0 || (style < 0 && (index !== 2 || s.tier !== 5))) return;
  const name = styles[style] ?? "mythic";
  const socket = sockets[s.classId][s.slot][style < 0 ? 9 : index * 3 + style]!;
  const [shade, base, light, piping, gem, facet] = dyes[name];
  const trim = s.tier === 5 ? "#a3fddf" : s.tier < 4 ? s.trim : piping;
  const colors = ["#191824", shade, light, s.tier < 4 ? "#b28a63" : "#df9f54",
    s.tier === 5 ? "#fffacb" : "#ffedb3", gem, facet];
  return { name, socket, shade, base, light, trim, colors, mythic: s.tier === 5 } as const;
}
type Livery = NonNullable<ReturnType<typeof livery>>;

/** A full-size mount sits on the shoulder or sash. The same stone and
 * polished edge appear at the brow and shoulder in the 64px inventory. */
export function enamelClasp(ctx: CanvasRenderingContext2D, cut: Livery, cx: number, cy: number) {
  for (const [y,row] of enamels[cut.name].entries()) {
    for (let x = 0; x < row.length;) {
      const first = x, index = row[x++]!;
      while (row[x] === index) x++;
      if (index === ".") continue;
      ctx.fillStyle = cut.colors[Number(index)]!;
      ctx.fillRect(cx + first - 6, cy + y - 6, x - first, 1);
    }
  }
}

/** Preserve the visor opening, silhouette and all transparent pixels. */
export function enamelInlay(image: ImageData, cut: Livery) {
  if (cut.mythic) {
    stamp(image, cut.socket, sunmetal, [0x161b29, 0x22334b, 0x73999b, 0xc98b47, 0xfff0a3, 0x077a87, 0x88ffe0]);
  }
  stamp(image, cut.socket, enamels[cut.name], cut.colors.map(hex => parseInt(hex.slice(1), 16)));
}

function stamp(image: ImageData, [x, y]: Socket, rows: readonly string[], palette: readonly number[]) {
  const { data, width, height } = image;
  const left = x - Math.floor(rows[0]!.length / 2);
  const top = y - Math.floor(rows.length / 2);
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j]!;
    for (let i = 0; i < row.length; i++) {
      if (row[i] === ".") continue;
      const dx = left + i, dy = top + j;
      if (dx < 0 || dy < 0 || dx >= width || dy >= height) continue;
      const n = (dy * width + dx) * 4;
      if (!data[n+3]) continue;
      const color = palette[Number(row[i])]!;
      data[n] = color >>> 16;
      data[n+1] = (color >>> 8) & 255;
      data[n+2] = color & 255;
    }
  }
}
