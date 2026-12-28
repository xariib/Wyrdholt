// node --import tsx tools/sim/path-study/gear.mjs
import { candidate as core, study as catalog } from "./catalogs.mjs";
import { classes, stages } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";

// All six pieces come from the same cache as the ordinary kit. Keep all
// progression and choices fixed, including stats, fork and Hunt utility.
console.log(catalog.hash);
console.log("| Path | Ordinary | Precision | Tempo | Tempo M25 | Tempo M25 Deep cut |");
console.log("|---|---|---|---|---|---|");
function metrics({ rift, bell }) {
  const { wins, timeout, durationMs } = bell;
  return rift.wins + " / " + wins + " / " + timeout + " / " +
    (durationMs === null ? "–" : (durationMs / 1000).toFixed(2));
}
for (const cls of classes) {
  for (let i = 0; i < 4; i++) {
    const cells = [catalog.talentTrees.get(cls).branches[i].name];
    for (const gearSet of [undefined, "precision", "tempo"]) {
      const { main } = measure({ core, catalog }, { ...stages[1], gearSet }, cls, i, {
        picks: ["main"], modes: ["rift", "bell"],
      });
      cells.push(metrics(main));
    }
    const { main, deep } = measure({ core, catalog }, { ...stages[1], rank: 25, gearSet: "tempo" }, cls, i, {
      picks: ["main", "deep"], modes: ["rift", "bell"],
    });
    cells.push(metrics(main), metrics(deep));
    console.log("| " + cells.join(" | ") + " |");
  }
}
