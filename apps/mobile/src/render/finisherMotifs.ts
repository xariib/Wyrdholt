import type { Graphics } from "pixi.js";
import { PALETTE } from "./pixelArt";
import { finisherGlyphs, type FinisherId } from "../art/finisherGlyphs";

export type Feet = readonly [number, number];
const INK = PALETTE.K!, STEEL = PALETTE.I!, GOLD = PALETTE.Y!, SUN = PALETTE.Q!, LIGHT = PALETTE.W!;
const ICE = PALETTE.O!, BLUE = PALETTE.J!, GLASS = PALETTE.u!, LEAF = PALETTE.X!, LIME = PALETTE.h!;
const BLOOD = PALETTE.V!, ROSE = PALETTE.N!, FIRE = PALETTE.q!, COAL = PALETTE.e!, ROCK = PALETTE.i!, SILK = PALETTE.G!;
const JADE = "#5edbd1"; // Palm trail in attackEffects.ts

function bar(g: Graphics, x: number, y: number, w: number, h: number, color: string): void {
  g.rect(Math.round(x), Math.round(y), w, h).fill(color);
}

function line(g: Graphics, x: number, y: number, u: number, v: number, color: string, width = 1): void {
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y)) / width));
  for (let i = 0; i <= count; i++) {
    g.rect(Math.round(x + (u - x) * i / count), Math.round(y + (v - y) * i / count), width, width);
  }
  g.fill(color);
}

function spark(g: Graphics, x: number, y: number, color: string): void {
  g.rect(x - 2, y, 5, 1).rect(x, y - 2, 1, 5).fill(color);
  bar(g, x, y, 1, 1, LIGHT);
}

// Batch each pigment once. A one-pixel silhouette separates these from detailed armor.
type Runs = Map<string, number[]>;
const stamps = new Map<FinisherId, Runs>();

function stamp(g: Graphics, id: FinisherId, x: number, y: number): void {
  let runs = stamps.get(id);
  if (!runs) {
    runs = new Map();
    stamps.set(id, runs);
    for (const [j, row] of finisherGlyphs[id].split(" ").entries()) {
      for (let i = 0; i < row.length;) {
        const start = i, pigment = row[i++]!;
        while (row[i] === pigment) i++;
        if (pigment === ".") continue;
        if (!runs.has(pigment)) runs.set(pigment, []);
        runs.get(pigment)!.push(start - 6, j - 6, i - start);
      }
    }
  }
  for (const pixels of runs.values()) {
    for (let i = 0; i < pixels.length; i += 3)
      g.rect(x + pixels[i]! - 1, y + pixels[i + 1]! - 1, pixels[i + 2]! + 2, 3);
  }
  g.fill(INK);
  for (const [pigment, pixels] of runs) {
    for (let i = 0; i < pixels.length; i += 3)
      g.rect(x + pixels[i]!, y + pixels[i + 1]!, pixels[i + 2]!, 1);
    g.fill(PALETTE[pigment]!);
  }
}

