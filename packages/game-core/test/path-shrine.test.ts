import { describe, expect, it } from "vitest";
import {
  activeBossAttempt, advanceAdventure, applyBp, applyCommand, createBossFightRecord, currentBuild,
  FightCache, heroStatsFor, parseSave, prepareBossFight, prepareFight, preparePathBattle, previewShrineMastery,
  replayFight, replayPathBattle, serializeSave, simulateOffline, stageReward, startGearHistory, startRun,
  type Profile, type ShrineId,
} from "@emberbound/game-core";
import { lootChanceScaleBp, lootSeed } from "../src/adventure/run";
import { Prng } from "../src/math/prng";
import { shrineAdventureXp, shrineMastery, validShrine } from "../src/paths/shrine";
import { PATHS_SAVE_SCHEMA_VERSION, SHRINE_RULES_VERSION } from "../src/rules/version";
import { clone, content, newProfile, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

const now = Date.UTC(2026, 10, 23);
const clock = { contentTimeMs: now, offline: false, recordEvents: true };
const max = { oak: 10, edge: 10, roots: 10, scholar: 10, wisdom: 10, pathfinder: 5 };
function fixture(p = newProfile(17, "warrior", "mage")) {
  p.adventure.zones.greenfields!.bestStage = 6;
  startGearHistory(p, content);
  p.schema = PATHS_SAVE_SCHEMA_VERSION;
  p.paths = {
    lastAt:now, revision: 55, waystones: 45, wyrdsteel: 0, misses: 5, shrine: {},
    progress: { path: { wins: 5, tiers: 1, dailies: 5, paidDay: 4, best: 0, deeds: [] } },
  };
  return p;
}

function invest(p: Profile, upgrade: ShrineId) {
  expect(applyCommand(p, content, {
    type: "paths", input: { revision: p.paths!.revision, action: "invest", upgrade },
  }, clock).ok).toBe(true);
}

function reload(profile: Profile) {
  const parsed = parseSave(serializeSave(profile, now));
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.profile;
}

describe("Waystone Shrine", () => {
  it("locks a live Adventure fight across multiple purchases, reload and offline settlement", () => {
    const p = fixture();
    const run = startRun(p, content, "greenfields", "push", 0);
    const opts = { ...clock, cache: new FightCache() };
    advanceAdventure(p, content, 1, opts);
    const original = prepareFight(p, content, run, opts);
    expect(original.record.build.shrine).toBeUndefined();
    for (const id of ["oak", "edge", "wisdom", "scholar"] as const) invest(p, id);
    expect(run.shrine).toEqual({});
    expect(prepareFight(p, content, run, opts)).toBe(original);
    expect(heroStatsFor(p, content, opts.cache).maxHp100).toBe(applyBp(original.hero.maxHp100, 10100));
    const offline = reload(p);
    expect(prepareFight(offline, content, offline.adventure.run!, clock).record).toEqual(original.record);
    const remaining = original.summary.durationMs - run.elapsedMs;
    advanceAdventure(p, content, remaining, opts);
    simulateOffline(offline, content, remaining, now);
    expect(run.shrine).toBeUndefined();
    expect(p.paths!.shrineRemainders).toBeUndefined();
    expect(offline.adventure.run).toEqual(run);
    expect(offline.paths).toEqual(p.paths);
    advanceAdventure(p, content, run.restMs + 1, opts);
    const next = prepareFight(p, content, run, opts);
    expect(next.record.rulesVersion).toBe(SHRINE_RULES_VERSION);
    expect(next.record.build.shrine).toEqual(p.paths!.shrine);
    expect(next.hero.attack100).toBe(applyBp(original.hero.attack100, 10050));
    expect(replayFight(content, next.record).summary).toEqual(next.summary);
    advanceAdventure(p, content, next.summary.durationMs - run.elapsedMs, opts);
    expect(reload(p).paths!.shrineRemainders).toEqual({ xp: 1200, mastery: { warrior: 400 } });
  });

  it("keeps the previous ranks in already-started Path, Adventure and Solo Boss fights", () => {
    const p = fixture();
    invest(p, "edge");
    const run = startRun(p, content, "greenfields", "push", 0);
    advanceAdventure(p, content, 1, clock);
    const original = prepareFight(p, content, run, clock);
    const path = preparePathBattle(p, content, { seed: 2, hp100: null, stage: 2, role: "boar", difficulty: 0 });
    const boss = createBossFightRecord(p, content, { bossId: "ashen_king", tier: 1, attemptIndex: 1 });
    const old = replayFight(content, boss);
    invest(p, "edge");
    expect(run.shrine).toEqual({ edge: 1 });
    expect(prepareFight(p, content, run, clock)).toEqual(original);
    expect(path.record.build.shrine).toEqual({ edge: 1 });
    expect(replayPathBattle(content, path.record, path.pathInput)).toEqual(path);
    expect(boss.build.shrine).toEqual({ edge: 1 });
    expect(replayFight(content, boss)).toEqual(old);
    expect(currentBuild(p).shrine).toEqual({ edge: 2 });
  });

  it("scales final stats including gear and keeps the cache isolated from prior ranks", () => {
    const p = fixture(withLegendaryLadderGear(newProfile(8, "warrior", "mage")));
    const cache = new FightCache();
    const base = heroStatsFor(p, content, cache);
    p.paths!.shrine = { ...max };
    const upgraded = heroStatsFor(p, content, cache);
    expect(upgraded.maxHp100).toBe(applyBp(base.maxHp100, 11000));
    expect(upgraded.attack100).toBe(applyBp(base.attack100, 10500));
    expect(upgraded.armor).toBe(applyBp(base.armor, 11000));
    expect(upgraded.armor).toBeGreaterThan(base.armor);
    expect(upgraded.attackRateMilli).toBe(base.attackRateMilli);
  });

  it("awards fractional bonuses exactly once and keeps Mastery separate for each class", () => {
    const p = fixture();
    invest(p, "wisdom");
    invest(p, "scholar");
    for (let i = 0; i < 24; i++) expect(shrineMastery(p, "warrior", 2, 1)).toBe(2);
    const before = clone(p);
    expect(previewShrineMastery(p, "warrior", 2)).toBe(3);
    expect(previewShrineMastery(p, "mage", 2)).toBe(2);
    expect(p).toEqual(before);
    expect(shrineMastery(p, "mage", 2, 1)).toBe(2);
    expect(shrineMastery(reload(p), "warrior", 2, 1)).toBe(3);
    expect(shrineAdventureXp(p, 49, 1)).toBe(49);
    expect(shrineAdventureXp(reload(p), 1, 1)).toBe(2);
  });

  it("applies both 20% bonuses through zone caches identically in small updates and offline", () => {
    const p = fixture(withLegendaryLadderGear(newProfile(21)));
    setLevel(p, 16);
    setMastery(p, "monk", 7);
    p.paths!.shrine = { ...max };
    const zone = content.zone("greenfields");
    const run = startRun(p, content, zone.id, "push", 0);
    run.stageIndex = zone.stages.length - 1;
    const reward = stageReward(content, zone, zone.stages[run.stageIndex]!);
    const fight = prepareFight(p, content, run, clock);
    expect(fight.summary.outcome).toBe("victory");
    const offline = clone(p);
    const opts = { ...clock, cache: new FightCache() };
    for (let t = 0; t < fight.summary.durationMs; t += 233) {
      advanceAdventure(p, content, Math.min(233, fight.summary.durationMs - t), opts);
    }
    const summary = simulateOffline(offline, content, fight.summary.durationMs, now);
    expect(summary.xp).toBe(Math.floor((reward.xp + zone.cache.xp) * 120 / 100));
    expect(summary.mastery).toBe(Math.floor((reward.mastery + zone.cache.mastery) * 120 / 100));
    expect(p.character).toEqual(offline.character);
    expect(p.adventure).toEqual(offline.adventure);
    expect(p.paths).toEqual(offline.paths);
    expect(p.inventory).toEqual(offline.inventory);
  });

  it("applies Pathfinder to ordinary rolls before short-fight scaling without affecting elites", () => {
    const zone = content.zone("greenfields");
    const base = content.lootTable(zone.lootTableId).dropChanceBp;
    let extra = 0;
    for (let seed = 0; seed < 256; seed++) {
      const p = fixture(newProfile(seed));
      p.paths!.shrine = { pathfinder: 5 };
      const run = startRun(p, content, zone.id, "push", 0);
      const fight = prepareFight(p, content, run, clock);
      const scale = lootChanceScaleBp(content.snapshot.config.lootFullChanceMs, fight.summary.durationMs);
      const draw = new Prng(lootSeed(seed, run.runIndex, 0, "loot")).nextInt(10000);
      const drops = draw < Math.floor((base + 500) * scale / 10000);
      advanceAdventure(p, content, fight.summary.durationMs, clock);
      expect(run.totals.items).toBe(Number(drops));
      if (drops && draw >= Math.floor(base * scale / 10000)) extra++;
    }
    expect(extra).toBeGreaterThan(0);
    for (const rank of [0, 5]) {
      const p = fixture(withLegendaryLadderGear(newProfile()));
      if (rank) p.paths!.shrine = { pathfinder: rank };
      const run = startRun(p, content, zone.id, "push", 0);
      run.stageIndex = 4;
      const fight = prepareFight(p, content, run, clock);
      const table = content.lootTable(zone.id + "_elite");
      const drops = new Prng(lootSeed(p.masterSeed, run.runIndex, 4, "loot")).rollBp(table.dropChanceBp);
      advanceAdventure(p, content, fight.summary.durationMs, clock);
      expect(run.totals.items).toBe(1 + Number(drops));
    }
  });

  it("boosts Rift Mastery without changing Hunt XP, Rift Shards or the pinned reward", () => {
    const p = fixture(withLegendaryLadderGear(newProfile(34)));
    setLevel(p, 12);
    setMastery(p, "monk", 7);
    invest(p, "wisdom");
    invest(p, "scholar");
    const bossId = "hunt_rift_ironroot";
    const hunt = content.hunts.get(bossId)!;
    const expected = previewShrineMastery(p, "monk", hunt.mastery);
    expect(applyCommand(p, content, { type: "startBoss", bossId, tier: 1, autoPush: false }, clock).ok).toBe(true);
    const fight = prepareBossFight(content, activeBossAttempt(p)!, true)!;
    expect(fight.summary.outcome).toBe("victory");
    invest(p, "wisdom");
    const summary = simulateOffline(reload(p), content, fight.summary.durationMs, now);
    expect(summary.mastery).toBe(expected);
    expect(summary.mastery).toBeGreaterThan(hunt.mastery);
    expect(summary.xp).toBe(hunt.xp);
    expect(summary.riftShards).toBe(hunt.rift!.shards);
  });

  it("rejects malformed or unowned ranks and corrupt saved credit", () => {
    for (const bad of [false, null, [], { oak: 11 }, { roots: 0 }, { edge: 0.1 }, { fake: 1 }, { pathfinder: 6 }]) {
      expect(validShrine(bad)).toBe(false);
    }
    const p = fixture();
    const run = startRun(p, content, "greenfields", "push", 0);
    advanceAdventure(p, content, 1, clock);
    invest(p, "edge");
    run.shrine = { edge: 2 };
    expect(parseSave(serializeSave(p, now)).ok).toBe(false);
    run.shrine = {};
    p.paths!.shrineRemainders = { xp: 10_000 };
    expect(parseSave(serializeSave(p, now)).ok).toBe(false);
    const record = createBossFightRecord(p, content, { bossId: "ashen_king", tier: 1, attemptIndex: 1 });
    record.build.shrine = { pathfinder: 6 };
    expect(() => replayFight(content, record)).toThrow(/Shrine/);
  });
});
