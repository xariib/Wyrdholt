import { expect, it } from "vitest";
import {
  canUseItem, collectionForge, collectionRegions, collectionSource, createInstance, firstZoneSignature,
  forgeCeiling, fuse, milestoneGear, ordinaryDropChance, ordinarySources, serializeSave, type ItemChance,
} from "@emberbound/game-core";
import { content, newProfile, setLevel } from "./helpers";

const chance = (value: ItemChance) => value.numerator / value.denominator;
const monk = { classId: "monk", characterLevel: 1 };
const regions = ["greenfields", "darkwood", "moonveil_marsh", "ironroot_pass", "ashen_mountains", "wisp_fen", "cinder_spire", "frostveil_peaks", "sunken_kingdom", "hollow_realm", "worldtree"];
const first: Record<string, number> = { common: 0, uncommon: 0, rare: 0, epic: 1, legendary: 4, mythic: 6 };

it("indexes all 1452 active items without confusing base sources, retired variants and promotions", () => {
  const found: Record<string, number> = {};
  const p = newProfile();
  setLevel(p, 40);
  const before = serializeSave(p, 0);
  for (const item of content.snapshot.items) {
    const cls = item.classId ?? "monk";
    const match = collectionRegions(content, item, cls, 40);
    if (item.classVariants || (item.uniqueEncounterId && !item.uniqueZoneId)) {
      expect(match).toEqual([]);
      continue;
    }
    const { kind, label, base } = collectionSource(content, item);
    expect(label.length).toBeGreaterThan(0);
    found[kind] = (found[kind] ?? 0) + 1;
    const forge = collectionForge(content, item, p);
    if (item.promotionBase) {
      expect(base.id).toBe(item.promotionBase);
      expect(forge?.anchor?.rarity).toBe(forge?.input);
      expect(forge?.anchor?.promotionBase ?? forge?.anchor?.id).toBe(item.promotionBase);
    }
    if (item.roadZoneId) {
      expect(match).toEqual([item.roadZoneId]);
      expect(forge).toBeUndefined();
    } else if (kind === "ordinary") {
      expect(match).toEqual(regions.slice(first[item.rarity]));
      expect(!!forge).toBe(item.rarity !== "common");
    } else {
      expect(!forge).toBe(!item.promotionBase);
      const source = item.signature?.source;
      const zone = item.uniqueZoneId ?? (source && content.zones.has(source) && !item.promotionBase ? source : undefined);
      expect(match).toEqual(zone ? [zone] : []);
    }
    expect(collectionRegions(content, item, cls === "mage" ? "monk" : "mage", 40)).toEqual([]);
  }
  expect(found).toEqual({ ordinary: 512, unique: 440, hunt: 120, signature: 264, vault: 8, path: 4, ancient: 104 });
  expect(serializeSave(p, 0)).toEqual(before);
});

it("counts the full class pool across slots, including the draw weight of an unavailable higher rarity", () => {
  const roll = { ...monk, tableId: "greenfields_farm", encounterLevel: 1 };
  const early = ordinaryDropChance(content, content.item("reedweave_wraps"), roll)!;
  expect(early).toMatchObject({ dropBp: 120, poolSize: 7, weight: 52, totalWeight: 100 });
  expect(chance(early)).toBeCloseTo(.012 * .52 / 7, 12);
  const late = ordinaryDropChance(content, content.item("reedweave_wraps"), { ...roll, encounterLevel: 5 })!;
  expect(late.weight).toBe(34);
  const byClass = content.snapshot.items.filter(i => canUseItem(i, "monk"));
  const sum = byClass.reduce((total, item) => {
    const row = ordinaryDropChance(content, item, roll);
    return total + (row ? chance(row) : 0);
  }, 0);
  expect(sum).toBeCloseTo(.012, 12);
  expect(ordinaryDropChance(content, content.item("wayfarer_wraps"), { ...roll, classId: "mage" })).toBeUndefined();
});

