import type { HeroStats } from "@emberbound/game-core";
import type { PixelInk } from "./pixelInk";

export interface MageSpellKit {
  path: "Cinderweaving" | "Mirrorcraft" | null;
  cadences: { name: string; every: number }[];
  wildfireEvery: number;
}

export interface SpellCharge {
  kit: MageSpellKit;
  attacks: number;
  filled: number;
  lastAttackMs: number;
  x: number;
  y: number;
}

const spellNames: Record<string, string> = {
  arcane_ward: "Arcane Ward", wildfire: "Wildfire", talent_fire_ring: "Fire Ring", talent_refraction: "Refraction",
};

/** Read the resolved fight build, including Mastery upgrades and queued-build boundaries. */
export function mageSpellKit(hero: HeroStats): MageSpellKit | null {
  if (hero.classId !== "mage") return null;
  const kit: MageSpellKit = { path: null, cadences: [], wildfireEvery: 0 };
  for (const mechanic of hero.mechanics) {
    if (mechanic.id === "talent_cinder_spark") kit.path = "Cinderweaving";
    if (mechanic.id === "talent_mirror_veil") kit.path = "Mirrorcraft";
    const name = spellNames[mechanic.id];
    if (name && "every" in mechanic) {
      kit.cadences.push({ name, every: mechanic.every });
      if (mechanic.id === "wildfire") kit.wildfireEvery = mechanic.every;
    }
  }
  return kit;
}

const COAL = 0x794342, EMBER = 0xe87a49, FLAME = 0xf5aa51, HOT = 0xffefd4;
const INK = 0x252c3b, GLASS = 0x53797a, SILVER = 0xa5ccbd, GLINT = 0xe3f4ee;

/** Three keyed ember poses on the target's lower flanks. A logged tick lights the cores. */
export function drawCinders(g: PixelInk, frame: number, kindled: boolean, tick: boolean, surge: boolean): void {
  g.clear();
  for (const [i, x] of [-7, 7, 1].entries()) {
    if (i === 2 && !kindled) break;
    const phase = (frame + i) % 3;
    const y = i === 2 ? 3 : i - 1;
    g.rect(x - 2, y - 2, 5, 4).rect(x - 1, y + 2, 3, 1).fill(COAL);
    g.rect(x - 1, y - 3 - phase, 2, 5 + phase).rect(x + 1, y - 2, 1, 3).fill(EMBER);
    g.rect(x - 1, y - 1, 2, 3).rect(x, y - 2, 1, 1).fill(tick ? HOT : FLAME);
    g.rect(x + phase - 1, y - 5 - phase, 1, 2).fill(tick ? FLAME : EMBER);
    if (surge) {
      g.rect(x - 1, y - 6 - phase, 2, 4).rect(x + 2, y - 9 - phase, 2, 2).fill(FLAME);
      g.rect(x, y - 4, 1, 4).rect(x - 2, y - 12 + phase, 1, 2).fill(HOT);
    }
  }
}

/** A faceted sliver with a dark rim and a single polished edge, drawn on the native grid. */
function shard(g: PixelInk, x: number, y: number, height: number, bright: boolean): void {
  g.rect(x, y, 1, height).rect(x - 1, y + 1, 3, height - 2).rect(x - 2, y + 3, 5, height - 5).fill(INK);
  g.rect(x, y + 1, 1, height - 2).rect(x - 1, y + 3, 3, height - 5).fill(GLASS);
  g.rect(x - 1, y + 3, 1, height - 5).rect(x, y + 1, 1, 3).fill(bright ? GLINT : SILVER);
}

export function drawMirrorWard(g: PixelInk, bright: boolean, surge: boolean): void {
  g.clear();
  // The stepped leading edge joins three facets into a shield facing the enemy.
  g.rect(15, -42, 4, 2).rect(18, -40, 4, 3).rect(21, -37, 3, 5)
    .rect(23, -32, 3, 13).rect(21, -19, 3, 5).rect(18, -14, 4, 4).fill(INK);
  g.rect(16, -42, 3, 1).rect(19, -40, 2, 2).rect(21, -38, 2, 3)
    .rect(24, -31, 1, 11).rect(22, -19, 1, 4).fill(bright ? GLINT : SILVER);
  shard(g, 18, -41, 12, bright);
  shard(g, 22, -33, 17, bright);
  shard(g, 18, -20, 12, bright);
  if (surge) {
    shard(g, 26, -38, 13, true);
    shard(g, 27, -24, 9, true);
  }
}

export function drawMirrorHit(g: PixelInk, p: number, echo: boolean, x: number, y: number, quiet: boolean, surge: boolean): void {
  g.clear();
  g.alpha = 1 - p;
  const spread = quiet ? 4 : Math.round(2 + p * 9);
  shard(g, x - spread, y - 7 - spread, echo ? 12 : 9, true);
  shard(g, x + spread, y + spread - 3, echo ? 10 : 7, true);
  g.rect(x - 3, y, 7, 1).rect(x, y - 4, 1, 9).fill(GLINT);
  if (echo) g.rect(x + spread - 2, y + spread - 1, 5, 1).fill(GLINT);
  if (surge) {
    shard(g, x - spread - 4, y + spread - 1, 8, true);
    shard(g, x + spread + 3, y - spread - 6, 9, true);
  }
}

export function drawFireRing(g: PixelInk, p: number, x: number, y: number, quiet: boolean, surge: boolean): void {
  g.clear();
  g.alpha = 1 - p;
  const radius = quiet ? 10 : 4 + Math.sqrt(p) * 13;
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const px = x + Math.round(Math.cos(angle) * radius);
    const py = y + Math.round(Math.sin(angle) * radius * .55);
    g.rect(px - 1, py, 3, 2).fill(COAL);
    g.rect(px - 1, py - 1, 3, 2).fill(EMBER);
    if (i % 3 === 0) g.rect(px, py - 3, 1, 3).fill(FLAME);
    if (surge && i % 2 === 0) {
      const ox = x + Math.round(Math.cos(angle) * (radius + 4));
      const oy = y + Math.round(Math.sin(angle) * (radius + 4) * .55);
      g.rect(ox - 1, oy, 3, 2).fill(FLAME).rect(ox, oy - 2, 1, 2).fill(HOT);
    }
  }
}
