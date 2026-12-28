// node --import tsx tools/sim/power-study.mjs [ranger.duo [4001]]
// Paper previews only. No prices, live gear mutations, progression or catalog patches.
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { creditUniqueEncounterTime } from "../../packages/game-core/src/adventure/unique.ts";
import { builds, stages, unique } from "./path-baseline/fixtures.mjs";
import { start } from "../fixtures/veteran.mjs";

const catalog = new core.ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const context = { core: { ...core, creditUniqueEncounterTime }, catalog };
const powers = {
  warrior: { rift: 0, tempo: 0, id: "retaliation", from: { chanceBp: 3500, potencyBp: 10000 }, to: { chanceBp: 7000, potencyBp: 5000 } },
  mage: { rift: 0, tempo: 1, id: "arcane_ward", from: { every: 4, potencyBp: 700 }, to: { every: 2, potencyBp: 350 } },
  ranger: { rift: 1, tempo: 0, id: "split_arrow", from: { every: 2, targets: 2, potencyBp: 8000 }, to: { every: 1, targets: 1, potencyBp: 6000 } },
  monk: { rift: 0, tempo: 2, id: "restoring_rhythm", from: { cooldownMs: 8000, potencyBp: 3000 }, to: { cooldownMs: 4000, potencyBp: 1500 } },
};
const [filter, selected, extra] = process.argv.slice(2);
const seeds = selected ? [Number(selected)] : Array.from({ length: 16 }, (_, i) => 4001 + i);
assert(!extra && seeds.every(seed => Number.isSafeInteger(seed) && seed > 0 && seed <= 0xffffffff));

function encounter(p, test, seed) {
  if (test === "bell") return unique(context, p, "cinder_spire", seed).attempt.record;
  const player = { ...p, masterSeed: seed };
  if (test === "rift") return core.createBossFightRecord(player, catalog,
    { bossId: "hunt_rift_ironroot", tier: 1, attemptIndex: 1 });
  const run = { zoneId: "cinder_spire", stageIndex: test === "duo" ? 14 : 9, runIndex: 1, hp100: null };
  const fight = core.prepareFight(player, catalog, run, { contentTimeMs: start, recordEvents: false });
  assert.equal(fight.setup.enemies.length, test === "duo" ? 2 : 3);
  return fight.record;
}

// Each variant starts from the original resolved hero. The previews reference
// actual worn IDs. There is no enchant or Legendary power in the saved record.
function preview(record, original, offers) {
  const hero = structuredClone(original);
  const used = new Set();
  for (const { kind, id, cls } of offers) {
    assert(!used.has(kind));
    used.add(kind);
    const slot = kind === "enchant" ? "weapon" : "chest";
    assert.equal(record.build.equipment[slot], id);
    const instance = record.itemInstances.find(item => item.id === id);
    const piece = catalog.item(instance.baseId);
    assert(piece.slot === slot && piece.rarity === "legendary" && piece.classId === cls && hero.classId === cls);
    if (kind === "enchant") {
      // The exact fixed trade applies once to this weapon. No promotion,
      // artifact or seasonal multiplier in these fixtures.
      assert(piece.stats.attack >= 2 && !record.build.promoted && !record.build.artifactAttackBp && !record.build.seasonRelicAttackBp);
      hero.attack100 -= 200;
      hero.maxHp100 += 1500;
      continue;
    }
    assert.equal(kind, "power");
    const rule = powers[cls];
    const matches = hero.mechanics.filter((m, i) => m.id === rule.id && hero.mechanicSources[i] === "class");
    assert.equal(matches.length, 1);
    for (const [field, expected] of Object.entries(rule.from)) assert.equal(matches[0][field], expected);
    Object.assign(matches[0], rule.to);
    assert.equal(hero.mechanics.length, original.mechanics.length);
  }
  return hero;
}

