import type { ElderClock, ElderId } from "@emberbound/shared-types";
import { effectiveElderClock } from "../elder/research";
import { validAscension } from "../elder/ascension";
import { BP, mulDivFloor } from "../math/fixed";

const NEVER = Number.MAX_SAFE_INTEGER;
const ORDER: ElderId[] = [
  "worldtree", "treasure", "starfall", "storm", "eclipse", "inferno", "guardian", "winter", "blood", "pack",
];

interface Arm {
  clock: ElderClock;
  next: number;
  until: number;
  resume: boolean;
  burn: number;
  burnUntil: number;
}

/**
 * The simulation owns these copies, never the clocks in a fight record.
 * Only due moments enter the combat loop. A prior activation restores a window
 * at t=0 without replaying its burst or restarting Inferno's one-second ticks.
 */
export class ElderPlan {
  private readonly arms: Arm[];
  nextAt = NEVER;
  damage100 = 0;
  shield100 = 0;
  eclipseBp = 0;
  bloodBp = 0;
  winterBp = 0;
  brittleBp = 0;
  duskBp = 0;
  crimsonBp = 0;
  umbraMantleBp = 0;
  thornwallBp = 0;
  diamondDustBp = 0;

  constructor(clocks: readonly ElderClock[], private readonly maxHp100: number) {
    if (clocks.length > ORDER.length) throw Error("Too many Elder Arms");
    const seen = new Set<ElderId>();
    this.arms = clocks.map(raw => {
      const clock = effectiveElderClock(raw);
      const { id, nextMs, periodMs, durationMs, powerBp, count, shield100 } = clock;
      // Guard the event queue even when called directly outside the save codec.
      if (!ORDER.includes(id) || seen.has(id)
        || (clock.ascension !== undefined && !validAscension(clock.ascension))
        || ![nextMs, periodMs, durationMs, powerBp, count].every(Number.isSafeInteger)
        || periodMs < 1000 || periodMs > 86400000 || nextMs < 0 || nextMs > periodMs
        || durationMs < 0 || durationMs > 86400000 || powerBp < 0 || powerBp > 1000000
        || count < 0 || count > 100 || (shield100 !== undefined && (!Number.isSafeInteger(shield100) || shield100 < 0))) {
        throw Error("Invalid Elder clock");
      }
      seen.add(id);
      const resume = !clock.fresh && nextMs > 0 && nextMs - periodMs + durationMs > 0;
      const next = resume ? 0 : nextMs;
      this.nextAt = Math.min(this.nextAt, next);
      return { clock, next, until: NEVER, resume, burn: NEVER, burnUntil: NEVER };
    }).sort((a, b) => ORDER.indexOf(a.clock.id) - ORDER.indexOf(b.clock.id));
  }

  /** Set all simultaneous modifiers before resolving a single damaging hit. */
  advance(
    t: number,
    activate: (arm: ElderClock, until: number, resumed: boolean) => void,
    expire: (id: ElderId) => void,
    strike: (arm: ElderClock, pulse: boolean) => void,
  ) {
    this.nextAt = NEVER;
    const burns: ElderClock[] = [];
    const bursts: ElderClock[] = [];
    for (const arm of this.arms) {
      const { clock } = arm;
      const { id, powerBp, durationMs, periodMs } = clock;
      if (arm.burn === t) {
        burns.push(clock);
        arm.burn = t + 1000 <= arm.burnUntil ? t + 1000 : NEVER;
      }
      if (arm.until === t) {
        if (id === "guardian") this.shield100 = this.thornwallBp = 0;
        if (id === "eclipse") this.eclipseBp = this.duskBp = this.umbraMantleBp = 0;
        if (id === "winter") this.winterBp = this.brittleBp = this.diamondDustBp = 0;
        if (id === "blood") this.bloodBp = this.crimsonBp = 0;
        arm.until = NEVER;
        expire(id);
      }
      if (arm.next === t) {
        const resumed = arm.resume;
        arm.resume = false;
        const start = resumed ? clock.nextMs - periodMs : t;
        const until = start + durationMs;
        arm.next = start + periodMs;
        if (durationMs > 0) {
          arm.until = until;
          if (id === "guardian") {
            const full = mulDivFloor(this.maxHp100, powerBp, BP);
            this.shield100 = resumed ? Math.min(full, clock.shield100 ?? full) : full;
            this.thornwallBp = (clock.ascension ?? 0) * 200;
          }
          if (id === "eclipse") {
            this.eclipseBp = powerBp;
            this.umbraMantleBp = (clock.ascension ?? 0) * 100;
            this.duskBp = (clock.study?.[2] ?? 0) * 300;
          }
          if (id === "winter") {
            this.winterBp = Math.min(BP, powerBp);
            this.diamondDustBp = (clock.ascension ?? 0) * 500;
            this.brittleBp = (clock.study?.[1] ?? 0) * 300;
          }
          if (id === "blood") {
            this.bloodBp = powerBp;
            this.crimsonBp = (clock.study?.[2] ?? 0) * 200;
          }
          if (id === "inferno" || (id === "starfall" && clock.study?.[1])) {
            const first = t + 1000 - ((t - start) % 1000);
            arm.burnUntil = id === "starfall" ? start + 3000 : until;
            arm.burn = first <= arm.burnUntil ? first : NEVER;
          }
        }
        activate(clock, until, resumed);
        if (!resumed && (id === "starfall" || id === "storm" || id === "pack" ||
          (id === "eclipse" && clock.study?.[1]) || (id === "inferno" && clock.study?.[2]))) bursts.push(clock);
      }
      this.nextAt = Math.min(this.nextAt, arm.next, arm.until, arm.burn);
    }
    // A final Inferno tick lands at its expiry, just as a class DoT would.
    for (const arm of burns) strike(arm, true);
    for (const arm of bursts) strike(arm, false);
  }
}
