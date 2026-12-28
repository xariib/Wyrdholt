import { describe, expect, it } from "vitest";
import {
  FIRST_FIELD_EVENT, Prng, activeBossAttempt, advanceAdventure, applyCommand, applyPendingBuild,
  cloneProfile, createInstance, createTraining, currentBuild, deriveSeed, executeRecord, prepareFight,
  prepareSparringFight, replayFight, serializeSave, simulateOffline, startRun, uniqueEncounterSeed,
  type Profile, type TrainingBuild, type TrainingPlan,
} from "@emberbound/game-core";
import { recordFieldWork } from "../src/progression/fieldMissions";
import { content, newProfile, run, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

const first = { zoneId: "greenfields", stageIndex: 0 };
const current = { kind: "current" } as const;
const single: TrainingPlan = { target: first, builds: [current], trials: 1 };

function finish(profile: Profile, plan: TrainingPlan) {
  const training = createTraining(profile, content, plan);
  for (let i = 0; i < plan.trials; i++) training.step();
  return training.result();
}

describe("Training Grounds", () => {
  it("runs a single free sparring fight before the player owns any gear or loadouts", () => {
    const p = newProfile();
    const before = serializeSave(p, 0);
    const fight = prepareSparringFight(p, content, first);
    const { counters, durationMs, hero } = fight.summary;
    expect(finish(p, single)).toEqual({ sampleIndex: 0, sides: [{
      wins: 1, durationMs, hp100: hero.hp100, maxHp100: hero.maxHp100,
      enemyHp100: 0, enemyMaxHp100: fight.summary.enemies[0]!.maxHp100,
      dps100: Math.round(counters.damageDealt100 * 1000 / durationMs),
      effects: Object.entries(counters.procs).map(([id, count]) => ({ id, count })), fight,
    }] });
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("previews pending class, skills and equipment with full HP while the live Push stays pinned", () => {
    const p = newProfile();
    setLevel(p, 5);
    const weapon = createInstance(p, "apprentice_staff", { isNew: true });
    const battle = startRun(p, content, "greenfields", "push", 0);
    battle.phase = "fight";
    battle.hp100 = 1;
    expect(run(p, { type: "setActiveClass", classId: "mage" })).toEqual({ ok: true, queued: true });
    expect(run(p, { type: "setTalents", classId: "mage", talentIds: ["mage_mirror_veil"] }).ok).toBe(true);
    expect(run(p, { type: "equip", slot: "weapon", instanceId: weapon.id })).toEqual({ ok: true, queued: true });
    const before = serializeSave(p, 0);
    const { fight } = finish(p, single).sides[0]!;
    expect(fight.record).toMatchObject({
      startHp100: null, build: { classId: "mage", talentIds: ["mage_mirror_veil"], equipment: { weapon: weapon.id } },
    });
    expect(fight).toEqual(prepareSparringFight(p, content, first));
    expect(serializeSave(p, 0)).toBe(before);
    expect(p.character.activeClassId).toBe("monk");
    expect(battle.hp100).toBe(1);
  });

  it("uses the same 100 independent seeds for both sides and reports actual wins, medians, procs and replay", () => {
    const p = newProfile(93);
    setLevel(p, 2);
    p.adventure.zones.greenfields!.bestStage = 5;
    const weapon = createInstance(p, "reedweave_wraps", { isNew: true });
    const target = { ...first, stageIndex: 4 };
    const builds: TrainingBuild[] = [current, { kind: "item", instanceId: weapon.id }];
    const plan: TrainingPlan = { target, builds, trials: 100 };
    const before = serializeSave(p, 0);
    const result = finish(p, plan);
    const reversed = finish(p, { ...plan, builds: [...builds].reverse() });
    expect(reversed).toEqual({ sampleIndex: result.sampleIndex, sides: [...result.sides].reverse() });
    expect(finish(p, plan)).toEqual(result);
    expect(serializeSave(p, 0)).toBe(before);
    expect(weapon.isNew).toBe(true);

    const equipped = cloneProfile(p);
    expect(run(equipped, { type: "equip", instanceId: weapon.id, slot: "weapon" }).ok).toBe(true);
    const base = prepareSparringFight(p, content, target).record;
    const seeds = Array.from({ length: 100 }, (_, i) => i ? deriveSeed(base.seed, `training/${i}`) : base.seed);
    expect(new Set(seeds).size).toBe(100);
    expect(result.sampleIndex).toBeGreaterThan(0);
    const median = (values: number[]) => {
      values.sort((a, b) => a - b);
      return Math.round((values[49]! + values[50]!) / 2);
    };
    for (const [i, player] of [p, equipped].entries()) {
      const { record } = prepareSparringFight(player, content, target);
      const rows = seeds.map(seed => executeRecord(content, { ...record, seed }, { recordEvents: true }).summary);
      const totals: Record<string, number> = {};
      for (const row of rows) for (const [id, count] of Object.entries(row.counters.procs)) {
        totals[id] = (totals[id] ?? 0) + count;
      }
      const { fight, ...metrics } = result.sides[i]!;
      expect(metrics).toEqual({
        wins: rows.filter(row => row.outcome === "victory").length,
        hp100: median(rows.map(row => row.hero.hp100)),
        maxHp100: median(rows.map(row => row.hero.maxHp100)),
        enemyHp100: median(rows.map(row => row.enemies.reduce((sum, enemy) => sum + enemy.hp100, 0))),
        enemyMaxHp100: median(rows.map(row => row.enemies.reduce((sum, enemy) => sum + enemy.maxHp100, 0))),
        durationMs: median(rows.map(row => row.durationMs)),
        dps100: median(rows.map(row => Math.round(row.counters.damageDealt100 * 1000 / row.durationMs))),
        effects: Object.entries(totals).map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count),
      });
      expect(fight.record).toEqual({ ...record, seed: seeds[result.sampleIndex] });
      expect(fight.summary).toEqual(rows[result.sampleIndex]);
      expect(fight.summary.outcome === "victory").toBe(metrics.wins > 50);
      expect(fight.events).toEqual(replayFight(content, fight.record).events);
    }
    const [a, b] = result.sides;
    expect(a!.fight.setup.enemies).toEqual(b!.fight.setup.enemies);
    expect(a!.fight.record.activeRuleIds).toEqual(b!.fight.record.activeRuleIds);
    expect(a!.fight.record.rulesVersion).toBe(b!.fight.record.rulesVersion);
    expect(b!.wins).toBeGreaterThan(a!.wins);
    expect(b!.wins).toBeLessThan(100);
  });

  it("applies two saved builds through normal gear, skill and Rift Art rules on separate copies", () => {
    const p = newProfile(8);
    setLevel(p, 20);
    const tree = content.talentTrees.get("monk")!;
    const ids = [tree.branches[0]!.nodes[0]!.id, tree.statTracks![0]!.ranks[0]!.id].sort();
    const art = [...content.riftArts.values()].find(a => a.classId === "monk")!;
    p.rift = { ranks: { [art.id]: 1 }, shards: 8, latestWindow: 0, equipped: {} };
    expect(run(p, { type: "loadout", action: "save", slot: 1 }).ok).toBe(true);
    p.equipment.weapon = createInstance(p, "stillbell_wraps", { isNew: false }).id;
    p.rift.equipped.monk = { id: art.id, rank: 1 };
    expect(run(p, { type: "setTalents", classId: "monk", talentIds: ids }).ok).toBe(true);
    expect(run(p, { type: "loadout", action: "save", slot: 3 }).ok).toBe(true);
    startRun(p, content, "greenfields", "push", 0).phase = "fight";
    const before = serializeSave(p, 0);
    const builds: TrainingBuild[] = [{ kind: "loadout", slot: 1 }, { kind: "loadout", slot: 3 }];
    const { sides } = finish(p, { ...single, builds });
    expect(sides[0]!.fight.record.build).not.toEqual(sides[1]!.fight.record.build);
    for (const [i, slot] of [1, 3].entries()) {
      const applying = cloneProfile(p);
      expect(run(applying, { type: "loadout", action: "equip", slot })).toEqual({ ok: true, queued: true });
      applyPendingBuild(applying, content);
      expect(sides[i]!.fight.record.build).toEqual(currentBuild(applying));
    }
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("distinguishes two losses by damage to the whole enemy pack", () => {
    const p = newProfile(93);
    p.adventure.zones.greenfields!.bestStage = 15;
    const instanceId = createInstance(p, "reedweave_wraps", { isNew: true }).id;
    const { sides } = finish(p, {
      target: { ...first, stageIndex: 14 }, builds: [current, { kind: "item", instanceId }], trials: 1,
    });
    for (const side of sides) {
      const [a, b] = side.fight.summary.enemies;
      expect(side.wins).toBe(0);
      expect(side.enemyHp100).toBe(a!.hp100 + b!.hp100);
      expect(side.enemyMaxHp100).toBe(a!.maxHp100 + b!.maxHp100);
    }
    expect(sides[1]!.enemyHp100).toBeLessThan(sides[0]!.enemyHp100);
  });

  it("finds distant equipped, saved, queued and candidate copies in a veteran inventory", () => {
    const p = newProfile();
    const grant = (id: string) => createInstance(p, id, { isNew: true }).id;
    const saved = grant("wayfarer_wraps");
    p.equipment.weapon = saved;
    expect(run(p, { type: "loadout", action: "save" }).ok).toBe(true);
    for (let i = 0; i < 5000; i++) grant("apprentice_staff");
    p.equipment.weapon = grant("wayfarer_wraps");
    const queued = grant("reedweave_wraps");
    const candidate = grant("stillbell_wraps");
    startRun(p, content, "greenfields", "push", 0).phase = "fight";
    expect(run(p, { type: "equip", slot: "weapon", instanceId: queued })).toEqual({ ok: true, queued: true });
    const before = serializeSave(p, 0);
    expect(finish(p, single).sides[0]!.fight).toEqual(prepareSparringFight(p, content, first));
    const builds: TrainingBuild[] = [{ kind: "loadout", slot: 1 }, { kind: "item", instanceId: candidate }];
    const { sides } = finish(p, { ...single, builds });
    expect(sides.map(side => side.fight.record.build.equipment.weapon)).toEqual([saved, candidate]);
    expect(serializeSave(p, 0)).toBe(before);
    expect(run(p, { type: "setActiveClass", classId: "mage" }).ok).toBe(true);
    // Reconciliation on a class switch needs access to a previously unreserved item.
    const { fight } = finish(p, single).sides[0]!;
    expect(fight).toEqual(prepareSparringFight(p, content, first));
    expect(fight.record.build.equipment.weapon).toBe(saved + 1);
  });

  it("pins the plan and profile before the first step, rejects partial results and allows cancellation", () => {
    const p = newProfile();
    const before = serializeSave(p, 0);
    const plan: TrainingPlan = { target: { ...first }, builds: [current, current], trials: 100 };
    const original = finish(p, plan);
    expect(original.sides[0]).toEqual(original.sides[1]);
    const cancelled = createTraining(p, content, plan);
    for (let i = 0; i < 7; i++) cancelled.step();
    expect(() => cancelled.result()).toThrow(/finish/i);
    expect(serializeSave(p, 0)).toBe(before);
    const pinned = createTraining(p, content, plan);
    plan.builds.pop();
    Object.assign(plan.target, { stageIndex: 19 });
    plan.trials = 1;
    setLevel(p, 25);
    for (let i = 0; i < 100; i++) pinned.step();
    expect(pinned.result()).toEqual(original);
    expect(() => pinned.step()).toThrow(/complete/i);
  });

  it("keeps live progression, missions, loot and future random rolls identical to an untrained run", () => {
    const p = newProfile(409);
    recordFieldWork(p, FIRST_FIELD_EVENT, "channel", 1);
    expect(p.fieldMissions).toBeDefined();
    const instanceId = createInstance(p, "stillbell_wraps", { isNew: true }).id;
    startRun(p, content, "greenfields", "push", 0);
    simulateOffline(p, content, 700, FIRST_FIELD_EVENT);
    const control = cloneProfile(p);
    const plan: TrainingPlan = { ...single, builds: [current, { kind: "item", instanceId }], trials: 100 };
    expect(finish(p, plan)).toEqual(finish(p, plan));
    expect(p).toEqual(control);
    const advance = (player: Profile) => simulateOffline(player, content, 300_000, FIRST_FIELD_EVENT + 700);
    expect(advance(p)).toEqual(advance(control));
    expect(serializeSave(p, FIRST_FIELD_EVENT)).toBe(serializeSave(control, FIRST_FIELD_EVENT));
  });

  it("does not enter, settle or spend a real daily Rift attempt, including while fighting it", () => {
    const p = withLegendaryLadderGear(newProfile(34));
    setLevel(p, 12);
    setMastery(p, "monk", 10);
    p.adventure.zones.greenfields!.bestStage = 6;
    const target = { bossId: "hunt_rift_ironroot", tier: 1 };
    const plan: TrainingPlan = { target, builds: [current, current], trials: 100 };
    const monday = Date.UTC(2026, 10, 23);
    const enter = () => applyCommand(p, content, { type: "startBoss", ...target, autoPush: false }, { contentTimeMs: monday });
    const before = serializeSave(p, monday);
    const rehearsal = finish(p, plan);
    expect(serializeSave(p, monday)).toBe(before);
    expect(enter().ok).toBe(true);
    const running = cloneProfile(p);
    expect(finish(p, plan)).toEqual(rehearsal);
    const { fight } = rehearsal.sides[0]!;
    expect(fight.events).toEqual(replayFight(content, fight.record).events);
    expect(fight.record.seed).not.toBe(activeBossAttempt(p)!.record.seed);
    expect(p).toEqual(running);
    const settle = (player: Profile) => simulateOffline(player, content, 90_000, monday);
    expect(settle(p)).toEqual(settle(running));
    expect(activeBossAttempt(p)).toBeFalsy();
    expect(p).toEqual(running);
    expect(enter().ok).toBe(false);
  });

  it("keeps a unique encounter and its reserved reward intact while testing a different weapon", () => {
    const p = withLegendaryLadderGear(newProfile(93));
    setLevel(p, 40);
    const instanceId = createInstance(p, "reedweave_wraps", { isNew: true }).id;
    Object.assign(p.adventure.zones.greenfields!, { cleared: true, bestStage: 20 });
    const battle = startRun(p, content, "greenfields", "farm", 0);
    const cfg = content.snapshot.config.uniqueEncounters!;
    let index = 1;
    while (!new Prng(uniqueEncounterSeed(p.masterSeed, index, "appearance")).rollBp(cfg.chanceBp)) index++;
    p.uniqueEncounters = { rollIndex: index - 1, eligibleMs: cfg.intervalMs - 1, active: null, lastResult: null };
    const live = { contentTimeMs: 0, offline: false };
    advanceAdventure(p, content, 1, live);
    const fight = prepareFight(p, content, battle, { ...live, recordEvents: false });
    advanceAdventure(p, content, fight.summary.durationMs - battle.elapsedMs, live);
    expect(p.uniqueEncounters.active).toBeTruthy();
    const control = cloneProfile(p);
    const result = finish(p, { ...single, builds: [current, { kind: "item", instanceId }] });
    expect(result.sides[1]!.fight.record.build.equipment.weapon).toBe(instanceId);
    expect(p).toEqual(control);
    const advance = (player: Profile) => simulateOffline(player, content, cfg.durationMs, 0);
    expect(advance(p)).toEqual(advance(control));
    expect(p).toEqual(control);
  });

  it("rejects locked stages, boss tiers and injected encounter variants", () => {
    const p = newProfile();
    const tryTarget = (target: TrainingPlan["target"]) => () => createTraining(p, content, { ...single, target });
    expect(tryTarget({ ...first, stageIndex: 1 })).toThrow(/reach/i);
    expect(tryTarget({ bossId: "hunt_rift_ironroot", tier: 1 })).toThrow(/reach/i);
    Object.assign(p.adventure.zones.ashen_mountains!, { unlocked: true, cleared: true });
    expect(tryTarget({ bossId: "ashen_king", tier: 2 })).toThrow(/reach/i);
    expect(tryTarget({ bossId: "ashen_king", tier: 1 })).not.toThrow();
    p.adventure.zones.greenfields!.cleared = true;
    const uniqueId = content.zone("greenfields").uniqueEncounter!.id;
    expect(tryTarget({ ...first, stageIndex: 19, uniqueId })).toThrow(/reach/i);
    expect(tryTarget({ ...first, stageIndex: 19 })).not.toThrow();
  });

  it("rejects invalid counts, missing or unusable items, and stale saved builds without side effects", () => {
    const p = newProfile();
    const item = createInstance(p, "apprentice_staff", { isNew: true });
    p.savedLoadouts = { monk: { weapon: 9999 } };
    const before = serializeSave(p, 0);
    const invalid = (changes: Partial<TrainingPlan>) => () => createTraining(p, content, { ...single, ...changes });
    expect(invalid({ trials: 2 as 1 })).toThrow(/trials/i);
    expect(invalid({ builds: [] })).toThrow(/build/i);
    expect(invalid({ builds: [current, current, current] })).toThrow(/build/i);
    expect(invalid({ builds: [current, { kind: "item", instanceId: 9999 }] })).toThrow(/own/i);
    expect(invalid({ builds: [{ kind: "item", instanceId: item.id }] })).toThrow(/mage/i);
    expect(invalid({ builds: [{ kind: "loadout", slot: 0 }] })).toThrow(/loadout/i);
    expect(invalid({ builds: [{ kind: "loadout", slot: 2 }] })).toThrow(/save/i);
    expect(invalid({ builds: [{ kind: "loadout", slot: 1 }] })).toThrow(/unavailable/i);
    expect(serializeSave(p, 0)).toBe(before);
  });
});
