import { Graphics, type Container } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";

const INK = 0x1b1929, SHADE = 0x463c55, SILK = 0x958ca5, PEARL = 0xd7cede;
const GLINT = 0xffefd4, COPPER = 0xba6346, AMBER = 0xffbe66;
const palette: Record<string, number> = { X: INK, d: SHADE, s: SILK, p: PEARL, w: GLINT };

// 17 × 23 on the logical combat grid. The two sides split down the seam.
const EGG = [
  ".......XXX.......",
  "......XpsdX......",
  "......XspdX......",
  ".....XpwssdX.....",
  "....XpwpsdddX....",
  "...XspwwppssdX...",
  "...XpsssppppdX...",
  "..XpwppsdssdddX..",
  "..XssppwwpsssdX..",
  ".XpppsssppppssdX.",
  ".XpwwppsdssppsdX.",
  ".XssppwwppsdssdX.",
  "XpwpsdsspppppsddX",
  "XpppsssddssppssdX",
  "XdspwwppssssddsdX",
  "XssdspppwwppssddX",
  ".XpssddssppppsdX.",
  ".XsppppssddsssdX.",
  "..XdsspwwppssdX..",
  "..XpsdddsspsddX..",
  "...XdssppssddX...",
  "....XXdsdddXX....",
  "......XXXXX......",
];

interface SilkActor {
  id: string;
  root: Container;
  hud: Container;
  baseX: number;
  alive: boolean;
  deathAt: number;
  ward100: number;
  wardCap100: number;
  statuses: Set<string>;
}

function egg(g: Graphics, x: number, y: number, warning: number, opening: number): void {
  g.rect(x, 0, 2, y + 1).fill(SHADE);
  g.rect(x, 0, 1, y + 1).fill(SILK);
  for (const [j, row] of EGG.entries()) {
    for (let i = 0; i < row.length;) {
      const start = i;
      const pigment = row[i++]!;
      while (i !== 8 && row[i] === pigment) i++;
      if (pigment !== ".") g.rect(x + start - 8 + (start < 8 ? -opening : opening), y + j, i - start, 1).fill(palette[pigment]!);
    }
  }
  if (warning < 0) return;
  // A forked crack and a pair of eyes remain legible without the rocking motion.
  g.rect(x - 1, y + 4, 2, 4).rect(x - 3, y + 7, 4, 3).rect(x - 6, y + 9, 13, 6)
    .rect(x, y + 14, 3, 3).rect(x - 1, y + 16, 2, 4).fill(INK);
  g.rect(x - 5, y + 10, 4, 4).rect(x + 2, y + 10, 4, 4).fill(COPPER);
  g.rect(x - 4, y + 11, 3, 2).rect(x + 2, y + 11, 3, 2).fill(AMBER);
  g.rect(x - 4, y + 11, 1, 1).rect(x + 2, y + 11, 1, 1).fill(GLINT);
  for (const side of [-1, 1]) {
    const tip = x + side * (11 + warning);
    g.rect(tip - 1, y + 8, 3, 5).rect(tip + side - 1, y + 6, 3, 3).fill(INK);
    g.rect(tip, y + 8, 1, 4).rect(tip + side, y + 7, 1, 2).fill(AMBER);
  }
}

/** Wind a silk band along integer points, with a narrow shadow on its lower edge. */
function strand(g: Graphics, x: number, y: number, side: number, points: number[], bright: boolean): void {
  for (const edge of [1, 0]) {
    for (let i = 2; i < points.length; i += 2) {
      const ax = points[i - 2]!, ay = points[i - 1]!, dx = points[i]! - ax, dy = points[i + 1]! - ay;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
      for (let j = 0; j <= n; j++) {
        g.rect(x + side * Math.round(ax + dx * j / n), y + Math.round(ay + dy * j / n) + edge, 2, 2);
      }
    }
    g.fill(edge ? INK : bright ? PEARL : SILK);
  }
}

/** Two loose spindles climb the flanks, leaving an open gap until the logged ward. */
function weave(g: Graphics, x: number, y: number, rise: number): void {
  for (const side of [-1, 1]) {
    const tip = x + side * 18;
    strand(g, x, y, side, [9,-3, 16,-8, 21,-16, 18,-20-rise], true);
    g.rect(tip - 2, y - 24 - rise, 6, 6).fill(INK);
    g.rect(tip, y - 24 - rise, 2, 6).rect(tip - 1, y - 23 - rise, 4, 4).fill(COPPER);
    g.rect(tip, y - 23 - rise, 2, 3).fill(AMBER);
  }
}

/** Leave the face and the tips of the legs clear. Strands disappear as the logged ward is spent. */
function wrap(g: Graphics, x: number, y: number, strength: number): void {
  for (const side of [-1, 1]) {
    strand(g, x, y, side, [9,-37, 16,-31, 19,-20, 15,-9, 7,-4], false);
    if (strength > 1) strand(g, x, y, side, [16,-30, 7,-22, -9,-15, -16,-12], false);
    if (strength > 2) strand(g, x, y, side, [10,-36, 4,-30, -7,-25, -18,-21], true);
    strand(g, x, y, side, [18,-19, 9,-13, -9,-8, -14,-8], true);
    const clasp = x + side * 16;
    g.rect(clasp - 2, y - 32, 5, 6).fill(INK);
    g.rect(clasp - 1, y - 31, 3, 4).fill(COPPER);
    g.rect(clasp, y - 31, 1, 3).fill(AMBER);
  }
}

