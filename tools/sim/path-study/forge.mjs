// node --import tsx tools/sim/path-study/forge.mjs
import { promotions } from "../path-baseline/forge.mjs";
import { candidate as core, study as catalog } from "./catalogs.mjs";
import { stages } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";

const { weapon, full } = promotions(core, catalog);
console.log(catalog.hash);
console.log("| Path | Legendary | Weapon | All six |");
console.log("|---|---|---|---|");
for (const [cls, i] of [["warrior", 1], ["warrior", 2], ["warrior", 3], ["monk", 1], ["monk", 2]]) {
  const cells = [catalog.talentTrees.get(cls).branches[i].name];
  for (const craft of [undefined, weapon, full]) {
    const { main, deep } = measure({ core, catalog }, { ...stages[1], rank: 25, gearSet: "tempo" }, cls, i, {
      picks: ["main", "deep"], modes: ["bell"], craft,
    });
    cells.push([main, deep].map(({ bell }) => [bell.wins, bell.timeout,
      bell.durationMs === null ? "–" : (bell.durationMs / 1000).toFixed(2)].join("/")).join(" → "));
  }
  console.log("| " + cells.join(" | ") + " |");
}
