// node --import tsx tools/sim/path-baseline/tests.mjs
import assert from "node:assert/strict";
import { baseline, catalog, core } from "./catalogs.mjs";
import { builds, classes, stages, targets, unique, masterSeed } from "./fixtures.mjs";

// Prove availability using the cache table, encounter level and player
// restrictions. Search for possible rolls, without estimating farming time.
function checkDrops(stage, profile, gear) {
  const zone = catalog.zone(stage.level === 22 ? "darkwood" : "ashen_mountains");
  const boss = zone.stages.at(-1);
  assert(profile.adventure.zones[zone.id].cleared && boss.role === "boss");
  const copy = structuredClone(profile), missing = new Set(gear);
  assert.equal(missing.size, 6);
  for (let seed = 1; seed <= 50000 && missing.size; seed++) {
    const item = core.rollLoot(copy, catalog, zone.cacheLootTableId, boss.level, seed,
      { source: "cache", zoneId: zone.id, stageIndex: boss.index, runIndex: seed });
    if (item) missing.delete(item.baseId);
  }
  assert.deepEqual([...missing], []);
}

for (const stage of [...stages, ...["precision", "tempo"].map(gearSet => ({ ...stages[1], gearSet }))]) {
  for (const cls of classes) {
    for (let i = 0; i < 4; i++) {
      const { profiles, gear } = builds(baseline, cls, i, stage);
      if (!i) checkDrops(stage, profiles.main, gear);
      for (const p of Object.values(profiles)) {
        const save = core.parseSave(core.serializeSave(p, p.createdAtWallMs));
        assert(save.ok, save.error);
        assert.deepEqual(core.currentBuild(p), core.currentBuild(save.profile));
      }
      const { copy, attempt } = unique(baseline, profiles.main, targets(stage).timed.uniqueZone, masterSeed);
      assert(core.uniqueEncounterContentValid(copy, catalog));
      const prepared = core.prepareUniqueEncounter(catalog, attempt, true);
      assert.deepEqual(core.replayFight(catalog, prepared.record).events, prepared.events);
    }
  }
}
console.log("16 paths × 4 kits, cache eligibility, save round-trips and timed replay checks passed.");
