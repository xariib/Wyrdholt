// node --import tsx tools/sim/path-boss-study/study.mjs
import assert from "node:assert/strict";
import { core, catalog, identityCore, identity } from "./catalogs.mjs";
import { classes, stages, builds, masterSeed, unique } from "../path-baseline/fixtures.mjs";
import { start } from "../../fixtures/veteran.mjs";

const env = { core, catalog };
const samples = 8;
const seeds = new Map(), totals = {}, seen = new Set();
const add = (name, value = 1) => { totals[name] = (totals[name] ?? 0) + value; };
const status = (events, id) => events.find(e => e.type === "status" && e.status === id);
function verify(fight, key, seed, finisher) {
  const { record, events, summary } = fight;
  assert.equal(record.contentVersion, catalog.snapshot.contentVersion);
  const pair = key + "-" + seed;
  if (!seeds.has(pair)) seeds.set(pair, record.seed);
  assert.equal(seeds.get(pair), record.seed);
  const persisted = JSON.parse(JSON.stringify(record));
  const replay = core.replayFight(catalog, persisted);
  assert.deepEqual(replay.events, events);
  assert.deepEqual(replay.summary, summary);
  assert.deepEqual(core.executeRecord(catalog, persisted, { recordEvents: false }).summary, { ...summary, eventCount: 0 });
  assert.equal(events.at(-1).outcome, summary.outcome);
  assert.equal(events.at(-1).t, summary.durationMs);
  add("replays");
  let pending = false, releases = 0;
  for (const e of events) {
    if (!e.status?.startsWith("finisher_")) continue;
    assert.equal(e.status, finisher);
    if (e.type === "status") {
      assert(!pending);
      pending = true;
    } else {
      assert(pending && e.type === "status_end");
      pending = false;
      if (e.reason === "release") releases++;
      else {
        assert.equal(e.reason, summary.outcome);
        add("windups ended by " + e.reason);
      }
    }
  }
  assert(!pending);
  if (finisher) {
    assert.equal(summary.counters.procs[finisher] ?? 0, releases);
    if (releases) seen.add(finisher);
    add("releases", releases);
  }
}

function practice(p, zoneId, key, seed, finisher) {
  const fight = core.prepareSparringFight(p, catalog, { zoneId, stageIndex: 19 });
  verify(fight, key, seed, finisher);
  const { events, setup, record, summary } = fight;
  const boss = setup.enemies[0];
  if (zoneId === "darkwood") {
    assert.equal(record.rulesVersion, "experiment/matron-rules-b");
    assert.deepEqual(boss.cocoon, { tellMs: 2000, hatchMs: 6000, hpBp: 400, weave: true });
    assert.equal(status(events, "matron_hatch").t, 4000);
    assert(events.some(e => e.status === "matron_egg" && e.reason === "hatched" && e.t === 6000));
    assert(!events.some(e => e.t < 6000 && (e.src === "e2" || e.tgt === "e2")
      && !["matron_egg", "matron_hatch"].includes(e.status)));
    const weave = status(events, "matron_weave");
    const end = events.find(e => e.type === "status_end" && e.status === "matron_weave");
    if (weave) {
      assert(weave.t >= 6000 && weave.until === weave.t + 2000 && end.t <= weave.until);
      if (end.reason !== "woven") add(key + " interrupted");
    }
    const ward = events.find(e => e.type === "ward" && e.via === "matron_cocoon" && e.amt > 0);
    if (ward) {
      assert.equal(end.reason, "woven");
      assert.equal(ward.t, weave.until);
      assert.equal(ward.amt, Math.floor(boss.maxHp100 * 400 / 10000));
      const absorbed = events.filter(e => e.tgt === "e0" && e.abs).reduce((n, e) => n + e.abs, 0);
      const removed = events.find(e => e.type === "ward" && e.via === "matron_cocoon" && e.amt < 0);
      assert.equal(absorbed - (removed?.amt ?? 0), ward.amt);
      if (finisher && events.some(e => e.tgt === "e0" && e.via === finisher && e.abs > 0)) add("finisher absorbed");
      add(key + " woven");
    } else add(key + " " + (end?.reason ?? "no cast"));
  } else {
    assert.deepEqual(boss.drakeEruption, { thresholdBp: 5000, telegraphMs: 2000, hitBp: 2500 });
    const tell = status(events, "drake_eruption");
    const end = events.find(e => e.type === "status_end" && e.status === "drake_eruption");
    const hits = events.filter(e => e.via === "drake_eruption");
    if (tell) {
      assert.equal(tell.until, tell.t + 2000);
      assert(end.t <= tell.until);
      assert.equal(hits.length, Number(end.reason === "eruption"));
      if (hits.length) {
        assert.equal(hits[0].t, tell.until);
        assert.equal(hits[0].crit, 0);
      }
      add(key + " " + end.reason);
    } else {
      assert(!hits.length && !end);
      add(key + " no cast");
    }
  }
  return +(summary.outcome === "victory");
}

