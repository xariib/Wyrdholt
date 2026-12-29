import { brass, brick, gilt, hero, ink, light, moss, places, scatter, slate, timber, type Brush, type VillageScene } from "./ink";

const pineDark = "#1c3335", pineLight = "#587351";

function fir(p: Brush, x: number, y: number, height: number, distant = false) {
  const { box, line } = p;
  const [shadow, shade, mid, edge] = distant
    ? ["#294447", "#345558", "#4d7370", "#759181"]
    : [ink, pineDark, "#31524a", pineLight];
  box(x - 1, y - height, 3, height, shadow!);
  for (let k = 1; k < 5; k++) {
    const top = y - height + Math.round((k - 1) * height * .16);
    const length = Math.ceil((.21 + k * .047) * height);
    for (let i = 0; i <= length; i++) {
      const w = Math.round(i * (.31 + .08 * k) + (i % 3 === 1 ? 1 : 0));
      box(x - w, top + i, 2 * w + 1, 2, shadow!);
      box(x - w, top + i, w + 1, 1, mid!);
      box(x + 1, top + i, w, 1, shade!);
      if (i % 3 === 1) line(x - w - 1, top + i + 1, x - Math.round(w / 2), top + i, edge!);
      if (i % 4 === 3) box(x + w - 1, top + i + 1, 3, 1, shadow!);
    }
    line(x, top + length - 3, x - Math.floor(length / 2), top + length + 1, shade!);
  }
}

// Overlapping tufts, lit along the north-west rim.
export function crown({ oval, box }: Brush, x: number, y: number, r: number, autumn = false) {
  const rand = scatter(x * 945 + Math.round(y));
  const body = autumn ? "#863c42" : "#345346";
  const side = autumn ? "#57303a" : "#22383a";
  const leaf = autumn ? "#cc6947" : "#5c794b";
  const edge = autumn ? "#f5a751" : "#9ba653";
  oval(x + 1, y + 3, r, r - 2, "#13252d");
  oval(x, y, r, r - 2, side);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, u = x + Math.round(Math.cos(a) * r * .68), v = y + Math.round(Math.sin(a) * r * .52);
    oval(u, v, 4, 3, side);
    oval(u - 1, v - 1, 4, 2, body);
    if (u + v > x + y + 2) continue;
    oval(u - 1, v - 2, 3, 1, leaf);
    box(u - 3, v - 3, 2 + rand(3), 1, edge);
    box(u + 1, v - 1, 1, 1, edge);
  }
}

