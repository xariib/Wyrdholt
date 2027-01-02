// Local, disposable balance study. No server, player data, output files or wall clock.
// node --import tsx tools/sim/ascension-study.mjs [--economy-only | --combat-only | --participation]
import assert from "node:assert/strict";
import {
  TEMPERED_COSTS as ASCENSION_COSTS, ELDER_IDS, FIRST_FIELD_EVENT, RESEARCH, RESEARCH_IDS, ascensionQuote,
  beginSpecials, classProject, creditSpecial, crucibleSparksFor, crucibleWeekAt, elderClock,
  elderClocks, elderCommand, elderOffers, elderPreview, elderProject, elderSpending,
  fieldMissionBoard, nextElderCost, openDailyChest, runBuildLab, syncPreview, unlockCost,
} from "@emberbound/game-core";
import { validResearchRanks } from "../../packages/game-core/src/library/bonuses.ts";
import { CRUCIBLE_CLASSES, crucibleOffers, verifyCrucible } from "../../packages/game-core/src/crucible/index.ts";
import {
  content, newProfile, setLevel, setMastery, withLegendaryLadderGear, withMythicTempoGear,
} from "../../packages/game-core/test/helpers.ts";

const days = [1, 7, 30, 90, 180, 365, 730, 1825];
const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
const dayMs = 86400000;
const trio = ["worldtree", "treasure", "starfall"];
const attack = ["storm", "eclipse", "inferno", "guardian", "blood", "winter", "pack"];
const branches = ["cooldown", "power", "secondary"];
const plans = ["sync", "breadth", "storm"];
const sum = list => list.reduce((n, item) => n + item, 0);
const sorted = list => [...list].sort((a, b) => a - b);
const mean = list => +(sum(list) / list.length).toFixed(2);
const quantiles = list => {
  const values = sorted(list);
  return [0.1, 0.5, 0.9].map(p => values[Math.ceil(p * values.length) - 1]);
};

function account(seed) {
  const p = newProfile(seed);
  p.clock.lastSettledWallMs = p.createdAtWallMs = FIRST_FIELD_EVENT;
  beginSpecials(p, content, FIRST_FIELD_EVENT);
  return p;
}

// A fully active participant claims all six orders at 23:00 UTC, opens one
// chest and reaches 25 in each new Crucible week. The weekly score and order
// completion are assumptions, not predictions. No Path points are necessary.
// Each seed has its own chest stream. The event track is identical for all.
function income({ dailyOrders = 6, weekdaysOnly = false, weeklySparks } = {}) {
  const event = account(1);
  const chests = seeds.map(account);
  const balance = seeds.map(() => new Uint16Array(days.at(-1) + 1));
  let week = -1, weekly = 0;
  for (let d = 1; d <= days.at(-1); d++) {
    const at = FIRST_FIELD_EVENT + d * dayMs - 3600000;
    if (weekdaysOnly && [0,6].includes(new Date(at).getUTCDay())) {
      for (const wallet of balance) wallet[d] = wallet[d - 1];
      continue;
    }
    const orders = fieldMissionBoard(event, at).orders.filter(o => o.daily);
    assert.equal(orders.length, 6);
    for (const _ of orders.slice(0, dailyOrders)) creditSpecial(event, content, at, "order");
    if (crucibleWeekAt(at) !== week) {
      week = crucibleWeekAt(at);
      weekly += weeklySparks?.get(week) ?? crucibleSparksFor({ completed: 25, durationMs: 0, enemyHp100: 0 });
    }
    for (const [i, p] of chests.entries()) {
      // The order ledger is read-only here. openDailyChest commits a new
      // SpecialState to the disposable profile. Only its Spark total carries.
      p.special = event.special;
      assert.equal(openDailyChest(p, content, Math.floor(at / dayMs), at), undefined);
      balance[i][d] = weekly + event.special.eventSparks + p.elderSparks;
      assert(balance[i][d] >= balance[i][d - 1]);
    }
    assert.equal(event.special.opened, 0);
  }
  return {
    balance, weekly, events: event.special.eventSparks,
    chestMean: mean(chests.map(p => p.elderSparks)),
  };
}

