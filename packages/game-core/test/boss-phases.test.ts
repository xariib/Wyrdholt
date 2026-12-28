import { describe, expect, it } from "vitest";
import type { MechanicDef } from "@emberbound/shared-types";
import {
  ArraySink, NULL_SINK, buildEncounter, combineRuleEffects, currentBuild, resolveHeroStats,
  simulateFight, type FightInput,
} from "@emberbound/game-core";
import { buildBossEncounter } from "../src/encounter/budget";
import { content, newProfile } from "./helpers";

const effects = combineRuleEffects(content, []);
const split: MechanicDef = { kind: "nth_attack_split", id: "split", targets: 2, every: 1,
  damageType: "physical", appliesDots: 0, potencyBp: 10000 };
const wound: MechanicDef = { kind: "on_hit_dot", id: "wound", statusId: "wound", maxStacks: 1,
  tickMs: 1000, durationMs: 6000, chanceBp: 10000, potencyBp: 10000 };

// Use the real encounter selectors. Standardize hits to 10 HP once per second
// so every crossing, interrupt, fractional amount and overflow is observable.
function fixture(zone: "darkwood" | "ashen_mountains" | "king", hp: number, ...mechanics: MechanicDef[]): FightInput {
  const hero = resolveHeroStats(content, currentBuild(newProfile()), new Map());
  const { enemies } = zone === "king"
    ? buildBossEncounter(content, { bossId: "ashen_king", tier: 5 }, effects, 40)
    : buildEncounter(content, zone, 19, effects, 40);
  return {
    hero: { ...hero, maxHp100: 100000, attack100: 1000, armor: 0, attackRateMilli: 1000, critBp: 0,
      mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: enemies.map(e => ({ ...e, maxHp100: hp, armor: 0, attackRateMilli: 1000, hitDamage100: 1000 })),
    seed: 33, effects, startHp100: null,
    config: { ...content.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
      enemyStaggerMs: 0, maxFightMs: 20000 },
  };
}
function play(input: FightInput) {
  const sink = new ArraySink(), result = simulateFight(input, sink);
  expect(simulateFight(input, NULL_SINK)).toEqual({ ...result, eventCount: 0 });
  expect(result.counters.damageDealt100).toBe(result.enemies.reduce((n, e) => n + e.maxHp100 - e.hp100, 0));
  const { events } = sink;
  expect(events.at(-1)).toMatchObject({ type: "end", outcome: result.outcome, t: result.durationMs });
  const start = (id: string) => events.find(e => e.type === "status" && e.status === id);
  const end = (id: string) => events.find(e => e.type === "status_end" && e.status === id);
  return { events, result, start, end };
}

describe("Hollow Matron", () => {
  it("hatches before same-ms attacks, then waits for surviving brood and a full two-second weave", () => {
    const { events, start, end } = play(fixture("darkwood", 10000, split));
    expect(start("matron_hatch")).toMatchObject({ t: 4000, until: 6000, tgt: "e2" });
    expect(end("matron_hatch")).toMatchObject({ t: 6000, reason: "hatched" });
    expect(events.find(e => e.type === "hit" && e.tgt === "e2")?.t).toBe(6000);
    expect(events.find(e => e.type === "attack" && e.src === "e2")?.t).toBe(7000);
    expect(start("matron_weave")).toMatchObject({ t: 6000, until: 8000 });
    expect(end("matron_weave")).toMatchObject({ t: 8000, reason: "woven" });
    expect(events.filter(e => e.type === "ward" && e.via === "matron_cocoon"))
      .toMatchObject([{ t: 8000, amt: 400, ward: 400, cap: 400 }]);
    expect(events.find(e => e.type === "hit" && e.tgt === "e0" && e.abs))
      .toMatchObject({ t: 9000, abs: 400, eff: 600, ward: 0 });
    expect(end("matron_cocoon")).toMatchObject({ t: 9000, reason: "broken" });
  });

  it.each([5999, 6000])("never grants an early victory over a living egg at %i ms", limit => {
    const input = fixture("darkwood", 1000, split);
    input.config.maxFightMs = limit;
    const { result } = play(input);
    expect(result.outcome).toBe(limit === 6000 ? "victory" : "timeout");
    expect(result.enemies[2]!.alive).toBe(limit < 6000);
    expect(result.durationMs).toBe(limit);
  });

  it.each([1000, 2000, 3000, 3001])("lets both Brood deaths cancel or remove the cocoon with %i HP100", hp => {
    const input = fixture("darkwood", 10000, split);
    input.enemies[1]!.maxHp100 = 1000;
    input.enemies[2]!.maxHp100 = hp;
    const { start, end, result } = play(input);
    expect(end("matron_weave")).toMatchObject({ reason: hp > 3000 ? "woven" : "brood_down" });
    expect(!!start("matron_weave")).toBe(hp > 1000);
    expect(result.counters.procs.matron_cocoon ?? 0).toBe(Number(hp > 3000));
    if (hp === 3000) expect(end("matron_weave")?.t).toBe(8000);
  });

  it("removes a fresh cocoon if the last Brood falls before another hit on its mother", () => {
    const input = fixture("darkwood", 10000, split);
    input.enemies[1]!.maxHp100 = 1000;
    input.hero.mechanics.push({ kind: "on_damaged_retaliate", id: "retaliate", chanceBp: 10000, cooldownMs: 0,
      potencyBp: 1000, damageType: "physical", appliesDots: 0 });
    input.hero.mechanicSources.push("class");
    input.enemies[0]!.attackRateMilli = 20;
    input.enemies[2]!.maxHp100 = 3100;
    input.enemies[2]!.attackRateMilli = 400;
    const { events, end } = play(input);
    expect(end("matron_weave")).toMatchObject({ t: 8000, reason: "woven" });
    expect(end("matron_cocoon")).toMatchObject({ t: 8500, reason: "brood_down" });
    expect(events.filter(e => e.type === "ward" && e.via === "matron_cocoon"))
      .toMatchObject([{ t: 8000, amt: 400 }, { t: 8500, amt: -400, ward: 0 }]);
    expect(events.find(e => e.type === "hit" && e.tgt === "e0" && e.t === 9000)).toMatchObject({ eff: 1000 });
  });

  it("absorbs the first due tick and forwards its overflow to HP", () => {
    const { events } = play(fixture("darkwood", 18000, wound));
    expect(events.find(e => e.type === "tick" && e.abs)).toMatchObject({ t: 9000, abs: 720, eff: 280, ward: 0 });
  });
});

describe("Caldera Drake", () => {
  it("floors the eruption at 25% of a strike, with one warning and no roll", () => {
    const input = fixture("ashen_mountains", 6000);
    input.enemies[0]!.hitDamage100 = 1003;
    const { events, start, end, result } = play(input);
    expect(start("drake_eruption")).toMatchObject({ t: 3000, until: 5000 });
    expect(end("drake_eruption")).toMatchObject({ t: 5000, reason: "eruption" });
    expect(events.filter(e => e.type === "hit" && e.via === "drake_eruption"))
      .toMatchObject([{ t: 5000, amt: 250, crit: 0 }]);
    delete input.enemies[0]!.drakeEruption;
    expect(result.rngDraws).toBe(play(input).result.rngDraws);
  });

  it.each([4000, 4001])("resolves lethal hits before the eruption for a %i HP100 Drake", hp => {
    const { result, end } = play(fixture("ashen_mountains", hp));
    expect(end("drake_eruption")).toMatchObject({ reason: "boss_down", t: Math.ceil(hp / 1000) * 1000 });
    expect(result.counters.procs.drake_eruption).toBeUndefined();
  });

  it("settles a pending eruption when the lead falls and a companion survives", () => {
    const input = fixture("ashen_mountains", 6000);
    input.startHp100 = 4000;
    input.companions = [{ ...input.hero, attack100: 1 }];
    const { events, result } = play(input);
    expect(events.find(e => e.type === "death")).toMatchObject({ t: 4000, actor: "hero" });
    expect(events.filter(e => e.type === "hit" && e.via === "drake_eruption"))
      .toMatchObject([{ t: 5000, tgt: "hero1", amt: 250 }]);
    expect(result.outcome).toBe("timeout");
  });

  it.each([4999, 5000])("respects an inclusive normal timeout at %i ms", time => {
    const input = fixture("ashen_mountains", 6000);
    input.config.maxFightMs = time;
    expect(play(input).end("drake_eruption")).toMatchObject({ t: time, reason: time < 5000 ? "timeout" : "eruption" });
    input.escapeAtMs = time;
    expect(play(input).end("drake_eruption")).toMatchObject({ t: time, reason: "timeout" });
  });
});

describe("Ashen King", () => {
  it("scales a due hit immediately, keeps partial progress and exposes only subsequent damage", () => {
    const { events, start, end } = play(fixture("king", 9000));
    expect(start("king_haste")?.t).toBe(3000);
    expect(end("king_haste")).toMatchObject({ t: 6000, reason: "phase_change" });
    expect(start("king_exposed")?.t).toBe(6000);
    expect(end("king_exposed")).toMatchObject({ t: 9000, reason: "boss_down" });
    expect(events.flatMap(e => e.type === "hit" && e.src === "e0" ? [[e.t, e.amt]] : []))
      .toEqual([[1000, 1000], [2000, 1000], [3000, 800], [3800, 800], [4600, 800], [5400, 800],
        [6250, 1000], [7250, 1000], [8250, 1000]]);
    expect(events.flatMap(e => e.type === "hit" && e.tgt === "e0" ? [e.amt] : []))
      .toEqual([1000, 1000, 1000, 1000, 1000, 1000, 1100, 1100, 1100]);
  });

  it.each([6000, 9000])("emits both transitions even with a %i HP100 crossing in one hit", damage => {
    const input = fixture("king", 9000);
    input.hero.attack100 = damage;
    const { start, end } = play(input);
    expect(start("king_haste")?.t).toBe(1000);
    expect(end("king_haste")).toMatchObject({ t: 1000, reason: "phase_change" });
    expect(start("king_exposed")?.t).toBe(1000);
    expect(end("king_exposed")).toMatchObject({ reason: "boss_down", t: damage === 9000 ? 1000 : 2000 });
  });
});
