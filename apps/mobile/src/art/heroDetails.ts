import type { HeroClass } from "./gearSkins";
import { Pixels, type PixelPoint } from "./pixels";

// Ready and extended drawings share the same 128px grid but turn by different
// amounts. Register the face at its near eye, the clothes at their own seams.
const eyes = {
  warrior: [[69, 31], [69, 33]],
  monk: [[65, 33], [65, 34]],
  mage: [[68, 28], [66, 29]],
  ranger: [[68, 36], [65, 38]],
} as const;

const ink = "#211e2c", wine = "#573339", umber = "#794342", rust = "#a45b4e";
const brass = "#b58a52", gold = "#f1d38c", ivory = "#ffefd4", steel = "#aebccd";
const jade = "#78a4a0", mist = "#d3e7d0", pine = "#233d48", sea = "#35565e";

function face(c: CanvasRenderingContext2D, hero: HeroClass, strike: boolean) {
  const [x, y] = eyes[hero][strike ? 1 : 0];
  const p = new Pixels(c, (u, v) => [u + x, v + y]);
  const mark = (color: string, dx: number, dy: number, w = 1, h = 1) => p.rect(color, dx, dy, w, h);
  const cheek = hero === "monk" ? "#e39c75" : "#f3c49e";
  mark(ink, -2, -2, 2);
  mark(ink, -1, -1, 3);
  mark(ink, -1, 0, 3);
  mark(hero === "mage" ? "#92f2ed" : hero === "ranger" ? "#a5e8ae" : ivory, 0, 0);
  mark(cheek, -2, 1, 2);
  mark(cheek, 3, 1, 1, 2);
  switch (hero) {
    case "warrior":
      // Swept copper forelock and hooked shadow under the sideburn.
      p.poly(umber, [[-10,-5],[-6,-8],[0,-9],[2,-7],[-4,-5],[-7,-1],[-9,-2]]);
      p.line("#c47a59", [-9,-5], [-4,-7]);
      mark("#e39c75", -6, -7, 3);
      mark(rust, -7, -4, 3);
      p.line(wine, [-4,-2], [-5,2], 2);
      p.line(ink, [-4,3], [-1,7]);
      mark(umber, -3, 1, 1, 3);
      mark(cheek, -2, 3, 1, 2);
      mark(umber, -1, 4, 4);
      mark(wine, 0, 5, 4);
      mark(rust, 0, 6, 2);
      break;
    case "monk":
      mark(gold, -3, -8, 3);
      mark(cheek, -5, -7, 2);
      mark(umber, 3, -5, 1, 3);
      mark(gold, 3, -4);
      mark(umber, 2, 4, 3);
      mark("#c47a59", 0, 5, 3);
      mark(brass, -7, 2, 2, 2);
      mark(gold, -7, 2);
      break;
    case "mage":
      p.line(ivory, [-8,-6], [-3,-9], 2);
      p.line("#948a86", [-10,-1], [-7,-2]);
      p.line(ivory, [-5,-4], [-1,-5]);
      mark(steel, -1, -2, 2);
      mark("#754f4a", 1, 3, 3);
      p.line(ivory, [-2,3], [3,7], 2);
      p.line("#948a86", [-1,6], [2,8]);
      mark(pine, -7, 3, 2, 4);
      mark("#83e6eb", -6, 4, 1, 2);
      break;
    case "ranger":
      // A brass hair tie and two locks sweeping back from the temple.
      p.line(wine, [-11,-9], [-8,-13], 3);
      p.line(brass, [-10,-9], [-8,-12], 2);
      mark(gold, -9, -11, 2);
      p.line("#bd5354", [-8,-5], [-4,-8], 2);
      p.line("#e87a49", [-6,-6], [-3,-8]);
      mark("#f5aa51", -3, -8, 2);
      p.line(wine, [-6,-1], [-3,-4]);
      mark(umber, -2, 2);
      mark(rust, 0, 3);
      mark(umber, 2, 4, 2);
  }
}

