import { Graphics, type Container } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";

type Actor = { id: string; root: Container; alive: boolean; baseX: number };

/** The crest travels toward the hero over the recorded warning interval. */
export class TidalSurgeArt {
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
    if (event.status === "tidal_surge") this.cast = event.type === "status" ? { start: event.t, end: Number(event.until) } : undefined;
    if (!seeking && event.type === "hit" && event.via === "tidal_surge" && event.tgt === this.hero.id) {
      this.hit = now;
      this.x = Math.round(this.hero.root.x);
    }
  }
  draw(t: number, now: number, ground: number, quiet: boolean) {
    const cast = this.cast;
    const power = cast && this.reaching && t < cast.end ? quiet ? 28 : Math.floor(36 * (t - cast.start) / (cast.end - cast.start)) : -1;
    const burst = now - this.hit < 480 ? quiet ? 2 : Math.floor((now - this.hit) / 60) : -1;
    const key = [power, burst, ground, quiet].join("/");
    if (key === this.last) return;
    this.last = key;
    const g = this.ink.clear();
    if (power >= 0) {
      const centre = Math.round(this.boss.baseX + (this.hero.baseX - this.boss.baseX)*power/36);
      for (let dx=-14; dx<=22; dx++) {
        const h = Math.round((9+power*.5)*Math.exp(-Math.abs(dx)/(dx<0?5:12)));
        g.rect(centre+dx,ground-h,1,h).fill({color:0x167798,alpha:.67});
        g.rect(centre+dx,ground-h,1,Math.min(h,4)).fill(0x49d4c7);
        g.rect(centre+dx,ground-h,1,1).fill(0xe4ffff);
      }
      const top = ground-9-Math.round(power*.5);
      g.rect(centre-5,top,6,2).rect(centre-8,top+2,4,2).rect(centre-10,top+5,2,2).fill(0xdfffff);
      g.rect(this.hero.baseX-10,ground,20,1).fill(0x80eaf7);
    }
    if (burst>=0) for (let i=-3;i<=3;i++) {
      const x = this.x + i*(3+burst);
      const y = ground - Math.round((35-Math.abs(i)*6)*(1-burst/8));
      g.rect(x,y,2,ground-y).fill({color:0x36c5c6,alpha:.73});
      g.rect(x,y-4,2,2).rect(x-1,y,4,2).fill(0xc5fff7);
    }
  }
}