const variants = ["base", "enchant", "power", "both"];
const won = s => s.outcome === "victory";
const count = (rows, fn) => rows.filter(fn).length;
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const n = sorted.length;
  return n ? (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2 : "-";
}
function paired(rows, k) {
  const gains = count(rows, row => !won(row.base) && won(row[k]));
  const losses = count(rows, row => won(row.base) && !won(row[k]));
  const wins = rows.filter(row => won(row.base) && won(row[k]));
  return [gains, losses, median(wins.map(row => row[k].durationMs - row.base.durationMs)), wins.length].join("/");
}
const common = new Map();
let probes = 0;
console.log(catalog.hash, "matched seeds", seeds[0], "through", seeds.at(-1));
console.log("name | path | wins base/enchant/power/both | gained/lost/median delta ms/n for E | P | E+P | triggers base/power | baseline deaths/timeouts | power median delta health/absorbed/healed (hundredths)");
for (const [cls, rule] of Object.entries(powers)) {
  for (const test of ["rift", "bell", "pack", "duo"]) {
    const name = cls + "." + test;
    if (filter && filter !== name) continue;
    const stage = test === "rift" ? stages[1] : { ...stages[1], gearSet: "tempo" };
    const branch = test === "rift" ? rule.rift : rule.tempo;
    const { profiles, path } = builds(context, cls, branch, stage, { picks: ["main"] });
    const p = profiles.main;
    const before = core.canonicalJson(p);
    const enchant = { cls, id: p.equipment.weapon, kind: "enchant" };
    const power = { cls, id: p.equipment.chest, kind: "power" };
    const rows = seeds.map(seed => {
      const record = encounter(p, test, seed);
      const key = test + "." + seed;
      if (!common.has(key)) common.set(key, record.seed);
      assert.equal(common.get(key), record.seed);
      assert.equal(record.startHp100, null);
      const { hero, summary: base } = core.executeRecord(catalog, record, { recordEvents: false });
      const snapshot = core.canonicalJson(hero);
      if (seed === seeds[0]) {
        assert.throws(() => preview(record, hero, [enchant, enchant]));
        assert.throws(() => preview(record, hero, [power, power]));
        assert.throws(() => preview(record, hero, [{ ...power, cls: "wrong" }]));
        assert.throws(() => preview(record, hero, [{ ...enchant, id: -1 }]));
        const replay = core.replayFight(catalog, JSON.parse(JSON.stringify(record)));
        assert.deepEqual({ ...replay.summary, eventCount: 0 }, base);
        if (filter) console.log(record.itemInstances.map(i => [i.id, i.baseId]), enchant, power, rule);
      }
      const run = (...offers) => core.executeRecord(catalog, record, {
        recordEvents: false, hero: preview(record, hero, offers),
      }).summary;
      const row = { seed, base, enchant: run(enchant), power: run(power), both: run(enchant, power) };
      assert.equal(core.canonicalJson(hero), snapshot);
      if (cls === "ranger" && (test === "bell" || test === "rift")) {
        assert.deepEqual(row.base, row.power);
        assert.deepEqual(row.enchant, row.both);
      }
      if (filter) console.log(seed, ...variants.map(k => [row[k].outcome, row[k].durationMs,
        row[k].hero.hp100, row[k].enemies[0].hp100, row[k].counters.procs[rule.id] ?? 0,
        row[k].counters.absorbed100 ?? 0, row[k].counters.healing100].join("/")));
      return row;
    });
    assert.equal(core.canonicalJson(p), before);
    const totals = variants.map(k => count(rows, row => won(row[k])));
    const triggers = ["base", "power"].map(k => rows.reduce((sum, row) => sum + (row[k].counters.procs[rule.id] ?? 0), 0));
    const losses = ["defeat", "timeout"].map(reason => count(rows, row => row.base.outcome === reason));
    assert.equal(totals[0] + losses[0] + losses[1], rows.length);
    const defense = [s => s.hero.hp100, s => s.counters.absorbed100 ?? 0, s => s.counters.healing100]
      .map(value => median(rows.map(row => value(row.power) - value(row.base))));
    console.log([name, path.name, totals.join("/"), ...variants.slice(1).map(k => paired(rows, k)),
      triggers.join("/"), losses.join("/"), defense.join("/")].join(" | "));
    if (filter) {
      for (const k of variants.slice(1)) console.log(k, "flipped outcomes",
        rows.filter(row => won(row.base) !== won(row[k])).map(row => row.seed));
    }
    probes++;
  }
}
assert.equal(probes, filter ? 1 : 16, "Unknown probe name");
