import type { GearSkin } from "./gearSkins";
import { Pixels } from "./pixels";

// Cut and trim are drawn on the 128 px body, before the posture and attack transforms.
// The thread is part of the chest item. Its clasp stays under hands and headgear.
export function mantle(ctx: CanvasRenderingContext2D, s: GearSkin, strike: boolean, fallen: boolean) {
  const x = strike ? 3 : 0;
  // Fold loose cloth under the wearer when the back reaches the floor.
  const pen = new Pixels(ctx, (u, v) => [
    fallen && u < 49 ? 49 - Math.round((49 - u) * 0.32) : u + x,
    v + (strike ? 1 : 0),
  ]);
  const { shade, base, light, trim, tier } =
    s.nativeOverride === "darkwood_broodveil_coat"
      ? { ...s, shade: "#183140", base: "#305969", light: "#6e9fa8", trim: "#d2a760" }
      : s;
  const dark = "#191925",
    seam = tier >= 3 ? "#efb85f" : tier >= 2 ? trim : base;
  const cord = tier === 5 ? "#85fae3" : tier === 4 ? "#ffe491" : light;
  const arm = (a: number, b: number, c: number, d: number, color: string, n = 1) => pen.line(color, [a, b], [c, d], n);
  // Common workwear keeps its close fit. The first upgrade adds a short shoulder fold.
  if (s.tier === 0) return;
  if (s.tier === 1) {
    pen.poly(dark, [
      [57, 46],
      [41, 57],
      [33, 76],
      [58, 69],
    ]);
    pen.poly(base, [
      [55, 49],
      [43, 57],
      [36, 73],
      [57, 66],
    ]);
    arm(37, 71, 48, 68, light);
    return;
  }
  switch (s.classId) {
    case "warrior": {
      // Split, lined gambeson with a clipped corner and a chevron stitched to its hem.
      const tip = strike ? 15 : 19;
      const hem = tier >= 3 ? 100 : 87;
      pen.poly(dark, [
        [57, 42],
        [68, 51],
        [51, hem - 6],
        [39, hem - 1],
        [tip, hem],
        [tip + 6, hem - 13],
        [36, 59],
        [43, 47],
      ]);
      pen.poly(shade, [
        [56, 44],
        [64, 52],
        [50, hem - 8],
        [38, hem - 3],
        [tip + 3, hem - 2],
        [38, 60],
        [45, 49],
      ]);
      pen.poly(base, [
        [52, 45],
        [46, 67],
        [tip + 4, hem - 3],
        [38, 61],
        [45, 49],
      ]);
      pen.poly(base, [
        [50, 60],
        [40, hem - 8],
        [tip + 7, hem - 7],
      ]);
      arm(44, 72, tip + 11, hem - 9, shade, 2);
      arm(48, 48, tip + 6, hem - 8, light);
      arm(tip + 6, hem - 7, 35, hem - 8, light);
      arm(tip + 4, hem - 5, 38, hem - 6, seam, 2);
      if (tier >= 3) {
        arm(36, hem - 20, 32, hem - 13, seam);
        arm(32, hem - 13, 35, hem - 9, seam);
        arm(35, hem - 9, 39, hem - 16, seam);
        arm(39, hem - 16, 36, hem - 20, seam);
      }
      break;
    }
    case "mage": {
      // Two forked stole ends hanging from the high collar.
      pen.poly(dark, [
        [62, 47],
        [39, 33],
        [43, 54],
        [34, 80],
        [21, 99],
        [34, 97],
        [36, 109],
        [50, 95],
        [60, 68],
      ]);
      pen.poly(shade, [
        [59, 47],
        [41, 36],
        [46, 56],
        [35, 82],
        [25, 97],
        [35, 94],
        [37, 105],
        [48, 93],
        [58, 64],
      ]);
      pen.poly(base, [
        [54, 47],
        [42, 38],
        [47, 51],
        [40, 81],
        [29, 94],
        [42, 88],
        [54, 62],
      ]);
      arm(41, 36, 56, 46, seam, 2);
      arm(44, 59, 38, 82, light);
      arm(38, 82, 26, 96, seam);
      arm(37, 103, 46, 93, cord);
      if (tier > 2)
        for (const [u, v] of [
          [40, 78],
          [38, 84],
          [35, 89],
        ] as const)
          pen.rect(cord, u, v, 2, 2);
      break;
    }
    case "ranger": {
      // Arrow fletching and a rear leather quiver, clear of the drawing elbow.
      pen.poly(dark, [
        [33, 42],
        [44, 36],
        [66, 71],
        [51, 79],
      ]);
      for (let j = 0; j < 3; j++) {
        const u = 22 + j * 6,
          v = 32 - j * 5;
        arm(u, v, 48 + j * 2, 55, dark, 3);
        arm(u + 1, v, 46 + j * 2, 54, "#b98852");
        pen.poly(dark, [
          [u - 2, v - 5],
          [u + 5, v - 1],
          [u + 8, v + 8],
          [u - 1, v + 4],
        ]);
        arm(u, v - 2, u + 4, v + 4, base, 3);
        arm(u, v - 3, u + 5, v + 2, cord);
      }
      pen.poly(shade, [
        [33, 44],
        [44, 38],
        [62, 69],
        [52, 76],
      ]);
      arm(33, 44, 43, 38, seam, 2);
      arm(38, 51, 48, 45, base, 2);
      arm(34, 45, 48, 65, light);
      arm(40, 54, 49, 49, seam);
      break;
    }
    case "monk": {
      // Wind pulls a double sash from the belt in the extension key.
      const end = strike ? 12 : 19;
      pen.poly(dark, [
        [60, 64],
        [56, 76],
        [40, 79],
        [31, 87],
        [end, 86],
        [end + 5, 81],
        [end, 79],
        [33, 77],
        [46, 66],
      ]);
      pen.poly(base, [
        [56, 66],
        [53, 74],
        [39, 77],
        [30, 85],
        [end + 4, 85],
        [end + 7, 81],
        [33, 79],
        [46, 68],
      ]);
      arm(48, 68, 31, 80, light);
      arm(end + 8, 80, end + 6, 84, seam, 2);
      pen.poly(dark, [
        [53, 69],
        [56, 75],
        [41, 94],
        [26, 101],
        [34, 86],
      ]);
      pen.poly(shade, [
        [51, 72],
        [54, 74],
        [40, 93],
        [30, 98],
        [36, 86],
      ]);
      arm(36, 87, 31, 96, seam);
      arm(35, 90, 39, 92, cord);
    }
  }
}

