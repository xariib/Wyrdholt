import { describe, expect, it } from "vitest";
import type { MechanicDef } from "@emberbound/shared-types";
import {
  ArraySink, NULL_SINK, combineRuleEffects, currentBuild, resolveHeroStats, simulateFight, type FightInput,
} from "@emberbound/game-core";
import { content, newProfile } from "./helpers";

const catalog = content.forFightVersion("emberbound-content/0.28.0-class-identity");
const effects = combineRuleEffects(catalog, []);
const baseHero = resolveHeroStats(catalog, currentBuild(newProfile()), new Map());
const finishers = new Map(catalog.snapshot.talentTrees!.flatMap(t =>
  t.branches.map(path => [path.name, path.nodes[13]!.mechanic!] as const)));
const echo: MechanicDef = { kind: "on_hit_echo", id: "echo", chanceBp: 10000, potencyBp: 2000, damageType: "physical" };
const poison: MechanicDef = { kind: "on_hit_dot", id: "poison", statusId: "poison", maxStacks: 6,
  tickMs: 1000, durationMs: 9000, chanceBp: 10000, potencyBp: 100 };

// 100 Attack, one basic each second, no crit or variance. Isolate the final
// talent from earlier nodes to exercise the exact release and interrupt rules.
function fixture(path: string, count = 1, end = 6000, ...extras: MechanicDef[]): FightInput {
  const mechanics = [...extras, finishers.get(path)!];
  return {
    hero: { ...baseHero, maxHp100: 1000000, attack100: 10000, armor: 0, attackRateMilli: 1000, critBp: 0,
      damageType: "physical", mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: Array.from({ length: count }, (_, index) => ({ id: "e" + index, index, armor: 0, hitDamage100: 1000,
      attackRateMilli: 1000, damageType: "physical", maxHp100: 1000000, archetypeId: "dummy", name: "Dummy", sprite: "" })),
    seed: 33, effects, startHp100: null,
    config: { ...catalog.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
      enemyStaggerMs: 0, maxFightMs: end },
  };
}
function play(input: FightInput) {
  const sink = new ArraySink(), result = simulateFight(input, sink);
  expect(simulateFight(input, NULL_SINK)).toEqual({ ...result, eventCount: 0 });
  const { events } = sink;
  const isFinisher = (id: unknown) => typeof id === "string" && id.startsWith("finisher_");
  const hits = events.filter(e => e.type === "hit" && isFinisher(e.via));
  const tells = events.filter(e => e.type === "status" && isFinisher(e.status));
  const ends = events.filter(e => e.type === "status_end" && isFinisher(e.status));
  expect(ends).toHaveLength(tells.length);
  return { hits, amounts: hits.map(e => e.amt), tells, ends, result };
}

describe("path finishers", () => {
  for (const [path, rule] of finishers) {
    it(path + " counts only basics, cancels its last tell and consumes no extra rolls", () => {
      const input = fixture(path, 5, 17999, echo);
      const { hits, tells, ends, result } = play(input);
      expect(tells.map(e => [e.t, e.until])).toEqual([[5000, 6000], [11000, 12000], [17000, 18000]]);
      expect(ends.map(e => [e.t, e.reason])).toEqual([[6000, "release"], [12000, "release"], [17999, "timeout"]]);
      expect([...tells, ...ends].every(e => e.status === rule.id && e.src === "hero" && e.tgt === "hero")).toBe(true);
      expect(hits.length).toBeGreaterThanOrEqual(2);
      expect(hits.length).toBeLessThanOrEqual(12);
      expect(hits.every(e => e.via === rule.id && e.src === "hero" && ["e0", "e1", "e2"].includes(String(e.tgt)))).toBe(true);
      expect(result.counters).toMatchObject({ heroHits: 17, enemyAttacks: 85, procs: { echo: 17, [rule.id]: 2 } });
      input.hero.critBp = 2500;
      input.config.damageVarianceBp = 500;
      const rolls = play(input).result.rngDraws;
      input.hero.mechanics.pop();
      input.hero.mechanicSources.pop();
      expect(play(input).result.rngDraws).toBe(rolls);
    });
  }

  it("releases at an inclusive limit but loses ties to escape, lethal ticks, and a final basic", () => {
    const input = fixture("Hollow Bell");
    expect(play(input).ends).toMatchObject([{ t: 6000, reason: "release" }]);
    input.escapeAtMs = 6000;
    expect(play(input).ends).toMatchObject([{ t: 6000, reason: "timeout" }]);
    const lethal = fixture("Hollow Bell", 1, 6000, poison);
    lethal.enemies[0]!.maxHp100 = 50000 + 1500;
    const result = play(lethal);
    expect(result.result.counters.heroHits).toBe(5);
    expect(result.ends).toMatchObject([{ t: 6000, reason: "victory" }]);
    expect(result.hits).toHaveLength(0);
    const sixth = fixture("Deadeye");
    sixth.enemies[0]!.maxHp100 = 60000;
    expect(play(sixth).ends).toMatchObject([{ t: 6000, reason: "victory" }]);
    sixth.enemies[0]!.maxHp100 = 50000;
    expect(play(sixth).tells).toHaveLength(0);
    sixth.enemies[0]!.maxHp100 = 100000;
    sixth.enemies[0]!.hitDamage100 = 200000;
    expect(play(sixth).ends).toMatchObject([{ t: 5000, reason: "defeat" }]);
  });

  it("follows the sixth basic when Channel Mana or an enemy web changes its timing", () => {
    const input = fixture("Stormcall", 1, 7000);
    input.surgeAtMs = 5500;
    expect(play(input).ends).toMatchObject([{ t: 5834, reason: "release" }]);
    delete input.surgeAtMs;
    input.enemies[0]!.behavior = { kind: "web", every: 5, delayMs: 180 };
    expect(play(input).ends).toMatchObject([{ t: 6180, reason: "release" }]);
  });

  it("limits Living Fortress to two half-blocks and 8% Attack per window", () => {
    const input = fixture("Shieldwall", 3, 8000);
    for (const e of input.enemies) e.hitDamage100 = 300;
    const small = play(input);
    expect(small.amounts).toEqual([1000, 75, 75]);
    expect(small.result.counters.absorbed100).toBe(300);
    for (const e of input.enemies) e.hitDamage100 = 4000;
    const heavy = play(input);
    expect(heavy.amounts).toEqual([1000, 400]);
    expect(heavy.result.counters.absorbed100).toBe(800);
  });

  it("keeps party windups and venom marks local to each archer", () => {
    const input = fixture("Forked Bow", 1, 12000);
    input.companions = [
      { ...fixture("Forked Bow", 1, 6000, poison).hero, attackRateMilli: 500 },
      { ...fixture("Frostscript").hero, attackRateMilli: 250 },
    ];
    const { hits, result } = play(input);
    expect(hits.map(e => [e.t, e.src, e.amt])).toEqual([
      [6000, "hero", 1600], [11000, "hero1", 1600], [11000, "hero1", 1600], [12000, "hero", 1600],
    ]);
    expect(result.counters.procs.finisher_briar_volley).toBe(3);
    expect(result.counters.procs.finisher_absolute_zero).toBeUndefined();
  });

  it("scales Final Resonance with up to three living foes", () => {
    expect(play(fixture("Hollow Bell")).amounts).toEqual([4600]);
    expect(play(fixture("Hollow Bell", 2)).amounts).toEqual([5500, 5500]);
    expect(play(fixture("Hollow Bell", 5)).amounts).toEqual([6400, 6400, 6400]);
  });
});
