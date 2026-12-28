// Compare identical Farm runs, changing only the disposal of ordinary loot.
// node --import tsx tools/sim/collection-history.mjs
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { builds, classes, stages } from "./path-baseline/fixtures.mjs";
import { start } from "../fixtures/veteran.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const elapsed = 2 * 3600000;
const now = start + elapsed;
const known = profile => new Set([
  ...profile.inventory.instances.map(copy => copy.baseId),
  ...Object.keys(profile.discoveries ?? {}).filter(id => profile.discoveries[id].copies > 0),
]);
const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;

// Keep this proposed ledger outside the save. Only confirmed steps are evidence.
function batchEvidence(initial, hero) {
  const p = core.cloneProfile(initial);
  const cfg = catalog.snapshot.forgeConfig;
  const selection = { tier: "rare", mode: "target" };
  const ingredient = "linen_hood_" + hero;
  const n = cfg.recipes.common.count * cfg.recipes.uncommon.count;
  p.gold = 10000;
  for (let i = 0; i < n; i++) core.createInstance(p, ingredient, { isNew: true });
  const ledger = known(p);
  const before = core.serializeSave(p, start);
  const quote = core.previewForgeBatch(p, catalog, cfg, selection);
  assert.equal(quote.steps.length, cfg.recipes.uncommon.count + 1, quote.reason);
  assert(!core.forgeBatch(p, catalog, cfg, selection, "stale").ok);
  assert.equal(core.serializeSave(p, start), before);
  const result = core.forgeBatch(p, catalog, cfg, selection, quote.key);
  assert(result.ok, result.error);
  for (const step of quote.steps) ledger.add(step.outputBaseId);
  const after = core.serializeSave(p, start);
  assert(!core.forgeBatch(p, catalog, cfg, selection, quote.key).ok);
  assert.equal(core.serializeSave(p, start), after);
  const loaded = core.parseSave(after);
  assert(loaded.ok, loaded.reason);
  const visible = known(loaded.profile);
  const hidden = [...ledger].filter(id => !visible.has(id));
  assert(hidden.includes(ingredient));
  assert(hidden.some(id => catalog.item(id).rarity === "uncommon"));
  assert(visible.has(quote.steps.at(-1).outputBaseId));
  assert.deepEqual(initial.discoveries, loaded.profile.discoveries);
  console.log(hero, "Forge", { consumed: n, steps: quote.steps.length, hidden });
}

for (const hero of classes) {
  const initial = builds({ core, catalog }, hero, 0, stages[0], { picks: ["main"] }).profiles.main;
  batchEvidence(initial, hero);
  function farm(dispose) {
    const p = core.cloneProfile(initial);
    const command = input => {
      const result = core.applyCommand(p, catalog, input, { contentTimeMs: start });
      assert(result.ok, result.error);
    };
    if (dispose) {
      for (const { id } of catalog.raritiesByOrder) command({ type: "setLootRule", rarity: id, action: "salvage" });
    }
    command({ type: "startFarm", zoneId: "darkwood" });
    const report = core.simulateOffline(p, catalog, elapsed, now);
    const save = core.parseSave(core.serializeSave(p, now));
    assert(save.ok, save.reason);
    return { profile: save.profile, report };
  }
  const keep = farm(false);
  const salvage = farm(true);
  for (const key of ["fights", "victories", "defeats", "xp", "mastery", "uniqueResults"]) {
    assert.deepEqual(keep.report[key], salvage.report[key]);
  }
  assert.deepEqual(keep.profile.discoveries, salvage.profile.discoveries);
  assert.equal(keep.profile.inventory.nextInstanceId, salvage.profile.inventory.nextInstanceId);
  assert.equal(keep.report.itemsFound, salvage.report.itemsFound + salvage.report.lootHandled.salvaged);
  const evidence = known(salvage.profile);
  const history = [...known(keep.profile)].sort();
  const missing = history.filter(id => !evidence.has(id));
  assert(missing.length > 0 && missing.every(id => !catalog.item(id).uniqueEncounterId));
  console.log(hero, { wins: keep.report.victories, copies: keep.report.itemsFound,
    salvaged: salvage.report.lootHandled.salvaged, designs: history.length,
    afterSalvage: evidence.size, lost: missing.length, listBytes: bytes(history) });
}
console.log("Full catalog IDs, bytes", bytes([...catalog.items.keys()].sort()));
