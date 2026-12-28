import { raster } from "./pixel-raster.mjs";

// Native 128px key art. Strike travels left and the rear leg bears the recovery.
export function stillGod(frame) {
  const img = raster(128, 128),
    { rect: r, oval: o, poly: p, line: l } = img;
  const ink = 0x100f22,
    night = 0x202039,
    deep = 0x26335a,
    shade = 0x394775,
    mail = 0x5474a0,
    steel = 0x80a8c1,
    pale = 0xc0e2e8,
    snow = 0xf5ffeb,
    sea = 0x216d8e,
    ice = 0x61ffed,
    blue = 0x4ab4d6,
    plum = 0x452653,
    wine = 0x76385e,
    silk = 0xa44963,
    edge = 0x7d463a,
    bronze = 0xc28046,
    gold = 0xf9cb72;
  const fallen = frame > 9 && frame < 14;
  const [dx, dy, reach, rise, angle, tail] = [
    [0, 0, 0, 0, 0, 0],
    [0, -1, 0, -1, 0, 2],
    [0, -2, 0, -2, -1, 3],
    [0, -1, 0, -1, -1, 1],
    [6, 4, 10, -16, 11, 0],
    [-10, 2, -9, -9, -26, 13],
    [-6, 5, -4, 2, -17, 8],
    [1, 1, 1, 1, -2, 4],
    [6, 3, 3, 1, 4, 1],
    [3, 1, 1, 1, 2, 2],
    [3, 6, 2, 3, 2, 2],
    [6, 14, 0, 5, -4, 3],
    [1, 25, 2, 6, -6, 5],
    [-5, 37, 4, 8, -11, 0],
    [0, 0, 0, 0, 0, 0],
  ][frame];
  const x = 68 + dx,
    y = 67 + dy;
  const diamond = (a, b, h, c) => p(c, a - h, b, a, b - h - 2, a + h, b, a, b + h + 2);
  function jewel(a, b, h) {
    diamond(a, b, h + 2, ink);
    diamond(a, b, h, sea);
    p(fallen ? mail : blue, a - h, b, a, b - h - 2, a + h, b, a, b + 1);
    p(fallen ? steel : ice, a - h, b, a, b - h - 2, a, b + 1);
    if (!fallen) l(a - 2, b - 2, a, b - h, snow);
  }
  function plate(a, b, w, h, side = 1) {
    const shape = (d, c) =>
      p(
        c,
        a - w + d,
        b - h + 4,
        a - Math.floor(w * 0.4),
        b - h + d,
        a + w - d,
        b - h + 3,
        a + w - d - 1,
        b + h - 5,
        a + side * 2,
        b + h - d,
        a - w + d + 1,
        b + h - 6
      );
    shape(0, ink);
    shape(2, deep);
    p(mail, a - w + 2, b - h + 5, a - 3, b - h + 2, a + w - 3, b - h + 4, a + side * 2, b + 1, a - w + 3, b - 1);
    p(steel, a - w + 2, b - h + 6, a - 3, b - h + 2, a + side * 2, b + 1, a - w + 3, b - 1);
    l(a - w + 2, b - h + 5, a - 3, b - h + 2, pale);
    l(a - w + 2, b + h - 7, a + side * 2, b + h - 2, bronze);
    l(a + side * 2, b + h - 2, a + w - 2, b + h - 6, edge);
  }
  // Wind-torn silk with a separate dark lining.
  const tip = Math.min(122, x + 39 + tail);
  p(ink, x - 19, y - 17, x + 23, y - 20, tip, 103, tip - 6, 99, tip - 7, 114, x + 21, 111, x + 16, 118, x - 9, 108);
  p(plum, x - 15, y - 16, x + 21, y - 18, tip - 3, 99, tip - 9, 94, tip - 9, 111, x + 21, 108, x + 15, 115, x - 8, 106);
  p(wine, x + 11, y - 13, x + 19, y - 14, tip - 9, 95, tip - 12, 106, x + 21, 99);
  l(tip - 11, 106, tip - 19, 101, silk, 2);
  if (dy < 25)
    for (const d of [1, -1]) {
      const foot = d === 1 ? 88 : 47 + (frame === 5 ? -6 : 0);
      const knee = foot + 3;
      l(x + d * 10 - 6, y + 11, knee - 6, 95, ink, 14);
      l(knee - 7, 96, foot - 7, 110, night, 15);
      p(ink, foot - 8, 107, foot + 7, 107, foot + 9, 119, foot - 16, 119, foot - 16, 115);
      p(shade, foot - 6, 109, foot + 5, 109, foot + 7, 116, foot - 14, 116);
      l(foot - 13, 115, foot - 7, 112, steel);
      for (let i = 0; i < 3; i++) plate(foot + 2 - i, 108 - i * 6, 8, 7, d);
      jewel(foot + 2, 96, 2);
    }
  // Tassets are separate plates over a long embroidered tabard.
  const bottom = Math.min(119, y + 37);
  p(ink, x - 20, y - 5, x + 20, y - 5, x + 25, bottom - 5, x - 3, bottom, x - 27, bottom - 4);
  for (const d of [1, -1])
    for (let i = 2; i >= 0; i--) plate(x + d * (14 + i * 2), Math.min(110, y + 8 + i * 7), 10, 8, d);
  p(plum, x - 13, y + 1, x + 7, y, x + 8, bottom - 6, x - 5, bottom - 1, x - 16, bottom - 6);
  l(x - 14, bottom - 7, x - 5, bottom - 3, bronze);
  l(x - 5, bottom - 3, x + 6, bottom - 8, gold);
  if (!fallen) {
    diamond(x - 4, bottom - 14, 5, bronze);
    diamond(x - 4, bottom - 14, 3, plum);
    r(x - 4, bottom - 21, 1, 14, gold);
  }
  o(x, y - 5, 24, 24, ink);
  for (let i = 3; i >= 0; i--) plate(x - 3, y - 17 + i * 7, 20 - i * 2, 11, -1);
  jewel(x - 7, y, 5);
  for (const d of [-1, 1]) {
    const a = x + d * 22,
      b = y - 14;
    for (let i = 0; i < 3; i++) {
      const u = a + d * (i * 5 - 3),
        v = b - 13 - i * 4;
      p(ink, u - 6, b, u + d * 5, v - 3, u + 6, b);
      p(sea, u - 4, b, u + d * 5, v, u + 4, b);
      l(u - 3, b, u + d * 5, v, pale);
    }
    plate(a, b + 9, 11, 10, d);
    plate(a, b, 13, 11, d);
    l(a - 10, b - 5, a - 4, b - 9, gold);
    l(a - 4, b - 9, a + 9, b - 6, bronze);
    jewel(a, b - 1, 4);
  }
  // Long silver beard, dark eye sockets and three bifurcated tines.
  const a = x - 7,
    b = y - 31;
  o(a, b, 14, 17, ink);
  o(a, b, 12, 15, deep);
  for (let i = -2; i <= 2; i++) {
    const u = a + i * 4,
      v = b + 32 - 5 * Math.abs(i);
    p(ink, u - 6, b + 4, u + 5, b + 5, u + 2, v - 5, u - 3, v);
    p(i % 2 ? steel : mail, u - 4, b + 5, u + 4, b + 5, u - 2, v - 2);
    l(u - 3, b + 6, u - 2, v - 6, pale);
  }
  p(ink, a - 13, b - 5, a, b - 3, a + 12, b - 7, a + 8, b + 7, a - 3, b + 11, a - 12, b + 6);
  if (!fallen) {
    l(a - 10, b, a - 6, b + 1, ice, 2);
    l(a, b + 1, a + 6, b - 1, ice, 2);
  }
  p(steel, a - 5, b - 4, a - 2, b - 4, a - 1, b + 7, a - 6, b + 8);
  l(a - 5, b - 3, a - 6, b + 7, pale);
  for (const d of [-1, 1]) {
    const j = a + d * 18;
    for (const [color, n] of [
      [ink, 6],
      [edge, 4],
      [gold, 2],
    ]) {
      l(a + d * 5 - 2, b - 10, j - 2, b - 17, color, n);
      l(j - 2, b - 17, j + d * 3 - 2, b - 28, color, n);
      l(j - 2, b - 17, j + d * 9 - 2, b - 22, color, n);
    }
    l(j - 2, b - 19, j + d * 3 - 2, b - 29, pale);
    l(a - 2, b - 6, a + d * 11, b - 11, bronze, 3);
  }
  p(ink, a - 7, b - 9, a, b - 29, a + 7, b - 9);
  p(gold, a - 5, b - 10, a, b - 26, a + 5, b - 10);
  jewel(a, b - 12, 4);
  // The head of the polearm travels on the same axis as its lower grip.
  const u = x - 31 + reach,
    v = Math.min(106, y + 9 + rise),
    ax = Math.max(15, u + angle),
    ay = v - (frame === 5 ? 13 : 32);
  l(x - 26, y - 6, u - 5, v - 6, night, 11);
  const endX = Math.round(u - (ax - u) * 0.74),
    endY = Math.min(117, v + 23);
  l(endX - 2, endY, ax - 2, ay, ink, 5);
  l(endX - 1, endY, ax - 1, ay, bronze, 2);
  for (const d of [-1, 1]) {
    p(ink, ax, ay - 11, ax + d * 11, ay - 15, ax + d * 9, ay + 5, ax, ay + 11);
    p(steel, ax, ay - 8, ax + d * 9, ay - 12, ax + d * 7, ay + 4, ax, ay + 7);
    l(ax + d * 9, ay - 12, ax + d * 6, ay + 5, snow);
  }
  jewel(ax, ay - 4, 6);
  plate(u, v, 8, 9);
  plate(x + 21, y + 5, 10, 12);
  for (let i = 0; i < 4; i++) {
    r(u - 6 + i * 3, v + 4, 2, 3, mail);
    r(x + 14 + i * 4, y + 11, 3, 4, steel);
  }
  return img;
}