// An inset stud has a brass shoulder, a dark seat and one bright upper facet.
function stud(p: Pixels, x: number, y: number) {
  p.rect(ink, x - 2, y - 1, 5, 3);
  p.rect(ink, x - 1, y - 2, 3, 5);
  p.rect(brass, x - 1, y - 1, 3, 3);
  p.rect(gold, x - 1, y - 1, 2, 1);
  p.rect(ivory, x - 1, y, 1, 1);
}

function monk(p: Pixels, strike: boolean) {
  // Seed beads sit on the fold of the ochre shawl, above the forward elbow.
  const beads: PixelPoint[] = strike ? [[53,44],[56,46],[59,48],[63,49],[67,48],[70,46]]
    : [[56,44],[59,46],[62,48],[66,49],[70,49],[74,47]];
  for (const [x, y] of beads) {
    p.rect(ink, x - 1, y - 1, 3, 3);
    p.rect(sea, x - 1, y - 1, 2, 2);
    p.rect(jade, x - 1, y - 1, 1, 1);
  }
  stud(p, ...beads[3]!);
  if (strike) {
    p.line("#e39c75", [84,46], [90,46]);
    p.line(umber, [82,50], [90,50]);
    p.line("#e39c75", [95,45], [98,45]);
    p.line(umber, [98,49], [99,51]);
  } else {
    p.line("#e39c75", [48,50], [51,48], 2);
    p.line("#e39c75", [45,57], [49,57]);
    p.line(umber, [46,58], [50,58]);
  }
  const hip = strike ? 59 : 62;
  p.poly(wine, [[hip-4,66],[hip+11,65],[hip+10,70],[hip-5,71]]);
  p.line("#bd5354", [hip-3,67], [hip+7,66], 2);
  stud(p, hip+8, 67);
  // Saffron lining, its shadow compressed by the lifted knee.
  const hem = strike ? 79 : 84;
  p.poly("#d6ac65", [[46,hem],[hip+5,71],[hip-2,hem-4],[46,hem+2]]);
  p.line(brass, [46,hem+2], [hip-1,hem-5]);
  p.line(gold, [47,hem-1], [57,hem-7]);
  p.line("#bd5354", [hip+7,71], [hip+7,84], 2);
  p.line(gold, [hip+6,84], [hip+9,86]);
}

function warrior(p: Pixels, strike: boolean) {
  // Overlapping padded panels under a thick diagonal leather strap.
  const x = strike ? 60 : 67;
  p.poly("#252c3b", [[54,49],[x,52],[x+10,47],[x+9,64],[55,64]]);
  p.poly("#39435b", [[55,48],[x+1,53],[x+1,62],[56,59]]);
  p.line("#535e7a", [56,52], [x,55], 2);
  p.line("#535e7a", [57,58], [x,60]);
  p.line("#535e7a", [x+3,54], [x+9,49]);
  p.line("#39435b", [x+3,59], [x+8,55], 2);
  p.line("#7787a7", [x+4,53], [x+7,51]);
  const shoulder = strike ? 53 : 54;
  p.poly(ink, [[shoulder-2,45],[shoulder+2,43],[x+8,61],[x+7,65],[x+3,65]]);
  p.poly("#6e4d38", [[shoulder,45],[shoulder+2,44],[x+7,61],[x+6,64],[x+4,63]]);
  p.line(brass, [shoulder+2,44], [x+6,60]);
  p.line("#956945", [shoulder+2,46], [x+3,60], 2);
  stud(p, Math.round((shoulder+x+4)/2), 52);
  // The split tabard and rectangular tongue follow the turn of the waist.
  p.line(umber, [55,64], [x+9,64], 2);
  p.rect(ink, x-1, 63, 7, 6);
  p.rect(brass, x, 64, 5, 4);
  p.line(gold, [x,64], [x+3,64]);
  p.rect(wine, x+1, 65, 3, 2);
  p.line(brass, [x-1,66], [x+2,66]);
  p.poly("#39435b", [[x-7,71],[x+1,71],[x-3,79],[x-11,76]]);
  p.line("#7787a7", [x-6,71], [x-9,76], 2);
  p.line(brass, [x-11,77], [x-3,80]);
  const cuff = strike ? 46 : 45;
  p.line("#948a86", [cuff,58], [cuff+6,60]);
  p.line(ivory, [cuff-1,59], [cuff+3,60], 2);
}

