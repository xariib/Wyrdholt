import { describe, expect, it } from "vitest";
import type { ElderClock, ElderId } from "@emberbound/shared-types";
import {
  advanceGame, advanceLibrary, applyCommand, ArraySink, beginSpecials, buildEncounter, cloneProfile, combineRuleEffects,
  createLibrary, currentBuild, economyAt, effectiveElderClock, elderClock, elderClocks, elderCommand,
  elderProject, ELDER_IDS, ELDER_PROJECTS, ELDER_RESEARCH, ELDER_RESEARCH_RULES_VERSION, equippedInstances,
  fieldMissionBoard, FIRST_FIELD_EVENT, LIBRARY_SLOTS, NULL_SINK, parseSave, prepareFight, replayFight,
  researchCommand, researchQuote, resolveHeroStats, runBuildLab, serializeSave, settleLibrary,
  simulateFight, startRun, syncPreview, validClocks, validLibrary,
  type FightInput, type Profile, type ResearchCommand,
} from "../src";
import { content, newProfile } from "./helpers";

const hour = 3600000;
const now = FIRST_FIELD_EVENT + 14 * 24 * hour;
const opts = { contentTimeMs: now };
type Action<T = ResearchCommand> = T extends ResearchCommand ? Omit<T, "revision"> : never;
function act(p: Profile, action: Action) {
  const input = { ...action, revision: p.library?.revision ?? 0 };
  return applyCommand(p, content, { type: "research", input }, opts);
}
function reader() {
  const p = newProfile(40);
  p.createdAtWallMs = FIRST_FIELD_EVENT;
  p.clock.lastSettledWallMs = now;
  beginSpecials(p, content, now);
  p.elderSparks = p.special!.eventSparks = 24;
  p.special!.priorEvents = [{ event: 0, points: 750 }];
  p.fieldMissions = { ...fieldMissionBoard(p, now).state, totalDailyClaims: 75 };
  p.adventure.zones.greenfields!.bestStage = 6;
  p.gold = 500000;
  expect(elderCommand(p, { action: "unlock", id: "worldtree", revision: 0 })).toBeUndefined();
  expect(act(p, { action: "unlock", slot: 0 }).ok).toBe(true);
  return p;
}
function restore(p: Profile) {
  const save = parseSave(serializeSave(p, p.clock.lastSettledWallMs));
  if (!save.ok) throw Error(save.reason);
  return save.profile;
}

