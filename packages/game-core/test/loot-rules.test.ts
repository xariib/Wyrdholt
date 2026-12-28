import { expect, it } from "vitest";
import { cloneProfile, createInstance, parseSave, previewLootCleanup, serializeSave, simulateOffline } from "../src";
import { handleLootDrop } from "../src/items/lootRules";
import { content, newProfile, run } from "./helpers";

it("keeps the previous fight catalog and reduces only repeatable equipment odds", () => {
  const prior = content.forFightVersion("emberbound-content/0.23.0-sudden-encounters");
  expect(prior.hash).toBe("e4a735fb220ae863ca98f01bb0f6711dd690d36750d5ed844ee4fbd448902c57");
  for (const { id } of prior.lootTables.values()) {
    const table = content.lootTable(id);
    expect(table.dropChanceBp).toBe(prior.lootTable(table.id).dropChanceBp * (table.id.endsWith("_cache") ? 1 : 0.8));
  }
});

it("starts on future loot, respects Keep, and preserves a full bag until a current cleanup is confirmed", () => {
  const p = newProfile();
  for (let i = 0; i < 1200; i++) createInstance(p, "wayfarer_wraps", { isNew: true });
  p.equipment.weapon = 1;
  p.pending = { equipment: { weapon: 2 } };
  p.savedLoadouts = { monk: { weapon: 3 } };
  run(p, { type: "setItemLock", instanceId: 4, locked: true });
  createInstance(p, "apprentice_staff", { isNew: true });
  createInstance(p, "wayfarer_wraps", { isNew: true, provenance: { source: "milestone" } });
  run(p, { type: "setLootRule", rarity: "common", action: "salvage" });
  const drop = createInstance(p, "wayfarer_wraps", { isNew: true, provenance: { source: "stage" } });
  expect(handleLootDrop(p, content, drop.id, "monk")).toMatchObject({ salvaged: 1, scrap: 1 });
  const quote = previewLootCleanup(p, content);
  expect(quote).toMatchObject({ salvaged: 1196, earned: 5980, scrap: 1196 });
  expect(p.inventory.instances.length).toBe(1202);
  run(p, { type: "setItemLock", instanceId: 5, locked: true });
  const before = cloneProfile(p);
  expect(run(p, { type: "applyLootCleanup", key: quote.key }).ok).toBe(false);
  expect(p).toEqual(before);
  expect(run(p, { type: "applyLootCleanup", key: previewLootCleanup(p, content).key }).ok).toBe(true);
  expect(p.inventory.instances.map(i => i.id)).toEqual([1, 2, 3, 4, 5, 1201, 1202]);
  expect(parseSave(serializeSave(p, 0)).ok).toBe(true);
  run(p, { type: "setLootRule", rarity: "common", action: "keep" });
  expect(p.lootRules).toBeUndefined();
});

it("auto-merges new eligible drops at the unlocked recipe cost and keeps the crafted output", () => {
  const p = newProfile();
  const make = () => createInstance(p, "wayfarer_wraps", { isNew: true, provenance: { source: "stage" } }).id;
  make();
  run(p, { type: "setLootRule", rarity: "common", action: "merge" });
  run(p, { type: "setLootRule", rarity: "uncommon", action: "salvage" });
  p.gold = 100;
  for (let i = 0; i < 5; i++) handleLootDrop(p, content, make(), "monk");
  expect(p.inventory.instances).toHaveLength(6);
  p.adventure.zones.greenfields!.cleared = true;
  p.gold = 99;
  handleLootDrop(p, content, make(), "monk");
  expect(p.forge).toBeUndefined();
  p.gold = 100;
  expect(handleLootDrop(p, content, make(), "monk")).toMatchObject({ merges: 1 });
  expect(p.gold).toBe(0);
  expect(p.inventory.instances.map(i => i.id)).toEqual([1, 7, 8, 9]);
  expect(previewLootCleanup(p, content).salvaged).toBe(0);
  expect(parseSave(serializeSave(p, 0)).ok).toBe(true);
});

it("applies the same rules during repeated offline catch-up after reload", () => {
  const p = newProfile(76);
  run(p, { type: "startFarm", zoneId: "greenfields" });
  for (const rarity of ["common", "uncommon", "rare"]) run(p, { type: "setLootRule", rarity, action: "salvage" });
  const reloaded = parseSave(serializeSave(p, 0));
  if (!reloaded.ok) throw Error(reloaded.reason);
  const summary = simulateOffline(p, content, 4 * 3_600_000, 0);
  expect(summary.lootHandled?.salvaged).toBeGreaterThan(0);
  expect(simulateOffline(reloaded.profile, content, 4 * 3_600_000, 0)).toEqual(summary);
  expect(reloaded.profile).toEqual(p);
});