function mage(p: Pixels, strike: boolean) {
  // Two lengths of teal velvet hang from the belt with a woven gold selvage.
  const x = strike ? 60 : 68, y = strike ? 114 : 112;
  const left = strike ? 38 : 45;
  p.poly(pine, [[x-7,66],[x+2,66],[x-6,y+1],[left,y-3]]);
  p.poly(sea, [[x-6,68],[x-1,67],[x-9,y-1],[left+3,y-3]]);
  p.line("#53797a", [x-5,70], [left+5,y-6], 2);
  p.line(brass, [x,68], [x-8,y-2]);
  p.line(gold, [left+3,y-5], [x-8,y-2]);
  p.line(jade, [left+5,y-9], [x-10,y-7]);
  p.line(ink, [x+5,84], [x+8,y-4], 2);
  p.line(brass, [x+6,85], [x+9,y-5]);
  p.line(brass, [x+1,90], [x+4,92]);
  // Diamond knot and high turned collar.
  p.line(sea, [x-11,43], [x+1,55], 3);
  p.line(brass, [x-10,42], [x+2,54]);
  p.line(pine, [x+2,55], [x+9,44], 2);
  p.line(gold, [x+3,55], [x+7,48]);
  p.poly(ink, [[x-2,55],[x+2,51],[x+6,55],[x+2,61]]);
  p.poly(brass, [[x-1,55],[x+2,52],[x+5,55],[x+2,59]]);
  p.poly(jade, [[x,55],[x+2,53],[x+4,55],[x+2,58]]);
  p.rect(mist, x+1, 54, 2, 1);
  for (const offset of [0, 7]) {
    const u = left+10+Math.round(offset*.35), v = y-12-offset;
    p.line(jade, [u-2,v-2], [u,v]);
    p.line(jade, [u,v], [u+2,v-2]);
    p.line(mist, [u,v-4], [u,v-1]);
  }
}

function ranger(p: Pixels, strike: boolean) {
  const x = strike ? 62 : 68;
  p.poly(pine, [[x-6,51],[x+8,50],[x+7,61],[x-8,63]]);
  p.poly("#53797a", [[x-5,51],[x+6,53],[x,57],[x-5,55]]);
  p.line(sea, [x-6,58], [x+1,60], 2);
  p.line(wine, [x+8,51], [x-6,62], 3);
  p.line(brass, [x+8,51], [x-6,62]);
  p.line(gold, [x+4,54], [x+1,56]);
  p.line("#6e4d38", [x+8,54], [x-3,62]);
  p.line("#bd5354", [x-8,47], [x+2,50], 2);
  p.line("#803c49", [x-6,46], [x+2,49]);
  p.line(wine, [x-7,48], [x,51]);
  stud(p, x+4, 49);
  // Split skirt with a leaf-shaped facing and a narrow leather binding.
  const end = strike ? 44 : 52;
  p.poly(pine, [[x-5,70],[x+2,70],[x-2,77],[end-1,88],[end,80]]);
  p.poly("#53797a", [[x-6,72],[x,71],[x-4,76],[end+1,84]]);
  p.line(jade, [x-4,71], [end+1,81]);
  p.line(brass, [x-2,76], [end,87]);
  p.line(gold, [x-4,77], [x-7,80]);
  p.line("#bd5354", [x+5,71], [x+7,83], 2);
  p.line(brass, [x+5,85], [x+10,82]);
}

const dress = { monk, warrior, mage, ranger };

export function inkPortrait(c: CanvasRenderingContext2D, hero: HeroClass, strike: boolean) {
  // The silhouette doubles as the garment and grip mask. No drawn accent may
  // extend it into transparent space or leave a hole in a later attachment.
  c.save();
  c.globalCompositeOperation = "source-atop";
  dress[hero](new Pixels(c), strike);
  face(c, hero, strike);
  c.restore();
}
