// node --import tsx tools/sim/path-identity/revision.mjs
import assert from "node:assert/strict";
import { constants, setPriority } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { builds, stages, targets, trials } from "../path-baseline/fixtures.mjs";
import { measure } from "../path-baseline/measure.mjs";
import { candidate, study as identity, unmodified } from "./catalogs.mjs";

export { candidate, identity };
export { folder } from "./catalogs.mjs";
assert.equal(identity.hash, "200e8990db090f078776bf4071436c164fa09a4ec08fef7112a25b50ac255fca");

// Keep the first two studies immutable. Only one Hunt skill changes on each
// affected path. Positive defense and negative ward costs use the same HP scale.
const changes = {
  Stormcall: { slot: 0, name: "Static field",
    description: "Every fourth basic heals 13.5% Attack per living enemy, up to three. 4s cooldown.",
    mechanic: { kind: "nth_hit_heal", every: 4, potencyBp: 1350, perLivingEnemy: true, cooldownMs: 4000 } },
  Mirrorcraft: { slot: 1, name: "Glass lance",
    description: "Every third basic while warded adds a 4% Attack magic hit. Spend ward for extra damage, up to 18% Attack or 6% max HP, whichever is less.",
    mechanic: { kind: "nth_hit_extra_damage", every: 3, damageType: "magic", potencyBp: 400,
      requiresWard: true, spendWardBp: 1800, spendMaxHpBp: 600 } },
  "Forked Bow": { slot: 1, name: "Briar screen",
    description: "Open with 1% max HP ward. Every fourth basic with no ward left, gain 6.5% Attack as ward. Ward cap at least 4% max HP.",
    mechanic: { kind: "ward", every: 4, potencyBp: 650, startBp: 100, capBp: 400, onlyWhenEmpty: true } },
};

const affected = [];
const talentTrees = identity.snapshot.talentTrees.map(tree => ({ ...tree, branches: tree.branches.map((path, branch) => {
  const change = changes[path.name];
  if (!change) return path;
  const { slot, name, description, mechanic } = change;
  affected.push({ cls: tree.classId, branch, path: path.name, pick: slot ? "hunt2" : "main" });
  const hunt = path.hunt.map((node, i) => i !== slot ? node : {
    ...node, name, description, mechanic: { ...mechanic, id: node.mechanic.id },
  });
  return { ...path, hunt };
}) }));
assert.equal(affected.length, 3);
export const study = new candidate.ContentIndex({ ...identity.snapshot, contentVersion: "experiment/path-hunt-revision", talentTrees });

// Independent master seed for a second series, held apart from tuning.
function repeatRift(catalog, stage, { cls, branch, pick }) {
  const { profiles } = builds({ core: candidate, catalog }, cls, branch, stage, { picks: ["main", "hunt2"] });
  const p = profiles[pick];
  p.masterSeed = 8917;
  const target = targets(stage).rift;
  const seed = candidate.prepareSparringFight(p, catalog, target).record.seed;
  const task = candidate.createTraining(p, catalog, { target, trials, builds: [{ kind: "current" }] });
  for (let i = 0; i < trials; i++) task.step();
  const [side] = task.result().sides;
  assert.deepEqual(candidate.replayFight(catalog, side.fight.record).events, side.fight.events);
  return { seed, wins: side.wins };
}

function run() {
  setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
  const before = { core: candidate, catalog: identity }, after = { core: candidate, catalog: study };
  const sec = t => (t.durationMs / 1000).toFixed(2);
  const hp = t => Math.round(100 * t.hp100 / t.maxHp100);
  const print = cells => console.log("| " + cells.join(" | ") + " |");
  console.log("Identity", identity.hash, "Revision", study.hash);
  print(["Path", "Level", "Hunt", "Pack", "Elite", "Boss", "Boss HP %", "Timer", "Timer HP %",
    "Rift wins", "Rift HP %", "Bell wins/escapes/deaths"]);
  for (const item of affected) {
    const { cls, branch, path, pick } = item;
    for (const stage of stages) {
      const options = { picks: ["main", "hunt2"] };
      const a = measure(before, stage, cls, branch, options), b = measure(after, stage, cls, branch, options);
      const other = pick === "main" ? "hunt2" : "main";
      assert.deepEqual(a[other], b[other]);
      for (const [label, row] of [["Identity", a[pick]], ["Revision", b[pick]], ["Unchanged", b[other]]]) {
        for (const k of ["pack", "solo", "boss", "timed"]) assert.equal(row[k].wins, trials, path + " " + k);
        const bell = row.bell;
        print([path, stage.level, label, sec(row.pack), sec(row.solo), sec(row.boss), hp(row.boss), sec(row.timed),
          hp(row.timed), row.rift.wins, hp(row.rift),
          bell ? [bell.wins, bell.timeout, trials - bell.wins - bell.timeout].join("/") : "–"]);
      }
      const repeats = [unmodified, identity, study].map(catalog => repeatRift(catalog, stage, item));
      assert(repeats.every(x => x.seed === repeats[0].seed));
      console.log(path, stage.level, "second Rift series 0.27 / identity / revision", repeats.map(r => r.wins).join("/"));
    }
    const mature = { ...stages[1], rank: 25, gearSet: "tempo" };
    const options = { picks: ["main", "deep", "hunt2"], modes: ["rift", "bell"] };
    const totals = [before, after].map(env => {
      const row = measure(env, mature, cls, branch, options);
      return options.picks.map(p => [row[p].rift.wins, row[p].bell.wins].join("/"));
    });
    console.log(path, "Tempo 25 Rift/Bell first, Deep cut, Hunt B", totals[0].join(" "), "→", totals[1].join(" "));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