it("scales stage and boss rolls down to whole basis points while leaving elites and caches unscaled", () => {
  const p = newProfile();
  const item = content.item("reedweave_wraps");
  const zone = ordinarySources(content, item, p, 3333)[0]!;
  expect(zone.chances.filter(c => c.kind === "normal").every(c => c.dropBp === 39)).toBe(true);
  expect(zone.chances.find(c => c.kind === "elite")).toMatchObject({ dropBp: 1200, stages: [5] });
  expect(zone.chances.find(c => c.kind === "boss")).toMatchObject({ dropBp: 106, stages: [20] });
  expect(zone.chances.find(c => c.kind === "cache")).toMatchObject({ dropBp: 10_000, gateBp: 10_000 });
  expect(ordinarySources(content, item, p, 0)[0]!.chances.map(r => r.kind)).toEqual(["elite", "elite", "cache"]);
  expect(ordinarySources(content, item, p, 10_000)).toEqual(ordinarySources(content, item, p));
});

it("retires first elite bonuses individually and applies only the repeat cache gate after clearing", () => {
  const p = newProfile();
  for (const n of [5, 10, 15]) {
    const reward = milestoneGear(content, 1, n, "monk")!;
    expect(ordinarySources(content, reward, p)[0]!.milestones).toEqual([n]);
    p.adventure.zones.greenfields!.milestone = n;
    expect(ordinarySources(content, reward, p)[0]!.milestones).toEqual([]);
  }
  for (const id of regions) p.adventure.zones[id]!.cleared = true;
  const repeated = ordinarySources(content, content.item("reedweave_wraps"), p);
  expect(repeated.map(r => r.chances.find(c => c.kind === "cache")?.gateBp)).toEqual([320, 320, 320, 320, 320, 1200, undefined, undefined, undefined, undefined, undefined]);
});

it("projects class gear only at the actual find threshold and leaves cached indices untouched", () => {
  const item = content.item("precision_oath_of_embers_monk");
  expect(collectionRegions(content, item, "monk", 29)).toEqual([]);
  const list = collectionRegions(content, item, "monk", 30);
  expect(list).toEqual(regions.slice(first.legendary));
  list.pop();
  expect(collectionRegions(content, item, "monk", 31)).toEqual(regions.slice(first.legendary));
  const p = newProfile();
  expect(collectionForge(content, item, p)).toBeUndefined();
  setLevel(p, 30);
  expect(collectionForge(content, item, p)).toMatchObject({ input: "epic", gate: "ashen_mountains", unlocked: false });
});

it("keeps the exact sub-basis-point repeat chance for a named ordinary Mythic", () => {
  const p = newProfile();
  setLevel(p, 40);
  const item = content.item("tempo_stillwater_fists_mythic");
  const first = ordinarySources(content, item, p)[0]!;
  expect(first.unlocked).toBe(false);
  expect(first.chances).toHaveLength(1);
  expect(chance(first.chances[0]!)).toBeCloseTo(.01 / 24, 13);
  Object.assign(p.adventure.zones.cinder_spire!, { unlocked: true, cleared: true });
  const repeat = ordinarySources(content, item, p)[0]!;
  expect(repeat.chances[0]).toMatchObject({ kind: "cache", gateBp: 2000, weight: 1, poolSize: 24 });
  expect(chance(repeat.chances[0]!)).toBeCloseTo(.2 * .01 / 24, 13);
  expect(firstZoneSignature(p, content, "cinder_spire", "monk")?.id).not.toBe(item.id);
});

it("matches the real signature promotion recipe and keeps its output out of Adventure rolls", () => {
  const p = newProfile();
  const item = content.item("wisp_fen_rend_monk_legendary");
  const recipe = collectionForge(content, item, p)!;
  expect(recipe).toMatchObject({ input: "epic", poolSize: 0, anchor: { id: "wisp_fen_rend_monk" } });
  expect(ordinarySources(content, item, p)).toEqual([]);
  const config = content.snapshot.forgeConfig!;
  p.adventure.zones[recipe.gate!]!.cleared = true;
  expect(forgeCeiling(p, config)).toBeGreaterThanOrEqual(config.rarities.indexOf(item.rarity));
  p.gold = recipe.recipe.gold;
  const instanceIds = Array.from({ length: recipe.recipe.count }, () =>
    createInstance(p, recipe.anchor!.id, { isNew: false }).id);
  const result = fuse(p, content, config, { transactionId: 1, configVersion: config.version,
    instanceIds, rarity: recipe.input, slot: item.slot, consumeLastEffects: true });
  expect(result).toMatchObject({ ok: true, forge: { outputBaseId: item.id } });
});