// The seal sits behind the off hand, away from damage numbers and ground bars.
export function windup(g: Graphics, id: FinisherId, [hx, ground]: Feet, k: number, quiet: boolean): void {
  const x = Math.max(14, hx - 19), y = ground - 20;
  stamp(g, id, x, y);
  if (quiet) return;
  const pulse = k <= 3 ? k : 6 - k;
  for (const s of [-1, 1]) {
    const edge = x + s * 9;
    switch (id) {
      case "finisher_crimson_harvest":
        bar(g, x + s * 3, y + 7 + (k + s + 1) % 6, 2, 3, ROSE); break;
      case "finisher_living_fortress":
        bar(g, edge, y + 2 - pulse * 2, 2, 5 + pulse * 2, STEEL); break;
      case "finisher_anvil_heart":
        spark(g, x + s * (5 + pulse), y - 7 - pulse, FIRE); break;
      case "finisher_earthshatter":
        line(g, x + s * 2, y + 8, x + s * (7 + pulse), y + 9 + pulse, FIRE); break;
      case "finisher_wildfire":
        bar(g, edge - s * pulse, y - 4 - k, 2, 3, k < 3 ? SUN : FIRE); break;
      case "finisher_mirror_army":
        line(g, edge, y + 4 - pulse, edge + s, y - 1 - pulse, GLASS); break;
      case "finisher_tempest":
        line(g, edge, y - 5 + pulse, edge - s * 2, y - 2 + pulse, ICE); break;
      case "finisher_absolute_zero":
        bar(g, x + s * (11 - pulse), y, 2, 2, ICE);
        bar(g, x, y + s * (11 - pulse), 2, 2, ICE); break;
      case "finisher_briar_volley":
        line(g, edge, y + 5 - k, edge + s, y + 2 - k, LEAF); break;
      case "finisher_venom_nova":
        bar(g, edge, y + 1 - (k + s + 1) % 6, 2, 2, LIME); break;
      case "finisher_execution":
        bar(g, x + s * (11 - pulse), y - 2, 1, 5, GOLD); break;
      case "finisher_wild_hunt":
        line(g, edge, y - pulse, edge + 3, y - 3 - pulse, LEAF); break;
      case "finisher_thousand_palms":
        line(g, x + s * 3, y + s * 8, x + s * (6 + pulse), y + s * 7, JADE); break;
      case "finisher_mountain_stance":
        bar(g, x + s * 5 - 2, y + 7 + pulse, 5, 2, ROCK); break;
      case "finisher_ascension":
        line(g, x + s * 2, y - 9 - pulse, x + s * 5, y - 7 - pulse, SUN); break;
      case "finisher_final_resonance":
        arc(g, x, y, 8 + pulse, s, JADE); break;
    }
  }
}

function arc(g: Graphics, x: number, y: number, r: number, side: number, color: string): void {
  const dx = x + side * r, h = Math.round(r * .5);
  bar(g, dx, y - h + 1, 2, h * 2, color);
  for (const s of [-1, 1]) line(g, dx, y + s * h, dx - side * 3, y + s * (h + 3), color, 2);
}

function frost(g: Graphics, x: number, ground: number, height: number, s: number): void {
  line(g, x, ground - 3, x + s * 3, ground - height, BLUE, 3);
  line(g, x + 1, ground - 2, x + s * 4 + 1, ground - height - 2, ICE, 2);
  line(g, x + 1, ground - 3, x + s * 4 + 1, ground - height - 3, LIGHT);
}

function flame(g: Graphics, x: number, y: number, h: number, side: number): void {
  g.rect(x - 3, y - h + 3, 7, h - 3).rect(x - 2, y - h, 5, 5).fill(COAL);
  g.rect(x - 2, y - h + 2, 5, h - 3).rect(x - 1 + side, y - h - 2, 3, 5)
    .rect(x + 2 * side, y - h - 5, 2, 4).fill(FIRE);
  line(g, x - 1, y - 3, x + side, y - h, SUN, 2);
  bar(g, x, y - 4, 1, 2, LIGHT);
}

function palm(g: Graphics, x: number, y: number): void {
  bar(g, x - 2, y - 1, 5, 5, SILK);
  g.rect(x - 2, y - 4, 1, 4).rect(x, y - 5, 1, 5).rect(x + 2, y - 3, 1, 3)
    .rect(x + 3, y, 2, 1).rect(x - 2, y + 2, 4, 1).fill(LIGHT);
  bar(g, x - 1, y + 4, 3, 1, JADE);
}

// A matching seal breaks under the caster on release. Draw once per volley,
// below the silhouette, leaving the enemy's telegraph and damage labels clear.
const sealInk: Record<FinisherId,string> = {
  finisher_crimson_harvest: ROSE, finisher_living_fortress: STEEL,
  finisher_anvil_heart: FIRE, finisher_earthshatter: COAL,
  finisher_wildfire: SUN, finisher_mirror_army: GLASS,
  finisher_tempest: BLUE, finisher_absolute_zero: ICE,
  finisher_briar_volley: LEAF, finisher_venom_nova: LIME,
  finisher_execution: GOLD, finisher_wild_hunt: JADE,
  finisher_thousand_palms: SILK, finisher_mountain_stance: ROCK,
  finisher_ascension: SUN, finisher_final_resonance: JADE,
};

