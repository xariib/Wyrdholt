// node --import tsx tools/sim/path-study/packs.mjs
import assert from "node:assert/strict";
import { candidate as core, study as catalog } from "./catalogs.mjs";
import { stages, trials } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";

// Check every three-or-more enemy, non-boss pack within reach of the late
// Ranger. Faster target turnover could favor Trailblazer over Deadeye.
const targets = {};
for (const zone of catalog.zones.values()) {
  if (!zone.implemented || zone.hidden) continue;
  for (const stage of zone.stages) {
    if (stage.enemies.length < 3 || stage.role === "boss") continue;
    targets[zone.id + "/" + (stage.index + 1)] = { zoneId: zone.id, stageIndex: stage.index };
  }
}
assert(Object.keys(targets).length);
const paths = catalog.talentTrees.get("ranger").branches;
const rows = paths.map((_, i) => measure({ core, catalog }, stages[1], "ranger", i, { picks: ["main"], targets }));
console.log(catalog.hash);
console.log("| Stage | " + paths.map(path => path.name).join(" | ") + " |");
for (const stage of Object.keys(targets)) {
  const cells = rows.map(({ main }) => {
    const m = main[stage];
    assert.equal(m.wins, trials);
    return (m.durationMs / 1000).toFixed(3);
  });
  console.log("| " + [stage, ...cells].join(" | ") + " |");
}
