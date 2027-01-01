import type { GearSkin } from "./gearSkins";
import { Pixels } from "./pixels";

// Cut and trim are drawn on the 128 px body, before the posture and attack transforms.
// The thread is part of the chest item. Its clasp stays under hands and headgear.
export function mantle(ctx: CanvasRenderingContext2D, s: GearSkin, strike: boolean, fallen: boolean, swing?: number) {
  const x = strike ? 3 : 0;
  // Fold loose cloth under the wearer when the back reaches the floor.
  const pen = new Pixels(ctx, (u, v) => [
    fallen && u < 49 ? 49 - Math.round((49 - u) * 0.32) : u + x,
    v + (strike ? 1 : 0),
  ]);
  const { tier } = s;
  const trim = s.nativeOverride === "darkwood_broodveil_coat" ? "#d2a760" : s.trim;
  // The lining contrasts with the shell. Keep named dyes and regional cuts.
  const { shade, base, light } = s.nativeOverride === "darkwood_broodveil_coat"
    ? { shade: "#183140", base: "#305969", light: "#6e9fa8" }
    : s.dyed || tier < 4 ? s
    : tier === 5 ? { shade: "#172d3a", base: "#26525f", light: "#78a4a0" }
    : { shade: "#3d2734", base: "#803c49", light: "#bd5354" };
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
      // The pinned collar leads. Two folds billow out a key apart as the heel settles.
      if (swing !== undefined) {
        const [end, rise, fold, trail] = [
          [22, -1, 37, 0], [25, 1, 39, 2], [12, 9, 30, 3], [6, 18, 24, 11],
          [8, 21, 21, 16], [11, 12, 25, 15], [15, 5, 31, 8], [19, 0, 38, 0],
        ][swing]! as [number, number, number, number];
        const hem = tier >= 3 ? 100 : 87;
        const tip = hem - rise, pleat = hem - trail;
        pen.poly(dark, [[56,42],[68,51],[51,hem-6],[fold,pleat],[end,tip],[end+5,tip-12],[36,57],[44,46]]);
        pen.poly(shade, [[56,44],[65,51],[49,hem-8],[fold,pleat-3],[end+3,tip-2],[end+7,tip-11],[38,58],[46,48]]);
        pen.poly(base, [[51,46],[42,65],[fold,pleat-7],[end+4,tip-4],[end+8,tip-11],[39,59]]);
        pen.poly(shade, [[47,53],[fold,pleat-7],[end+10,tip-8],[34,67]]);
        arm(43,54,end+7,tip-10,light);
        arm(end+5,tip-5,fold,pleat-6,seam,2);
        arm(fold,pleat-6,49,hem-11,trim);
        if (tier >= 3) {
          const cx = fold - 4, cy = pleat - 14;
          pen.poly(seam, [[cx,cy-6],[cx+3,cy-2],[cx,cy+4],[cx-4,cy]]);
          pen.poly(base, [[cx,cy-4],[cx+2,cy-2],[cx,cy+2],[cx-2,cy]]);
        }
        break;
      }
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
      if (tier >= 4) {
        pen.poly(shade, [[42, 59], [38, 77], [28, 89]]);
        arm(37, 69, 31, 83, light);
        arm(27, hem - 6, 32, hem - 6, cord);
      }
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
      // Three narrow, staggered flights sit in a leather tube. Break up the
      // lit edge with two bindings so it reads separately from the ponytail.
      for (let j = 0; j < 3; j++) {
        const u = 25 + j * 6, v = [32, 24, 21][j]!;
        arm(u, v, 41 + j * 3, 48, dark, 3);
        arm(u + 1, v, 42 + j * 3, 48, "#bc8951");
        pen.poly(dark, [[u-2,v-4],[u+4,v-1],[u+7,v+8],[u,v+4]]);
        pen.poly(base, [[u-1,v-2],[u+3,v],[u+6,v+7],[u+1,v+4]]);
        arm(u, v-1, u+4, v+5, light);
        arm(u+1, v+3, u+2, v+4, shade);
        arm(u+2, v, u+3, v+1, cord);
      }
      pen.poly(dark, [[32,43],[45,36],[66,71],[51,79]]);
      pen.poly("#4d2e31", [[34,44],[44,38],[62,69],[52,76]]);
      pen.poly("#90513b", [[35,45],[40,42],[53,63],[49,66]]);
      arm(35,45,46,61,"#d98d51");
      arm(40,54,49,49,dark,3);
      arm(40,54,49,49,seam);
      arm(33,43,43,37,dark,4);
      arm(33,43,43,37,seam,2);
      arm(34,43,37,41,"#fff2c0");
      pen.rect(dark, 38,46,4,4);
      pen.rect(trim, 39,47,2,2);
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
  // Distinct silhouettes on the outer face of the clasp. No color cue needed
  // to tell the shield, wheel, drop and leaf apart in a mixed set.
  const rim = s.tier >= 4 ? "#efad58" : s.trim;
  const inset = s.tier === 5 ? "#62f9ed" : s.shade;
  switch (s.classId) {
    case "warrior":
      p.poly(dark, [[-6,-4],[5,-4],[4,2],[0,7],[-5,3]]);
      p.poly(rim, [[-5,-3],[4,-3],[3,2],[0,5],[-4,2]]);
      p.poly(inset, [[-3,-2],[2,-2],[2,1],[0,3],[-3,1]]);
      p.rect(rim, -1, 0, 1, 4);
      break;
    case "monk":
      p.rect(dark, -5, -3, 10, 6);
      p.rect(dark, -3, -5, 6, 10);
      p.rect(rim, -4, -2, 8, 4);
      p.rect(rim, -2, -4, 4, 8);
      p.rect(inset, -2, -2, 4, 4);
      break;
    case "mage":
      p.poly(dark, [[-5,0],[0,-6],[5,0],[0,8]]);
      p.poly(rim, [[-4,0],[0,-4],[4,0],[0,6]]);
      p.poly(inset, [[-2,0],[0,-3],[2,0],[0,4]]);
      break;
    case "ranger":
      p.poly(dark, [[-5,5],[-4,-2],[6,-6],[4,2]]);
      p.poly(rim, [[-4,4],[-3,-1],[4,-4],[3,1]]);
      p.line(inset, [-3,3], [3,-3], 2);
      break;
  }
  p.rect("#fff4d2", -1, -2, 2, 2);
}
