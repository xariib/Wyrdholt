// node --import tsx tools/sim/path-identity/study.mjs
import assert from "node:assert/strict";
import { baseline } from "../path-baseline/catalogs.mjs";
import { classes, stages, trials } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";
import { candidate as core, study as first } from "../path-study/catalogs.mjs";
import { candidate, study } from "./catalogs.mjs";

const proposed = { core: candidate, catalog: study };
const finishers = { core, catalog: first };
const print = cells => console.log("| " + cells.join(" | ") + " |");
const sec = ms => (ms / 1000).toFixed(2);
const duration = m => m.wins === trials ? sec(m.durationMs) : m.wins + " wins";
const hp = m => Math.round(100 * m.hp100 / m.maxHp100);
const bell = m => m ? [m.wins, m.timeout, trials - m.wins - m.timeout].join("/") : "–";
const delta = (a, b) => a.wins === trials && b.wins === trials
  ? sec(b.durationMs - a.durationMs) : a.wins + "→" + b.wins + " wins";
const standard = ["pack", "solo", "boss", "timed"];
function wins(m) {
  return standard.reduce((sum, key) => sum + m[key].wins, 0);
}
function compare(label, a, b) {
  const gained = a.bell?.outcomes.filter((x, i) => x !== "victory" && b.bell.outcomes[i] === "victory").length;
  const lost = a.bell?.outcomes.filter((x, i) => x === "victory" && b.bell.outcomes[i] !== "victory").length;
  if (a.bell) assert.equal(gained - lost, b.bell.wins - a.bell.wins);
  print([label, ...standard.map(k => delta(a[k], b[k])), hp(b.boss) - hp(a.boss),
    hp(b.timed) - hp(a.timed), b.rift.wins - a.rift.wins, a.bell ? gained + "/" + lost : "–", wins(b)]);
}

console.log("Pinned 0.27 control", baseline.catalog.hash, "finishers", first.hash, "identity", study.hash);
for (const stage of stages) {
  const late = stage.level === 40;
  const picks = late ? ["main", "early", "hunt2", "hold"] : ["main", "early", "hunt2"];
  const rows = [];
  console.log("Level", stage.level, "Mastery", stage.rank);
  print(["Path", "Pack s", "Solo s", "Boss s", "Boss HP %", "Timer s", "Timer HP %", "Rift wins", "Rift HP %",
    "Bell W/T/D", "Rift with 4B", "Rift with Hunt 2", "Bell with 4B", "Bell with Hunt 2"]);
  for (const cls of classes) {
    for (let i = 0; i < 4; i++) {
      const old = measure(baseline, stage, cls, i, { picks: ["main"] });
      // The first variant changes only node 14. Its earlier results were
      // already matched against the old engine in path-study/study.mjs.
      const prior = late ? measure(finishers, stage, cls, i, { picks: ["main"] }) : old;
      const next = measure(proposed, stage, cls, i, { picks });
      const { path, main, early, hunt2 } = next;
      const ids = branch => [...branch.nodes.flatMap(n => [n.id, n.alternative?.id]), ...branch.hunt.map(n => n.id)];
      assert.deepEqual(ids(old.path), ids(path));
      print([path.name, duration(main.pack), duration(main.solo), duration(main.boss), hp(main.boss),
        duration(main.timed), hp(main.timed), main.rift.wins, hp(main.rift), bell(main.bell),
        early.rift.wins, hunt2.rift.wins, bell(early.bell), bell(hunt2.bell)]);
      rows.push({ old: old.main, prior: prior.main, ...next });
    }
  }
  for (const choice of late ? ["old", "prior", "early", "hunt2", "hold"] : ["old", "early", "hunt2"]) {
    console.log(choice, choice === "early" || choice === "hunt2" ? "switch from main" : "switch to main");
    print(["Path", "Δ pack s", "Δ solo s", "Δ boss s", "Δ timer s", "Δ boss HP pp", "Δ timer HP pp",
      "Δ Rift wins", "Bell gains/losses", "Ordinary wins /400"]);
    for (const row of rows) {
      if (choice === "early" || choice === "hunt2") compare(row.path.name, row.main, row[choice]);
      else compare(row.path.name, row[choice], row.main);
    }
  }
}