function quotePlan(p, steps) {
  const preview = elderPreview(p, steps);
  assert(!preview.error);
  return { cost: preview.cost, command: { action: "plan", steps, confirmBreak: true } };
}

// Sync saves for each entire, irreversible bundle. Acquire the first at 60s,
// then unlock the remaining arms before buying each faster synchronized step.
// Breadth unlocks all ten before any improvements and ascends in round-robin
// order. Storm maximizes Stormcaller as soon as it is offered, completes the
// collection, then ascends that arm first. Every draw is the real seeded offer.
function nextPurchase(p, plan) {
  const owned = p.elder?.owned ?? {};
  const all = p.elder?.order.length === ELDER_IDS.length;
  if (plan === "sync" && trio.every(id => owned[id])) {
    const seconds = elderClock("worldtree", owned).periodMs / 1000;
    const target = seconds === 90 ? 60 : all && seconds > 30 ? seconds - 5 : 0;
    if (target) {
      const steps = trio.flatMap(id => Array.from(
        { length: (elderClock(id, owned).periodMs / 1000 - target) / 5 },
        () => ({ id, branch: "cooldown" }),
      ));
      const quote = quotePlan(p, steps);
      if (target === 60) assert.equal(quote.cost, 440);
      return quote;
    }
  }
  if (plan === "storm" && owned.storm) {
    for (const branch of branches) {
      if (nextElderCost("storm", branch, owned) !== null) return quotePlan(p, [{ id: "storm", branch }]);
    }
  }
  const priority = plan === "storm" ? [...attack, ...trio] : [...trio, ...attack];
  if (!all) {
    const offers = elderOffers(p);
    const id = priority.find(arm => offers.includes(arm));
    assert(id);
    return { cost: unlockCost(p), command: { action: "unlock", id } };
  }
  const queue = priority.map(id => ({ id, ...ascensionQuote(p, id) })).filter(row => row.cost !== null);
  if (plan === "breadth") queue.sort((a, b) => a.rank - b.rank);
  const next = queue[0];
  return next ? { cost: next.cost, command: { action: "ascend", id: next.id } } : null;
}

function purchase(p, command) {
  const error = elderCommand(p, { ...command, temper:true, revision: p.elder?.revision ?? 0 });
  assert.equal(error, undefined);
}

function project(plan, seed, earned) {
  const p = account(seed);
  let next = nextPurchase(p, plan);
  const milestones = {}, snapshots = {};
  for (let day = 1; day <= days.at(-1); day++) {
    p.clock.simulatedMs += 3600000; // one effective hour per day, for alignment only
    p.elderSparks += earned[day] - earned[day - 1];
    while (next && next.cost <= p.elderSparks) {
      const before = p.elderSparks;
      purchase(p, next.command);
      assert.equal(before - p.elderSparks, next.cost);
      const { owned, order } = p.elder;
      const trioReady = trio.every(id => owned[id]);
      if (trioReady && (!milestones.trio || plan === "sync" && next.command.action === "plan")) {
        purchase(p, { action: "align", ids: trio });
        milestones.trio ??= day;
        const clocks = elderClocks(p).filter(c => trio.includes(c.id));
        const preview = syncPreview(clocks);
        assert.equal(preview.firstMs, preview.intervalMs);
        if (clocks.every(c => c.periodMs === 60000)) {
          milestones.sync = day;
          milestones.saving = day - milestones.trio;
        }
      }
      if (order.length === ELDER_IDS.length) milestones.all ??= day;
      if (next.command.action === "ascend") milestones.ascend ??= day;
      next = nextPurchase(p, plan);
    }
    if (!days.includes(day)) continue;
    const owned = p.elder?.owned ?? {};
    const spent = elderSpending(p);
    assert.equal(earned[day], spent + p.elderSparks);
    const clocks = elderClocks(p).filter(c => trio.includes(c.id));
    snapshots[day] = {
      arms: Object.keys(owned).length, ranks: sum(Object.values(owned).map(level => level.ascension ?? 0)),
      saved: p.elderSparks, spent,
      syncSeconds: clocks.length === 3 ? syncPreview(clocks).intervalMs / 1000 : 0,
    };
  }
  return { milestones, snapshots };
}