describe("Elder research jobs and saved combat", () => {
  it("preserves old queues and requires ownership for new jobs, favorites and repeats", () => {
    const p = reader();
    expect(p.schema).toBe(16);
    expect(act(p, { action: "start", slot: 0, id: "weapon" }).ok).toBe(true);
    expect(act(p, { action: "queue", slot: 0, id: "haste" }).ok).toBe(true);
    const before = serializeSave(p, now);
    expect(serializeSave(restore(p), now)).toEqual(before);
    for (const action of ["start", "queue", "favorite"] as const) {
      const bad: Action = action === "favorite" ? { action, id: "thunderhead" } : { action, slot: 0, id: "thunderhead" };
      expect(act(p, bad).ok).toBe(false);
    }
    expect(serializeSave(p, now)).toEqual(before);
    const revision = p.library!.revision;
    settleLibrary(p, now + hour);
    expect(p.library!.revision).toBe(revision);
    expect(p.library!.levels).toEqual({ weapon: 1, haste: 1 });
    expect(p.schema).toBe(16);
  });

  it("freezes ranks through a fight, changes revision once, resumes cleanly, and checks study ownership", () => {
    const p = reader();
    expect(act(p, { action: "start", slot: 0, id: "ancientKnowledge" }).ok).toBe(true);
    expect(p.schema).toBe(17);
    expect(p.library!.slots[0]!.job!.requiredMs).toBe(6 * hour);
    expect(restore(p)).toEqual(p);
    const revision = p.library!.revision;
    settleLibrary(p, now + 6 * hour - 1);
    const run = startRun(p, content, "greenfields", "push", 0);
    run.phase = "fight";
    const before = prepareFight(p, content, run, { ...opts, recordEvents: true });
    settleLibrary(p, now + 6 * hour);
    p.clock.lastSettledWallMs = now + 6 * hour;
    expect(p.library!.revision).toBe(revision + 1);
    expect(elderClocks(p)[0]!.study).toEqual([1, 0, 0]);
    const loaded = restore(p);
    const frozen = prepareFight(loaded, content, loaded.adventure.run!, { ...opts, recordEvents: true });
    expect(frozen.record).toEqual(before.record);
    expect(frozen.events).toEqual(before.events);
    const later = prepareFight(loaded, content, { ...run, elder: undefined }, { ...opts, recordEvents: true });
    expect(later.record.rulesVersion).toBe(ELDER_RESEARCH_RULES_VERSION);
    expect(replayFight(content, later.record).events).toEqual(later.events);
    const corrupted = cloneProfile(loaded);
    corrupted.adventure.run!.elder![0]!.study = [2, 0, 0];
    expect(parseSave(serializeSave(corrupted, p.clock.lastSettledWallMs)).ok).toBe(false);
    const downgraded = cloneProfile(loaded);
    downgraded.schema = 16;
    expect(parseSave(serializeSave(downgraded, p.clock.lastSettledWallMs)).ok).toBe(false);
  });

  it("uses the same pre-completion combat snapshot across offline and live time slices", () => {
    const p = reader();
    expect(act(p, { action: "start", slot: 0, id: "ancientKnowledge" }).ok).toBe(true);
    const start = now + 6 * hour - 50;
    settleLibrary(p, start);
    p.clock.lastSettledWallMs = start;
    p.clock.simulatedMs = 89900;
    startRun(p, content, "greenfields", "push", 0).phase = "fight";
    const live = cloneProfile(p);
    advanceGame(p, content, 200, { contentTimeMs: start + 200, offline: true });
    let time = start;
    for (const step of [25, 25, 30, 120]) {
      time += step;
      advanceGame(live, content, step, { contentTimeMs: time, offline: false });
    }
    expect(live).toEqual(p);
    expect(p.adventure.run!.elder![0]!.study).toBeUndefined();
    expect(elderClocks(p)[0]!.study).toEqual([1, 0, 0]);
  });

  it("completes 150 levels across 30 distinct projects with equal online and offline results", () => {
    const progress = { greenfieldsStage: 20, cleared: LIBRARY_SLOTS.map(g => g.zone), elderArms: ELDER_IDS };
    const f = { state: createLibrary(0), wallet: { gold: 50000000, waystones: 875, dust: 2000 } };
    const ids = ELDER_IDS.flatMap(id => [...ELDER_RESEARCH[id]]);
    expect(new Set(ids).size).toBe(30);
    expect(Object.keys(ELDER_PROJECTS)).toHaveLength(30);
    function apply(action: Action) {
      const input = { ...action, revision: f.state.revision };
      expect(researchCommand(f.state, f.wallet, progress, input, f.state.updatedAtMs)).toBeUndefined();
    }
    for (let slot = 0; slot < 5; slot++) {
      apply({ action: "unlock", slot });
      apply({ action: "auto", slot, enabled: true });
    }
    for (let i = 0; i < ids.length; i += 5) {
      for (const [slot, id] of ids.slice(i, i + 5).entries()) {
        expect(ELDER_RESEARCH[elderProject(id)!] as readonly string[]).toContain(id);
        expect(researchQuote(f.state, id)!.durationMs).toBe(6 * hour);
        apply({ action: "start", slot, id });
      }
      const second = structuredClone(f);
      const end = f.state.updatedAtMs + 26 * 24 * hour;
      const revision = f.state.revision;
      expect(advanceLibrary(f.state, f.wallet, end)).toBeUndefined();
      for (let at = second.state.updatedAtMs; at < end; at += 9 * hour) advanceLibrary(second.state, second.wallet, at);
      advanceLibrary(second.state, second.wallet, end);
      expect(f).toEqual(second);
      expect(f.state.revision).toBe(revision + 25);
      expect(validLibrary(f.state, progress)).toBe(true);
      expect(validLibrary(f.state, { ...progress, elderArms: [] })).toBe(false);
    }
    expect(f.state.history).toHaveLength(150);
    expect(ids.every(id => f.state.levels[id] === 5)).toBe(true);
    expect(50000000 - f.wallet.gold).toBe(31 * Object.values(ELDER_PROJECTS).reduce((sum, item) => sum + item.baseGold, 0));
  });
});

const arm = (id: ElderId, study: [number, number, number] = [1, 1, 1]): ElderClock =>
  ({ ...elderClock(id, {}), nextMs: 100, study });

function input(elder: ElderClock[], maxFightMs = 100): FightInput {
  const p = newProfile(2, "warrior", "monk");
  const effects = combineRuleEffects(content, []);
  const build = currentBuild(p);
  const foe = buildEncounter(content, "greenfields", 0, effects).enemies[0]!;
  return {
    elder, seed: 11, startHp100: 25000, effects,
    hero: { ...resolveHeroStats(content, build, equippedInstances(p, build)), mechanics: [], mechanicSources: [],
      attack100: 10000, maxHp100: 100000, armor: 0, critBp: 0, attackRateMilli: 1000 },
    enemies: [{ ...foe, attackRateMilli: 1000, maxHp100: 5000000, hitDamage100: 1, armor: 0 }],
    config: { ...content.snapshot.config, damageVarianceBp: 0, enemyStaggerMs: 0, heroFirstAttackMs: 100, maxFightMs },
  };
}

