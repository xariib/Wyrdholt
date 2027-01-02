import { describe, expect, it } from "vitest";
import type { ElderClock, ElderId } from "@emberbound/shared-types";
import {
  buildEncounter, combineRuleEffects, currentBuild, equippedInstances, resolveHeroStats,
} from "@emberbound/game-core";
import { ArraySink, NULL_SINK, simulateFight, type FightInput } from "../src/combat/engine";
import { ELDER_ARMS, ELDER_IDS, elderClock } from "../src/elder/arms";
import { content, newProfile, setLevel, setMastery } from "./helpers";

const clock = (id: ElderId, changes: Partial<ElderClock> = {}): ElderClock =>
  ({ ...elderClock(id, {}), nextMs: 100, fresh: true, ...changes });

function battle(classId = "warrior"): FightInput {
  const profile = newProfile(12, classId, classId === "mage" ? "monk" : "mage");
  setLevel(profile, 9);
  setMastery(profile, classId, 20);
  const build = currentBuild(profile);
  const hero = resolveHeroStats(content, build, equippedInstances(profile, build));
  const effects = combineRuleEffects(content, []);
  const setup = buildEncounter(content, "greenfields", 9, effects);
  return { seed: 11, hero, effects, enemies: setup.enemies, startHp100: null, config: content.snapshot.config };
}

function exact(arms: ElderClock[], maxFightMs = 1000, targets = 1): FightInput {
  const fight = battle();
  const foe = fight.enemies[0]!;
  return {
    ...fight, elder: arms, startHp100: 50000,
    hero: { ...fight.hero, mechanics: [], mechanicSources: [], attack100: 10000, maxHp100: 100000,
      critBp: 0, armor: 0, attackRateMilli: 1000 },
    enemies: Array.from({ length: targets }, (_, index) => ({
      ...foe, id: "e" + index, index, maxHp100: 5000000, hitDamage100: 10000, armor: 0, attackRateMilli: 1000,
    })),
    config: { ...fight.config, damageVarianceBp: 0, enemyStaggerMs: 0, heroFirstAttackMs: 100, maxFightMs },
  };
}

function run(input: FightInput) {
  const sink = new ArraySink();
  const summary = simulateFight(input, sink);
  return { events: sink.events, summary };
}

