import { describe, expect, it } from "vitest";
import type { ElderClock, ElderId } from "@emberbound/shared-types";
import {
  ASCENSION_COSTS, ASCENSION_RULES_VERSION, ASCENSIONS, ELDER_IDS, FIRST_FIELD_EVENT,
  advanceAdventure, applyCommand, ascensionQuote, beginSpecials, buildEncounter, cloneProfile,
  combineRuleEffects, currentBuild, economyAt, elderClock, elderClocks, elderCommand, elderOffers,
  elderSpending, equippedInstances, fieldMissionBoard, isElderCommand, isLabCommand, parseSave, prepareFight,
  replayFight, resolveHeroStats, runBuildLab, serializeSave, startRun, validClocks, type Profile,
} from "@emberbound/game-core";
import { ArraySink, NULL_SINK, simulateFight, type FightInput } from "../src/combat/engine";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

const periods = 650;
const now = FIRST_FIELD_EVENT + periods * 14 * 86400000;
const options = { contentTimeMs: now, offline: false, recordEvents: true };
function player(count = 10) {
  const p = newProfile(40);
  p.clock.lastSettledWallMs = now;
  p.createdAtWallMs = FIRST_FIELD_EVENT;
  beginSpecials(p, content, now);
  p.elderSparks = p.special!.eventSparks = periods * 24;
  p.special!.priorEvents = Array.from({ length: periods }, (_, event) => ({ event, points: 750 }));
  p.fieldMissions = { ...fieldMissionBoard(p, now).state, totalDailyClaims: periods * 75 };
  for (let revision = 0; revision < count; revision++) {
    const id = elderOffers(p)[0]!;
    expect(elderCommand(p, { action: "unlock", id, revision })).toBeUndefined();
  }
  return p;
}

function read(p: Profile) {
  const save = parseSave(serializeSave(p, now));
  if (!save.ok) throw new Error(save.reason);
  return save.profile;
}

function ascend(p: Profile, id: ElderId) {
  return elderCommand(p, { id, action: "ascend", revision: p.elder!.revision });
}

function highest(p: Profile) {
  for (const id of ELDER_IDS) for (const cost of ASCENSION_COSTS) {
    expect(ascensionQuote(p, id)).toMatchObject({ cost, affordable: true });
    const before = p.elderSparks!;
    const cmd = { type: "elder", input: { revision: p.elder!.revision, id, action: "ascend" } } as const;
    expect(applyCommand(p, content, cmd, options).ok).toBe(true);
    expect(applyCommand(p, content, cmd, options).ok).toBe(false);
    expect(p.elderSparks).toBe(before - cost);
  }
  return p;
}

const arm = (id: ElderId, rank = 5): ElderClock =>
  ({ ...elderClock(id, {}), nextMs: 100, ...(rank && { ascension: rank }) });

function duel(clocks: ElderClock[], maxFightMs = 1000, enemies = 1): FightInput {
  const p = newProfile(12, "warrior");
  const build = currentBuild(p);
  const hero = resolveHeroStats(content, build, equippedInstances(p, build));
  const effects = combineRuleEffects(content, []);
  const foe = buildEncounter(content, "greenfields", 9, effects).enemies[0]!;
  return {
    effects, seed: 11, elder: clocks, startHp100: 50000,
    hero: { ...hero, mechanics: [], mechanicSources: [], attack100: 10000, maxHp100: 100000,
      critBp: 0, armor: 0, attackRateMilli: 1000 },
    enemies: Array.from({length: enemies}, (_, index) => ({
      ...foe, id: "e" + index, index, maxHp100: 5000000, hitDamage100: 10000, armor: 0, attackRateMilli: 1000,
    })),
    config: { ...content.snapshot.config, damageVarianceBp: 0, enemyStaggerMs: 0, heroFirstAttackMs: 100, maxFightMs },
  };
}

const result = (input: FightInput) => simulateFight(input, NULL_SINK);

