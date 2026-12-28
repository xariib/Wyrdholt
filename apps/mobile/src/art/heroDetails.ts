import type { HeroClass } from "./gearSkins";

// Eye anchors in the two normalized lineup keys, before hats and masks.
// Keep the original alpha channel for the garment cutouts and all later poses.
const eyes = {
  warrior: [
    [69, 31],
    [69, 33],
  ],
  monk: [
    [65, 33],
    [65, 34],
  ],
  mage: [
    [68, 28],
    [66, 29],
  ],
  ranger: [
    [68, 36],
    [65, 38],
  ],
} as const;

export function inkPortrait(c: CanvasRenderingContext2D, hero: HeroClass, strike: boolean) {
  const [x, y] = eyes[hero][strike ? 1 : 0];
  const ink = "#271e2c";
  const mark = (color: string, dx: number, dy: number, w = 1, h = 1) => {
    c.fillStyle = color;
    c.fillRect(x + dx, y + dy, w, h);
  };
  c.save();
  c.globalCompositeOperation = "source-atop";
  const monk = hero === "monk";
  mark(ink, -2, -2, 2);
  mark(ink, -1, -1, 3);
  mark(ink, -1, 0, 3);
  mark(hero === "mage" ? "#83f8ff" : hero === "ranger" ? "#a5e8ae" : "#ffe7bb", 0, 0);
  mark(monk ? "#e99a67" : "#ffca91", -2, 1, 2);
  mark(monk ? "#e99a67" : "#ffca91", 3, 1, 1, 2);
  switch (hero) {
    case "warrior":
      mark("#944939", -3, 1, 1, 3);
      mark("#ffd398", -2, 3, 1, 2);
      mark("#502937", 0, 5, 4);
      mark("#a8563b", -6, -7, 4);
      mark("#e5995e", -7, -6, 2);
      mark("#874238", -8, -5, 2);
      break;
    case "monk":
      mark("#ffcf82", -3, -8, 3);
      mark("#f7b478", -5, -7, 2);
      mark("#98453b", 3, -5, 1, 3);
      mark("#ffca6c", 3, -4);
      mark("#713638", 2, 4, 3);
      break;
    case "mage":
      mark("#fff4d5", -4, -4, 2);
      mark("#fff4d5", -5, -3, 1, 3);
      mark("#754f4a", 1, 3, 3);
      mark("#fff3cd", 0, 5, 3);
      mark("#fff3cd", 2, 6, 2);
      mark("#83f8ff", -6, 4, 1, 2);
      break;
    case "ranger":
      mark("#e58553", -4, -6, 2);
      mark("#f6ac6c", -3, -7, 3);
      mark("#a34740", -5, -5, 2);
      mark("#a44a3a", -2, 2);
      mark("#a44a3a", 0, 3);
      mark("#84403c", 2, 4, 2);
  }
  c.restore();
}
