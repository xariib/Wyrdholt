import type { Graphics } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";
import { isFinisher, type FinisherId } from "../art/finisherGlyphs";
import { contact, windup, type Feet } from "./finisherMotifs";

interface Charge {
  id: FinisherId;
  at: number;
}
interface Burst extends Charge {
  t: number;
  targets: Map<string, number>;
}

/**
 * Presentation only. Pass one scene-owned Graphics and the current foot position
 * in logical pixels. Recreate on a new log, call settle() before fast-forward.
 */
export class FinisherArt {
  private readonly holds = new Map<string, Charge>();
  private readonly bursts = new Map<string, Burst>();
  private painted = "";

  constructor(readonly ink: Graphics, private readonly feet: (actor: string) => Feet | undefined) {
    ink.visible = false;
  }

  settle(): void {
    this.bursts.clear();
    this.painted = "";
  }

  event(e: CombatEvent, now: number, settling = false): void {
    if (e.type === "end") this.holds.clear();
    if (e.type === "death") this.holds.delete(String(e.actor));
    if (typeof e.src !== "string" || typeof e.tgt !== "string") return;
    if (e.type === "status" && e.src === e.tgt && isFinisher(e.status)) {
      this.holds.set(e.src, { id: e.status, at: now });
    }
    // A speed change may move the next strike beyond the original deadline.
    if (e.type === "status_end" && this.holds.get(e.src)?.id === e.status) this.holds.delete(e.src);
    if (settling || e.type !== "hit" || !isFinisher(e.via)) return;
    // Merge simultaneous echoes per target. A later reflection has its own timestamp.
    let burst = this.bursts.get(e.src);
    if (!burst || burst.t !== e.t || burst.id !== e.via) {
      burst = { id: e.via, t: e.t, at: now, targets: new Map() };
      this.bursts.set(e.src, burst);
    }
    burst.targets.set(e.tgt, (burst.targets.get(e.tgt) ?? 0) + 1);
  }

  draw(now: number, quiet: boolean): void {
    const { ink, holds, bursts } = this;
    for (const [src, burst] of bursts) if (now - burst.at >= 420) bursts.delete(src);
    ink.visible = holds.size > 0 || bursts.size > 0;
    if (!ink.visible) { this.painted = ""; return; }
    // Rebuild geometry only if a key or attachment has changed.
    let key = quiet ? "still" : "motion";
    let newest = 0;
    for (const [src, charge] of holds) {
      key += `/${charge.id}/${this.feet(src)}/${quiet ? 0 : Math.floor((now - charge.at) / 100) % 6}`;
    }
    for (const [src, burst] of bursts) {
      newest = Math.max(newest, burst.at);
      key += `/${burst.id}/${this.feet(src)}/${quiet ? 2 : Math.floor((now - burst.at) / 60)}`;
      for (const [tgt, hits] of burst.targets) key += `/${this.feet(tgt)}/${hits}`;
    }
    if (key === this.painted) return;
    this.painted = key;
    ink.clear();
    ink.alpha = quiet || holds.size ? 1 : Math.min(1, (420 - (now - newest)) / 165);
    for (const [src, charge] of holds) {
      const hero = this.feet(src);
      if (hero) windup(ink, charge.id, hero, Math.floor((now - charge.at) / 100) % 6, quiet);
    }
    for (const [src, burst] of bursts) {
      const hero = this.feet(src);
      if (!hero) continue;
      const frame = quiet ? 2 : Math.floor((now - burst.at) / 60);
      let previous: Feet | undefined;
      for (const [tgt, hits] of burst.targets) {
        const foe = this.feet(tgt);
        if (!foe) continue;
        contact(ink, burst.id, hero, foe, frame, hits, previous);
        previous = foe;
      }
    }
  }

  snapshot() {
    return {
      windup: [...this.holds].map(([src, { id }]) => ({ src, id })),
      impact: [...this.bursts].map(([src, { id, targets }]) => ({ src, id, targets: Object.fromEntries(targets) })),
    };
  }
}
