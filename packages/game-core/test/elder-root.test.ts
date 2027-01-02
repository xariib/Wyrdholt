import { describe, expect, it } from "vitest";
import type { MechanicDef } from "@emberbound/shared-types";
import {
  ArraySink, ELDER_ROOT_RULES_VERSION, NULL_SINK, RULES_VERSION, ReplayMismatchError, advanceAdventure, buildEncounter, combineRuleEffects,
  createTraining, currentBuild, executeRecord, parseSave, prepareFight, replayFight,
  resolveHeroStats, serializeSave, simulateFight, simulateOffline, startRun, type FightInput,
} from "@emberbound/game-core";
import { content, newProfile, setLevel } from "./helpers";

const target = { zoneId: "greenfields", stageIndex: 19 };
const effects = combineRuleEffects(content, []);
const split: MechanicDef = {
  kind: "nth_attack_split", id: "split", every: 1, targets: 1, potencyBp: 10_000, damageType: "physical", appliesDots: 0,
};

/** One 10 HP hit per second, no variance, stagger, armor or passive effects. */
function controlled(...mechanics: MechanicDef[]): FightInput {
  const hero = resolveHeroStats(content, currentBuild(newProfile()), new Map());
  const { enemies } = buildEncounter(content, target.zoneId, target.stageIndex, effects);
  return {
    hero: { ...hero, maxHp100: 100_000, attack100: 1000, armor: 0, attackRateMilli: 1000, critBp: 0,
      mechanics, mechanicSources: mechanics.map(() => "class") },
    enemies: enemies.map(enemy => ({ ...enemy, maxHp100: 100_099, armor: 0, attackRateMilli: 1000, hitDamage100: 1 })),
    seed: 33, effects, startHp100: null,
    config: { ...content.snapshot.config, damageVarianceBp: 0, minDamage100: 1, heroFirstAttackMs: 1000,
      enemyStaggerMs: 0, maxFightMs: 20_000 },
  };
}

function play(input: FightInput) {
  const sink = new ArraySink();
  const result = simulateFight(input, sink);
  const { events } = sink;
  const tells = events.filter(e => e.type === "status" && e.status === "root_pulse");
  const ends = events.filter(e => e.type === "status_end" && e.status === "root_pulse");
  const heals = events.filter(e => e.type === "heal" && e.via === "root_pulse");
  expect(ends).toHaveLength(tells.length);
  expect(events.at(-1)?.type).toBe("end");
  expect(simulateFight(input, NULL_SINK)).toEqual({ ...result, eventCount: 0 });
  return { result, events, tells, ends, heals };
}