function unravel(g: Graphics, x: number, y: number, frame: number, slack: boolean): void {
  const drop = Math.round(frame * frame * .3);
  for (const side of [-1, 1]) {
    const at = x + side * (slack ? 12 : 14 + frame);
    strand(g, at, y + drop, side, [0,-26, 4,-21, 3,-15, 7,-12], frame < 3);
    strand(g, at, y + drop, side, [-7,-11, -4,-9, 0,-10], false);
    g.rect(at - 1, y + drop - 29, 3, 4).fill(COPPER);
    g.rect(at, y + drop - 29, 1, 2).fill(AMBER);
  }
}

/** Only instantiated for the Matron's logged egg. The hidden brood is untargetable until it hatches. */
export class HollowMatronArt {
  readonly ink = new Graphics();
  private warning = false;
  private weave?: { start: number; until: number };
  private warnedAt = 0;
  private hatchedAt = -Infinity;
  private releasedAt = -Infinity;
  private release: "broken" | "brood_down" | null = null;
  private painted = "";
  private egg: "dormant" | "warning" | "hatching" | "hatched" = "dormant";
  private cocoon: "weaving" | "woven" | "broken" | "brood_down" | null = null;

  constructor(readonly boss: SilkActor, readonly brood: SilkActor) {}

  get reaching(): boolean { return this.warning || !!this.weave; }

  settle(): void {
    this.hatchedAt = this.releasedAt = -Infinity;
  }

  event(e: CombatEvent, now: number, settling: boolean): void {
    if (e.tgt === this.brood.id && e.status === "matron_hatch") {
      this.warning = e.type === "status";
      this.warnedAt = e.t;
    }
    if (e.tgt === this.boss.id && e.status === "matron_weave") {
      this.weave = e.type === "status" ? { start: e.t, until: Number(e.until) } : undefined;
    }
    if (e.type !== "status_end" || settling) return;
    if (e.tgt === this.brood.id && e.status === "matron_egg" && e.reason === "hatched") this.hatchedAt = now;
    if (e.tgt === this.boss.id && e.status === "matron_cocoon" && (e.reason === "broken" || e.reason === "brood_down")) {
      this.releasedAt = now;
      this.release = e.reason;
    }
  }

  draw(t: number, now: number, ground: number, quiet: boolean): void {
    const { ink, boss, brood } = this;
    const asleep = brood.statuses.has("matron_egg");
    brood.root.visible = !asleep;
    brood.hud.visible = !asleep && brood.alive;
    const split = !quiet && now - this.hatchedAt < 360;
    this.egg = asleep ? this.warning ? "warning" : "dormant" : split ? "hatching" : "hatched";
    const rise = this.weave && boss.alive && t < this.weave.until
      ? quiet ? 6 : Math.floor(12 * (t - this.weave.start) / (this.weave.until - this.weave.start)) : -1;
    const strength = boss.alive && boss.statuses.has("matron_cocoon") && boss.ward100 > 0 && boss.wardCap100 > 0
      ? Math.ceil(3 * boss.ward100 / boss.wardCap100) : 0;
    const torn = !quiet && now - this.releasedAt < 420;
    this.cocoon = rise >= 0 ? "weaving" : strength ? "woven" : torn ? this.release : null;
    const falling = !boss.alive && !quiet && now - boss.deathAt < 540;
    ink.visible = asleep || split || !!this.cocoon || falling;
    if (!ink.visible) { this.painted = ""; return; }
    const warning = !this.warning ? -1 : quiet ? 1 : Math.floor((t - this.warnedAt) / 120) % 3;
    const opening = split ? 1 + Math.floor((now - this.hatchedAt) / 60) : 0;
    const frame = falling ? Math.floor((now - boss.deathAt) / 60) : torn ? Math.floor((now - this.releasedAt) / 50) : -1;
    const key = `${warning}/${opening}/${rise}/${strength}/${frame}/${this.release}/${falling}`;
    if (key === this.painted) return;
    this.painted = key;
    ink.clear();
    if (asleep || split) {
      const sway = warning < 0 ? 0 : warning - 1;
      egg(ink, brood.baseX + 4 + sway, ground - 38 + opening, warning, opening);
    }
    if (rise >= 0) weave(ink, boss.baseX, ground, rise);
    if (strength) wrap(ink, boss.baseX, ground, strength);
    if (torn || falling) unravel(ink, boss.baseX, ground, frame, falling || this.release === "brood_down");
  }

  snapshot() {
    return { egg: this.egg, cocoon: this.cocoon, ward100: this.boss.ward100, fallen: !this.boss.alive };
  }
}
