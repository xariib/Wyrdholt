// node --import tsx tools/sim/socket-study.mjs [warrior.rift.plain [4001]]
// Isolated sensitivity test. Project one change on a copied HeroStats input.
// No catalog edits, profile rune fields, simulated purchases or altered saves.
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { creditUniqueEncounterTime } from "../../packages/game-core/src/adventure/unique.ts";
import { builds, stages, unique } from "./path-baseline/fixtures.mjs";
import { start } from "../fixtures/veteran.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const context = { core: { ...core, creditUniqueEncounterTime }, catalog };
// Branches selected on three exploratory seeds, excluded from the reported window.
const classes = [
  { cls: "warrior", rift: 0, bell: 0, weapon: "reed" },
  { cls: "mage", rift: 0, bell: 1, weapon: "deep" },
  { cls: "ranger", rift: 1, bell: 0, weapon: "wisp" },
  { cls: "monk", rift: 0, bell: 2, weapon: "lantern" },
];
const kits = { rift: ["plain", "lone"], bell: ["full", "mix", "five", "unique"] };
const [filter, seedArg, extra] = process.argv.slice(2);
const seeds = seedArg ? [Number(seedArg)] : Array.from({ length: 48 }, (_, i) => 4001 + i);
assert(!extra && seeds.every(s => Number.isSafeInteger(s) && s > 0 && s <= 0xffffffff));

function fixture(choice, target, kit) {
  const { cls } = choice;
  const { path, profiles, gear } = builds(context, cls, choice[target], stages[1], { picks: ["main"] });
  const p = profiles.main;
  const ids = [];
  for (const id of gear) {
    const slot = catalog.item(id).slot;
    let piece = catalog.item(id);
    if (slot === "weapon" && (kit === "lone" || kit === "unique")) {
      piece = catalog.item("unique_wisp_fen_" + cls + "_" + choice.weapon);
      assert.equal(piece.uniqueZoneId, "wisp_fen");
      assert(p.adventure.zones.wisp_fen.cleared);
    } else if (kit === "mix" && ["weapon", "gloves"].includes(slot)) {
      piece = catalog.item("precision_" + id);
    } else if (target === "bell" && !(kit === "five" && slot === "weapon")) {
      piece = catalog.item("tempo_" + id);
    }
    assert(piece.slot === slot && piece.classId === cls && piece.rarity === "legendary" && piece.minEncounterLevel <= 40);
    if (piece.id !== id) {
      const instance = core.createInstance(p, piece.id, { isNew: false });
      const result = core.applyCommand(p, catalog, { type: "equip", slot, instanceId: instance.id }, { contentTimeMs: start });
      assert(result.ok && !result.queued, result.error);
    }
    assert.equal(core.findInstance(p, p.equipment[slot]).baseId, piece.id);
    ids.push(piece.id);
  }
  const tempo = ids.filter(id => catalog.item(id).gearSetId === "tempo").length;
  assert.equal(tempo, { plain: 0, lone: 0, full: 6, mix: 4, five: 5, unique: 5 }[kit]);
  return { p, path: path.name, ids };
}

function recordFor(p, target, seed) {
  if (target === "bell") return unique(context, p, "cinder_spire", seed).attempt.record;
  return core.createBossFightRecord({ ...p, masterSeed: seed }, catalog, {
    bossId: "hunt_rift_ironroot", tier: 1, attemptIndex: 1,
  });
}

// Model exactly one socket on the equipped chest, applied once to resolved
// totals before the fight. Every projection starts from the original hero.
function project(record, original, sockets) {
  assert.equal(sockets.length, 1);
  const [{ id, rune }] = sockets;
  const worn = record.itemInstances.find(item => item.id === id);
  assert(worn && id === record.build.equipment.chest && catalog.item(worn.baseId).slot === "chest");
  assert(rune === "attack" || rune === "hp");
  const hero = structuredClone(original);
  const stat = rune === "attack" ? "attack100" : "maxHp100";
  hero[stat] = core.mulDivRound(original[stat], rune === "attack" ? 10200 : 10300, 10000);
  return hero;
}

const won = s => s.outcome === "victory";
const count = (rows, fn) => rows.filter(fn).length;
const wins = (rows, key) => count(rows, row => won(row[key]));
function paired(rows, key) {
  const gained = count(rows, row => !won(row.base) && won(row[key]));
  const lost = count(rows, row => won(row.base) && !won(row[key]));
  const deltas = rows.filter(row => won(row.base) && won(row[key]))
    .map(row => row[key].durationMs - row.base.durationMs).sort((a, b) => a - b);
  const n = deltas.length;
  const median = n ? (deltas[(n - 1) >> 1] + deltas[n >> 1]) / 2 : "-";
  return [gained, lost, median, n].join("/");
}
const detail = s => [s.outcome, s.durationMs, s.hero.hp100, s.enemies[0].hp100].join("/");
const keys = ["base", "attack", "hp"];

