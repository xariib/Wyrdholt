import { attackDurations, sequenceIndex, type ProductionActor } from "../art/darkwood";
import type { Pose } from "../art/types";

/** Disposable visual state. The combat event stream is never written or rescheduled. */
export class ProductionMotion {
  pose: Pose = "idle";
  start = 0;
  critical = false;
  absorbed = false;
  attackSerial = 0;
  private durations: number[] = [];
  private interval = 1000;
  private impactSeen = false;
  private impactUntil = 0;
  private pendingHit: boolean | null = null;
  private pendingAttack: number | null = null;
  constructor(readonly actor: ProductionActor, readonly completeAttack = false) {}
  get attackTiming(): readonly number[] { return this.durations; }
  get windupMs(): number {
    return this.durations.slice(0, this.actor.animations.attack.impact_frame ?? 1).reduce((sum, ms) => sum + ms, 0);
  }
  attack(now: number, interval: number): void {
    if (this.pose === "death") return;
    if (this.pose === "attack" && (!this.impactSeen || now < this.impactUntil)) { this.pendingAttack = interval; return; }
    this.pose = "attack"; this.start = now; this.critical = false;
    this.interval = interval;
    this.durations = attackDurations(this.actor.animations.attack, interval);
    this.impactSeen = false; this.impactUntil = 0; this.attackSerial++;
  }
  /** Start a logged wind-up unless a deliberately slower full-body trip is still playing. */
  scheduledAttack(now: number, interval: number): boolean {
    if (this.pose === "death") return false;
    // Keep a swing, shot or unarmed step intact through recovery at high haste.
    if (this.actor.animations.attack.min_cycle_ms && this.pose === "attack"
      && now < this.start + this.durations.reduce((sum, ms) => sum + ms, 0)) return false;
    this.pose = "idle"; this.pendingHit = null; this.pendingAttack = null;
    this.attack(now, interval);
    return true;
  }
  crit(): void {
    this.critical = true;
    if (this.pose === "attack") {
      const hold = this.actor.animations.attack.crit_hold_ms ?? this.durations[2]!;
      const spare = Math.max(0, this.interval - this.durations.reduce((a, b) => a + b, 0));
      this.durations[2] = this.completeAttack ? Math.min(hold, this.durations[2]! + spare) : hold;
    }
  }
  hit(now: number, absorbed: boolean): void {
    if (this.pose === "death") return;
    if (this.pose === "attack") this.sample(now);
    // Finish returning before a hit reaction can move a hero back to the home lane.
    // Damage, health labels and contact effects still update immediately from the log.
    if (this.pose === "attack" && this.completeAttack) { this.pendingHit = absorbed; return; }
    if (this.pose === "attack" && this.impactSeen && now < this.impactUntil) { this.pendingHit = absorbed; return; }
    this.startHit(now, absorbed);
  }
  private startHit(now: number, absorbed: boolean): void {
    this.pose = "hit"; this.start = now; this.absorbed = absorbed;
  }
  death(now: number): void { this.pose = "death"; this.start = now; this.pendingHit = null; this.pendingAttack = null; }
  sample(now: number): { pose: Pose; index: number; impact: boolean } {
    if (this.pose === "attack") {
      const c = this.actor.animations.attack;
      const impact = c.impact_frame ?? 1;
      let index = sequenceIndex(this.durations, now - this.start);
      if (!this.impactSeen && index >= impact) {
        this.impactSeen = true; this.impactUntil = now + (c.min_ms?.[impact] ?? c.ms[impact]!);
        // Leave an on-time swing on its scheduled clock. Only rebase when a
        // dropped frame would hide the release key or truncate the contact.
        const contact = this.start + this.windupMs, duration = this.durations[impact]!;
        if (now - contact >= duration / 2 || this.impactUntil > contact + duration) this.start = now - this.windupMs;
        index = impact;
      }
      if (this.impactSeen && now < this.impactUntil) return { pose: "attack", index: impact, impact: true };
      if (this.completeAttack && now - this.start < this.durations.reduce((a, b) => a + b, 0)) return { pose: "attack", index, impact: false };
      if (this.pendingHit !== null) {
        const absorbed = this.pendingHit; this.pendingHit = null; this.startHit(now, absorbed);
      } else if (this.pendingAttack !== null) {
        const interval = this.pendingAttack; this.pendingAttack = null; this.attack(now, interval);
        return { pose: "attack", index: 0, impact: false };
      } else if (now - this.start < this.durations.reduce((a, b) => a + b, 0)) return { pose: "attack", index, impact: false };
      else { this.pose = "idle"; this.start = now; }
    }
    const c = this.actor.animations[this.pose];
    if (this.pose === "hit" && now - this.start >= (this.absorbed ? c.ms[1]! : c.ms.reduce((a, b) => a + b, 0))) {
      this.pose = "idle"; this.start = now;
      if (this.pendingAttack !== null) {
        const interval = this.pendingAttack; this.pendingAttack = null; this.attack(now, interval);
        return { pose: "attack", index: 0, impact: false };
      }
    }
    const clip = this.actor.animations[this.pose];
    return { pose: this.pose, index: this.pose === "hit" && this.absorbed ? 1 : sequenceIndex(clip.ms, now - this.start, clip.loop), impact: false };
  }
}