describe("Elder Root pulse timing", () => {
  it("announces three channels and floors each heal in hundredths, including on an attack boundary", () => {
    const input = controlled();
    const { result, events, tells, ends, heals } = play(input);
    const times = [6000, 12000, 18000];
    expect(tells).toEqual(times.map((until, i) => ({
      t: until - 2000, type: "status", src: "e1", tgt: "e1", status: "root_pulse", stacks: 1, pulse: i + 1, until,
    })));
    expect(ends).toEqual(times.map((t, i) => ({
      t, type: "status_end", src: "e1", tgt: "e1", status: "root_pulse", pulse: i + 1, reason: "pulse",
    })));
    expect(heals).toEqual(times.map((t, i) => ({
      t, type: "heal", src: "e1", tgt: "e0", via: "root_pulse", pulse: i + 1, amt: 1000, eff: 1000,
      hp: 100_099 - t + 1000 * (i + 1),
    })));
    for (const [i, end] of ends.entries()) expect(events[events.indexOf(end) + 1]).toEqual(heals[i]);
    expect(result.counters.procs.root_pulse).toBe(3);
    expect(result.counters.healing100).toBe(0);
    expect(result.counters.overheal100).toBe(0);
    expect(result.enemies[0]!.hp100).toBe(100_099 - 20_000 + 3000);
    expect(result.enemies[1]!.hp100).toBe(100_099);
    expect(result.counters.damageDealt100).toBe(20_000);
    expect(result.outcome).toBe("timeout");
  });

  it("caps overhealing at max HP, does not bank unused healing or consume extra RNG draws", () => {
    const input = controlled();
    input.hero.attackRateMilli = 100;
    input.hero.attack100 = 700;
    input.config.heroFirstAttackMs = 7000;
    input.config.damageVarianceBp = 700;
    const { heals, result } = play(input);
    expect(heals.map(e => e.hp)).toEqual([100_099, 100_099, 100_099]);
    expect(heals[0]!.eff).toBe(0);
    expect(heals.slice(1).every(e => Number(e.eff) > 0 && Number(e.eff) < 1000)).toBe(true);
    delete input.enemies[1]!.rootHeal;
    const plain = play(input);
    expect(plain.tells).toHaveLength(0);
    expect(plain.result.rngDraws).toBe(result.rngDraws);
    expect(plain.result.counters.damageDealt100).toBe(result.counters.damageDealt100);
    expect(plain.result.hero).toEqual(result.hero);
  });

  it.each([
    [3999, 0, 0], [4000, 0, 0], [4001, 1, 0], [5999, 1, 0], [6000, 1, 0], [6001, 1, 1],
    [12000, 2, 1], [18000, 3, 2],
  ])("resolves lethal area damage at %i ms before any channel event due then", (at, warnings, pulses) => {
    const input = controlled(split);
    input.config.heroFirstAttackMs = at;
    input.enemies[1]!.maxHp100 = 1000;
    const { tells, ends, heals, result } = play(input);
    expect(tells).toHaveLength(warnings);
    expect(heals).toHaveLength(pulses);
    if (warnings > pulses) expect(ends.at(-1)).toMatchObject({ t: at, reason: "caster_down" });
    expect(result.enemies[1]!.alive).toBe(false);
  });

  it("never revives a boss killed by the final tick of a DoT at the pulse boundary", () => {
    const input = controlled({ kind: "on_hit_dot", id: "wound", statusId: "wound", chanceBp: 10_000,
      maxStacks: 1, tickMs: 1000, durationMs: 1000, potencyBp: 10_000 });
    input.config.heroFirstAttackMs = 5000;
    input.enemies[0]!.maxHp100 = 2000;
    const { events, result, heals, ends } = play(input);
    expect(events.find(e => e.type === "tick")).toMatchObject({ t: 6000, tgt: "e0", hp: 0 });
    expect(ends[0]).toMatchObject({ t: 6000, reason: "boss_down" });
    expect(heals).toHaveLength(0);
    expect(result.enemies[0]!.hp100).toBe(0);
    expect(result.enemies[1]!.alive).toBe(true);
  });

  it("cancels only once when both enemies die from the same attack", () => {
    const input = controlled(split);
    input.config.heroFirstAttackMs = 6000;
    for (const e of input.enemies) e.maxHp100 = 1000;
    const { result, ends, heals } = play(input);
    expect(result).toMatchObject({ outcome: "victory", durationMs: 6000 });
    expect(ends).toHaveLength(1);
    expect(ends[0]).toMatchObject({ t: 6000, reason: "boss_down" });
    expect(heals).toHaveLength(0);
  });

  it("allows same-time retaliation to stop the caster", () => {
    const input = controlled({ kind: "on_damaged_retaliate", id: "counter", chanceBp: 10_000, cooldownMs: 0,
      potencyBp: 10_000, damageType: "physical", appliesDots: 0 });
    input.enemies[1]!.maxHp100 = 6000;
    const { result, ends, heals } = play(input);
    expect(result.enemies[1]!.hp100).toBe(0);
    expect(ends[0]).toMatchObject({ t: 6000, reason: "caster_down" });
    expect(heals).toHaveLength(0);
  });

  it("stops a pending pulse if the hero dies at the same instant", () => {
    const input = controlled();
    input.startHp100 = 11;
    const { result, ends, heals } = play(input);
    expect(result).toMatchObject({ outcome: "defeat", durationMs: 6000 });
    expect(ends[0]).toMatchObject({ t: 6000, reason: "defeat" });
    expect(heals).toHaveLength(0);
  });

  it.each([4000, 5999, 6000, 6001])("runs ordinary events through the %i ms timeout and closes open tells", limit => {
    const input = controlled();
    input.config.maxFightMs = limit;
    const { result, ends, heals } = play(input);
    expect(result).toMatchObject({ outcome: "timeout", durationMs: limit });
    expect(ends[0]).toMatchObject(limit < 6000 ? { t: limit, reason: "timeout" } : { t: 6000, reason: "pulse" });
    expect(heals).toHaveLength(limit < 6000 ? 0 : 1);
  });
});