function horizon(p: Brush, { width: w, height: h, night, weather }: VillageScene) {
  const { box, glow, oval, line } = p;
  const rand = scatter(671);
  const edge = Math.round(h * .185);
  const sky = night ? ["#192343", "#26365a", "#375174", "#557391", "#899aac"]
    : weather === "rain" ? ["#4c657e", "#647d90", "#8ba4ab", "#acb4ac", "#cfc3a0"]
    : ["#508598", "#75a8aa", "#9ac9bc", "#f7c788", "#f69c69"];
  for (let i = 0; i < 5; i++) box(0, edge * i / 5, w, Math.ceil(edge / 5) + 2, sky[i]!);
  for (let i = 0; i < 18; i++) {
    const x = rand(w), y = rand(edge * .7);
    box(x - 7, y, 15 + rand(12), 1, night ? "#7c9bd239" : "#ffefca9b");
    box(x, y - 1, 3 + rand(8), 1, night ? "#7c9bd250" : "#ffefcad0");
    if (night) box(rand(w), rand(edge), 1, 1, "#faefda");
  }
  const sunX = Math.floor(w * .409), sunY = Math.floor(edge * .28);
  glow(sunX, sunY, 26, night ? "#99aaff90" : "#fff3afa0");
  oval(sunX, sunY, 6, 6, night ? "#deecff" : "#fff8bf");
  if (night) oval(sunX + 2, sunY - 2, 5, 5, "#2c4465");
  else box(sunX - 10, sunY + 2, 23, 1, "#fffcd0");
  // A blue-hazed ridge, several repeated shoulders and a ruined watchtower.
  for (const [pos, head] of [[.15, .12], [.32, .24], [.63, .16], [.74, .34], [.85, .15]] as const) {
    const x = Math.floor(pos * w), y = Math.floor(head * edge);
    for (let j = 0; j < edge - y; j++) {
      const d = j * 1.15 + rand(3);
      box(x - d, y + j, d * 2, 1, night ? "#3d4867" : "#877385");
      box(x - d, y + j, d * .88 + rand(3), 1, night ? "#5d6992" : "#d19583");
      if (j > 2) {
        box(x - d, y + j, d * .38, 1, night ? "#7985a6" : "#edb58e");
        box(x + d * .22, y + j, d * .18, 1, night ? "#4c5274" : "#a97c80");
        if (j > 8) box(x + d * .55, y + j, d * .39, 1, night ? "#303b57" : "#746780");
      }
      if (j < 5) box(x - d, y + j, 2 + rand(3), 1, night ? "#97a1b7" : "#ffe1aa");
    }
  }
  const tx = Math.floor(w * .567), ty = Math.floor(edge * .32);
  box(tx, ty, 5, edge - ty, "#4e4b66");
  box(tx + 1, ty + 2, 1, 2, night ? gilt : "#c2a39b");
  box(tx - 1, ty + 1, 7, 1, "#514868");
  line(tx, ty, tx - 3, ty - 4, "#554a67");
  for (let i = 0; i < 4; i++) box(tx - 1 + i * 2, ty - 1, 1, 2, "#514868");
  for (const [dx, dy] of [[-5, 6], [6, 3], [10, 7]] as const) {
    box(tx + dx, ty + dy, 4, edge - ty - dy, "#56536e");
    box(tx + dx, ty + dy, 1, 7, "#977686");
    box(tx + dx + 2, ty + dy + 1, 1, 2, night ? gilt : "#c2a39b");
    line(tx + dx, ty + dy, tx + dx + 1, ty + dy - 4, "#4e4b66", 2);
  }
  for (let x = 0; x < w; x += 3 + rand(3)) {
    const d = Math.abs(x - w / 2) / w;
    fir(p, x, edge + 4, Math.floor(9 + d * edge + rand(8)), true);
  }
  for (let x = 0; x < w; x += 3) {
    const y = edge - 4 + rand(4);
    box(x, y, 4, 11, "#38434b");
    box(x, y, 2, 5 + rand(5), "#495253");
    box(x, y - 2, 4, 2, "#405745");
    box(x, y - 2, 2 + rand(2), 1, "#8c944b");
  }
}

