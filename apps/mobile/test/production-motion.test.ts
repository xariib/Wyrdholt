import { describe, it, expect } from "vitest";
import { actorPack, darkwoodAssets, attackDurations, sequenceIndex } from "../src/art/darkwood";
import { ProductionMotion } from "../src/render/productionMotion";
import { UNARMED_ATTACK, unarmedApproach } from "../src/render/characterMotion";
import { validateArt } from "../src/art/types";

describe("approved Darkwood presentation", () => {
  it.each([350, 500, 714])("keeps a readable unarmed trip at %d ms hit cadence", interval => {
    const m = new ProductionMotion({ ...actorPack.monk!, animations: { ...actorPack.monk!.animations, attack: UNARMED_ATTACK } }, true);
    m.scheduledAttack(0, interval);
    const windup = m.windupMs;
    m.sample(windup); m.crit();
    const cycle = m.attackTiming.reduce((a, b) => a + b, 0);
    expect(cycle).toBe(1320);
    m.scheduledAttack(interval, interval);
    expect(m.start).toBe(0);
    expect(m.attackSerial).toBe(1);
    const frames = new Set([0]);
    for (let t = windup; t < cycle; t += 10) frames.add(m.sample(t).index);
    expect([...frames]).toEqual([0, 1, 2, 3]);
    expect(unarmedApproach(100, cycle, m.attackTiming)).toBe(0);
    expect(m.sample(cycle).pose).toBe("idle");
    m.scheduledAttack(cycle, interval);
    expect(m.attackSerial).toBe(2);
  });
  it("finishes every bare-handed pose and a smooth return despite repeated incoming hits", () => {
    const m = new ProductionMotion({ ...actorPack.monk!, animations: { ...actorPack.monk!.animations, attack: UNARMED_ATTACK } }, true);
    m.scheduledAttack(1000, 1000);
    const frames = new Set<number>(), positions: number[] = [];
    const end = 1000 + UNARMED_ATTACK.min_cycle_ms!;
    for (let now = 1000; now < end; now += 20) {
      if (now % 100 === 0) m.hit(now, false);
      const sample = m.sample(now);
      expect(sample.pose).toBe("attack");
      frames.add(sample.index);
      positions.push(unarmedApproach(100, now - m.start, m.attackTiming));
    }
    expect([...frames]).toEqual([0, 1, 2, 3]);
    expect(positions.at(-1)).toBeLessThan(1);
    expect(m.sample(end).pose).toBe("hit");
    m.death(end + 10);
    expect(m.sample(end + 20).pose).toBe("death");
  });
  it("adapts variable frames without cropping or anchor shifts", () => {
    expect(validateArt(darkwoodAssets)).toEqual([]);
    const warrior = actorPack.warrior!;
    expect(warrior.animations.idle.frame).toEqual([64, 64]);
    expect(warrior.animations.attack.frame).toEqual([72, 72]);
    expect(warrior.animations.attack.anchor).toEqual([36, 64]);
    expect(actorPack.wolf!.animations.attack.frame).toEqual([72, 56]);
    expect(darkwoodAssets.some(a => a.id.includes("ranger_poison"))).toBe(false);
  });
  it.each(["warrior", "ranger", "monk", "mage", "wolf", "spider"])("finishes a %s gesture across hasted hits", cls => {
    const motion = new ProductionMotion(actorPack[cls]!, true);
    expect(motion.scheduledAttack(0, 280)).toBe(true);
    const cycle = motion.attackTiming.reduce((sum, ms) => sum + ms, 0);
    expect(cycle).toBeGreaterThanOrEqual(1320);
    expect(motion.attackTiming.every(t => t >= 160)).toBe(true);
    for (let t = 0; t < cycle; t += 4) {
      if (t > 0 && t % 280 === 0) expect(motion.scheduledAttack(t, 280)).toBe(false);
      expect(motion.sample(t).pose).toBe("attack");
    }
    expect(motion.scheduledAttack(cycle, 280)).toBe(true);
    expect(motion.attackSerial).toBe(2);
  });
  it("gives every hero a measured idle loop and a full attack at normal cadence", () => {
    for (const cls of ["monk", "mage", "warrior", "ranger"]) {
      const actor = actorPack[cls]!;
      expect(actor.animations.idle.ms.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(2800);
      const attack = attackDurations(actor.animations.attack, 1000);
      expect(attack.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(1320);
      expect(attack[0]).toBeGreaterThanOrEqual(360);
      expect(attack[3]).toBeGreaterThanOrEqual(400);
    }
  });
  it("does not skip impact when a render frame is late", () => {
    const m = new ProductionMotion(actorPack.monk!);
    m.attack(1000, 1000);
    const late = 1000 + m.windupMs + m.attackTiming[1]! + 50;
    expect(m.sample(late)).toEqual({ pose: "attack", index: 1, impact: true });
    expect(m.sample(late + m.attackTiming[1]! - 1).index).toBe(1);
    expect(m.sample(late + m.attackTiming[1]!).index).toBe(2);
  });
  it("defers hit until impact finishes and ward uses hit_01", () => {
    const m = new ProductionMotion(actorPack.mage!);
    m.attack(1000, 1000);
    const contact = 1000 + m.windupMs, hold = m.actor.animations.attack.min_ms![1]!;
    m.sample(contact); m.hit(contact + 20, true);
    expect(m.sample(contact + hold - 1).pose).toBe("attack");
    expect(m.sample(contact + hold)).toEqual({ pose: "hit", index: 1, impact: false });
  });
  it("protects impact even when hit arrives before that render sample", () => {
    const m = new ProductionMotion(actorPack.monk!);
    m.attack(1000, 1000);
    const incoming = 1000 + m.windupMs + 5;
    m.hit(incoming, false);
    expect(m.sample(incoming)).toEqual({ pose: "attack", index: 1, impact: true });
    expect(m.sample(incoming + m.actor.animations.attack.min_ms![1]!).pose).toBe("hit");
  });
  it("plays a protected hit before starting a separately queued attack", () => {
    const m = new ProductionMotion(actorPack.monk!);
    m.attack(1000, 1000);
    const impact = 1000 + m.windupMs;
    m.sample(impact);
    m.attack(impact + 1, 1000);
    m.hit(impact + 2, false);
    const recovery = impact + actorPack.monk!.animations.attack.min_ms![1]!;
    expect(m.sample(recovery).pose).toBe("hit");
    const next = recovery + actorPack.monk!.animations.hit.ms.reduce((a, b) => a + b, 0);
    expect(m.sample(next)).toEqual({ pose: "attack", index: 0, impact: false });
    expect(m.attackSerial).toBe(2);
  });
  it("death has priority and holds the final approved frame", () => {
    const m = new ProductionMotion(actorPack.warrior!);
    m.attack(1000, 1000); m.death(1010); m.hit(1020, false); m.attack(1030, 1);
    expect(m.sample(9000)).toEqual({ pose: "death", index: 3, impact: false });
    expect(sequenceIndex([100, 140, 170, 0], 410)).toBe(3);
  });
  it("prepared attack cadence replaces stale reactions without exposing a future crit", () => {
    const m = new ProductionMotion(actorPack.mage!);
    m.attack(1000, 1000); m.crit(); m.hit(1001, false);
    m.scheduledAttack(1020, 120);
    expect(m.pose).toBe("attack"); expect(m.critical).toBe(false);
    m.death(1030); m.scheduledAttack(1040, 120); expect(m.pose).toBe("death");
  });
  it("queues rapid attacks without endlessly restarting anticipation", () => {
    const m = new ProductionMotion(actorPack.monk!);
    m.attack(1000, 1); m.attack(1020, 1); m.attack(1040, 1);
    const contact = 1000 + m.windupMs;
    const end = contact + m.actor.animations.attack.min_ms![1]!;
    expect(m.sample(contact).index).toBe(1);
    expect(m.sample(end - 1).impact).toBe(true);
    expect(m.sample(end).index).toBe(0);
    expect(m.attackSerial).toBe(2);
  });
});