function ladder(player, seed, id) {
  const wins = [];
  for (let tier = 1; tier <= 5; tier++) {
    const contentTimeMs = start + player.clock.simulatedMs;
    const started = core.applyCommand(player, catalog, { type: "startBoss", autoPush: false, tier }, { contentTimeMs });
    assert(started.ok, started.error);
    const flight = core.prepareBossFight(catalog, player.ashenKing.active, true);
    verify(flight, "King " + tier, seed, id);
    const { record, setup, events, summary } = flight;
    assert.equal(record.rulesVersion, "experiment/king-forms");
    assert.equal(record.encounter.tier, tier);
    assert.deepEqual(setup.enemies[0].kingForms, { intervalBp: 8000, damageBp: 8000, exposedBp: 11000 });
    const haste = status(events, "king_haste"), exposed = status(events, "king_exposed");
    assert(haste && exposed && haste.t <= exposed.t);
    for (const active of [haste, exposed]) {
      assert.equal(events.filter(e => e.type === "status_end" && e.status === active.status).length, 1);
    }
    if (events.some(e => e.type === "hit" && e.via === id && e.t > exposed.t)) add("King final phase hit");
    core.advanceGame(player, catalog, summary.durationMs, { offline: false, contentTimeMs });
    assert.equal(player.ashenKing.lastResult.outcome, summary.outcome);
    assert.equal(player.ashenKing.highestClearedTier, tier);
    assert.equal(core.currentBuild(player).artifactAttackBp, core.ashenCrownAt(tier).attackBp);
    wins.push(+(summary.outcome === "victory"));
  }
  return [wins[0], wins[4]];
}

function bell(player, seed, id) {
  const { copy, attempt } = unique(env, player, "cinder_spire", seed);
  const fight = core.prepareUniqueEncounter(catalog, attempt, true);
  verify(fight, "Bell", seed, id);
  const { summary, events } = fight;
  // The earlier catalog differs only outside this encounter. Reconstruct the
  // same build and reservation independently to test accidental rule leaks.
  const prior = structuredClone(player);
  prior.contentVersion = identity.snapshot.contentVersion;
  const old = unique({ core: identityCore, catalog: identity }, prior, "cinder_spire", seed);
  const oldFight = identityCore.prepareUniqueEncounter(identity, old.attempt, true);
  assert.deepEqual(oldFight.events, events);
  assert.deepEqual(oldFight.summary, summary);
  core.advanceAdventure(copy, catalog, summary.durationMs, { offline: false, contentTimeMs: start });
  assert.equal(copy.uniqueEncounters.lastResult.outcome, summary.outcome);
  assert.equal(core.findInstance(copy, attempt.reservedInstanceId)?.baseId,
    summary.outcome === "victory" ? attempt.rewardBaseId : undefined);
  if (summary.outcome === "timeout") {
    assert.equal(summary.durationMs, 90000);
    assert(events.every(e => e.t < 90000 || (e.t === 90000 && ["status_end", "end"].includes(e.type))));
  } else assert(summary.durationMs < 90000);
  add("Bell " + summary.outcome);
  return +(summary.outcome === "victory");
}

console.log(identity.hash, catalog.hash);
console.log("| Path | Hunt | Matron 22 | Matron 40 | Drake | King I | King V | Bell |");
for (const cls of classes) {
  for (let i = 0; i < 4; i++) {
    const [early, late] = stages.map(stage => builds(env, cls, i, stage, { picks: ["main", "hunt2"] }));
    const second = ["Mirrorcraft", "Forked Bow"].includes(late.path.name);
    const pick = second ? "hunt2" : "main";
    const hunt = late.path.hunt[Number(second)];
    const id = late.path.nodes[13].mechanic.id;
    const counts = Array(6).fill(0);
    for (let seed = masterSeed; seed < masterSeed + samples; seed++) {
      const low = structuredClone(early.profiles[pick]), high = structuredClone(late.profiles[pick]);
      assert([low, high].every(p => core.currentBuild(p).talentIds.includes(hunt.id)));
      low.masterSeed = high.masterSeed = seed;
      counts[0] += practice(low, "darkwood", "Matron 22", seed);
      counts[1] += practice(high, "darkwood", "Matron 40", seed, id);
      counts[2] += practice(high, "ashen_mountains", "Drake", seed, id);
      counts[5] += bell(high, seed, id);
      const [first, last] = ladder(high, seed, id);
      counts[3] += first;
      counts[4] += last;
    }
    console.log("| " + [late.path.name, hunt.name, ...counts].join(" | ") + " |");
  }
}
assert.equal(seen.size, 16);
assert.equal(totals.replays, 16 * samples * 9);
assert(totals["Bell timeout"] > 0 && totals["windups ended by timeout"] > 0);
assert(totals["Matron 22 brood_down"] > 0 && totals["Matron 40 boss_down"] > 0);
assert(totals["Drake eruption"] > 0 && totals["King final phase hit"] > 0);

// With endgame stats Matron dies too early to absorb a finisher. Hold stat
// points on a Rare Stone Form veteran for one deterministic collision.
const { path, profiles } = builds(env, "monk", 1, { ...stages[0], level: 40 }, { picks: ["main"] });
const p = profiles.main;
p.masterSeed = 4008;
const talentIds = p.character.talents.monk.filter(x => !x.includes("_stat_"));
assert(core.applyCommand(p, catalog, { type: "setTalents", classId: "monk", talentIds }, { contentTimeMs: start }).ok);
assert.equal(practice(p, "darkwood", "Collision", p.masterSeed, path.nodes[13].mechanic.id), 1);
assert.equal(totals["finisher absorbed"], 1);
console.log(totals);