export function clasp(ctx: CanvasRenderingContext2D, s: GearSkin, strike: boolean) {
  const cx = s.classId === "monk" ? 53 : s.classId === "mage" ? 50 : 51;
  const cy = s.classId === "monk" ? 70 : s.classId === "mage" ? 47 : 51;
  const p = new Pixels(ctx, (x, y) => [x + cx + (strike ? 2 : 0), y + cy + (strike ? 1 : 0)]);
  const dark = "#191927";
  if (s.classId === "warrior" && s.tier > 0) {
    p.poly(dark, [
      [-12, 0],
      [-8, -7],
      [1, -10],
      [9, -4],
      [10, 5],
      [2, 11],
      [-8, 7],
    ]);
    p.poly(s.shade, [
      [-10, 0],
      [-7, -6],
      [1, -8],
      [8, -3],
      [8, 4],
      [2, 9],
      [-7, 6],
    ]);
    p.poly(s.base, [
      [-9, 0],
      [-6, -5],
      [1, -8],
      [7, -3],
      [3, 3],
      [-7, 3],
    ]);
    p.line(s.light, [-7, -4], [0, -7], 2);
    p.line(s.trim, [-7, 5], [1, 8]);
    p.line(s.trim, [1, 8], [7, 4]);
  }
  if (s.tier < 2) return;
  p.poly(dark, [
    [-5, 0],
    [0, -5],
    [5, 0],
    [0, 6],
  ]);
  p.poly(s.tier >= 4 ? "#efad58" : s.trim, [
    [-4, 0],
    [0, -4],
    [4, 0],
    [0, 5],
  ]);
  p.poly(s.tier === 5 ? "#62f9ed" : s.shade, [
    [-2, 0],
    [0, -3],
    [2, 0],
    [0, 3],
  ]);
  p.rect("#fff4d2", -1, -2, 2, 2);
}
