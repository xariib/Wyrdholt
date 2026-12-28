import { Graphics, type Container } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";

/** Two distinct glass profiles, both following the recorded guard and the actor's recoil. */
export class MirrorGuardArt {
  readonly ink = new Graphics();
  readonly reaching = false;
  private guard?: "last_root" | "mirror_magic" | "mirror_physical";
  private start = 0;
  private last = "";
  constructor(readonly boss: { id: string; root: Container; alive: boolean }) {}
  settle() { this.last = ""; } // Persist active protection while skipping old hit effects.
  private clear() { this.guard = undefined; this.ink.clear(); this.last = ""; }
  event(event: CombatEvent) {
    if (event.type === "end" || (event.type === "death" && event.actor === this.boss.id)) this.clear();
    if (event.type === "status_end" && event.src === this.boss.id && event.status === this.guard) this.clear();
    if (event.type === "status" && event.src === this.boss.id &&
      (event.status === "last_root" || event.status === "mirror_magic" || event.status === "mirror_physical")) {
      this.guard = event.status;
      this.start = event.t;
    }
  }
  draw(t: number, _now: number, ground: number, quiet: boolean) {
    if (!this.guard) return;
    if (!this.boss.alive) return this.clear();
    const g = this.ink;
    if (this.guard === "last_root") {
      const height = quiet ? 15 : Math.min(15, 3 + Math.floor((t - this.start) / 220));
      g.position.set(Math.round(this.boss.root.x), ground);
      const key = "root" + height;
      if (key === this.last) return;
      this.last = key;
      g.clear();
      for (const d of [-1, 1]) for (let j = 0; j < height; j++) {
        const x = d * (7 + j - Math.max(0, j - 10) * 2);
        g.rect(x-2,-j-2,5,3).fill(0x401322);
        g.rect(x-1,-j-2,3,2).fill(0xeb6731);
        g.rect(x,-j-2,1,1).fill(0xffed96);
        if (j === 5 || j === 9) g.rect(x + 2*d-1,-j-1,3,1).fill(0xffc460);
      }
      return;
    }
    const magic = this.guard === "mirror_magic";
    const phase = quiet ? 4 : Math.max(0, Math.min(4, Math.floor((t - this.start) / 70)));
    g.position.set(Math.round(this.boss.root.x) - 18, ground - 22);
    const key = this.guard + phase;
    if (key === this.last) return;
    this.last = key;
    g.clear();
    const color = magic ? 0xd989ff : 0xf3ad5c;
    for (let j=-12; j<=12; j++) {
      const left = Math.floor(Math.abs(j) * (magic ? .55 : .22)) + phase - 4;
      g.rect(left-1,j,3,1).fill(0x291733);
      g.rect(left,j,1,1).fill(color);
      if (Math.abs(j)<9) g.rect(left+2,j,3,1).fill({color,alpha:.27});
    }
    if (magic) g.rect(-3,0,7,1).rect(0,-4,1,9).fill(0xffedff);
    else g.rect(-2,-6,2,12).rect(-4,3,6,1).fill(0xffe6af);
  }
}