// Two examples where a larger stat can move the fight onto a losing path.
// Check the logged event that changes, as well as the unlogged outcomes.
function checkReversal(name, row, record, hero) {
  const monk = name === "monk.bell.full" && row.seed === 4019;
  const warrior = name === "warrior.rift.plain" && row.seed === 4020;
  if (!monk && !warrior) return;
  const rune = monk ? "hp" : "attack";
  const variant = project(record, hero, [{ id: record.build.equipment.chest, rune }]);
  const [base, changed] = [hero, variant].map((input, i) => {
    const fight = core.executeRecord(catalog, record, { recordEvents: true, hero: input });
    assert.deepEqual({ ...fight.summary, eventCount: 0 }, i ? row[rune] : row.base);
    return fight.events;
  });
  assert(won(row.base) && !won(row[rune]));
  if (monk) {
    const taken = events => events.find(e => e.t === 15899 && e.type === "hit" && e.tgt === "hero").eff;
    const counter = events => events.some(e => e.t === 15899 && e.via === "talent_monk_path2_10");
    assert.deepEqual([taken(base), taken(changed), counter(base), counter(changed)], [1, 0, true, false]);
    assert.equal(row.hp.outcome, "timeout");
  } else {
    const finish = events => events.some(e => e.t === 48046 && e.via === "relentless_finish");
    const heals = s => s.counters.procs.talent_warrior_path0_hunt1;
    assert.deepEqual([finish(base), finish(changed), heals(row.base), heals(row.attack)], [false, true, 14, 11]);
    assert.equal(row.attack.outcome, "defeat");
  }
}

const commonSeeds = new Map();
let cases = 0;
console.log(catalog.hash, "master seed", seeds[0], "through", seeds.at(-1));
console.log("probe | path | wins base/attack/hp | baseline defeats/timeouts | attack gained/lost/deltaMs/n | hp gained/lost/deltaMs/n | only attack/only hp");
for (const choice of classes) {
  for (const [target, names] of Object.entries(kits)) {
    for (const kit of names) {
      const name = [choice.cls, target, kit].join(".");
      if (filter && filter !== name) continue;
      const { p, path, ids } = fixture(choice, target, kit);
      const before = core.canonicalJson(p);
      const rows = seeds.map(seed => {
        const record = recordFor(p, target, seed);
        assert.equal(record.startHp100, null);
        const pair = target + "." + seed;
        if (!commonSeeds.has(pair)) commonSeeds.set(pair, record.seed);
        assert.equal(commonSeeds.get(pair), record.seed);
        const { summary: base, hero } = core.executeRecord(catalog, record, { recordEvents: false });
        const socket = rune => ({ id: record.build.equipment.chest, rune });
        const simulate = rune => {
          const projected = project(record, hero, [socket(rune)]);
          return core.executeRecord(catalog, record, { recordEvents: false, hero: projected }).summary;
        };
        if (seed === seeds[0]) {
          assert.throws(() => project(record, hero, [socket("attack"), socket("hp")]));
          assert.throws(() => project(record, hero, [{ id: -1, rune: "attack" }]));
          // A real replay applies only to the baseline. Compare the complete
          // summary except for event counting, disabled in the measured runs.
          const replay = core.replayFight(catalog, JSON.parse(JSON.stringify(record)));
          assert.deepEqual({ ...replay.summary, eventCount: 0 }, base);
          if (filter) console.log(ids.join(", "), hero.attack100, hero.maxHp100, "socket ID", socket("hp").id);
        }
        const row = { seed, base, attack: simulate("attack"), hp: simulate("hp") };
        checkReversal(name, row, record, hero);
        if (filter) console.log(seed, ...keys.map(k => detail(row[k])));
        return row;
      });
      assert.equal(core.canonicalJson(p), before);
      const losses = ["defeat", "timeout"].map(reason => count(rows, row => row.base.outcome === reason));
      assert.equal(wins(rows, "base") + losses[0] + losses[1], seeds.length);
      const split = ["attack", "hp"].map(k => rows.filter(row => won(row[k]) &&
        !won(row[k === "attack" ? "hp" : "attack"])));
      console.log([name, path, keys.map(k => wins(rows, k)).join("/"), losses.join("/"),
        paired(rows, "attack"), paired(rows, "hp"), split.map(group => group.length).join("/"),
        "first split seeds " + split.map(group => group[0]?.seed ?? "-").join("/")].join(" | "));
      cases++;
    }
  }
}
assert.equal(cases, filter ? 1 : 24, "Unknown probe name");
