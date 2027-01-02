import { Container, Graphics, Sprite } from "pixi.js";
import type { CombatEvent, ElderId } from "@emberbound/shared-types";
import { ascendedClips, elderClips, elderFrameMs, elderFrames, elderLeadMs, elderOrder, elderSigils } from "../art/elderFx";
import type { TextureBank } from "./textures";

type Cue = { row: number; rank: number; t: number; until: number; resumed: boolean; target: string };
const recoveryMs = elderFrames * elderFrameMs - elderLeadMs;
const crestMs = 1000;

/** Reads the replay clock, never schedules a proc. One silhouette per lane is
 * enough, even for ten simultaneous Arms. The crests identify every activation. */
export class ElderArmArt {
  private readonly cues: Cue[] = [];
  private cursor = 0;
  private endedAt?: number;
  private readonly clips = new Container();
  private readonly row = new Container();
  private readonly links = this.row.addChild(new Graphics());
  private readonly hero = this.clips.addChild(new Sprite());
  private readonly hit = this.clips.addChild(new Sprite());
  private readonly marks: Sprite[] = [];
  private markCount = 0;

  constructor(events: readonly CombatEvent[], private readonly bank: TextureBank, fx: Container, ui: Container,
    private readonly anchor: (id: string, feet: boolean) => [number, number] | undefined) {
    for (const e of events) {
      if (e.type !== "status" || !e.elder) continue;
      const row = elderOrder.indexOf(e.elder as ElderId);
      if (row < 0) continue;
      const rank = Number(e.ascension ?? 0);
      const clip = (rank ? ascendedClips : elderClips)[row]!;
      const resumed = e.resumed === 1;
      if (!resumed) bank.optional(clip.id);
      // An existing window carried over from the previous fight is a still,
      // never a second impact. Offensive plates use the logged target's chest.
      this.cues.push({ row, rank, t: e.t, resumed, until: resumed ? Math.min(e.t + crestMs, Number(e.until)) : e.t + crestMs,
        target: clip.anchor.y === 58 ? "hero" : String(e.target) });
    }
    bank.optional(elderSigils.id);
    fx.addChild(this.clips);
    ui.addChild(this.row);
    this.hero.anchor.set(.5, 58 / 64);
    this.hit.anchor.set(.5, 50 / 64);
  }

  draw(t: number, now: number, inBattle: boolean, width: number, top: number, quiet: boolean, budget: number): number {
    // Let the last blow fade while the playback clock is stationary on the result.
    if (!inBattle) {
      this.endedAt ??= now;
      t += now - this.endedAt;
    }
    while (this.cursor < this.cues.length && this.cues[this.cursor]!.until <= t) this.cursor++;
    this.hit.visible = this.hero.visible = false;
    if (this.row.visible) this.links.clear();
    this.row.visible = false;
    let count = 0;
    let previous = -1;
    for (let i = this.cursor; i < this.cues.length; i++) {
      const cue = this.cues[i]!;
      const age = t - cue.t;
      if (age < -elderLeadMs) break;
      if (cue.until <= t) continue;
      const self = cue.target === "hero";
      const plate = self ? this.hero : this.hit;
      if (!quiet && !cue.resumed && age < recoveryMs && !plate.visible && budget > 0) {
        const tex = this.bank.optional((cue.rank ? ascendedClips : elderClips)[cue.row]!.id);
        const point = this.anchor(cue.target, self);
        if (tex && point) {
          plate.texture = tex.frames[Math.floor((age + elderLeadMs) / elderFrameMs)]!.normal;
          plate.position.set(Math.round(point[0]), Math.round(point[1]));
          plate.visible = true;
          budget--;
        }
      }
      if (age < 0) continue;
      const sigil = this.bank.optional(elderSigils.id)?.frames[cue.row];
      if (!sigil) continue;
      const mark = this.marks[count] ??= this.row.addChild(new Sprite());
      mark.texture = sigil.normal;
      mark.visible = true;
      mark.x = 16 * count;
      // One pip per ascension rank. Keep the rank legible when motion is reduced.
      if (cue.rank > 0) {
        for (let k = 0; k < cue.rank; k++) this.links.rect(mark.x + 1 + 3*k, 17, 2, 1);
        this.links.fill(0xffe6a3);
      }
      // Gold knots connect simultaneous starts. Resumed windows never count.
      if (!cue.resumed && previous === cue.t) this.links.rect(mark.x - 16, 16, 32, 1).fill(0xffcc66);
      previous = cue.resumed ? -1 : cue.t;
      count++;
    }
    for (let i = count; i < this.markCount; i++) this.marks[i]!.visible = false;
    this.markCount = count;
    if (!count) return top;
    this.row.visible = true;
    this.row.position.set(Math.round(width / 2) - count * 8, top);
    return top + 18;
  }

  dispose(): void {
    this.clips.destroy({ children: true });
    this.row.destroy({ children: true });
  }
}
