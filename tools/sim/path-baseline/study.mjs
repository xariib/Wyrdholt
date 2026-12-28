// node --import tsx tools/sim/path-baseline/study.mjs
import { baseline, catalog } from "./catalogs.mjs";
import { classes, stages, trials } from "./fixtures.mjs";
import { gearLists, measure } from "./measure.mjs";

const print = cells => console.log("| " + cells.join(" | ") + " |");
const f = (value, divisor) => value === null ? "–" : (value / divisor).toFixed(2);
const sec = value => f(value, 1000);
const duration = row => row.wins === trials ? sec(row.durationMs) : "–";
const hp = row => Math.round(100 * row.hp100 / row.maxHp100);
const signature = path => path.nodes[13].techniqueBonus?.mechanicId ?? path.nodes[13].mechanic.id;
function delta(old, next) {
  return old.wins === trials && next.wins === trials ? sec(next.durationMs - old.durationMs) : "–";
}

console.log(catalog.snapshot.contentVersion, "Training and unique trials per choice", trials);
for (const stage of stages) {
  const rows = classes.flatMap(cls => Array.from({ length: 4 }, (_, i) => measure(baseline, stage, cls, i)));
  console.log("Level", stage.level, "Mastery", stage.rank, stage.rarity, stage.zoneId);
  print(["Class", "Path", "Pack s", "Solo s", "Boss wins", "Boss s", "Boss HP %", "Rift wins", "Rift HP %",
    "Timed wins", "Timed s", "Timed HP %", "Bell wins/timeouts/deaths", "Bell s"]);
  for (const { path, cls, main: m } of rows) {
    print([cls, path.name, duration(m.pack), duration(m.solo), m.boss.wins, duration(m.boss), hp(m.boss), m.rift.wins,
      hp(m.rift), m.timed.wins, sec(m.timed.durationMs), hp(m.timed),
      m.bell ? [m.bell.wins, m.bell.timeout, trials - m.bell.wins - m.bell.timeout].join("/") : "–",
      m.bell ? sec(m.bell.durationMs) : "–"]);
  }
  for (const pick of stage.level === 40 ? ["hold", "fork", "shelter"] : ["shelter"]) {
    console.log(pick === "hold" ? "Spending the final point" : "Switching to " + pick);
    print(["Path", "Choice", "Δ pack s", "Δ solo s", "Δ boss s", "Δ boss HP pp", "Δ Rift wins", "Δ timed wins",
      "Δ timed s", "Δ Bell wins"]);
    for (const row of rows) {
      const { path } = row;
      const [old, next] = pick === "hold" ? [row.hold, row.main] : [row.main, row[pick]];
      const label = pick === "hold" ? path.nodes[13].name : pick === "fork" ? path.nodes[7].alternative.name : "Shelter";
      print([path.name, label, delta(old.pack, next.pack), delta(old.solo, next.solo), delta(old.boss, next.boss),
        hp(next.boss) - hp(old.boss), next.rift.wins - old.rift.wins, next.timed.wins - old.timed.wins,
        delta(old.timed, next.timed), next.bell ? next.bell.wins - old.bell.wins : "–"]);
    }
  }
  if (stage.level === 40) {
    print(["Path", "Final talent affected effect", "Pack triggers", "Solo triggers", "Boss triggers", "Rift triggers"]);
    for (const { path, main } of rows) {
      const id = signature(path);
      print([path.name, id, ...["pack", "solo", "boss", "rift"].map(k => main[k].effects.find(e => e.id === id)?.count ?? 0)]);
    }
  }
}
for (const [key, gear] of gearLists) console.log(key, gear.join(", "));