describe("Elder Ascension", () => {
  it("locks all purchases until the tenth unlock and preserves the 50-rank ledger", () => {
    const p = player(9);
    const id = p.elder!.order[0]!;
    const before = cloneProfile(p);
    expect(ascensionQuote(p, id)).toEqual({ locked: true, cost: 100, rank: 0, affordable: false });
    expect(ascend(p, id)).toBeTruthy();
    expect(p).toEqual(before);
    expect(() => read(p)).not.toThrow();
    expect(isElderCommand({ action: "ascend", id, revision: 9, cost: 0 })).toBe(false);
    expect(isElderCommand({ action: "ascend", id: "other", revision: 9 })).toBe(false);
    p.schema = 26;
    p.elder!.owned[id]!.ascension = 1;
    p.elderSparks! -= 100;
    p.elder!.revision++;
    expect(() => read(p)).toThrow();
    const ready = player();
    const timings = (p: Profile) => elderClocks(p).map(c => [c.id, c.nextMs, c.periodMs]);
    const old = timings(ready);
    const rich = read(highest(ready));
    expect(rich.schema).toBe(26);
    expect(timings(rich)).toEqual(old);
    expect(elderSpending(rich)).toBe(2750 + 12500);
    expect(ELDER_IDS.map(id => ASCENSIONS[id].name)).toEqual(Object.values(ASCENSIONS).map(a => a.name));
    for (const id of ELDER_IDS) {
      expect(ascensionQuote(rich, id)).toEqual({ locked: false, cost: null, rank: 5, affordable: false });
      expect(ascend(rich, id)).toBeTruthy();
    }
    const poor = player();
    poor.elderSparks = 99;
    expect(ascend(poor, id)).toBeTruthy();
    expect(poor.schema).toBe(16);
    rich.elderSparks!++;
    expect(() => read(rich)).toThrow();
  });

  it("keeps the starting rank, modifiers and RNG when a purchase happens during combat", () => {
    const p = player();
    p.clock.simulatedMs = 17900;
    const run = startRun(p, content, "greenfields", "push", 0);
    advanceAdventure(p, content, 1, options);
    const before = prepareFight(p, content, run, options);
    expect(ascend(p, "storm")).toBeUndefined();
    const q = read(p);
    expect(prepareFight(q, content, q.adventure.run!, options)).toEqual(before);
    expect(replayFight(content, before.record).summary).toEqual(before.summary);
    const prior = q.adventure.run!.elder!.find(c => c.id === "storm")!;
    expect(prior.ascension).toBeUndefined();
    prior.ascension = 2;
    expect(() => read(q)).toThrow();
    for (const rank of [0, -1, 1.5, 6]) {
      const bad = { ...arm("pack"), ascension: rank };
      expect(validClocks([bad])).toBe(false);
      expect(() => result(duel([bad]))).toThrow();
    }
    p.schema = 25;
    expect(() => read(p)).toThrow();
  });

  it("lets a fresh hero preview all ranks in isolation with no ownership or save privileges", () => {
    const p = newProfile();
    const copy = cloneProfile(p);
    const request = { mode: "fight", zoneId: "greenfields", stageIndex: 9, seed: 9, atMs: 0 } as const;
    const trial = runBuildLab(p, content, { ...request, build: { arms: { storm: { ascension: 5 } } } });
    expect(trial.snapshot.rulesVersion).toBe("emberbound-rules/0.4.18-root-ward");
    expect(trial.snapshot.build.elder).toMatchObject([{ id: "storm", ascension: 5, rootWard: true }]);
    expect(trial.owned).toBe(false);
    expect(trial.selection).toBeUndefined();
    expect(isLabCommand({ type: "lab", action: "apply", build: {
      classId: p.character.activeClassId, arms: { storm: { enabled: true, ascension: 5 } },
    } })).toBe(false);
    expect(replayFight(content, trial.snapshot).summary).toEqual(trial.fight!.summary);
    expect(() => runBuildLab(p, content, { ...request, build: { arms: { storm: { ascension: 6 } } } })).toThrow();
    expect(p).toEqual(copy);
    const ready = player();
    expect(ascend(ready, "storm")).toBeUndefined();
    expect(runBuildLab(ready, content, { ...request, build: { arms: { storm: { ascension: 1 } } } }).owned).toBe(true);
    expect(runBuildLab(ready, content, { ...request, build: { arms: { storm: { ascension: 0 } } } }).owned).toBe(false);
  });

  it("keeps ranks on inactive arms and never refunds or restarts a running period", () => {
    const p = player();
    p.clock.simulatedMs = 15000;
    expect(ascend(p, "storm")).toBeUndefined();
    expect(elderClocks(p).find(c => c.id === "storm")).toMatchObject({ nextMs: 3000, ascension: 1 });
    expect(elderCommand(p, { action: "toggle", revision: p.elder!.revision, id: "storm", enabled: false }))
      .toBeUndefined();
    expect(ascend(p, "storm")).toBeUndefined();
    expect(elderClocks(p).find(c => c.id === "storm")).toBeUndefined();
    const q = read(p);
    q.clock.simulatedMs += 2500;
    expect(elderCommand(q, { action: "toggle", revision: q.elder!.revision, id: "storm", enabled: true }))
      .toBeUndefined();
    expect(elderClocks(q).find(c => c.id === "storm")).toMatchObject({ nextMs: 18000, ascension: 2, fresh: true });
    expect(elderSpending(q)).toBe(3000);
    expect(q.elderSparks).toBe(periods * 24 - 3000);
  });

  it("limits Golden Bough and Star Gate to active half-open windows and never duplicates rare income", () => {
    const clocks = [arm("worldtree"), arm("treasure"), arm("starfall")];
    expect(economyAt(clocks, 99)).toEqual({ xp: 10000, loot: 10000 });
    expect(economyAt(clocks, 100)).toEqual({ xp: 17750, loot: 16250, goldBp: 2000 });
    expect(economyAt(clocks.slice(1), 100)).toEqual({ xp: 11500, loot: 16250 });
    expect(economyAt(clocks, 6100)).toEqual({ xp: 15000, loot: 15000, goldBp: 2000 });
    expect(economyAt(clocks, 10100)).toEqual({ xp: 10000, loot: 10000 });
    const farm = highest(player());
    setLevel(farm, 30);
    withLegendaryLadderGear(farm);
    Object.assign(farm.adventure.zones.greenfields!, { cleared: true, bestStage: 20, completions: 1 });
    startRun(farm, content, "greenfields", "farm", 0);
    const live = cloneProfile(farm);
    const reference = cloneProfile(farm);
    delete reference.elder!.owned.worldtree!.ascension;
    const fast = { ...options, offline: true, recordEvents: false };
    advanceAdventure(farm, content, 300000, fast);
    advanceAdventure(reference, content, 300000, fast);
    expect(farm.gold).toBeGreaterThan(reference.gold);
    expect(farm.elderSparks).toBe(reference.elderSparks);
    expect(farm.paths).toEqual(reference.paths);
    for (let t = 0; t < 300000; t += 1337) advanceAdventure(live, content, Math.min(1337, 300000 - t), options);
    expect(live).toEqual(farm);
    expect(read(farm).elderSparks).toBe(periods * 24 - 15250);
  });

  it("uses the right hit for Skybreaker, Thunderclap, Funeral Pyre and Pack Leader", () => {
    const sky = duel([arm("starfall")]);
    sky.enemies[0]!.armor = 200;
    expect(result(sky).elderDamage100).toBe(20000);
    expect(result(duel([arm("storm")])).elderDamage100).toBe(22750);
    expect(result(duel([arm("pack")], 1000, 2)).elderDamage100).toBe(28000);
    const pyre = duel([arm("inferno")], 1200);
    pyre.enemies[0]!.maxHp100 = 15000;
    expect(result(pyre).elderDamage100).toBe(3500);
    pyre.enemies[0]!.maxHp100 = 50000;
    expect(result(pyre).elderDamage100).toBe(2500);
  });

  it("scopes Umbra Mantle, Thornwall, Diamond Dust and Red Tithe to their exact windows", () => {
    expect(result(duel([arm("eclipse")])).counters.damageTaken100).toBe(9500);
    expect(result(duel([arm("guardian")])).counters.damageBasic100).toBe(11000);
    expect(result(duel([{ ...arm("guardian"), nextMs: 49900, fresh: undefined, shield100: 0 }]))
      .counters.damageBasic100).toBe(10000);
    const winter = duel([arm("winter")]);
    winter.hero.critBp = 10000;
    expect(result(winter).counters.damageBasic100).toBe(winter.config.critMultiplierBp + 2500);
    expect(result(duel([arm("blood")])).counters.healing100).toBe(6000);
    expect(result(duel([{ ...arm("blood"), nextMs: 54900, fresh: undefined }])).counters.healing100).toBe(1000);
  });

  it("resolves all pairs, triples and all ten independent of clock order, visibility and resumption", () => {
    const all = ELDER_IDS.map(id => arm(id));
    const pairs = all.flatMap((a, i) => all.slice(i + 1).map(b => [a, b]));
    const triples = pairs.flatMap(pair => all.slice(all.indexOf(pair[1]!) + 1).map(c => [...pair, c]));
    expect([pairs.length, triples.length]).toEqual([45, 120]);
    for (const clocks of [...pairs, ...triples, all]) {
      const battle = duel(clocks, 3000, 3);
      battle.startHp100 = null;
      const sink = new ArraySink();
      const summary = simulateFight(battle, sink);
      expect(sink.events.filter(e => e.type === "status" && e.ascension === 5)).toHaveLength(clocks.length);
      expect({ ...summary, eventCount: 0 }).toEqual(result({ ...battle, elder: clocks.slice().reverse() }));
      expect(summary.rngDraws).toBe(result({ ...battle, elder: undefined }).rngDraws);
    }
  });
});