describe("Elder research resolution", () => {
  it("scales only active economic bonuses, extends overlap, and never edits a purchased cooldown", () => {
    const clocks = (["worldtree", "treasure", "starfall"] as const).map(id => arm(id, [5, 5, 5]));
    const original = clocks.map(({ study, ...raw }) => raw);
    expect(syncPreview(clocks).firstMs).toBe(syncPreview(original).firstMs);
    expect(syncPreview(clocks).intervalMs).toBe(syncPreview(original).intervalMs);
    expect(syncPreview(clocks).overlapMs).toBeGreaterThan(syncPreview(original).overlapMs);
    expect(economyAt(clocks, 100)).toEqual({ xp: 23163, loot: 20125, discoveryBp: 250 });
    expect(economyAt(clocks, 8600)).toEqual({ xp: 18625, loot: 17500, discoveryBp: 250 });
    expect(economyAt(clocks, 10600)).toEqual({ xp: 17500, loot: 10000 });
    expect(economyAt(clocks, 12600)).toEqual({ xp: 10000, loot: 10000 });
    expect(validClocks(clocks)).toBe(true);
    for (const study of [[0, 0, 0], [1, 2, 6], [1.1, 2, 3], [1, 2], [1, 2, 3, 4]]) {
      expect(validClocks([{ ...clocks[0], study }])).toBe(false);
    }
    for (const id of ELDER_IDS) {
      const raw = arm(id, [5, 5, 5]);
      expect(effectiveElderClock(raw).periodMs).toBe(raw.periodMs);
      expect(effectiveElderClock(raw).nextMs).toBe(raw.nextMs);
    }
  });

  it("calculates every damaging, defensive and conditional branch with terminal, fixed-power strikes", () => {
    const fire = simulateFight(input([arm("inferno"), arm("starfall")], 6100), NULL_SINK);
    expect(fire.elderDamage100).toBe(50500);
    expect(simulateFight(input([arm("storm")]), NULL_SINK).elderDamage100).toBe(18900);
    const wolves = simulateFight(input([arm("eclipse", [1, 0, 0]), arm("pack")]), NULL_SINK);
    expect(wolves.elderDamage100).toBe(21332);
    const wounded = input([{ ...arm("eclipse"), nextMs: 200 }], 200);
    wounded.enemies[0]!.maxHp100 = 15000;
    expect(simulateFight(wounded, NULL_SINK).elderDamage100).toBe(2033);
    const guard = simulateFight(input([arm("guardian")]), NULL_SINK);
    expect(guard.guardianLeft100).toBe(21000);
    expect(guard.counters.healing100).toBe(500);
    const frost = input([arm("winter")], 1000);
    frost.enemies[0]!.armor = 100;
    frost.enemies[0]!.hitDamage100 = 10000;
    expect(simulateFight(frost, NULL_SINK).counters).toMatchObject({ damageBasic100: 5076, damageTaken100: 7900 });
    expect(simulateFight(input([arm("blood")]), NULL_SINK).counters.healing100).toBe(1250);
    for (const id of ["guardian", "winter", "blood", "inferno"] as const) {
      const clock = elderClock(id, { [id]: { power: 0, secondary: 5, cooldown: id === "guardian" ? 19 : 0, enabled: true, startMs: 0 } });
      const full = effectiveElderClock({ ...clock, periodMs: clock.durationMs, study: [5, 5, 5] });
      expect(full.durationMs).toBe(clock.durationMs);
      expect(full.powerBp).toBeGreaterThan(clock.powerBp);
    }
  });

  it("carries only the remaining scorched ticks and does not restore an already spent shield", () => {
    const fire = { ...arm("starfall"), fresh: undefined, nextMs: 98800 };
    const guard = { ...arm("guardian"), fresh: undefined, nextMs: 48800, shield100: 0 };
    const summary = simulateFight(input([fire, guard], 3200), NULL_SINK);
    expect(summary.elderDamage100).toBe(2000);
    expect(summary.counters.healing100).toBe(0);
    expect(summary.guardianLeft100).toBe(0);
  });

  it("projects unowned research only with the matching arm, without paying or altering the real character", () => {
    const p = newProfile(22);
    const before = serializeSave(p, 0);
    const request = { mode: "fight", zoneId: "greenfields", stageIndex: 2, seed: 18, atMs: 0 } as const;
    expect(() => runBuildLab(p, content, { ...request, build: { research: { burningGround: 4 } } })).toThrow();
    const planned = runBuildLab(p, content, { ...request,
      build: { arms: { starfall: {} }, research: { burningGround: 4, cosmicEcho: 2 } } });
    expect(planned.snapshot.build.elder![0]!.study).toEqual([0, 4, 2]);
    expect(planned.selection).toBeUndefined();
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("compares all 45 pairs, 120 triples and all ten at full study without sink-dependent effects", () => {
    const clocks = ELDER_IDS.map(id => arm(id, [5, 5, 5]));
    const pairs = clocks.flatMap((a, i) => clocks.slice(i + 1).map(b => [a, b]));
    const triples = pairs.flatMap(([a, b]) => clocks.slice(clocks.indexOf(b!) + 1).map(c => [a!, b!, c]));
    expect([pairs.length, triples.length]).toEqual([45, 120]);
    for (const arms of [...pairs, ...triples, clocks]) {
      const fight = input(arms, 12000);
      const summary = simulateFight(fight, new ArraySink());
      expect({ ...summary, eventCount: 0 }).toEqual(simulateFight({ ...fight, elder: [...arms].reverse() }, NULL_SINK));
    }
  });
});
