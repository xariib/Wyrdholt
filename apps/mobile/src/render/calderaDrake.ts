import { Graphics, type Container } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";

const INK = 0x221b28, BASALT = 0x483143, ASH = 0x806472, RUST = 0x9b3a31;
const FIRE = 0xe75a2d, GOLD = 0xffaa44, WHITE = 0xffefd4;

interface DrakeActor {
  id: string;
  root: Container;
  baseX: number;
  alive: boolean;
  deathAt: number;
}

/** Tilted basalt plates with a bright fracture, anchored just above the health bars. */
function vent(g: Graphics, x: number, y: number, heat: number): void {
  g.rect(x - 7, y, 14, 3).rect(x - 5, y - 2, 5, 2).rect(x + 1, y - 3, 5, 4).fill(INK);
  g.rect(x - 5, y - 1, 4, 2).rect(x + 2, y - 2, 3, 3).fill(BASALT);
  g.rect(x - 4, y - 2, 3, 1).rect(x + 2, y - 3, 2, 1).fill(heat ? RUST : ASH);
  if (!heat) return;
  g.rect(x - 5, y + 1, 9, 1).rect(x, y - 1, 2, 2).rect(x - 1, y - 2, 1, 2).fill(FIRE);
  g.rect(x - 1, y + 1, 3, 1).rect(x, y - 1, 1, 2).fill(heat > 1 ? WHITE : GOLD);
}

function plume(g: Graphics, x: number, y: number, height: number, side: number): void {
  const tip = y - height;
  const ridge = y - Math.round(height * .6);
  g.rect(x - 4, ridge, 9, y - ridge).rect(x - 2 + side, tip + 2, 5, ridge - tip + 3)
    .rect(x + side * 3, tip, 2, 5).fill(RUST);
  g.rect(x - 3, ridge + 1, 7, y - ridge).rect(x - 1 + side, tip + 2, 3, ridge - tip + 2).fill(FIRE);
  g.rect(x - 2, ridge + 2, 4, y - ridge - 1).rect(x + side, tip + 5, 2, ridge - tip).fill(GOLD);
  g.rect(x - 1, ridge + 4, 2, y - ridge - 3).fill(WHITE);
}

/** Small chips on short ballistic paths, cooling to ash before they reach the floor. */
function shards(g: Graphics, x: number, y: number, key: number, spread: number): void {
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const dx = (i % 3 + 1) * spread + key;
    const lift = Math.round((10 + 3 * i) * (1 - ((key - 4) / 5) ** 2));
    const left = x + side * dx;
    g.rect(left - 1, y - lift - 2, 4, 3).rect(left, y - lift - 3, 2, 1).fill(INK);
    g.rect(left, y - lift - 2, 2, 2).fill(key < 5 ? FIRE : ASH);
    g.rect(left, y - lift - 2, 1, 1).fill(key < 5 ? GOLD : BASALT);
  }
}

export class CalderaDrakeArt {
  readonly ink = new Graphics();
  private warning?: { start: number; until: number };
  private impactAt = -Infinity;
  private contact?: number;
  private painted = "";
  phase: "charging" | "eruption" | "fallen" | null = null;

  constructor(readonly boss: DrakeActor, private readonly hero: DrakeActor) {}

  get reaching(): boolean { return !!this.warning && this.boss.alive; }

  settle(): void { this.impactAt = -Infinity; }

  event(e: CombatEvent, now: number, settling: boolean): void {
    if (e.src !== this.boss.id) return;
    if (e.status === "drake_eruption") {
      this.warning = e.type === "status" ? { start: e.t, until: Number(e.until) } : undefined;
    }
    // Ending the tell alone does not mean an eruption landed.
    if (!settling && e.type === "hit" && e.via === "drake_eruption" && e.tgt === this.hero.id) {
      this.impactAt = now;
      this.contact = undefined;
    }
  }

  draw(t: number, now: number, ground: number, quiet: boolean): void {
    const { ink, boss, hero, warning } = this;
    const charging = warning && boss.alive && t >= warning.start && t < warning.until;
    const impact = now - this.impactAt < 540;
    const falling = !boss.alive && now - boss.deathAt < 600;
    this.phase = impact ? "eruption" : charging ? "charging" : falling ? "fallen" : null;
    ink.visible = !!this.phase;
    if (!ink.visible) { this.painted = ""; return; }
    const heat = !charging ? -1 : quiet ? 19 : Math.floor(20 * (t - warning.start) / (warning.until - warning.start));
    const burst = !impact ? -1 : quiet ? 4 : Math.floor((now - this.impactAt) / 60);
    const cooling = !falling ? -1 : quiet ? 8 : Math.floor((now - boss.deathAt) / 60);
    const key = `${heat}/${burst}/${cooling}/${quiet}`;
    if (key === this.painted) return;
    this.painted = key;
    ink.clear();
    if (charging) {
      // Hairline fractures travel toward the party before any damage arrives.
      for (let i = 0; i <= 5 && i * 3 <= heat; i++) {
        const x = Math.round(boss.baseX - 8 - (boss.baseX - 8 - hero.baseX) * i / 5);
        vent(ink, x, ground - i % 2, heat - 3 * i > 2 ? 2 : 1);
        if (!quiet) {
          const spark = (heat + i * 3) % 7;
          ink.rect(x + (i % 3 - 1) * spark, ground - 5 - spark * 2, 2, 2).fill(spark < 3 ? GOLD : FIRE);
        }
      }
    }
    if (impact) {
      // Plant the eruption under the visible hero, even halfway through a lunge.
      const x = this.contact ??= Math.round(hero.root.x);
      const height = [10, 23, 31, 28, 22, 18, 14, 11, 8][burst]!;
      plume(ink, x - 10, ground, height, -1);
      plume(ink, x + 10, ground, Math.max(8, height - 5), 1);
      vent(ink, x - 7, ground, 2);
      vent(ink, x + 7, ground, 2);
      if (!quiet) shards(ink, x, ground, burst, 4);
    }
    if (falling) {
      for (const dx of [-13, 0, 13]) vent(ink, boss.baseX + dx, ground, Math.max(0, 2 - Math.floor(cooling / 3)));
      if (!quiet) shards(ink, boss.baseX, ground, cooling, 5);
    }
  }
}
