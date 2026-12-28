// node --import tsx tools/sim/path-identity/solo.mjs
import { candidate as core, study as catalog } from "./catalogs.mjs";
import { classes, stages, trials } from "../path-baseline/fixtures.mjs";
import { promotions } from "../path-baseline/forge.mjs";
import { measure } from "../path-baseline/measure.mjs";

const { full } = promotions(core, catalog);
const env = { core, catalog };
const kit = { ...stages[1], gearSet: "tempo" };
const mature = { ...kit, rank: 25 };
const modes = ["rift", "bell"];
const wins = m => [m.rift.wins, m.bell.wins].join("/");
console.log(catalog.hash);
console.log("| Path | M20 | M25 | M25 Deep cut | M25 Hunt 2 | M25 forged | M25 forged Deep cut |");
console.log("|---|---|---|---|---|---|---|");
for (const cls of classes) {
  for (let i = 0; i < 4; i++) {
    const first = measure(env, kit, cls, i, { picks: ["main"], modes });
    const { main, deep, hunt2 } = measure(env, mature, cls, i, { picks: ["main", "deep", "hunt2"], modes });
    const cells = [first.path.name, wins(first.main), wins(main), wins(deep), wins(hunt2)];
    if ([main, deep, hunt2].some(m => m.bell.wins === trials && m.rift.wins === trials)) cells.push("–", "–");
    else {
      const forged = measure(env, mature, cls, i, { picks: ["main", "deep"], modes, craft: full });
      cells.push(wins(forged.main), wins(forged.deep));
    }
    console.log("| " + cells.join(" | ") + " |");
  }
}
