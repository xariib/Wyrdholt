import { Graphics, Sprite, Texture } from "pixi.js";

// One native-pixel painting per layout. Keep the hero lane, nameplates and feet clear.
const places = {
  greenfields: ["#130f1b", "#352434", "#755043", "#c58657", "#ffc463"],
  darkwood: ["#0e0b16", "#23202e", "#48434b", "#857481", "#ffb14f"],
  ashen: ["#1d192b", "#392836", "#835147", "#ee8054", "#ffb14d"],
  wisp_fen: ["#100f1c", "#201e2a", "#325056", "#7c9f96", "#75e3b4"],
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
        (glass ? "#da93ff" : marsh ? "#7affa4" : snow || sea ? "#96fffc" : zone === "darkwood" ? "#bdffed" : "#f58e71") +
        Math.max(0, 19 - Math.floor((16 * j) / (g - 10)))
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
  // Reserve 52 CSS px for the quest strip above the 23-cell disc.
  const openSky = g - 114 - 11 >= 26;
  if (zone === "greenfields" && openSky) {
    // A red moon over the mill. Keep it away from the blades and the melee.
    const mx = Math.floor(w * .7), my = g - 114;
    halo(mx, my, 35, "#aa3839");
    for (let j = -11; j <= 11; j++) {
      const r = Math.floor(Math.sqrt(130 - j*j));
      rect(mx - r, my + j, 2*r+1, 1, j < -4 ? "#faad6b" : j < 5 ? "#e6794c" : "#b7473d");
      if (j < 4) rect(mx - r, my + j, 1, 1, "#ffc881");
    }
    for (const [dx,dy,length] of [[-21,-4,16],[-16,-3,26],[4,4,22],[-13,7,30],[-5,9,21]] as const) {
      rect(mx+dx,my+dy,length,1,"#482339ae");
    }
    for (const [dx,dy] of [[-24,9],[-14,13],[-29,15],[11,8]] as const) {
      rect(mx+dx-2,my+dy,2,1,ink);
      rect(mx+dx,my+dy+1,1,1,ink);
      rect(mx+dx+1,my+dy,2,1,ink);
    }
  }
  // Waylights are on the far bank. They remain visible even on short screens.
  const lights: [number, number][] = [];
  for (const sign of [-1, 1]) {
    const x = sign === 1 ? w - 10 : 11,
      y = g - (sign === 1 ? 52 : 63);
    if (sea) {
      for (let i=0; i<5; i++) {
        const height = 14 + next(30);
        for (let j=0; j<height; j++) {
          const u = x + i*3 - 6 + Math.round(2*Math.sin((j+i*3)/5));
          rect(u,g-6-j,3,1,shade);
          rect(u+1,g-6-j,1,1,j===height-1 ? rim : base);
        }
      }
      halo(x,y,12,glow);
      lights.push([x,y]);
      continue;
    }
    const stone = fire || snow || glass;
    if (sign === 1 && !stone) {
      // Mark the old road with a leaning grave and two votive candles.
      if (zone === "greenfields") {
        for (let j = 0; j < 37; j++) {
          const u = x - 2 + Math.floor(j/10), v = g - 43 + j;
          rect(u-2,v,5,1,ink);
          rect(u-2,v,1,1,base);
          if (j === 8 || j === 9 || j === 10) rect(u-8,v,15,1,ink);
          if (j === 8) rect(u-8,v,15,1,base);
        }
        rect(x-7,g-14,14,7,ink);
        rect(x-6,g-14,12,1,base);
        for (const dx of [-5,4]) {
          const v = g - (dx < 0 ? 18 : 20);
          rect(x+dx,v,2,g-14-v,rim);
          rect(x+dx,v-3,1,3,"#ffe38b");
          halo(x+dx,v-1,8,glow);
        }
        continue;
      }
      // A broken timber with bracket fungi or ghost lights.
      const top = g - (marsh ? 32 : 40);
      rect(x - 4, top, 9, g - top - 8, ink);
      rect(x - 3, top, 3, g - top - 12, shade);
      rect(x + 1, top - 5, 3, 7, ink);
      rect(x - 3, top + 2, 1, 7, base);
      for (let j = 0; j < 3; j++) {
        const u = x + (j % 2 ? 4 : -5),
          v = top + j * 8;
        if (zone === "darkwood") {
          rect(u - 3, v, 7, 2, shade);
          rect(u - 2, v - 1, 5, 1, base);
          rect(u - 2, v + 2, 4, 1, rim);
        } else {
          rect(u, v - 7, 1, 8, base);
          rect(u - 1, v - 8, 3, 2, rim);
          rect(u, v - 9, 1, 2, "#fff9ce");
        }
      }
      if (marsh) {
        halo(x, top - 15, 16, glow);
        lights.push([x, top - 15]);
      }
      continue;
    }
    for (let i = 0; i < (stone ? 5 : 3); i++) {
      const b = g - 14 - i * 7;
      rect(x - 5 + i * 0.5, b, 11 - i, 7, ink);
      rect(x - 4 + i * 0.5, b, 5, 6, shade);
      rect(x - 4 + i * 0.5, b, 1, 6, base);
      rect(x - 4 + i * 0.5, b, 6 - i, 1, stone ? base : shade);
    }
    const foot = g - 17;
    if (stone) {
      rect(x - 3, y + 1, 7, foot - y, ink);
      rect(x - 2, y + 2, 3, foot - y - 2, base);
      for (let k = 0; k < 3; k++) rect(x - 3, y + 12 + k * 7, 6, 1, shade);
      rect(x - 5, y + 4, 11, 3, ink);
      rect(x - 5, y + 4, 10, 1, rim);
      for (let k = 0; k < 7; k++) rect(x - 3 + Math.abs(k - 3), y - 6 + k, 7 - 2 * Math.abs(k - 3), 1, rim);
      rect(x - 1, y - 4, 2, 4, "#fff8df");
    } else {
      const px = x + sign * 7;
      rect(px - 1, y - 17, 3, foot - y + 18, ink);
      rect(px, y - 14, 1, foot - y + 13, "#634536");
      rect(Math.min(px, x) - 2, y - 14, 12, 2, ink);
      rect(x, y - 13, 1, 10, "#48372f");
      for (let i = 0; i < 5; i++) rect(px - sign * i, y - 9 - i, 2, 2, ink);
      rect(x - 3, y - 4, 7, 9, ink);
      rect(x - 4, y - 4, 9, 2, ink);
      rect(x - 2, y - 5, 5, 1, "#b58449");
      rect(x - 2, y - 2, 5, 6, "#d36436");
      rect(x - 1, y - 2, 3, 5, glow);
      rect(x, y - 1, 1, 3, "#fff9ce");
      rect(x - 1, y + 5, 3, 1, "#bb7747");
      rect(px - 2, foot - 9, 6, 9, ink);
      rect(px - 1, foot - 8, 2, 5, shade);
    }
    if (!openSky && zone === "greenfields" && sign === -1) {
      // The short camera crops out the sky. A raven perches on the lamp bracket.
      const bird = [
        "       +##   ",
        "      ##*##  ",
        "     ######++",
        "   +++####   ",
        "  #+#..###   ",
        " ##...###    ",
        "###.####     ",
        "##   # #     ",
      ];
      bird.forEach((row,j) => {
        for (let i=0; i<row.length; i++) {
          const pixel = row[i];
          if (pixel !== " ") rect(x-7+i,y-14-bird.length+j,1,1,
            pixel === "*" ? glow : pixel === "+" ? "#88758a" : pixel === "." ? "#373345" : "#100c17");
        }
      });
    }
    halo(x, y - 1, 21, glow);
    lights.push([x, y - 1]);
    for (let i = 0; i < 10; i++) {
      const u = x + next(18) - 9,
        v = foot - next(7);
      rect(u - 2, v, 6, 4, ink);
      rect(u - 1, v - 1, 4, 2, base);
      rect(u, v - 1, 3, 1, snow ? rim : shade);
    }
  }
  // Foreground clusters stay below battle information, including on the shortest crop.
  const floor = Math.min(h - 1, g + 25);
  for (let y = floor; y < h; y++)
    rect(
      0,
      y,
      w,
      1,
      ink +
        Math.min(186, (y - floor) * 6)
          .toString(16)
          .padStart(2, "0")
    );
  for (let i = 0; i < w / 3; i++) {
    const x = next(w),
      edge = Math.abs((2 * x) / w - 1);
    const y = Math.max(floor, h - 4 - next(6) - Math.round(edge ** 5 * 10));
    const a = 3 + next(9),
      b = 2 + next(4);
    rect(x - a, y, a * 2, h - y, ink);
    rect(x - a + 2, y - b, a + 3, b + 1, shade);
    rect(x - a + 2, y - b, a + 1, 1, base);
    if (sea) {
      if (i%6) continue;
      for (let j=0; j<9; j++) {
        const u = x + Math.round(2*Math.sin(j/2));
        rect(u,y-j,2,1,"#a34c5e");
        if (j>3) rect(u+j-4,y-j,1,1,"#ff8b76");
      }
      rect(x-2,y-9,2,1,"#ffb87c");
    } else if (fire || snow || glass) {
      const size = 2 + next(9);
      for (let j = 0; j < size; j++) {
        const d = Math.floor(j / 3),
          u = x - Math.floor(j / 4);
        rect(u - d, y - size + j, d * 2 + 1, 1, shade);
        rect(u - d, y - size + j, d + 1, 1, base);
        rect(u - d, y - size + j, 1, 1, snow ? rim : glow);
      }
    } else {
      const n = 4 + next(9);
      rect(x, y - n, 1, n, base);
      for (let j = 1; j < n - 1; j += 3) {
        const d = j % 2 ? 1 : -1;
        rect(x + (d > 0 ? 0 : -3), y - j, 4, 1, base);
        rect(x + d * 3 - 1, y - j - 1, 3, 1, shade);
      }
      if (marsh && i % 4 === 0) {
        rect(x - 2, y - n, 5, 2, rim);
        rect(x - 1, y - n - 1, 3, 1, glow);
        rect(x, y - n + 1, 1, 1, "#fff5b9");
      }
    }
  }
  // Broken ironwork in the near corners, outside the health bars.
  if (!sea && !snow && !marsh) {
    for (const direction of [-1,1]) {
      const edgeX = (i: number) => direction > 0 ? i : w-1-i;
      const length = Math.min(42,Math.floor(w/4));
      for (let i=0; i<length; i++) {
        const y = Math.max(floor+4,h-16+Math.floor(i/4));
        rect(edgeX(i),y,1,3,ink);
        rect(edgeX(i),y,1,1,base);
        if (i%10 !== 4) continue;
        const u = edgeX(i);
        rect(u-1,y-6,3,23,ink);
        rect(u-2,y-7,5,2,ink);
        rect(u-1,y-9,3,2,ink);
        rect(u,y-11,1,2,ink);
        rect(u-1,y-8,1,3,base);
        rect(u-1,y+2,1,7,shade);
      }
    }
  }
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
        for (let j=0; j<4; j++) {
          const f = (t + j*13 + x) % 52;
          const u = x + Math.round(3*Math.sin(f/5+j)), v = y + 22 - f*2;
          sparks.rect(u,v,2,1).rect(u-1,v+1,1,2).rect(u+2,v+1,1,2).rect(u,v+3,2,1)
            .fill({color:glow,alpha:.6*Math.sin(f*Math.PI/52)});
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
