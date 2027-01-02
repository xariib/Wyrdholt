import { Graphics, Sprite, Texture } from "pixi.js";

// One native-pixel painting per layout. Keep the hero lane, nameplates and feet clear.
const places = {
  ironroot_pass: ["#1a1424", "#332739", "#623843", "#d78b5e", "#ffa75b"],
  moonveil_marsh: ["#131b30", "#243746", "#438173", "#d0b38b", "#97e9ba"],
  greenfields: ["#172d33", "#33503c", "#69974e", "#fac864", "#ffd894"],
  darkwood: ["#111a27", "#243435", "#447069", "#74c3aa", "#ffd276"],
  ashen: ["#1d192b", "#392836", "#835147", "#ee8054", "#ffb14d"],
  wisp_fen: ["#141c33", "#1f3443", "#377371", "#97cbb3", "#64ffc3"],
  cinder_spire: ["#1a172b", "#3e293c", "#794452", "#ea8251", "#ff7750"],
  worldtree: ["#190f1e", "#402131", "#803736", "#ef852e", "#ffe795"],
  hollow_realm: ["#1a102a", "#382640", "#684574", "#cea1cf", "#ffcb81"],
  sunken_kingdom: ["#0b1930", "#173352", "#217b83", "#70daca", "#92fff3"],
  frostveil_peaks: ["#131e3a", "#243759", "#527597", "#b6e0ed", "#81f6ed"],
} as const;
export type Trail = keyof typeof places;
export function isTrail(id: string): id is Trail {
  return Object.prototype.hasOwnProperty.call(places, id);
}

export function trailLight(zone: Trail, w: number, h: number, g: number) {
  const [ink, shade, base, rim, glow] = places[zone];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  const rect = (x: number, y: number, a: number, b: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), a, b);
  };
  let s = 327;
  const next = (n: number) => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) % n;
  const halo = (x: number, y: number, r: number, tone: string) => {
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, tone + "98");
    light.addColorStop(0.33, tone + "39");
    light.addColorStop(1, tone + "00");
    c.fillStyle = light;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  const glass = zone === "hollow_realm" || zone === "worldtree", sea = zone === "sunken_kingdom", snow = zone === "frostveil_peaks",
    marsh = zone === "wisp_fen",
    fire = zone === "ashen" || zone === "cinder_spire";
  // A cool recess along the edge, with broad shafts broken into stepped bands.
  const veil = c.createLinearGradient(0, 0, w, 0);
  veil.addColorStop(0, ink + "a0");
  veil.addColorStop(0.35, ink + "00");
  veil.addColorStop(0.7, ink + "08");
  veil.addColorStop(1, ink + "9c");
  c.fillStyle = veil;
  c.fillRect(0, 0, w, h);
  if (!fire)
    for (let j = 0; j < g - 10; j++) {
      const x = Math.floor(w * 0.5 - j * 0.48);
      const color =
        (glass ? "#da93ff" : marsh ? "#7affa4" : snow || sea ? "#96fffc" : zone === "darkwood" ? "#bdffed" : "#ffedb5") +
        Math.max(0, 32 - 2 * Math.floor((16 * j) / (g - 10)))
          .toString(16)
          .padStart(2, "0");
      rect(x, j, 12 + Math.floor(j / 9), 1, color);
      rect(x + 19 + Math.floor(j / 9), j, 4, 1, color);
      rect(x + 51 + Math.floor(j / 8), j, 2 + Math.floor(j / 28), 1, color);
    }
  for (let i = 0; i < 36; i++) {
    const y = g - 8 - next(31);
    rect(next(w), y, 6 + next(45), 1 + next(3), fire ? "#ea73300c" : rim + "0d");
  }
  const lights = paintBanks(zone, w, h, g, rect, halo, next);
  const texture = Texture.from({ resource: canvas, scaleMode: "nearest" });
  const plate = new Sprite(texture);
  const sparks = new Graphics();
  let last = -1;
  function paint(time: number, quiet: boolean) {
    const t = quiet ? 0 : Math.floor(time / 125);
    if (last === t) return;
    last = t;
    sparks.clear();
    for (const [x, y] of lights) {
      if (sea) {
        for (let j = 0; j < 4; j++) {
          const f = (t + j * 13 + x) % 52;
          const u = x + Math.round(3 * Math.sin(f / 5 + j)), v = y + 22 - f * 2;
          sparks.rect(u, v, 2, 1).rect(u - 1, v + 1, 1, 2).rect(u + 2, v + 1, 1, 2).rect(u, v + 3, 2, 1)
            .fill({ color: glow, alpha: .6 * Math.sin(f * Math.PI / 52) });
        }
        continue;
      }
      const pulse = Math.sin(t * 0.71 + x);
      sparks.rect(x - 1, y - 1, 3, 3).fill({ color: 0xfff6cf, alpha: 0.4 + pulse * 0.22 });
      for (let j = 0; j < 4; j++) {
        const f = (t + j * 9 + x) % 32;
        sparks
          .rect(x + Math.round(Math.sin(f * 0.18 + j) * 5), y - 3 - f, 1, 1)
          .fill({ color: glow, alpha: Math.sin((f * Math.PI) / 32) * 0.85 });
      }
    }
  }
  return { texture, plate, sparks, paint };
}