describe("Elder Arms in deterministic combat", () => {
  it("keeps all existing fight inputs identical when no arm is enabled and guards the event queue", () => {
    const input = battle();
    expect(run({ ...input, elder: [] })).toEqual(run(input));
    expect(run(input).summary).not.toHaveProperty("elderDamage100");
    expect(() => run(exact([clock("storm", { periodMs: 0 })]))).toThrow();
    expect(() => run(exact([clock("storm"), clock("storm")]))).toThrow();
    expect(() => run(exact([clock("winter", { nextMs: 1.5 })]))).toThrow();
    expect(() => run(exact([clock("pack", { count: -1 })]))).toThrow();
  });

  it("activates all ten before hits, consumes no extra rolls and applies each modifier exactly once", () => {
    const input = exact(ELDER_IDS.map(id => clock(id)));
    const { events, summary } = run(input);
    const activations = events.filter(e => e.type === "status" && e.elder);
    expect(activations.map(e => e.elder)).toEqual(ELDER_IDS);
    expect(activations.every(e => e.target === "e0" && e.t === 100)).toBe(true);
    expect(events.indexOf(activations.at(-1)!)).toBeLessThan(events.findIndex(e => e.type === "hit"));
    expect(events.filter(e => e.type === "hit" && e.elder).map(e => e.eff))
      .toEqual([19500, 19500, 11050, 5525, 8450, 8450]);
    expect(summary.elderDamage100).toBe(72475);
    expect(summary.counters.damageBasic100).toBe(13000);
    expect(summary.counters.healing100).toBe(8547);
    expect(summary.counters.absorbed100).toBe(8000);
    expect(summary.guardianLeft100).toBe(12000);
    expect(summary.counters.heroAttacks).toBe(1);
    expect(summary.counters.heroHits).toBe(1);
    expect(summary.rngDraws).toBe(run(exact([])).summary.rngDraws);
    expect(run({ ...input, elder: [...input.elder!].reverse() })).toEqual({ events, summary });
  });

  it("spends a carried shield once, never refills a depleted window, and does not invent a fresh buff", () => {
    const guardian = clock("guardian", { fresh: undefined, nextMs: 48800, shield100: 2500 });
    const first = run(exact([guardian]));
    expect(first.summary.guardianLeft100).toBe(0);
    expect(first.summary.counters.damageTaken100).toBe(7500);
    expect(first.events.find(e => e.status === "elder_guardian")).toMatchObject({
      t: 0, resumed: 1, shield100: 2500, until: 5800,
    });
    const second = run(exact([{ ...guardian, shield100: first.summary.guardianLeft100 }]));
    expect(second.summary.counters.damageTaken100).toBe(10000);
    const fresh = run(exact([{ ...guardian, fresh: true }]));
    expect(fresh.events.some(e => e.elder)).toBe(false);
    expect(fresh.summary.counters.damageTaken100).toBe(10000);
    const expired = run(exact([clock("guardian", { nextMs: 0, durationMs: 1000 })]));
    expect(expired.summary.counters.damageTaken100).toBe(10000);
    expect(expired.summary.guardianLeft100).toBe(0);
  });

  it("honours carried Inferno timing and the final burn tick without re-firing old meteors", () => {
    const inferno = clock("inferno");
    const regular = run({ ...exact([inferno], 5100), startHp100: null });
    expect(regular.events.filter(e => e.type === "hit" && e.elder === "inferno").map(e => e.t))
      .toEqual([1100, 2100, 3100, 4100, 5100]);
    const prior = (arm: ElderClock) => ({ ...arm, nextMs: arm.periodMs - 1200, fresh: undefined });
    const resumed = run(exact([prior(inferno), prior(clock("starfall"))], 4000));
    expect(resumed.events.filter(e => e.type === "hit" && e.elder).map(e => e.t)).toEqual([800, 1800, 2800, 3800]);
    expect(resumed.summary.elderDamage100).toBe(10000);
    expect(resumed.summary.counters.procs.elder_starfall).toBeUndefined();
  });

  it("gives Stormcaller a weaker return arc and keeps a same-ms escape ahead of firing", () => {
    const storm = clock("storm", { count: 5, periodMs: 4000 });
    const chain = run(exact([storm], 101, 3));
    expect(chain.events.filter(e => e.type === "hit" && e.elder).map(e => [e.tgt, e.eff]))
      .toEqual([["e0", 8500], ["e1", 8500], ["e2", 8500], ["e0", 4250], ["e1", 4250]]);
    const lone = run({ ...exact([storm], 5000), escapeAtMs: 4100 });
    expect(lone.summary.elderDamage100).toBe(25500);
    expect(lone.summary.counters.procs.elder_storm).toBe(1);
    expect(run(exact([storm], 4100)).summary.elderDamage100).toBe(51000);
  });

  it("bounds effective overkill and gives no healing or hit procs from excess damage", () => {
    const input = exact([clock("blood"), clock("starfall")]);
    input.enemies[0]!.maxHp100 = 450;
    const { summary, events } = run(input);
    expect(summary.outcome).toBe("victory");
    expect(summary.counters.healing100).toBe(45);
    expect(summary.elderDamage100).toBe(450);
    expect(summary.counters.heroAttacks).toBe(0);
    expect(events.filter(e => e.type === "death")).toHaveLength(1);
  });

  it("uses Guardian before class wards for hits and ticks, including a partially spent window", () => {
    const input = exact([clock("guardian", { fresh: undefined, nextMs: 49500, shield100: 12000 })], 1500);
    input.hero.mechanics = [{ kind: "ward", id: "ward", startBp: 500, capBp: 500, every: 20, potencyBp: 0 }];
    input.hero.mechanicSources = ["class"];
    input.enemies[0]!.behavior = { kind: "knell", every: 1, ticks: 2, tickBp: 5000, tickMs: 500 };
    const { summary, events } = run(input);
    expect(events.find(e => e.type === "hit" && e.src === "e0"))
      .toMatchObject({ t: 1000, abs: 10000, ward: 5000, shield100: 2000, eff: 0 });
    expect(events.find(e => e.type === "tick"))
      .toMatchObject({ t: 1500, abs: 5000, ward: 2000, shield100: 0, eff: 0 });
    expect(summary.counters.absorbed100).toBe(15000);
    expect(summary.guardianLeft100).toBe(0);
  });

  it("respects boss damage schools and never hits a dormant egg with an Elder volley", () => {
    const mirrored = exact([clock("pack"), clock("starfall")], 100);
    mirrored.enemies[0]!.mirrorGuard = { first: "magic", reductionBp: 5000, periodMs: 2000 };
    expect(run(mirrored).summary.elderDamage100).toBe(28000);
    const brood = exact([clock("storm", { count: 6 })], 100, 3);
    brood.enemies[0]!.cocoon = { hatchMs: 6000, tellMs: 2000, hpBp: 400, thresholdBp: 4000 };
    expect(run(brood).events.filter(e => e.type === "hit" && e.elder).map(e => e.tgt))
      .toEqual(["e0", "e1", "e0", "e1", "e0", "e1"]);
  });

  it("keeps all ten fully upgraded arms bounded when buffs refresh on the exact expiry millisecond", () => {
    const clocks = ELDER_IDS.map(id => {
      const { count, start, min, stride, duration } = ELDER_ARMS[id];
      const level = { power: 10, secondary: count === 1 ? Math.min(8, min - duration) : 6,
        cooldown: Math.ceil((start - min) / stride), enabled: true, startMs: 0 };
      return elderClock(id, { [id]: level }, 0);
    });
    const input = exact(clocks, 60000);
    input.hero.maxHp100 = 10000000;
    input.startHp100 = null;
    input.enemies[0]!.maxHp100 = 1000000000;
    const { events, summary } = run(input);
    expect(summary.outcome).toBe("timeout");
    for (const arm of clocks) {
      expect(summary.counters.procs["elder_" + arm.id]).toBe(Math.floor(60000 / arm.periodMs));
    }
    expect(summary.counters.procs.elder_storm).toBe(15);
    expect(events.filter(e => e.type === "hit" && e.elder === "inferno")).toHaveLength(50);
    expect({ ...summary, eventCount: 0 }).toEqual(simulateFight(input, NULL_SINK));
  });

  it("compares all 45 pairs, 120 triples and all ten across all four classes and sink modes", () => {
    const clocks = ELDER_IDS.map(id => Object.freeze(clock(id)));
    const pairs = clocks.flatMap((a, i) => clocks.slice(i + 1).map(b => [a, b]));
    const triples = pairs.flatMap(([a, b]) => clocks.slice(clocks.indexOf(b!) + 1).map(c => [a!, b!, c]));
    expect(pairs).toHaveLength(45);
    expect(triples).toHaveLength(120);
    for (const id of ["warrior", "mage", "ranger", "monk"]) {
      const base = battle(id);
      for (const elder of [...pairs, ...triples, clocks]) {
        const input = { ...base, elder };
        const { summary, events } = run(input);
        expect({ ...summary, eventCount: 0 }).toEqual(simulateFight(input, NULL_SINK));
        const hits = events.filter(e => e.type === "hit" && e.elder);
        expect(hits.reduce((sum, e) => sum + Number(e.eff), 0)).toBe(summary.elderDamage100);
        expect(events.filter(e => e.type === "status" && e.elder && e.t === 100)).toHaveLength(elder.length);
      }
    }
  });

  it("is deterministic with real clock phases for 100 seeds on each class", () => {
    for (const classId of ["warrior", "mage", "ranger", "monk"]) {
      const base = battle(classId);
      for (let seed = 1; seed <= 100; seed++) {
        const elder = ELDER_IDS.map(id => {
          const arm = elderClock(id, {});
          return { ...arm, fresh: undefined, nextMs: (seed * 7919) % arm.periodMs };
        });
        const input = { ...base, seed, elder };
        const { summary, events } = run(input);
        expect({ ...summary, eventCount: 0 }).toEqual(simulateFight(input, NULL_SINK));
        expect(events.every((event, i) => Number.isSafeInteger(event.t) && (!i || event.t >= events[i - 1]!.t))).toBe(true);
        expect(summary.durationMs).toBeLessThanOrEqual(base.config.maxFightMs);
        expect(summary.elderDamage100).toBeLessThanOrEqual(summary.counters.damageDealt100);
      }
    }
  });
});
