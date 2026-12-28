import { Graphics, type Container } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";

type Actor = { id: string; root: Container; alive: boolean; baseX: number };

/** A split ice crown closes around the boss, then rises under the actual hit target. */
export class FrostMantleArt {
  readonly ink = new Graphics();
  private cast?: { start: number; end: number };
  private hit = -Infinity;
  private x = 0;
  private last = "";
  constructor(readonly boss: Actor, private readonly hero: Actor) {}
  get reaching() { return !!this.cast && this.boss.alive; }
  settle() { this.hit = -Infinity; }
  event(event: CombatEvent, now: number, seeking: boolean) {
    if (event.src !== this.boss.id) return;
    if (event.status === "frost_mantle") this.cast = event.type === "status" ? { start: event.t, end: Number(event.until) } : undefined;
    if (!seeking && event.type === "hit" && event.via === "frost_mantle" && event.tgt === this.hero.id) {
      this.hit = now;
      this.x = Math.round(this.hero.root.x);
    }
  }
  draw(t: number, now: number, ground: number, quiet: boolean) {
    const cast = this.cast;
    const power = cast && this.reaching && t < cast.end ? quiet ? 10 : Math.floor(12 * (t - cast.start) / (cast.end - cast.start)) : -1;
    const burst = now - this.hit < 480 ? quiet ? 2 : Math.floor((now - this.hit) / 60) : -1;
    const key = [power, burst, ground, quiet].join("/");
    if (key === this.last) return;
    this.last = key;
    const g = this.ink.clear();
    const shard = (x: number, h: number, dir: number) => {
      for (let y = 0; y < h; y++) {
        const edge = x + dir * Math.floor(y / 5), w = Math.ceil(4 * (1 - y / h));
        g.rect(edge - w, ground - y, w * 2 + 1, 1).fill(0x243761);
        g.rect(edge - w + 1, ground - y, w, 1).fill(0x60b6de);
        g.rect(edge, ground - y, 1, 1).fill(0xe5fffe);
      }
    };
    if (power >= 0) {
      for (const dir of [-1, 1]) for (let i = 0; i < 3; i++)
        shard(Math.round(this.boss.baseX) + dir * (8 + 5 * i), 4 + Math.max(0, power - i) * 2, dir);
      g.rect(this.hero.baseX - 10, ground, 20, 1).fill(0x80eaf7);
    }
    if (burst >= 0) for (let i = -2; i <= 2; i++) {
      const height = Math.round((31 - Math.abs(i) * 6) * (1 - burst / 8));
      shard(this.x + i * (5 + burst), height, Math.sign(i));
    }
  }
}
