/** Village art uses two display pixels per ink pixel. Shapes have hard,
 * integer edges, with translucent washes reserved for smoke and light. */
export type Point = readonly [number, number];
export const ink = "#171b27", timber = "#553836", brass = "#c9884d", gilt = "#f3c26c", light = "#fff2bc";
export const slate = "#383549", brick = "#79504a", moss = "#516849", jade = "#84ddbb";

export function brush(ctx: CanvasRenderingContext2D) {
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function line(x: number, y: number, u: number, v: number, color: string, size = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))));
    for (let i = 0; i <= n; i++) box(x + (u - x) * i / n, y + (v - y) * i / n, size, size, color);
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -h; i <= h; i++) {
      const r = Math.round(w * Math.sqrt(1 - (i / (h + .25)) ** 2));
      box(x - r, y + i, 2 * r + 1, 1, color);
    }
  }
  function glow(x: number, y: number, radius: number, color: string) {
    const lamp = ctx.createRadialGradient(x, y, 0, x, y, radius);
    lamp.addColorStop(0, color);
    lamp.addColorStop(1, color.slice(0, 7) + "00");
    ctx.fillStyle = lamp;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return { ctx, box, line, oval, glow };
}
export type Brush = ReturnType<typeof brush>;

// A local, repeatable brush for moss and stone. Never touches the game RNG.
export function scatter(seed: number) {
  return (range: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(range * seed / 4294967296);
  };
}

export const places = [
  ["trophy", "Trophies", "Trophy Hall", .237, .222],
  ["clan", "Clan Hall", "Guild Hall", .762, .259],
  ["sanctuary", "Beasts", "Beast Sanctuary", .207, .454],
  ["alchemy", "Alchemy", "Alchemist", .805, .498],
  ["training", "Training", "Training Grounds", .19, .681],
  ["smith", "Smith", "Blacksmith", .806, .71],
  ["guild", "Bounties", "Adventurer’s Guild", .25, .912],
  ["tavern", "Tavern", "Tavern", .735, .935],
] as const;
export type VillagePlace = typeof places[number][0];
export const hero: Point = [.444, .666], companion: Point = [.586, .685];

export interface VillageScene {
  width: number;
  height: number;
  level: number;
  night: boolean;
  weather: "clear" | "rain" | "leaves";
  clan: boolean;
}
