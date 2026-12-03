import { describe, expect, it } from "vitest";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { CONTENT, FORGE_V1 } from "@emberbound/game-content";
import { ArraySink, ContentIndex, buildEncounter, combineRuleEffects, createInstance, currentBuild, equippedInstances,
  fuse, parseSave, resolveHeroStats, rollLoot, serializeSave, simulateFight, type FightInput } from "@emberbound/game-core";
import { content, newProfile, run, setLevel } from "./helpers";

const archive = CONTENT.previousEquipmentCatalog!;
const additions = CONTENT.previousSharedUniqueCatalog!.items.slice(archive.itemCount);
const classes = ["monk", "warrior", "mage", "ranger"];
const rules = combineRuleEffects(content, []);

function dressed(classId: string) {
  const profile = newProfile(93, classId, classId === "mage" ? "monk" : "mage");
  setLevel(profile, 15);
  for (const piece of additions.filter(i => i.classId === classId)) {
    const copy = createInstance(profile, piece.id, { isNew: true });
    expect(run(profile, { type: "equip", slot: piece.slot, instanceId: copy.id }).ok).toBe(true);
  }
  return profile;
}

describe("class wardrobes", () => {
  it.each([
    ["0.17.0-unique-encounters", "208fac3f527ca91ad87569b129ba9c44220b2046ff09c5d51c58fbbc04c43da5"],
    ["0.18.0-encounter-preparation", "84077ad8a921d9b5069b9b13c98d32bc45498c060a47e670f4e0a58d978a7cf9"],
    ["0.19.0-offline-encounters", "96221ec6363ef936c834b60ec2ca68a5d6c3020f21ddcd01e760d30178c60678"],
    ["0.19.0-class-wardrobes", "62e6c424bdebe1fbc450b25af3911f5a685f6c7f3ec07760c94306eff6a0858d"],
    ["0.20.0-zone-encounter-rarity", "aa7089b94562dcda43ee85daeb15f2b84fb80afc691eeaa8621675a2cdecac03"],
  ])("reconstructs the original fight catalog for %s", (version, hash) => {
    expect(content.forFightVersion("emberbound-content/" + version).hash).toBe(hash);
  });

  it.each(classes)("awards and equips a new %s item in every slot through normal loot and Forge", classId => {
    const pieces = additions.filter(i => i.classId === classId);
    expect(pieces.map(i => i.slot).sort()).toEqual([...SLOT_ORDER].sort());
    const profile = dressed(classId);
    const parsed = parseSave(serializeSave(profile, 0));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.profile.equipment).toEqual(profile.equipment);
    expect(parsed.profile.inventory).toEqual(profile.inventory);
    const seen = new Set<string>();
    const tables = ["rare", "epic"].map(rarity => ({ id: "wardrobe_" + rarity, dropChanceBp: 10000, maxRarity: rarity, weights: { [rarity]: 1 } }));
    const catalog = new ContentIndex({ ...CONTENT, lootTables: [...CONTENT.lootTables, ...tables] });
    for (const table of tables) for (let seed = 0; seed < 512; seed++) {
      const drop = rollLoot(profile, catalog, table.id, 12, seed, { source: "test" });
      if (drop) seen.add(drop.baseId);
    }
    for (const piece of pieces) {
      expect(seen.has(piece.id), piece.id).toBe(true);
      const rarity = piece.rarity === "epic" ? "rare" : "uncommon";
      const material = CONTENT.items.find(i => i.classId === classId && i.slot === piece.slot && i.rarity === rarity)!;
      const crafter = newProfile(93, classId, classId === "mage" ? "monk" : "mage");
      setLevel(crafter, 15);
      crafter.gold = 1000000;
      crafter.forge = { version: 1, nextTransactionId: 1, devUnlocked: true };
      // Leave one copy of the input effect in inventory for the Forge keeper rule.
      createInstance(crafter, material.id, { isNew: false });
      let made = false;
      for (let seed = 0; seed < 96 && !made; seed++) {
        const ids = Array.from({ length: FORGE_V1.recipes[rarity]!.count }, () => createInstance(crafter, material.id, { isNew: false }).id);
        const result = fuse(crafter, content, FORGE_V1, { configVersion: FORGE_V1.version, transactionId: crafter.forge.nextTransactionId,
          slot: piece.slot, rarity, mode: "normal", instanceIds: ids }, true, seed);
        if (!result.ok) throw new Error(result.error);
        made = result.forge.outputBaseId === piece.id;
      }
      expect(made, piece.id).toBe(true);
    }
  });

  it.each(classes)("triggers every new %s effect under its combat conditions", classId => {
    const profile = dressed(classId), build = currentBuild(profile);
    const hero = resolveHeroStats(content, build, equippedInstances(profile, build));
    const seen = new Set<string>();
    // Exercise healthy and wounded starts, broken and sustained wards, then a target switch.
    for (const wounded of [false, true]) {
      const enemies = buildEncounter(content, "greenfields", 19, rules).enemies.map((enemy, i) => ({
        ...enemy, maxHp100: hero.attack100 * (i === 0 ? 8 : 500), attackRateMilli: 1200, hitDamage100: wounded ? hero.attack100 : 100,
      }));
      const input: FightInput = { seed: 11, hero: { ...hero, critBp: 10000, attackRateMilli: 2200 }, enemies, effects: rules,
        startHp100: wounded ? Math.floor(hero.maxHp100 * .4) : null, config: { ...CONTENT.config, maxFightMs: 30000 } };
      const sink = new ArraySink(), result = simulateFight(input, sink);
      expect(simulateFight(input, new ArraySink())).toEqual(result);
      for (const [id, count] of Object.entries(result.counters.procs)) if (count) seen.add(id);
    }
    for (const piece of additions.filter(i => i.classId === classId)) expect(seen.has(piece.effect!.mechanics[0]!.id), piece.name).toBe(true);
  });

  it("stops ward-gated strikes as soon as the wearer's ward is depleted", () => {
    const profile = dressed("mage"), build = currentBuild(profile);
    const hero = resolveHeroStats(content, build, equippedInstances(profile, build));
    const enemy = buildEncounter(content, "ashen_mountains", 4, rules).enemies[0]!;
    const bolts = (startBp: number) => {
      const input: FightInput = { seed: 5, hero: { ...hero, attackRateMilli: 2500, mechanics: [
        content.item("glassfire_staff").effect!.mechanics[0]!,
        { kind: "ward", id: "test", startBp, every: 1, potencyBp: 0, capBp: 1000 },
      ], mechanicSources: ["item", "item"] }, enemies: [{ ...enemy, maxHp100: 10000000, hitDamage100: hero.maxHp100 / 2,
        attackRateMilli: 300 }], effects: rules, startHp100: null, config: { ...CONTENT.config, maxFightMs: 6000, enemyStaggerMs: 2000 } };
      const sink = new ArraySink();
      simulateFight(input, sink);
      return sink.events;
    };
    expect(bolts(0).some(e => e.via === "gear_glassfire_staff")).toBe(false);
    const events = bolts(1000), drained = events.find(e => e.type === "hit" && e.tgt === "hero" && e.ward === 0 && Number(e.abs) > 0)!;
    expect(drained).toBeDefined();
    const hits = events.filter(e => e.via === "gear_glassfire_staff");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every(hit => hit.t < drained.t)).toBe(true);
  });
});
