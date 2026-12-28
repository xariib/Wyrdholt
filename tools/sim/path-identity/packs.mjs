// node --import tsx tools/sim/path-identity/packs.mjs
import assert from "node:assert/strict";
import { candidate as core, study as catalog } from "./catalogs.mjs";
import { stages, trials } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";

// Repeat the late Ranger comparison with the new target-change talents.
const targets = {};
for (const zone of catalog.zones.values()) {
  if (!zone.implemented || zone.hidden) continue;
  for (const stage of zone.stages) {
    if (stage.enemies.length < 3 || stage.role === "boss") continue;
    targets[zone.id + "/" + (stage.index + 1)] = { zoneId: zone.id, stageIndex: stage.index };
  }
}
assert.equal(Object.keys(targets).length, 31);
const paths = catalog.talentTrees.get("ranger").branches;
const rows = paths.map((_, i) => measure({ core, catalog }, stages[1], "ranger", i, { picks: ["main"], targets }));
const leads = new Map(paths.map(path => [path.name, 0]));
console.log(catalog.hash);
console.log("| Stage | " + paths.map(path => path.name).join(" | ") + " |");
for (const stage of Object.keys(targets)) {
  const times = rows.map(({ main }) => {
    assert.equal(main[stage].wins, trials);
    return main[stage].durationMs;
  });
  const leaders = paths.filter((_, i) => times[i] === Math.min(...times));
  if (leaders.length === 1) leads.set(leaders[0].name, leads.get(leaders[0].name) + 1);
  console.log("| " + [stage, ...times.map(ms => (ms / 1000).toFixed(3))].join(" | ") + " |");
}
console.log("Outright fastest", Object.fromEntries(leads));