function economy(schedule) {
  const { balance, weekly, events, chestMean } = income(schedule);
  const total = balance.map(b => b.at(-1));
  const monthly = mean(total) / days.at(-1) * (365 / 12);
  const trajectories = Object.fromEntries(plans.map(plan => [
    plan, seeds.map((seed, i) => project(plan, seed, balance[i])),
  ]));
  const milestones = {};
  for (const plan of plans) {
    milestones[plan] = {};
    for (const key of ["trio", "sync", "saving", "all", "ascend"]) {
      const found = trajectories[plan].map(row => row.milestones[key]).filter(Number.isFinite);
      milestones[plan][key] = { reached: found.length, days: found.length ? quantiles(found) : null };
    }
  }
  const rows = days.map(day => {
    const accounts = {};
    for (const plan of plans) {
      const rows = trajectories[plan].map(row => row.snapshots[day]);
      accounts[plan] = {
        arms: mean(rows.map(row => row.arms)), ranks: mean(rows.map(row => row.ranks)),
        spent: mean(rows.map(row => row.spent)), saved: mean(rows.map(row => row.saved)),
        medianSyncSeconds: quantiles(rows.map(row => row.syncSeconds))[1] || null,
      };
    }
    return { day, income: quantiles(balance.map(b => b[day])), ...accounts };
  });
  const unlocks = sum(ELDER_IDS.map((_, i) => unlockCost({ elder: { tempered:true, order: ELDER_IDS.slice(0, i) } })));
  const ranks = ELDER_IDS.length * sum(ASCENSION_COSTS);
  const full = armLevels(true, false);
  const maximum = elderSpending({ elder: {...full, tempered:true} }) + ranks;
  assert.equal(unlocks, 1080);
  assert.equal(ranks, 1000);
  assert.equal(milestones.sync.sync.reached, seeds.length);
  const estimatedYears = +((maximum / monthly) / 12).toFixed(2);
  return {
    seeds: seeds.length, weekly, events, chestMean, monthly: +monthly.toFixed(2),
    unlocks, ranks, maximum, estimatedYears, quantiles: "p10/p50/p90", milestones, rows,
  };
}

function armLevels(max, simultaneous) {
  const owned = Object.fromEntries(ELDER_IDS.map(id => [
    id, { startMs: 0, enabled: true, power: 0, secondary: 0, cooldown: 0 },
  ]));
  if (max) for (const id of ELDER_IDS) for (const branch of branches) {
    while (nextElderCost(id, branch, owned) !== null) owned[id][branch]++;
  }
  for (const id of ELDER_IDS) {
    owned[id].startMs = simultaneous ? 100100 - elderClock(id, owned).periodMs : 100000;
  }
  return { order: ELDER_IDS.slice(), owned, revision: 11 };
}

// Four classes, two gear and study profiles, two clock offsets, two Ascension
// levels, 100 paired seeds each. These simultaneous bursts are stress tests,
// not a claim that the resulting clocks keep their phases between encounters.
function combat() {
  const seed = 82517;
  const rows = [];
  for (const cls of ["warrior", "mage", "monk", "ranger"]) {
    const p = newProfile(991, cls, cls === "mage" ? "warrior" : "mage");
    setLevel(p, 40);
    setMastery(p, cls, 25);
    p.clock.simulatedMs = 100000;
    withLegendaryLadderGear(p);
    const research = Object.fromEntries(RESEARCH_IDS
      .filter(id => elderProject(id) || validResearchRanks({ [id]: 1 }) && (!classProject(id) || classProject(id) === cls))
      .map(id => [id, RESEARCH[id].maxLevel]));
    const awakened = Object.fromEntries(Object.keys(p.equipment).map(slot => [slot, true]));
    for (const max of [false, true]) {
      if (max) withMythicTempoGear(p);
      for (const simultaneous of [false, true]) {
        p.elder = armLevels(max, simultaneous);
        for (const rank of [0, 5]) {
          const arms = Object.fromEntries(ELDER_IDS.map(id => [id, { ascension: rank }]));
          const build = max ? { arms, research, awakened } : { arms };
          const { stats: s } = runBuildLab(p, content, {
            mode: "hundred", zoneId: "worldtree", stageIndex: 19, seed, atMs: 0, build,
          });
          assert.equal(s.fights, 100);
          assert.equal(s.wins + s.defeats + s.timeouts, 100);
          assert(!Object.values(p.elder.owned).some(level => level.ascension));
          rows.push({
            cls, max, simultaneous, rank, wins: s.wins, dps: Math.round(s.dps100 / 100),
            hpPercent: Math.round(s.meanHpBp / 100), elderDamage: Math.round(s.elderDamage100 / 10000),
            seconds: Math.round(s.combatMs / 100000),
          });
        }
      }
    }
  }
  return { stage: "Worldtree 20", seed, trials: 100 * rows.length, rows };
}

