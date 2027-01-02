import { describe, expect, it } from "vitest";
import { FORGE_V1 } from "@emberbound/game-content";
import type { PartyFightRecord, ResearchRanks } from "@emberbound/shared-types";
import {
  advanceAdventure, advanceLibrary, applyBp, autoForgeReady, collectionForge, createBossFightRecord, createInstance,
  createLibrary, currentBuild, FightCache, forgeBatch, forgeGoldCost, fuse, heroStatsFor, lootChanceScaleBp, lootSeed,
  ordinarySources, partySnapshot, pinResearch, prepareFight, preparePathBattle, previewForgeBatch, previewLootCleanup,
  previewShrineMastery, Prng, replayBellwarden, replayFight, replayPartyFight, replayPathBattle, researchCommand,
  runBellwarden, startRun, validOwnedResearch, type Profile,
} from "../src";
import { handleLootDrop } from "../src/items/lootRules";
import { RESEARCH_RULES_VERSION } from "../src/rules/version";
import { clone, content, newProfile, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

const clock = { contentTimeMs: 0, recordEvents: true, offline: false };
const max: ResearchRanks = {
  weapon: 20, haste: 20, precision: 20, vitality: 20, armor: 20,
  healing: 20, adventure: 20, mastery: 20, discovery: 20,
};
// Isolated stat fixtures. Library lifecycle, pricing and persisted histories are
// exercised separately with real projects and wall-clock timestamps.
function studied(p: Profile, levels = max) {
  p.library = createLibrary(0);
  p.library.levels = { ...levels };
  p.paths = { lastAt: 0, revision: 1, waystones: 0, wyrdsteel: 0, progress: {}, shrine: {}, misses: 0 };
  return p;
}

describe("Grand Library combat", () => {
  it("pins the first project through an active Adventure and only changes the next fight", () => {
    const p = studied(newProfile(), {});
    const state = p.library!, wallet = { gold: 100, dust: 0, waystones: 0 };
    const progress = { greenfieldsStage: 5, cleared: [] };
    expect(researchCommand(state, wallet, progress, { revision: 0, action: "unlock", slot: 0 }, 0)).toBeUndefined();
    expect(researchCommand(state, wallet, progress, { revision: 1, action: "start", slot: 0, id: "weapon" }, 0)).toBeUndefined();
    advanceLibrary(state, wallet, 299_999);
    const run = startRun(p, content, "greenfields", "push", 0);
    const opts = { ...clock, cache: new FightCache() };
    advanceAdventure(p, content, 1, opts);
    const before = prepareFight(p, content, run, opts);
    pinResearch(p);
    advanceLibrary(state, wallet, 300_000);
    pinResearch(p);
    expect(run.research).toEqual({});
    expect(prepareFight(p, content, run, opts)).toBe(before);
    expect(prepareFight(p, content, run, clock).events).toEqual(before.events);
    expect(before.record.build.research).toBeUndefined();
    advanceAdventure(p, content, before.summary.durationMs - run.elapsedMs, opts);
    expect(run.research).toBeUndefined();
    advanceAdventure(p, content, run.restMs + 1, opts);
    const next = prepareFight(p, content, run, opts);
    expect(next.record.rulesVersion).toBe(RESEARCH_RULES_VERSION);
    expect(next.hero.attack100).toBe(applyBp(before.hero.attack100, 10050));
    expect(replayFight(content, next.record)).toMatchObject({ events: next.events, summary: next.summary });
  });

  it.each(["warrior", "monk", "mage", "ranger"])("applies additive Shrine and research bonuses to %s for 100 seeds", cls => {
    const p = withLegendaryLadderGear(newProfile(1, cls, cls === "mage" ? "monk" : "mage"));
    setLevel(p, 14);
    setMastery(p, cls, 8);
    const cache = new FightCache();
    const base = heroStatsFor(p, content, cache);
    studied(p);
    p.paths!.shrine = { edge: 10, oak: 10, roots: 10 };
    p.library!.levels.forge = 5;
    p.library!.levels.speed = 10;
    const after = heroStatsFor(p, content, cache);
    expect(currentBuild(p).research).toEqual(max);
    expect(after.attack100).toBe(applyBp(base.attack100, 11500));
    expect(after.attackRateMilli).toBe(applyBp(base.attackRateMilli, 11000));
    expect(after.critBp).toBe(base.critBp + 500);
    expect(after.maxHp100).toBe(applyBp(base.maxHp100, 13000));
    expect(after.armor).toBe(applyBp(base.armor, 13000));
    const state = clone(p);
    for (let seed = 0; seed < 100; seed++) {
      const input = { role: "boss", difficulty: 4, hp100: null, stage: 19, seed } as const;
      const fight = preparePathBattle(p, content, input);
      const quiet = replayPathBattle(content, fight.record, fight.pathInput, false);
      expect(quiet.summary).toEqual({ ...fight.summary, eventCount: 0 });
    }
    expect(p).toEqual(state);
  });

  it("amplifies hero healing without strengthening a guardian's self-heal", () => {
    const p = studied(newProfile(), { healing: 20 });
    const fight = preparePathBattle(p, content, { seed: 123, stage: 3, role: "wolf", hp100: null, difficulty: 0 });
    const heals = fight.events!.filter(e => e.type === "heal");
    expect(heals.find(e => e.tgt === "hero")).toMatchObject({ via: "restoring_rhythm", amt: 360 });
    expect(heals.find(e => e.tgt === "e0")).toMatchObject({ via: "rekindle", amt: 3888 });
  });

  it("detaches saved builds, validates owned ranks, and rejects invalid Solo, party and Bellwarden records", () => {
    const p = studied(newProfile(), { vitality: 7 });
    const record = createBossFightRecord(p, content, { bossId: "ashen_king", tier: 1, attemptIndex: 1 });
    const solo = replayFight(content, record);
    const member = partySnapshot(content, "one", 1, p);
    const party: PartyFightRecord = {
      format: "emberbound-party-fight-record/1", seed: 123, contentHash: content.socialHash,
      members: [member, partySnapshot(content, "two", 1, p), partySnapshot(content, "three", 1, p)],
      encounter: { kind: "dungeon", id: "briar_vault", wave: 0 },
    };
    const team = replayPartyFight(content, party);
    const bell = runBellwarden(content, member, 1, 123);
    p.library!.levels.vitality = 9;
    expect(validOwnedResearch(p, record.build.research)).toBe(true);
    expect(validOwnedResearch(p, { vitality: 10 })).toBe(false);
    expect(validOwnedResearch(p, { forge: 1 })).toBe(false);
    expect(record.build.research).toEqual({ vitality: 7 });
    expect(replayFight(content, record)).toEqual(solo);
    expect(replayPartyFight(content, party)).toEqual(team);
    expect(replayBellwarden(content, bell.record)).toEqual(bell);
    record.build.research = { armor: 21 };
    member.build.research = { healing: -1 };
    expect(() => replayFight(content, record)).toThrow();
    expect(() => replayPartyFight(content, party)).toThrow();
    expect(() => replayBellwarden(content, bell.record)).toThrow();
  });
});

describe("Grand Library rewards and prices", () => {
  it("shares fractional Mastery and Adventure XP with the Shrine using start ranks only", () => {
    const p = studied(newProfile(), { mastery: 20, adventure: 20 });
    p.paths!.shrine = { scholar: 10, wisdom: 10 };
    expect(previewShrineMastery(p, "monk", 50)).toBe(70);
    const run = startRun(p, content, "greenfields", "push", 0);
    for (let n = 0; n < 2; n++) {
      advanceAdventure(p, content, run.restMs + 1, clock);
      const fight = prepareFight(p, content, run, clock);
      advanceAdventure(p, content, fight.summary.durationMs - 1, clock);
    }
    expect(run.totals).toMatchObject({ xp: 16, mastery: 5, gold: 8 });
    expect(p.paths!.shrineRemainders).toEqual({ xp: 8000, mastery: { monk: 6000 } });
  });

  it("matches the displayed equipment chance and scaling over 256 real ordinary stage rolls", () => {
    const zone = content.zone("greenfields");
    const chance = content.lootTable(zone.lootTableId).dropChanceBp + 700;
    let extra = 0;
    for (let seed = 0; seed < 256; seed++) {
      const p = studied(newProfile(seed), { discovery: 20 });
      p.paths!.shrine.pathfinder = 5;
      const run = startRun(p, content, zone.id, "push", 0);
      const fight = prepareFight(p, content, run, clock);
      const scale = lootChanceScaleBp(content.snapshot.config.lootFullChanceMs, fight.summary.durationMs);
      const draw = new Prng(lootSeed(seed, run.runIndex, 0, "loot")).nextInt(10000);
      const drops = draw < Math.floor(chance * scale / 10000);
      if (!seed) {
        const odds = ordinarySources(content, content.item("wayfarer_wraps"), p, fight.summary.durationMs);
        expect(odds[0]!.chances[0]!.dropBp).toBe(Math.floor(chance * scale / 10000));
      }
      advanceAdventure(p, content, fight.summary.durationMs, clock);
      expect(run.totals.items).toBe(Number(drops));
      if (drops && draw >= Math.floor((chance - 200) * scale / 10000)) extra++;
    }
    expect(extra).toBeGreaterThan(0);
  });

  it("uses the same Gold price in Forge, bulk, item previews and auto-merge without changing a settled receipt", () => {
    const p = studied(newProfile(), {});
    p.library!.levels.forge = 20;
    p.adventure.zones.greenfields!.cleared = true;
    p.gold = 80;
    p.lootRules = { common: { action: "merge", firstId: 1 } };
    const ids = Array.from({ length: 5 }, () => createInstance(p, "wayfarer_wraps", { isNew: true }).id);
    expect(forgeGoldCost(p, 100)).toBe(80);
    expect(collectionForge(content, content.item("briar_edge"), p)?.recipe.gold).toBe(80);
    expect(autoForgeReady(p, content, FORGE_V1)).toBe(true);
    const batch = previewForgeBatch(p, content, FORGE_V1, { mode: "step", tier: "common" });
    expect(batch.gold).toBe(80);
    const bulk = clone(p), auto = clone(p);
    expect(forgeBatch(bulk, content, FORGE_V1, batch.selection, batch.key).ok).toBe(true);
    expect(previewLootCleanup(auto, content)).toMatchObject({ merges: 1, spent: 80 });
    expect(handleLootDrop(auto, content, ids[4]!, "monk")).toMatchObject({ merges: 1 });
    const input = { transactionId: 1, configVersion: FORGE_V1.version, slot: "weapon", rarity: "common", instanceIds: ids } as const;
    const result = fuse(p, content, FORGE_V1, input);
    expect(result).toMatchObject({ ok: true, repeated: false, forge: { gold: 80 } });
    expect([p.gold, bulk.gold, auto.gold]).toEqual([0, 0, 0]);
    expect(p.forge).toEqual(bulk.forge);
    expect(p.forge).toEqual(auto.forge);
    delete p.library!.levels.forge;
    expect(fuse(p, content, FORGE_V1, input)).toMatchObject({ ok: true, repeated: true, forge: { gold: 80 } });
    expect(p.gold).toBe(0);
    expect(FORGE_V1.recipes.common!.gold).toBe(100);
  });
});