// Draw once per layout. Return the native positions of lamps and vents so
// the moving pixels still originate in the artwork on every crop.
function paintBanks(
  zone: Trail, w: number, h: number, g: number,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
  halo: (x: number, y: number, r: number, tone: string) => void,
  next: (n: number) => number,
) {
  const [ink, shade, base, rim, glow] = places[zone];
  const sea = zone === "sunken_kingdom", snow = zone === "frostveil_peaks", marsh = zone === "wisp_fen";
  const stroke = (x: number, y: number, u: number, v: number, color: string, width = 1) => {
    const length = Math.max(1, Math.abs(u - x), Math.abs(v - y));
    for (let i = 0; i <= length; i++)
      rect(x + (u - x) * i / length, y + (v - y) * i / length, width, 1, color);
  };
  const stone = (x: number, y: number, w: number, h: number, face: string = base) => {
    const cut = Math.floor(w / 3);
    for (let i = 0; i < h; i++) {
      const left = Math.max(0, cut - 2 * i);
      const right = Math.max(0, cut - i);
      rect(x + left, y + i, w - left - right, 1, ink);
      rect(x + left, y + i, w - cut - left - Math.floor(i / 2), 1, i < 2 ? face : shade);
      if (i > 1 && i < h - 1) rect(x + left, y + i, 1, 1, face);
    }
    rect(x + w - cut, y + 1, cut - 1, 1, shade);
  };
  const grass = (x: number, y: number, size: number, color: string) => {
    for (const dx of [-5, 1, 6]) {
      const h = size - Math.floor(Math.abs(dx) / 2);
      stroke(x, y, x + Math.round(dx / 2), y - Math.floor(h * .64), shade, 2);
      stroke(x + Math.round(dx / 2), y - Math.floor(h * .64), x + dx, y - h, color);
      stroke(x, y, x + Math.round(dx / 2), y - Math.floor(h * .64), color);
    }
  };
  const grain = (x: number, y: number, size: number, d: number) => {
    stroke(x, y, x + d * 2, y - size, "#8e7c44");
    for (let i = 0; i < 4; i++) {
      const a = x + d * (2 + Math.floor(i / 2));
      rect(a, y - size - i * 2, 2, 2, "#b18a49");
      rect(a + (i % 2 ? 1 : -1), y - size - i * 2, 1, 1, "#f2cd76");
    }
    rect(x + d * 4, y - size - 8, 1, 2, "#d0a652");
  };
  const shelf = (x: number, y: number, w: number) => {
    rect(x + 2, y - 2, w - 4, 4, "#713632");
    rect(x, y - 1, w, 2, "#ac4e31");
    rect(x + 1, y + 1, w - 2, 1, "#fab560");
    rect(x + 2, y - 2, w - 5, 1, "#e07f36");
    rect(x + 3, y + 2, w - 5, 1, "#61332d");
  };
  const coral = (x: number, y: number, size: number) => {
    const branch = (x: number, y: number, d: number, n: number) => {
      const bend = y - Math.floor(n / 2);
      stroke(x, y, x + d, bend, "#753c59", 3);
      stroke(x + d, bend, x + d, y - n, "#bf5061", 2);
      stroke(x, y - 1, x + d, bend - 1, "#ec7064");
      rect(x + d, y - n, 2, 2, "#ffa277");
    };
    branch(x, y, -2, size);
    branch(x, y - 3, 5, size - 4);
    branch(x - 1, y - 6, -6, size - 7);
    branch(x - 2, y - size + 5, 3, 5);
  };
  const crystal = (x: number, y: number, h: number, d: number) => {
    for (let j = 0; j < h; j++) {
      const u = x + Math.floor(j * d / h);
      const span = Math.min(3, h - j - 1, 1 + Math.floor(j / 2));
      rect(u - span, y - j, 2 * span + 1, 1, shade);
      rect(u - span, y - j, span + 1, 1, base);
      if (j > h / 3) rect(u - span, y - j, 1, 1, rim);
      if (j >= h - 3) rect(u, y - j, 1, 1, "#fff3e1");
    }
  };
  const root = (x: number, y: number, d: number, length: number) => {
    for (let j = 0; j < length; j++) {
      const u = x + d * j, v = y + Math.floor(4 * Math.sin(j * .31));
      rect(u, v, 1, 6, ink);
      rect(u, v, 1, 2, shade);
      if (j % 17 < 9) rect(u, v, 1, 1, base);
    }
  };
  const lights: [number, number][] = [];
  const light = (x: number, y: number, r: number) => {
    halo(x, y, r, glow);
    lights.push([x, y]);
  };
  const lamp = (x: number, y: number) => {
    const iron = "#653a2b";
    rect(x - 2, y - 8, 5, 6, ink);
    rect(x - 1, y - 7, 3, 3, iron);
    rect(x - 4, y - 4, 9, 10, ink);
    rect(x - 3, y - 3, 7, 8, iron);
    rect(x - 3, y - 3, 6, 6, marsh ? base : "#cf6234");
    rect(x - 2, y - 2, 4, 5, glow);
    rect(x - 1, y - 1, 2, 3, "#fff9ce");
    rect(x + 1, y - 3, 1, 7, iron);
    rect(x - 5, y - 5, 11, 2, ink);
    rect(x - 3, y - 6, 6, 1, "#b88b54");
    rect(x - 3, y + 4, 5, 1, "#b88b54");
    rect(x - 1, y + 6, 3, 2, ink);
    light(x, y, 17);
  };
  const flame = (x: number, y: number) => {
    stroke(x - 2, y + 2, x, y - 6, "#bc4c2b", 3);
    stroke(x - 2, y + 2, x - 3, y - 2, rim, 2);
    rect(x - 1, y - 3, 3, 6, glow);
    rect(x - 1, y, 2, 3, "#fff3bd");
    light(x, y, 16);
  };

  // Keep the silhouettes off the mill sails and the sunken doorway.
  if (zone === "greenfields") {
    const x = Math.round(w * .68);
    for (const [u, v, size] of [[x, g - 108, 5], [x + 12, g - 115, 3], [x + 22, g - 113, 2]] as const) {
      stroke(u - size, v - 1, u - 2, v - 1, "#45404c");
      stroke(u - 2, v - 1, u, v + 1, "#45404c");
      stroke(u + 1, v, u + size, v - 2, "#45404c");
    }
  } else if (sea) {
    for (const [x, y, d] of [[24, g - 84, 1], [10, g - 91, 1], [w - 19, g - 97, -1]] as const) {
      rect(x - 4, y - 1, 8, 3, "#102e43");
      rect(x - 2, y - 2, 4, 5, "#102e43");
      rect(x - 2, y - 2, 4, 1, "#3b7c87");
      stroke(x - d * 4, y, x - d * 7, y + 2, "#102e43");
      stroke(x - d * 4, y, x - d * 7, y - 2, "#102e43");
    }
  }
  // Landmarks are visible between the side dressing even in a 160-unit crop.
  // The left bank carries the taller silhouette, the right edge a low echo.
  for (const left of [true, false]) {
    const x = left ? 10 : w - 8, y = g - 4;
    rect(x - 9, y - 1, 19, 2, ink + "96");
    rect(x - 7, y + 1, 14, 1, ink + "58");
    if (sea) {
      // A branching fan and an oyster on the ruins of the lower stair.
      for (let i = 0; i < (left ? 1 : 4); i++) {
        const height = 13 + next(17);
        for (let j = 0; j < height; j++) {
          const u = x + i * 4 - 7 + Math.round(2 * Math.sin((j + i * 3) / 5));
          rect(u, y - j - 3, j < height - 4 ? 3 : 1, 1, shade);
          rect(u, y - j - 3, 1, 1, j > height - 6 ? "#49b8a5" : base);
        }
      }
      coral(left ? x - 5 : x + 1, y - 5, left ? 24 : 15);
      if (left) {
        stroke(x - 4, y - 32, x + 1, y - 27, base, 5);
        rect(x + 4, y - 27, 4, 4, "#ddffee");
        stroke(x - 1, y - 22, x + 9, y - 22, rim);
        rect(x + 1, y - 21, 6, 2, base);
      }
      light(x + (left ? 5 : 0), y - (left ? 25 : 16), 12);
    } else if (zone === "greenfields" || marsh) {
      const top = y - (left ? 63 : 28);
      const post = left ? x - 4 : x + 2;
      // Split oak fence stiles, with two iron bands and a hanging light.
      rect(post - 3, top, 7, y - top, ink);
      rect(post - 2, top, 4, y - top - 4, "#55372e");
      rect(post - 2, top + 2, 1, 14, "#a17b49");
      rect(post - 1, top + 19, 1, 9, "#93663d");
      for (const v of [top + 8, y - 16]) {
        rect(post - 4, v, 9, 3, ink);
        rect(post - 3, v, 4, 1, "#877360");
      }
      if (left) {
        rect(post - 4, top + 3, 18, 3, ink);
        rect(post - 3, top + 3, 15, 1, "#a37b52");
        stroke(post + 2, top + 14, post + 9, top + 6, ink, 2);
        rect(post + 11, top + 6, 1, 8, ink);
        lamp(post + 11, top + 20);
      } else {
        stroke(post - 8, top + 15, post + 6, top + 10, ink, 5);
        if (marsh) {
          light(x - 4, top - 11, 13);
          rect(x - 5, top - 12, 2, 3, "#d6ffde");
        } else {
          // A robin on the stile with a long, tilted tail.
          stroke(post + 1, top - 4, post + 6, top - 8, ink, 2);
          rect(post - 4, top - 6, 7, 5, ink);
          rect(post - 5, top - 9, 5, 5, ink);
          rect(post - 5, top - 5, 3, 3, "#d27641");
          rect(post - 7, top - 7, 2, 1, "#f5be66");
          rect(post - 4, top - 8, 1, 1, "#ffda8b");
          rect(post - 2, top - 1, 1, 1, ink);
        }
      }
      // The left bank has moving reeds or poppies on top of the oak post.
      if (marsh && !left) {
        for (let i = 0; i < 3; i++) {
          const u = x - 6 + i * 5, v = y - 14 - next(13);
          stroke(x, y, u, v, "#619077");
          rect(u - 1, v - 5, 3, 7, "#824635");
          rect(u - 1, v - 5, 1, 5, "#c5844f");
        }
      } else if (!marsh && !left) {
        grain(x, y, 9, -1);
        grain(x + 3, y, 15, 1);
      }
    } else if (zone === "darkwood") {
      const top = y - (left ? 57 : 31);
      for (let j = top; j < y; j++) {
        const u = x - 7 + Math.round(3 * Math.sin(j / 8));
        rect(u, j, 12, 1, ink);
        rect(u + 2, j, 4, 1, "#392c30");
        if (j % 12 < 8) rect(u + 5, j, 1, 1, "#73503b");
      }
      if (left) {
        stroke(x - 3, top + 15, x + 5, top + 4, ink, 6);
        stroke(x + 5, top + 5, x + 13, top + 4, ink, 4);
        stroke(x + 8, top + 5, x + 12, top + 5, ink, 2);
        stroke(x + 5, top + 3, x + 13, top + 2, base, 2);
        rect(x + 10, top + 6, 1, 10, "#9d926b");
        lamp(x + 10, top + 22);
      }
      shelf(x - 8, top + 5, 10);
      if (!left) {
        shelf(x + 1, y - 20, 11);
        shelf(x + 3, y - 14, 7);
      }
      shelf(x - 7, y - 10, 9);
    } else if (snow) {
      if (left) {
        for (let j = 0; j < 5; j++) {
          const u = x + 1, v = y - 28 - 8 * j;
          for (let i = 0; i < 14; i++) {
            const span = Math.round(i * (9 - j) / 11);
            rect(u - span, v + i, 2 * span + 1, 1, shade);
            if (i < 11) rect(u - span, v + i, span + 1, 1, base);
            if (i < 9) rect(u - span, v + i, Math.max(1, span + 1 - i % 3), 1, rim);
            if (i > 6 && i < 12) rect(u + span - 1, v + i, 2, 1, base);
          }
        }
        rect(x, y - 15, 3, 12, ink);
      }
      if (!left) {
        crystal(x + 1, y - 6, 25, -5);
        crystal(x + 3, y - 5, 16, 5);
        light(x + 1, y - 15, 14);
      }
    } else if (zone === "worldtree") {
      const top = y - (left ? 29 : 19);
      root(x - 8, y - 8, 1, 19);
      for (const j of [-5, 0, 4]) {
        const v = top + Math.abs(j) * 2;
        rect(x + j - 1, v, 4, y - v - 4, "#743e34");
        rect(x + j, v, 2, y - v - 6, "#d29453");
        rect(x + j, v - 3, 1, 3, "#fff3ad");
      }
      flame(x, top - 3);
    } else if (zone === "hollow_realm") {
      crystal(x, y - 6, left ? 43 : 24, left ? -4 : 4);
      if (!left) {
        crystal(x + 2, y - 8, 20, 6);
        crystal(x - 2, y - 5, 16, -6);
      }
      light(x, y - 16, 10);
    } else {
      const top = y - (left ? 51 : 26);
      // Soot-streaked ore, or a forked iron brazier on the Spire.
      if (zone === "ashen") {
        for (let j = 0; j < (left ? 6 : 3); j++) stone(x - 9 + j, y - 8 * (j + 1), 19 - j * 2, 8);
        for (let j = 0; j < 4; j++) {
          rect(x + j, top + 7 + j * 3, 2, 4, "#cf573b");
          rect(x + j, top + 7 + j * 3, 1, 2, rim);
        }
      } else {
        rect(x - 3, top + 5, 7, y - top - 7, ink);
        rect(x - 2, top + 6, 2, y - top - 10, base);
        for (const d of [-1, 1]) {
          stroke(x, top + 12, x + 6 * d, top + 3, ink, 3);
          rect(x + 6 * d, top - 3, 2, 8, ink);
          rect(x + 6 * d, top - 3, 1, 5, base);
        }
        rect(x - 6, top + 3, 14, 3, ink);
        rect(x - 4, top + 3, 9, 1, rim);
        for (const v of [top + 13, y - 8]) {
          rect(x - 4, v, 9, 3, ink);
          rect(x - 4, v, 6, 1, "#bb7057");
        }
      }
      flame(x, top);
    }
    stone(x - 9, y - 6, 12, 6, snow ? rim : base);
    stone(x + 2, y - 4, 9, 5, snow ? rim : base);
    if (!left && (marsh || zone === "greenfields" || zone === "darkwood")) grass(x - 6, y, 13, base);
  }

  // Group silhouettes in the corners. The open centre shows the painted trail
  // through to its near edge. Vital bars end well above the near bank.
  const floor = g + 16;
  for (let y = floor; y < h; y++)
    rect(0, y, w, 1, ink + Math.min(164, (y - floor) * 6).toString(16).padStart(2, "0"));
  for (const side of [-1, 1]) {
    const length = Math.floor(w * (side === -1 ? .33 : .24));
    for (let i = length; i >= 0; i -= 7 + next(5)) {
      const x = side === -1 ? i : w - i;
      const y = h - 2 - Math.floor(11 * (1 - i / length) ** 2) - next(3);
      if (y < floor) continue;
      if (sea && i < 11) coral(x, y + 1, 14);
      else if (marsh || zone === "greenfields" || zone === "darkwood") {
        grass(x, y + 2, 7 + next(7), shade);
        if (i < 22 && zone === "greenfields") grain(x, y + 3, 7 + next(4), side);
        if (i < 18 && zone === "darkwood") shelf(x - 1, y - 1, 9);
      } else if (zone === "hollow_realm" && i < 24) crystal(x, y + 4, 13, side * 4);
      else if (zone === "worldtree") root(x, y - 2, side, 22);
      const span = 6 + next(6);
      rect(x - span, y + 3, span * 2, h - y, ink);
      stone(x - span, y, span * 2, 6, snow ? (i < 20 ? rim : base) : (i < 16 ? base : shade));
    }
  }
  return lights;
}