const previous = content.forFightVersion("emberbound-content/0.26.0-specializations");
const live = { offline: false, contentTimeMs: 0 };
const playback = { recordEvents: true, contentTimeMs: 0 };

/** Isolate the boss from the preceding 19 stages. Use the same full-HP start as practice. */
function atBoss(classId = "monk", catalog = content) {
  const p = newProfile(17, classId, classId === "mage" ? "monk" : "mage");
  p.contentVersion = catalog.snapshot.contentVersion;
  setLevel(p, 10);
  const run = startRun(p, catalog, target.zoneId, "push", 0);
  run.stageIndex = target.stageIndex;
  run.phase = "fight";
  p.adventure.zones.greenfields!.bestStage = 20;
  return p;
}

describe("Elder Root encounter integration", () => {
  it.each(["monk", "mage", "warrior", "ranger"])("settles once across a mid-channel reload and offline return for %s", classId => {
    const p = atBoss(classId);
    const fight = prepareFight(p, content, p.adventure.run!, playback);
    expect(fight.summary.outcome).toBe("victory");
    expect(fight.summary.counters.procs.root_pulse).toBe(3);
    expect(replayFight(content, fight.record)).toMatchObject({ summary: fight.summary, events: fight.events });
    expect(executeRecord(content, fight.record, { recordEvents: false }).summary)
      .toEqual({ ...fight.summary, eventCount: 0 });

    advanceAdventure(p, content, 5000, live);
    const saved = parseSave(serializeSave(p, 5000));
    if (!saved.ok) throw new Error(saved.reason);
    const offline = saved.profile;
    expect(prepareFight(offline, content, offline.adventure.run!, playback).events).toEqual(fight.events);
    const remaining = fight.summary.durationMs - 5000;
    advanceAdventure(p, content, remaining, live);
    const report = simulateOffline(offline, content, remaining, 5000);
    expect(report).toMatchObject({ victories: 1, fights: 1, push: { status: "cleared" } });
    expect(offline.adventure).toEqual(p.adventure);
    expect(offline.character).toEqual(p.character);
    expect(offline.inventory).toEqual(p.inventory);
    expect(offline.gold).toBe(p.gold);
    expect(offline.adventure.run).toMatchObject({ zoneId: "greenfields", stageIndex: 0, mode: "farm" });
    expect(offline.adventure.zones.darkwood!.unlocked).toBe(true);
    expect(offline.adventure.zones.greenfields!.completions).toBe(1);
  });

  it("plays the channel in Training Grounds without crediting its victory", () => {
    const p = atBoss();
    const before = serializeSave(p, 0);
    const job = createTraining(p, content, { target, trials: 1, builds: [{ kind: "current" }] });
    job.step();
    const { fight, effects } = job.result().sides[0]!;
    expect(effects).toContainEqual({ id: "root_pulse", count: 3 });
    expect(fight.events).toEqual(replayFight(content, fight.record).events);
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("keeps the previous fight through reload and settlement without changing payout or draws for loot", () => {
    const p = atBoss();
    const old = atBoss("monk", previous);
    const prior = prepareFight(old, previous, old.adventure.run!, playback);
    const current = prepareFight(p, content, p.adventure.run!, playback);
    expect(prior.record.contentVersion).toBe("emberbound-content/0.26.0-specializations");
    expect(prior.record.rulesVersion).toBe(RULES_VERSION);
    expect(current.record.rulesVersion).toBe(ELDER_ROOT_RULES_VERSION);
    expect(() => replayFight(content, { ...current.record, rulesVersion: prior.record.rulesVersion })).toThrow(ReplayMismatchError);
    expect(() => replayFight(content, { ...prior.record, rulesVersion: current.record.rulesVersion })).toThrow(ReplayMismatchError);
    expect(prior.events!.some(e => e.status === "root_pulse" || e.via === "root_pulse")).toBe(false);
    expect(prior.record.seed).toBe(current.record.seed);
    expect(prior.summary.durationMs).toBeLessThan(current.summary.durationMs);
    expect(replayFight(content, prior.record)).toMatchObject({ events: prior.events, summary: prior.summary });
    advanceAdventure(old, previous, 5000, live);
    const saved = parseSave(serializeSave(old, 5000));
    if (!saved.ok) throw new Error(saved.reason);
    const restored = saved.profile;
    expect(prepareFight(restored, content, restored.adventure.run!, playback)).toEqual(prior);
    simulateOffline(restored, content, prior.summary.durationMs - 5000, 5000);
    simulateOffline(p, content, current.summary.durationMs, 0);
    expect(restored.contentVersion).toBe(content.snapshot.contentVersion);
    expect(restored.character).toEqual(p.character);
    expect(restored.gold).toEqual(p.gold);
    expect(restored.inventory).toEqual(p.inventory);
    expect(restored.adventure.zones).toEqual(p.adventure.zones);
  });

  it("kept all other budgets through the Ancient Forge catalog, including the hidden test arena", () => {
    const baseline = content.forFightVersion("emberbound-content/0.34.0-ancient-forge");
    for (const zone of previous.zones.values()) {
      for (const stage of zone.stages) {
        const same = buildEncounter(previous, zone.id, stage.index, effects, 10);
        const current = buildEncounter(baseline, zone.id, stage.index, effects, 10);
        if (zone.id === target.zoneId && stage.index === target.stageIndex) {
          expect(current.enemies[1]!.rootHeal).toBeDefined();
          delete current.enemies[1]!.rootHeal;
        }
        if (stage.role === "boss" && zone.id === "darkwood") {
          expect(current.enemies[0]!.cocoon).toEqual({ hatchMs: 6000, tellMs: 2000, hpBp: 400, thresholdBp: 4000 });
          delete current.enemies[0]!.cocoon;
        }
        if (stage.role === "boss" && zone.id === "ashen_mountains") {
          expect(current.enemies[0]!.drakeEruption).toEqual({ thresholdBp: 5000, telegraphMs: 2000, hitBp: 2500 });
          delete current.enemies[0]!.drakeEruption;
        }
        expect(current.enemies).toEqual(same.enemies);
        if (stage.role === "boss" && zone.uniqueEncounter) {
          const unique = (catalog: typeof content) =>
            buildEncounter(catalog, zone.id, stage.index, effects, 10, zone.uniqueEncounter!.id, 19).enemies;
          expect(unique(baseline)).toEqual(unique(previous));
        }
      }
    }
  });

  it("pins the pulse schedule and replays identically through Channel Mana", () => {
    const p = atBoss();
    const run = { ...p.adventure.run!, surgeAtMs: 2500 };
    const fight = prepareFight(p, content, run, playback);
    expect(fight.record.rulesVersion).toBe(ELDER_ROOT_RULES_VERSION);
    expect(fight.events!.filter(e => e.via === "root_pulse").map(e => e.t)).toEqual([6000, 12000, 18000]);
    expect(replayFight(content, fight.record).events).toEqual(fight.events);
  });
});
