// node --import tsx tools/sim/path-study/study.mjs
import assert from "node:assert/strict";
import { baseline } from "../path-baseline/catalogs.mjs";
import { classes, stages, trials } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";
import { candidate, study } from "./catalogs.mjs";

const experimental = { core: candidate, catalog: study };
const print = cells => console.log("| " + cells.join(" | ") + " |");
const sec = value => (value / 1000).toFixed(2);
const duration = row => row.wins === trials ? sec(row.durationMs) : "–";
const hp = row => Math.round(100 * row.hp100 / row.maxHp100);
const bell = row => [row.wins, row.timeout, trials - row.wins - row.timeout].join("/");
const delta = (a, b) => a.wins === trials && b.wins === trials ? sec(b.durationMs - a.durationMs) : "–";
function paired(a, b) {
  const changes = a.outcomes.map((x, i) => Number(b.outcomes[i] === "victory") - Number(x === "victory"));
  const gain = changes.filter(x => x > 0).length, loss = changes.filter(x => x < 0).length;
  assert.equal(b.wins - a.wins, gain - loss);
  return gain + "/" + loss;
}

console.log("Control", baseline.catalog.hash, "experiment", study.hash);
const rows = [];
for (const stage of stages) {
  if (stage.level === 40) {
    print(["Path", "Finisher", "Pack s", "Solo s", "Boss s", "Boss HP %", "Rift wins", "Rift HP %",
      "Timed s", "Timed HP %", "Bell W/T/D", "Bell gains/losses", "Boss releases"]);
  }
  for (const cls of classes) {
    for (let i = 0; i < 4; i++) {
      const old = measure(baseline, stage, cls, i);
      const next = measure(experimental, stage, cls, i);
      const { path, main: m } = next;
      assert.deepEqual(path.nodes.slice(0, 13), old.path.nodes.slice(0, 13));
      assert.deepEqual(path.hunt, old.path.hunt);
      const final = path.nodes[13];
      assert.equal(final.id, old.path.nodes[13].id);
      assert.equal(final.mechanic.kind, "path_finisher");
      if (stage.level === 22) {
        assert.deepEqual(m, old.main);
        assert.deepEqual(next.shelter, old.shelter);
        continue;
      }
      assert.deepEqual(next.hold, old.hold);
      const count = key => m[key].effects.find(e => e.id === final.mechanic.id)?.count ?? 0;
      for (const key of ["pack", "solo", "boss", "rift"]) assert(count(key) > 0, path.name + " " + key);
      for (const key of ["pack", "solo", "boss", "timed"]) assert.equal(m[key].wins, trials, path.name + " " + key);
      print([path.name, final.name, duration(m.pack), duration(m.solo), duration(m.boss), hp(m.boss),
        m.rift.wins, hp(m.rift), duration(m.timed), hp(m.timed), bell(m.bell), paired(old.main.bell, m.bell), count("boss")]);
      rows.push({ old, next });
    }
  }
  console.log("Matched controls verified at level", stage.level);
}
assert.equal(new Set(rows.map(({ next }) => next.path.nodes[13].mechanic.id)).size, 16);
for (const change of ["replace final", "spend final", "fork", "shelter"]) {
  console.log(change);
  print(["Path", "Δ pack s", "Δ solo s", "Δ boss s", "Δ boss HP pp", "Δ Rift wins", "Δ timed s",
    "Δ timed HP pp", "Δ Bell wins", "Bell gains/losses"]);
  for (const { old, next } of rows) {
    const [a, b] = change === "replace final" ? [old.main, next.main]
      : change === "spend final" ? [next.hold, next.main] : [next.main, next[change]];
    print([next.path.name, delta(a.pack, b.pack), delta(a.solo, b.solo), delta(a.boss, b.boss),
      hp(b.boss) - hp(a.boss), b.rift.wins - a.rift.wins, delta(a.timed, b.timed),
      hp(b.timed) - hp(a.timed), b.bell.wins - a.bell.wins, paired(a.bell, b.bell)]);
  }
}
