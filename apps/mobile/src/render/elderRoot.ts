import { Graphics } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";

const INK = 0x18272a, STEM = 0x406549, MOSS = 0x7db65e, SAP = 0xc3eb89, LIGHT = 0xffefd4;
const BARK = 0x513231, OCHRE = 0xb47c40, AMBER = 0xf0b95c;
const ARCH = [0, -1, -3, -4, -4, -3, -2, -1, -1, -2, -3, -2];

interface TreeActor {
  id: string;
  baseX: number;
  alive: boolean;
  deathAt: number;
}

/** Leaf tip points away from its attachment. All keys share the logical pixel grid. */
function leaf(g: Graphics, x: number, y: number, side: number, dry = false): void {
  const left = side < 0 ? x - 7 : x;
  g.rect(left + 2 + 2 * side, y - 6, 4, 3).rect(left + 1 + side, y - 5, 6, 4)
    .rect(left + 1 - side, y - 3, 5, 3).rect(x - 1, y - 1, 3, 2).fill(dry ? BARK : INK);
  g.rect(left + 3 + side, y - 5, 2, 2).rect(left + 2, y - 4, 4, 3)
    .rect(left + 3 - 2 * side, y - 2, 2, 2).fill(dry ? OCHRE : MOSS);
  g.rect(left + 3 + 2 * side, y - 5, 2, 1).rect(left + 3 + side, y - 4, 1, 1)
    .rect(left + 3, y - 3, 1, 1).fill(dry ? AMBER : SAP);
}

function blossom(g: Graphics, x: number, y: number): void {
  leaf(g, x - 1, y + 6, -1);
  leaf(g, x + 1, y + 6, 1);
  g.rect(x - 2, y - 5, 5, 11).rect(x - 5, y - 2, 11, 5).fill(INK);
  g.rect(x - 1, y - 4, 3, 9).rect(x - 4, y - 1, 9, 3).fill(MOSS);
  g.rect(x - 1, y - 4, 2, 8).rect(x - 4, y - 1, 8, 2).fill(LIGHT);
}

/** Sap runs along a planted root from the support toward the boss, above both bars. */
function vine(g: Graphics, from: number, to: number, y: number, frame: number): void {
  const length = from - to;
  for (const layer of [0, 1, 2]) {
    for (const [i, offset] of ARCH.entries()) {
      const start = Math.round(length * i / ARCH.length);
      const end = Math.round(length * (i + 1) / ARCH.length);
      const bright = Math.abs(i - frame % ARCH.length) < 2;
      g.rect(from - end - (layer ? 0 : 1), y + offset + (layer ? 0 : -1),
        end - start + (layer ? 1 : 3), layer === 0 ? 4 : layer === 1 ? 2 : 1)
        .fill(layer === 0 ? INK : layer === 1 ? STEM : bright ? LIGHT : MOSS);
    }
  }
  leaf(g, from - Math.round(length * .3), y - 4, 1);
  leaf(g, from - Math.round(length * .7), y - 1, -1);
}

function fallen(g: Graphics, x: number, ground: number, frame: number, large: boolean): void {
  const step = frame / 10;
  for (let i = 0; i < (large ? 6 : 3); i++) {
    const side = i % 2 ? 1 : -1;
    const spread = (i % 3 + 1) * (large ? 5 : 2);
    const height = (large ? 38 : 20) - i * 3;
    const drop = Math.max(0, Math.round(height * (1 - 1.65 * step * step)));
    const at = x + side * (spread + Math.round(5 * step));
    if (i % 3 === 1) {
      g.rect(at - 2, ground - drop - 2, 5, 3).fill(BARK);
      g.rect(at - 1, ground - drop - 2, 3, 1).fill(OCHRE);
    } else leaf(g, at, ground - drop, side, true);
  }
}

/** One scene-owned drawing. Charge follows combat time, brief impacts follow display time. */
export class ElderRootArt {
  readonly ink = new Graphics();
  private charge?: { start: number; until: number };
  private healedAt = -Infinity;
  private painted = "";
  phase: "charging" | "healed" | null = null;

  constructor(readonly boss: TreeActor, readonly sprout: TreeActor) {}

  settle(): void { this.healedAt = -Infinity; }

  event(e: CombatEvent, now: number, settling: boolean): void {
    if (e.src !== this.sprout.id) return;
    if (e.type === "status" && e.status === "root_pulse") this.charge = { start: e.t, until: Number(e.until) };
    if (e.type === "status_end" && e.status === "root_pulse") this.charge = undefined;
    if (!settling && e.type === "heal" && e.via === "root_pulse" && e.tgt === this.boss.id && Number(e.eff) > 0) {
      this.healedAt = now;
    }
  }

  draw(t: number, now: number, ground: number, quiet: boolean): void {
    const { ink, boss, sprout, charge } = this;
    const charging = charge && sprout.alive && boss.alive && t >= charge.start && t < charge.until;
    const healed = boss.alive && now - this.healedAt < 480;
    this.phase = charging ? "charging" : healed ? "healed" : null;
    const bossFall = !boss.alive && !quiet && now - boss.deathAt < 600;
    const sproutFall = !sprout.alive && !quiet && now - sprout.deathAt < 600;
    ink.visible = !!this.phase || bossFall || sproutFall;
    if (!ink.visible) { this.painted = ""; return; }
    const pulse = quiet ? 4 : charging ? Math.floor(2 * ARCH.length * (t - charge.start) / (charge.until - charge.start))
      : healed ? Math.floor((now - this.healedAt) / 60) : 0;
    const elder = bossFall ? Math.floor((now - boss.deathAt) / 60) : -1;
    const seedling = sproutFall ? Math.floor((now - sprout.deathAt) / 60) : -1;
    const key = `${this.phase}/${pulse}/${elder}/${seedling}/${quiet}`;
    if (this.painted === key) return;
    this.painted = key;
    ink.clear();
    if (charging) {
      vine(ink, sprout.baseX - 2, boss.baseX + 5, ground - 1, pulse);
      blossom(ink, sprout.baseX, ground - 39 - (quiet ? 0 : Math.round(2 * Math.sin(pulse * .5))));
    } else if (healed) {
      blossom(ink, boss.baseX + 16, ground - 22 - (quiet ? 0 : pulse));
    }
    if (bossFall) fallen(ink, boss.baseX, ground, elder, true);
    if (sproutFall) fallen(ink, sprout.baseX, ground, seedling, false);
  }
}