function breakSeal(g: Graphics, id: FinisherId, x: number, y: number, k: number) {
  const color = sealInk[id];
  for (const d of [-1, 1]) {
    const u = x + d * (7 + k * 2);
    bar(g, u - 2, y - 1, 5, 1, color);
    bar(g, u + d * 3, y - 2, 2, 1, color);
    bar(g, u - d * 2, y - 2 - k, 1, 1, k < 2 ? LIGHT : color);
    if (k < 3) bar(g, u + d * k, y - 4 - k * 2, 1, 2, color);
  }
}

// All seven keys start on the logged contact. No extra swipes can schedule a hit.
export function contact(g: Graphics, id: FinisherId, [hx, hy]: Feet, [x, ground]: Feet, k: number, hits: number, previous?: Feet): void {
  const y = ground - 17, push = Math.min(5, k);
  if (!previous && k < 5) breakSeal(g, id, hx, hy, k);
  switch (id) {
    case "finisher_crimson_harvest":
      for (let i = 0; i < 10; i++) {
        const at = x - 12 + i * 2 + push;
        const top = y + 9 - i - Math.round(i * i / 8);
        bar(g, at, top, 3, 5, BLOOD);
        bar(g, at, top + 1, 2, 2, ROSE);
        if (i + k < 9) bar(g, at, top, 2, 1, LIGHT);
      }
      for (let i = 0; i < 3; i++) bar(g, x - 6 + i * 5, y + 5 - i * 3 + k, 2, 3, ROSE);
      break;
    case "finisher_living_fortress":
      for (let i = -1; i <= 1; i++) {
        const plate = hx + 11 + i * 4, top = hy - 21 - (i ? 0 : 3);
        const height = i ? 14 : 19;
        bar(g, plate - 1, top - 1, 6, height + 2, INK);
        bar(g, plate, top, 4, height, ROCK);
        bar(g, plate, top, 2, height - 2, STEEL);
        bar(g, plate, top, 3, 2, LIGHT);
      }
      g.rect(hx + 8, hy - 16, 10, 4).rect(hx + 11, hy - 19, 4, 12).fill(INK);
      g.rect(hx + 9, hy - 15, 8, 2).rect(hx + 12, hy - 18, 2, 10).fill(GOLD);
      bar(g, hx + 12, hy - 15, 2, 2, LIGHT);
      line(g, x - 10 + k, y - 6, x - 4 + k, y, GOLD, 2);
      line(g, x - 10 + k, y + 6, x - 4 + k, y, LIGHT, 2);
      break;
    case "finisher_anvil_heart":
      bar(g, x + 3, y - 15 + push, 3, 12, GOLD);
      bar(g, x - 6, y - 9 + push, 17, 7, ROCK);
      bar(g, x - 6, y - 9 + push, 17, 2, STEEL);
      bar(g, x - 4, y - 7 + push, 2, 4, LIGHT);
      for (const s of [-1, 1]) spark(g, x + s * (6 + push), y + 4 + push, FIRE);
      break;
    case "finisher_earthshatter":
      for (const s of [-1, 1]) {
        const edge = x + s * (7 + push);
        line(g, x, ground - 1, edge, ground - 4, FIRE, 2);
        line(g, edge, ground - 4, edge + s * 3, ground - 12, SUN, 2);
        bar(g, edge - 2, ground - 11 - push, 5, 4, ROCK);
        bar(g, edge - 2, ground - 11 - push, 4, 1, STEEL);
      }
      line(g, x, ground - 1, x - 2, ground - 11, LIGHT, 2);
      break;
    case "finisher_wildfire":
      for (let i = -1; i <= 1; i++) {
        const lift = (k + 6 - i * 2) % 6;
        flame(g, x + i * 8, ground - 3 - push, 6 + lift, i || 1);
      }
      break;
    case "finisher_mirror_army":
      for (const s of [-1, 1]) {
        const at = x + s * (7 + push);
        line(g, at, y - 10, at + s * 4, y - 4, GLASS, 2);
        line(g, at + s * 4, y - 4, at, y + 8, BLUE, 2);
        line(g, at, y + 8, at - s * 2, y - 3, LIGHT);
        spark(g, at, y - 7 + k, ICE);
      }
      break;
    case "finisher_tempest":
      if (previous) {
        const mid = Math.round((previous[0] + x) / 2);
        line(g, previous[0], previous[1] - 25, mid, y - 6 - k, BLUE, 2);
        line(g, mid, y - 6 - k, x, y - 8, LIGHT);
      }
      for (const [size, color] of [[3, BLUE], [1, LIGHT]] as const) {
        line(g, x + 4 - push, y - 19, x - 5, y - 6, color, size);
        line(g, x - 5, y - 6, x + 4, y - 8, color, size);
        line(g, x + 4, y - 8, x - 4 + push, y + 6, color, size);
      }
      spark(g, x - 4 + push, y + 6, GLASS);
      break;
    case "finisher_absolute_zero":
      for (const s of [-1, 1]) {
        frost(g, x + s * 7, ground, 14 + push, s);
        frost(g, x + s * 3, ground, 7 + push, s);
      }
      spark(g, x, ground - 18 - push, ICE);
      break;
    case "finisher_briar_volley":
      for (const i of hits > 1 ? [-1, 1] : [0]) {
        const at = x + i * 4 + push, tip = y + i * 2 + push;
        line(g, at - 7, tip - 11, at, tip, INK, 3);
        bar(g, at - 3, tip - 4, 6, 6, INK);
        line(g, at - 7, tip - 11, at, tip, LEAF, 2);
        g.rect(at - 2, tip - 2, 4, 1).rect(at + 1, tip - 3, 1, 4).fill(LIGHT);
        g.rect(at - 9, tip - 11, 3, 2).rect(at - 6, tip - 13, 2, 4).fill(LIME);
      }
      break;
    case "finisher_venom_nova":
      for (const s of [-1, 1]) {
        const edge = x + s * (6 + push);
        for (const dy of [-1, 1]) {
          line(g, edge, y + dy * 4, edge + s * 4, y + dy * (6 + k), LEAF, 2);
          bar(g, edge + s * 5, y + dy * (6 + k), 2, 2, LIME);
        }
        bar(g, x + 4 * s, y - 4, 2, 7, LIGHT);
      }
      break;
    case "finisher_execution":
      for (const s of [-1, 1]) {
        const edge = x + s * (10 - push);
        bar(g, edge, y - 4, 1, 9, GOLD);
        line(g, edge, y - 4, edge - s * 3, y - 4, SUN);
        line(g, edge, y + 4, edge - s * 3, y + 4, SUN);
      }
      line(g, x - 17, y, x + 7, y, LIGHT);
      spark(g, x, y, SUN);
      break;
    case "finisher_wild_hunt":
      for (const s of [-1, 1]) {
        const tip = x + push;
        line(g, tip - 14, y + s * 11, tip + 3, y + s * 8, LEAF, 2);
        line(g, tip + 3, y + s * 8, tip + 10, y + s * 3, LIME, 2);
        for (const dx of [-5, 1]) line(g, tip + dx, y + s * 9, tip + dx + 4, y + s * 13, GOLD);
      }
      break;
    case "finisher_thousand_palms":
      for (const i of hits >= 3 ? [-1, 0, 1] : hits === 2 ? [-1, 1] : [0]) {
        const dx = x - 7 + (k + 6 - i * 2) % 6;
        line(g, dx - 10, y + i * 8, dx - 2, y + i * 8, JADE);
        palm(g, dx, y + i * 8);
      }
      break;
    case "finisher_mountain_stance":
      for (const s of [-1, 1]) {
        const at = hx + s * 12;
        for (let i = 0; i < 4; i++) bar(g, at - i, hy - 10 + i * 2, i * 2 + 2, 2, i ? ROCK : STEEL);
        line(g, x + s * 10, ground - 2, x, ground - 9 - push, STEEL, 2);
        line(g, x + s * 4, ground - 6 - push, x, ground - 9 - push, LIGHT);
      }
      break;
    case "finisher_ascension":
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const y0 = y + 6 - i * 4 - push;
          line(g, x + s * 3, y0, x + s * (7 + i * 2), y0 - 4, i ? SUN : JADE, 2);
        }
      }
      spark(g, x, y - 6 - push, SUN);
      break;
    case "finisher_final_resonance":
      for (const s of [-1, 1]) {
        arc(g, x, y, 6 + k, s, SUN);
        arc(g, x, y, 10 + k, s, JADE);
      }
      break;
  }
}
