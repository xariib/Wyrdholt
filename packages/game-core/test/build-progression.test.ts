import { describe, expect, it } from "vitest";
import { CONTENT, FORGE_V1 } from "@emberbound/game-content";
import {
  ContentIndex, bossLevelDamageBonusBp, createBossFightRecord, createInstance, executeRecord, fuse,
  parseSave, prepareSparringFight, replayFight, rollLoot, serializeSave, sparringTargets,
} from "@emberbound/game-core";
import { content, newProfile, run, setLevel } from "./helpers";

const previous = content.forFightVersion("emberbound-content/0.12.0-adventure-pacing");

describe("Legendary discoveries", () => {
  const pool = new ContentIndex({ ...CONTENT, lootTables: [...CONTENT.lootTables,
    { id: "legendary_test", maxRarity: "legendary", weights: { legendary: 1 }, dropChanceBp: 10_000 }] });
  it.each([21, 22, 24, 26, 28, 30])("drops every discoverable Legendary slot at level %i", level => {
    const player = newProfile();
    setLevel(player, level);
    const seen = new Set<string>();
    for (let seed = 0; seed < 800; seed++) seen.add(rollLoot(player, pool, "legendary_test", 20, seed, { source: "stage" })!.baseId);
    const expected = CONTENT.items.filter(item => item.classId === "monk" && !item.huntId && !item.signature && !item.promotionBase
      && !item.uniqueEncounterId && !item.ancient && item.rarity === "legendary" && (item.minFindLevel ?? 1) <= level);
    expect([...seen].sort()).toEqual(expected.map(item => item.id).sort());
    expect(expected.filter(item => item.minFindLevel).length).toBe([21, 22, 24, 26, 28, 30].indexOf(level) * 3);
  });
  it("applies the ring discovery threshold to normal and critical Forge outputs, and keeps older owned rings usable", () => {
    for (const level of [29, 30]) for (const mode of ["normal", "critical"] as const) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 40; seed++) {
        const p = newProfile();
        setLevel(p, level);
        p.gold = 50_000;
        p.adventure.zones.ashen_mountains!.cleared = true;
        const rarity = mode === "normal" ? "epic" : "rare";
        const recipe = FORGE_V1.recipes[rarity]!;
        const material = CONTENT.items.find(item => item.classId === "monk" && item.slot === "ring" && item.rarity === rarity)!;
        const instanceIds = Array.from({ length: recipe.count }, () => createInstance(p, material.id, { isNew: false }).id);
        createInstance(p, material.id, { isNew: false });
        const input = { slot: "ring" as const, rarity, transactionId: 1, configVersion: FORGE_V1.version, instanceIds, mode };
        const result = fuse(p, content, FORGE_V1, input, true, seed);
        if (!result.ok) throw new Error(result.error);
        expect(result.forge.outputRarity).toBe("legendary");
        seen.add(result.forge.outputBaseId);
      }
      expect([...seen].filter(id => content.item(id).minFindLevel)).toHaveLength(level === 30 ? 3 : 0);
    }
    const owner = newProfile();
    const ring = CONTENT.items.find(item => item.classId === "monk" && item.minFindLevel === 30)!;
    const copy = createInstance(owner, ring.id, { isNew: false });
    expect(run(owner, { type: "equip", slot: "ring", instanceId: copy.id }).ok).toBe(true);
    expect(parseSave(serializeSave(owner, 0)).ok).toBe(true);
  });
});

describe("build sparring and Ashen King", () => {
  it("previews queued equipment on a full-health copy and keeps the real run, build, loot and RNG intact", () => {
    const p = newProfile();
    const target = { zoneId: "greenfields", stageIndex: 0 };
    const standard = prepareSparringFight(p, content, target);
    const weapon = createInstance(p, "reedweave_wraps", { isNew: true });
    run(p, { type: "startPush", zoneId: "greenfields" });
    p.adventure.run!.hp100 = 1;
    p.pending = { equipment: { weapon: weapon.id } };
    const before = serializeSave(p, 0);
    const trial = prepareSparringFight(p, content, target, "sparring_endurance");
    expect(serializeSave(p, 0)).toBe(before);
    expect(trial.record).toMatchObject({ seed: standard.record.seed, startHp100: null, build: { equipment: { weapon: weapon.id } } });
    expect(trial.setup.enemies[0]!.maxHp100).toBe(standard.setup.enemies[0]!.maxHp100 * 8);
    expect(prepareSparringFight(p, content, target, "sparring_onslaught").setup.enemies[0]!.hitDamage100)
      .toBeGreaterThan(standard.setup.enemies[0]!.hitDamage100 * 2);
    expect(replayFight(content, trial.record).summary).toEqual(trial.summary);
    expect(prepareSparringFight(p, content, target, "sparring_endurance").events).toEqual(trial.events);
    expect(() => prepareSparringFight(p, content, target, "test_enemy_soft")).toThrow();
  });
  it("only offers reached encounters and keeps cleared bosses available for free rematches", () => {
    const p = newProfile();
    p.adventure.zones.darkwood!.unlocked = true;
    expect(sparringTargets(p, content)).toEqual([{ zoneId: "greenfields", stageIndex: 0 }]);
    const boss = { bossId: "ashen_king", tier: 5 };
    expect(() => prepareSparringFight(p, content, boss)).toThrow();
    Object.assign(p.adventure.zones.ashen_mountains!, { unlocked: true, cleared: true });
    expect(() => prepareSparringFight(p, content, boss)).toThrow();
    p.ashenKing = { version: 1, highestClearedTier: 5, attemptCount: 9, active: null, lastResult: null };
    const before = JSON.stringify(p);
    const trial = prepareSparringFight(p, content, boss);
    expect(replayFight(content, trial.record).events).toEqual(trial.events);
    expect(JSON.stringify(p)).toBe(before);
    expect(() => prepareSparringFight(p, content, boss, "sparring_endurance")).toThrow();
  });
  it("pins a previous upper-tier attempt while applying level pressure to newly started fights", () => {
    expect(previous.hash).toBe("9997034a4bc3b55d516a3de1adff753dc6fde12ba7839970fcbca6c41de1533e");
    const p = newProfile();
    setLevel(p, 27);
    const encounter = { bossId: "ashen_king", tier: 5, attemptIndex: 3 };
    const old = createBossFightRecord(p, previous, encounter);
    expect(replayFight(content, old)).toEqual(replayFight(previous, old));
    const damage = (catalog: ContentIndex) => executeRecord(content, createBossFightRecord(p, catalog, encounter), { recordEvents: false }).setup.enemies[0].hitDamage100;
    expect(damage(content)).toBeGreaterThan(damage(previous) * 2);
    setLevel(p, 30);
    expect(damage(content)).toBe(damage(previous));
    expect(bossLevelDamageBonusBp(content.soloBossTier("ashen_king", 3).budget, 20)).toBe(5_000);
  });
});