function waterway(p: Brush, scene: VillageScene) {
  const { width: w, height: h, level } = scene;
  const { box, line, oval } = p;
  const rand = scatter(8331);
  const x = Math.round(w * .5), y = Math.round(h * .175), foot = Math.round(h * .30);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const u = x + s * (8 + j * 4), v = y + rand(5);
      box(u - 2, v, 6, foot - v + 3, "#2c3843");
      box(u - 2, v, 4, foot - v - rand(5), "#48565c");
      box(u - 2, v - 1, 6, 2, moss);
      box(u - 2, v - 1, 3, 1, "#9fa65b");
      box(u - 2, v + 1, 1, rand(7), "#8ca960");
      for (let k = v + 6; k < foot; k += 5 + rand(5)) {
        const jx = u - 2 + rand(3);
        box(jx, k, 3, 5, "#303949");
        box(jx, k, 3, 1, "#697579");
        if (j % 2) box(jx, k + 1, 1, 3, "#6a8857");
      }
      if (j > 2) crown(p, u + s * 3, foot - 5, 6, s === 1 && j === 4);
    }
  }
  const river = (i: number) => foot + Math.round(Math.sin((x - i) / x * 3.8) * h * .09 + (x - i) * .17);
  for (let i = 0; i <= x; i++) {
    const v = river(i);
    box(i, v - 6, 1, 14, "#233438");
    box(i, v - 5, 1, 11, "#255360");
    box(i, v - 3, 1, 7, "#327686");
    box(i, v + 1, 1, 4, "#429295");
    if (rand(3) === 0) box(i, v + rand(7) - 3, 2 + rand(4), 1, "#82c5b7");
    if (rand(5) === 0) box(i, v + 5, 3, 1, "#739b70");
  }
  oval(x, foot + 3, 16, 8, "#254853");
  oval(x, foot + 3, 15, 6, "#397687");
  oval(x, foot + 3, 12, 4, "#63a6a4");
  // Two streams over a broken lip. Cool recessed stone shows through the
  // split. Pale rims spread into the pool where the water hits the rocks.
  box(x - 7, y, 15, foot - y, "#234559");
  for (const [dx, width] of [[-6, 8], [3, 4]] as const) {
    const u = x + dx;
    box(u, y, width, foot - y + 1, "#4b8fa2");
    box(u, y, width - 2, foot - y + 1, "#74bebd");
    box(u + 1, y + 2, 1, Math.floor((foot - y) * .64), "#a5ded1");
    box(u - 1, y, width + 1, 1, "#d4f1d7");
    box(u, y + 1, width - 1, 1, "#a4dbcf");
    for (let i = 0; i < width; i += 2) {
      const spray = rand(5);
      box(u + i, foot - spray, 1, spray + 1, "#abded0");
      oval(u + i, foot + rand(2), 3, 1, "#c8ebdb");
      box(u + i - 1, foot + 3 + rand(3), 3, 1, "#9cd9c8");
    }
  }
  for (const [dx, dy] of [[-12, 2], [-9, 4], [11, 6], [14, 4], [16, 3]] as const) {
    oval(x + dx, foot + dy, 2, 1, "#303949");
    box(x + dx - 1, foot + dy - 1, 2, 1, "#82918d");
  }
  // Old stones frame the fall. The last chapter completes the arch.
  if (level === 5) {
    oval(x, y - 6, 8, 8, "#25415b");
    box(x - 8, y - 6, 17, 7, "#25415b");
  }
  for (const s of [-1, 1]) {
    const u = x + s * 10;
    box(u - 2, y - 5, 5, 9, ink);
    box(u - 1, y - 5, 3, 8, "#808981");
    box(u - 2, y - 6, 5, 2, "#afad8d");
    if (level < 5) continue;
    line(u - 2, y - 5, u - 2, y - 11, ink, 5);
    line(u - 2, y - 11, x - 2, y - 17, ink, 5);
    line(u - 1, y - 8, x - 1, y - 16, "#bdceba", 3);
    line(u - 1, y - 9, u - 1, y - 1, "#8ab0b3", 3);
    line(u - 1, y - 11, x - 1, y - 17, "#f5f4ce", 2);
    line(x + s * 7, y - 1, x + s * 7, y - 8, "#9ff9ee");
    line(x + s * 7, y - 8, x, y - 12, "#9ff9ee");
    box(u - 1, y - 7, 3, 1, slate);
  }
  if (level === 5) {
    box(x - 2, y - 18, 5, 5, timber);
    oval(x, y - 16, 1, 2, gilt);
    box(x, y - 17, 1, 3, light);
    box(x - 1, y - 6, 3, 5, "#a4f6e1");
  }
}