// Generate exactly the prefix a player could submit. A defeat before wave 48
// makes the extra planned choices illegal. Keep both rejection paths strict.
function weeklyAttempt(at, classId, policy) {
  const week = crucibleWeekAt(at);
  const plan = Array.from({length:16}, (_,i) => {
    const offers = crucibleOffers(week, (i+1)*3);
    return policy?.find(id => offers.includes(id)) ?? offers[0];
  });
  let low = 0, high = plan.length, take = high;
  while (low <= high) {
    try {
      return verifyCrucible(content, at, { week, classId, choices:plan.slice(0,take) }).score;
    } catch (error) {
      if (error.message.includes("Choices beyond the last victory")) high = take-1;
      else if (error.message.includes("Incomplete Crucible attempt")) low = take+1;
      else throw error;
      take = Math.floor((low+high)/2);
    }
  }
  throw Error("No valid submission for week "+week+" "+classId);
}

function participation() {
  const weeks = new Map();
  for (let d=1;d<=days.at(-1);d++) {
    const at = FIRST_FIELD_EVENT + d*dayMs - 3600000;
    weeks.set(crucibleWeekAt(at),at);
  }
  const trials = [];
  const schedules = {};
  for (const [strategy,policy] of Object.entries({
    balanced:["edge","renewal","heart","hunt","roots","feast"], first:null,
  })) {
    const earnings = [];
    for (const classId of CRUCIBLE_CLASSES) {
      const scores = [...weeks.values()].map(at=>weeklyAttempt(at,classId,policy));
      const sparks = scores.map(crucibleSparksFor);
      assert(sparks.every(n=>n>=0 && n<=8));
      trials.push({strategy,classId,weeks:weeks.size,fullPrize:sparks.filter(n=>n===8).length,
        clear:scores.filter(s=>s.completed===50).length,completed:quantiles(scores.map(s=>s.completed)),
        averageSparks:mean(sparks), total:sum(sparks)});
      earnings.push(sparks);
    }
    // Rotate the chosen class each week on a fixed schedule. One free
    // attempt per week, no retries, no knowledge of the other results.
    schedules[strategy]=new Map([...weeks.keys()].map((week,i)=>[week, earnings[i%earnings.length][i]]));
  }
  const scenarios = {};
  for (const [label,config] of Object.entries({
    reference:{}, active:{weeklySparks:schedules.balanced},
    threeOrders:{dailyOrders:3,weeklySparks:schedules.balanced},
    weekdays:{dailyOrders:3,weekdaysOnly:true,weeklySparks:schedules.first},
    soloNoContest:{dailyOrders:6,weeklySparks:new Map([...weeks.keys()].map(w=>[w,0]))},
  })) scenarios[label] = economy(config);
  return { trials, scenarios };
}

const report = {};
if (process.argv.includes("--participation")) report.participation = participation();
else {
  if (!process.argv.includes("--combat-only")) report.economy = economy();
  if (!process.argv.includes("--economy-only")) report.combat = combat();
}
console.log(JSON.stringify(report, null, 2));
