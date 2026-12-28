import { Graphics, type Container } from "pixi.js";
import type { CombatEvent, UniqueEnemyBehavior } from "@emberbound/shared-types";
import { bellSignals } from "../game/bellSignals";

const INK = 0x221b28, OXIDE = 0x713742, BRASS = 0xbd763f, GOLD = 0xffc35e;
const FIRE = 0xf06e3a, LIGHT = 0xffefd4, STEEL = 0x859ab8, ICE = 0xceeff0;

interface DuelActor {
  id: string;
  root: Container;
  alive: boolean;
  deathAt: number;
  statuses: Set<string>;
}

/** Paired broken arcs flank the helm. Their bright edge follows the casting seam. */
function echo(g: Graphics, x: number, y: number, span: number, side: number): void {
  const at = x + span * side;
  g.rect(at - 1, y - 4, 3, 9).rect(at - 1 - side * 2, y - 7, 3, 4)
    .rect(at - 1 - side * 2, y + 3, 3, 4).fill(INK);
  g.rect(at, y - 3, 1, 7).rect(at - side, y - 4, 1, 1).rect(at - side * 2, y - 6, 1, 2)
    .rect(at - side, y + 3, 1, 1).rect(at - side * 2, y + 4, 1, 2).fill(GOLD);
}

function clapper(g: Graphics, x: number, y: number, hot: boolean): void {
  g.rect(x - 2, y - 8, 5, 6).rect(x - 3, y - 5, 7, 4).rect(x - 1, y - 2, 3, 3).fill(INK);
  g.rect(x - 1, y - 7, 3, 4).rect(x - 2, y - 4, 5, 2).fill(hot ? FIRE : BRASS);
  g.rect(x - 1, y - 6, 1, 3).rect(x - 2, y - 3, 5, 1).rect(x, y - 1, 1, 1).fill(hot ? LIGHT : GOLD);
}

export class BellKeeperArt {
  readonly ink = new Graphics();
  private readonly signal: NonNullable<ReturnType<typeof bellSignals>>;
  private warning = false;
  private remaining = 0;
  private struck = -Infinity;
  private burned = -Infinity;
  private painted = "";
  private phase: "warning" | "curse" | "fallen" | null = null;

  constructor(readonly boss: DuelActor, private readonly hero: DuelActor, rule: Extract<UniqueEnemyBehavior, { kind: "knell" }>) {
    this.signal = bellSignals(rule)!;
  }

  get reaching(): boolean { return this.warning && this.boss.alive; }

  settle(): void { this.struck = this.burned = -Infinity; }

  event(e: CombatEvent, now: number, settling: boolean): void {
    const signal = this.signal(e);
    if (e.type === "end" || signal?.kind === "fall") {
      this.warning = false;
      this.remaining = 0;
      this.settle();
    } else if (signal?.kind === "warning") this.warning = true;
    else if (signal?.kind === "knell") {
      this.warning = false;
      this.remaining = signal.remaining;
      if (!settling) this.struck = now;
    } else if (signal?.kind === "burn") {
      this.remaining = signal.remaining;
      if (!settling && signal.lost > 0) this.burned = now;
    } else if (signal?.kind === "cleanse") {
      this.remaining = 0;
      this.settle();
    }
  }

  draw(t: number, now: number, ground: number, quiet: boolean): void {
    const { ink, boss, hero } = this;
    const falling = !boss.alive && now - boss.deathAt < 600;
    this.phase = falling ? "fallen" : this.warning ? "warning" : this.remaining ? "curse" : null;
    const wave = !quiet && now - this.struck < 300;
    const tick = !quiet && now - this.burned < 240;
    ink.visible = !!this.phase || wave || tick;
    if (!ink.visible) { this.painted = ""; return; }
    const key = quiet ? 0 : falling ? Math.floor((now - boss.deathAt) / 60)
      : wave ? Math.floor((now - this.struck) / 50) : Math.floor(t / 140) % 3;
    const x = boss.root.x - 4, hx = hero.root.x;
    const state = `${this.phase}/${key}/${x}/${hx}/${this.remaining}/${wave}/${tick}`;
    if (state === this.painted) return;
    this.painted = state;
    ink.clear();
    if (falling) {
      const fall = quiet ? 20 : Math.min(20, Math.round(key * key * .4));
      for (const side of [-1, 1]) echo(ink, x, ground - 27 + fall, 10 + Math.round(fall / 3), side);
      clapper(ink, x - 13, ground - 20 + fall, false);
      return;
    }
    for (const side of [-1, 1]) {
      if (this.warning) {
        echo(ink, x, ground - 33, 14 + key, side);
        echo(ink, x, ground - 33, 19 + key, side);
      }
      if (wave) echo(ink, hx, ground - 23, 10 + key * 2, side);
      if (this.remaining >= (side < 0 ? 1 : 2)) clapper(ink, hx + side * 12, ground - 3, true);
      if (tick) ink.rect(hx + side * 12, ground - 16, 2, 4).rect(hx + side * 9, ground - 13, 2, 2).fill(GOLD);
    }
  }