function lanes(p: Brush, { width: w, height: h }: VillageScene) {
  const rand = scatter(173), { box, oval } = p;
  function gravel(x: number, y: number, r: number) {
    oval(x, y, r, 4, "#957555");
    oval(x, y - 1, r - 1, 3, "#ba935f");
    if (!rand(2)) box(x - r + rand(r * 2), y, 2 + rand(4), 1, "#dfb776");
    if (!rand(2)) box(x + r, y + 1, 1 + rand(2), 1, "#785a47");
  }
  for (const [, , , u, v] of places) {
    if (v < .3) continue;
    const x = Math.round(w * u), y = Math.round(h * v);
    const c = Math.round(w / 2);
    const d = c - x;
    for (let i = 0; i <= Math.abs(d); i++) {
      const bend = Math.round(4 * Math.sin(i * Math.PI / Math.abs(d)) + i * .06);
      gravel(x + i * Math.sign(d), y + bend, 3);
    }
  }
  // The climb to the bell tower crosses the brook. The eastern trail
  // curves behind the far bank towards the clan hall.
  for (let j = 0; j <= 45; j++) {
    const t = j / 45;
    for (const [u, v] of [[.237 + t * .188, .222 + t * .115], [.762 - t * .27, .259 + t * .164]] as const) {
      const x = Math.round(w * u), y = Math.round(h * v + Math.sin(t * Math.PI) * 3);
      gravel(x, y, 4);
      if (j % 4 === 1) box(x, y - 2, 3, 1, "#e1b172");
    }
  }
  const centerAt = (t: number) => Math.round(w * (.425 + (.075 + .031 * Math.sin(t * 16)) * Math.min(1, Math.max(0, (t - .37) / .064))));
  const radiusAt = (t: number) => t < .39 ? 5 : Math.round(7 + 4 * t + Math.max(0, 1 - Math.abs(t - .66) * 7) * 12);
  for (let y = Math.round(h * .335); y < h; y++) gravel(centerAt(y / h), y, radiusAt(y / h));
  // Pairs of worn pavers follow the bend. Side tracks carry more grass.
  for (let i = Math.round(h * .36); i < h; i += 4) {
    const center = centerAt(i / h), r = radiusAt(i / h);
    for (let j = 0; j < r * .27; j++) {
      const u = center - r + rand(r * 2), v = i + rand(3);
      box(u, v + 1, 4, 1, "#936949");
      box(u, v, 3, 1, "#ddb579");
      if (rand(3)) box(u + 1, v, 2, 1, "#e4c283");
    }
    for (const s of [-1, 1]) {
      const u = center + s * (r + 3 - rand(5));
      box(u, i, 3, 2, "#856e49");
      box(u - 1, i, 3, 1, "#dfb667");
      box(u + s, i - 1, 1, 1, "#758550");
    }
  }
  const x = Math.round(w * hero[0]), y = Math.round(h * hero[1]);
  oval(x + 2, y + 1, 11, 3, "#422a31aa");
  oval(x, y, 8, 2, "#382330");
}

function hillside(p: Brush, w: number, h: number) {
  const rand = scatter(553), { box, line, oval } = p;
  for (const s of [-1, 1]) {
    const left = s < 0;
    for (const [v, depth] of [[left ? .36 : .41, .255], [left ? .585 : .61, .26], [left ? .83 : .84, .19]] as const) {
      const y = Math.round(h * v), extent = Math.floor(w * depth);
      for (let i = 0; i <= extent; i++) {
        const x = left ? i : w - i;
        const k = Math.round(y + 5 * Math.sin(i / extent * Math.PI) - i * .12);
        box(x, k, 1, 6 + rand(3), "#253637");
        box(x, k, 1, 3 + rand(3), "#595752");
        box(x, k - 2, 1, 3 + rand(2), "#6b8149");
        if (i % 5 === 1) box(x, k - 1, 3, 1, "#a8a356");
      }
      for (let i = 8; i < extent; i += 8 + rand(5)) {
        const x = left ? i : w - i;
        if (i < extent * .65) fir(p, x, y + 3, Math.round(h * .077) + rand(8));
        if (h > 250 || i < extent * .7) crown(p, x, y + rand(5), 6 + rand(3), !rand(5));
      }
    }
    if (h <= 240) continue;
    // Split-rail fence rising along either bank, where the path narrows.
    for (const y of [left ? .54 : .56, left ? .77 : .79]) {
      const x = Math.round(w * (left ? .22 : .78)), v = Math.round(h * y);
      for (const k of [1, 4]) {
        line(x, v + k, x - 20 * s, v + k - 4, timber, 2);
        line(x, v + k, x - 20 * s, v + k - 4, brass);
      }
      for (let i = 0; i < 3; i++) {
        const u = x - i * 10 * s;
        box(u, v - 2 - i * 2, 3, 10, timber);
        box(u, v - 2 - i * 2, 2, 1, gilt);
      }
      oval(x - 24 * s, v + 2, 4, 2, slate);
      oval(x - 24 * s, v + 1, 3, 1, "#768173");
    }
  }
}

export function paintForest(p: Brush, scene: VillageScene) {
  const { width: w, height: h } = scene;
  const rand = scatter(740);
  const { box, oval } = p;
  box(0, 0, w, h, "#314b40");
  for (let i = 0; i < w * h / 29; i++) {
    const x = rand(w), y = rand(h);
    const dist = Math.abs(.5 - x / w);
    const color = dist > .39 ? "#243f3d" : dist > .32 ? "#405a41" : "#617949";
    oval(x, y, 4 + rand(10), 1 + rand(5), color);
    if (!rand(3)) oval(x, y - 2, 2 + rand(5), 1, dist > .35 ? moss : "#829151");
  }
  for (let i = 0; i < w * h / 42; i++) {
    const x = rand(w), y = rand(h);
    box(x - 1, y + 1, 4, 1, "#2f4940");
    box(x, y, 1, 2, "#809757");
    box(x + 2, y - 1, 1, 2, "#9ca75a");
    if (!rand(5)) box(x, y - 1, 2, 1, rand(2) ? "#e8d480" : "#dda088");
  }
  horizon(p, scene);
  hillside(p, w, h);
  lanes(p, scene);
  waterway(p, scene);
  bridge(p, Math.round(w * .425), Math.round(h * .369));
  for (const s of [0, 1]) {
    for (let y = Math.floor(h * .15); y < h + 18; y += 10 + rand(8)) {
      const x = s * w + (1 - 2 * s) * rand(10);
      fir(p, x, y, 24 + rand(22));
      if (rand(2)) crown(p, x + 5 - s * 10, y, 7 + rand(5), !rand(5));
    }
  }
}

function bridge({ box, line, oval }: Brush, x: number, y: number) {
  const rand = scatter(289);
  oval(x + 2, y + 3, 10, 9, "#162a3873");
  box(x - 7, y - 8, 15, 19, ink);
  for (let k = -4; k <= 4; k++) {
    const u = x - 6 + rand(2), v = y + k * 2;
    box(u, v, 13, 2, timber);
    box(u, v, 13, 1, Math.abs(k) < 3 ? "#d9a763" : brass);
    box(u + 2 + rand(6), v, 3, 1, "#9c6542");
    box(u + 1, v, 1, 1, "#634036");
  }
  for (const s of [-1, 1]) {
    const u = x + 7*s;
    for (const dy of [-9, 0, 9]) {
      box(u - 1, y + dy - 4, 3, 6, ink);
      box(u - 1, y + dy - 3, 2, 5, brick);
      box(u - 1, y + dy - 4, 3, 1, gilt);
      box(u - 1, y + dy - 2, 2, 1, brass);
      if (dy < 9) {
        line(u, y + dy - 2, u + s, y + dy + 3, ink, 2);
        line(u, y + dy - 2, u + s, y + dy + 3, "#be9159");
        line(u + s, y + dy + 3, u, y + dy + 6, "#e1b172");
      }
    }
  }
}

export function foreground(p: Brush, { width: w, height: h }: VillageScene) {
  const rand = scatter(83);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = (w / 2) + s * (w / 2 - i * 5), y = h - 15 + i * 3;
    crown(p, Math.round(x), y, 7 + rand(4));
  }
}