  snapshot() { return { bellKeeper: this.phase }; }
}

function crownHalf(g: Graphics, x: number, y: number, side: number, hot: boolean): void {
  const left = side < 0 ? x - 7 : x;
  g.rect(left, y - 4, 8, 5).rect(x - 1, y - 7, 3, 5).rect(x + 6 * side - 1, y - 6, 3, 4).fill(INK);
  g.rect(left + 1, y - 3, 6, 3).rect(x, y - 6, 1, 4).rect(x + side * 6, y - 5, 1, 3).fill(hot ? FIRE : BRASS);
  g.rect(left + 1, y - 1, 6, 1).rect(x + side * 3, y - 4, 2, 2).fill(hot ? LIGHT : GOLD);
}

/** Rush has a swept cape trail. The exposed stance breaks the crown and opens a bright seam in the breastplate. */
export class AshenKingArt {
  // Keep the enlarged critical digits clear of the tallest point even during hit recoil.
  readonly headroom = 58;
  readonly ink = new Graphics();
  private phase: "rush" | "exposed" | "fallen" | null = null;
  private raised = -Infinity;
  private painted = "";

  constructor(readonly boss: DuelActor) {}

  get reaching(): boolean { return this.boss.statuses.has("king_haste") && this.raised > -Infinity; }

  settle(): void { this.raised = -Infinity; }

  event(e: CombatEvent, now: number, settling: boolean): void {
    if (!settling && e.tgt === this.boss.id && e.status === "king_haste") this.raised = e.type === "status" ? now : -Infinity;
  }

  draw(t: number, now: number, ground: number, quiet: boolean): void {
    const { ink, boss } = this;
    if (now - this.raised > 360 || quiet) this.raised = -Infinity;
    const falling = !boss.alive && now - boss.deathAt < 600;
    ink.visible = boss.alive || falling;
    // Sample after processing the entire timestamp. A single hit can cross both thresholds.
    const rush = boss.statuses.has("king_haste");
    const exposed = boss.statuses.has("king_exposed");
    this.phase = falling ? "fallen" : exposed ? "exposed" : rush ? "rush" : null;
    if (!ink.visible) return;
    const key = quiet ? 0 : falling ? Math.floor((now - boss.deathAt) / 60) : rush ? Math.floor(t / 120) % 3 : 0;
    const x = boss.root.x;
    const state = `${this.phase}/${key}/${x}/${quiet}`;
    if (state === this.painted) return;
    this.painted = state;
    ink.clear();
    for (const side of [-1, 1]) {
      if (falling) {
        const drop = quiet ? 53 : Math.min(53, key * key);
        crownHalf(ink, x + side * (3 + Math.round(drop / 4)), ground - 51 + drop, side, false);
      } else if (exposed) {
        crownHalf(ink, x + side * 3, ground - 51, side, false);
        const edge = x + side * 12;
        ink.rect(edge - 1, ground - 33, 3, 11).rect(edge - 1 - side * 3, ground - 30, 3, 5).fill(INK);
        ink.rect(edge, ground - 32, 1, 9).rect(edge - side * 3, ground - 29, 1, 3).fill(STEEL);
        ink.rect(edge - side, ground - 30, 1, 5).rect(edge - 2 * side, ground - 29, 1, 3).fill(ICE);
      } else crownHalf(ink, x, ground - 52, side, rush);
    }
    if (exposed) {
      ink.rect(x, ground - 35, 2, 5).rect(x - 2, ground - 31, 3, 4).rect(x, ground - 28, 2, 6).fill(ICE);
      ink.rect(x - 1, ground - 30, 2, 4).fill(LIGHT);
    } else if (rush) {
      for (const i of [0, 1, 2]) {
        const y = ground - 33 + i * 7;
        const length = 6 + (key + i) % 3 * 3;
        ink.rect(x + 16, y, length, 2).rect(x + 13, y + 2, 5, 2).fill(OXIDE);
        ink.rect(x + 16, y, length - 2, 1).rect(x + 14, y + 1, 4, 1).fill(FIRE);
        ink.rect(x + 14, y + 1, 2, 1).fill(GOLD);
      }
    }
  }

  snapshot() { return { kingForms: this.phase }; }
}
