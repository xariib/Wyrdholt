// Run with node --import tsx tools/sim/unique-zones.mjs from the repository root.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, advanceAdventure, applyCommand, cloneProfile, createInstance, createProfile, executeRecord, prepareFight, startRun,
} from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";

const catalog = new ContentIndex(CONTENT);
const samples = 32;
const hourMs = 3_600_000;
// Same zone, level, mastery and rarity anchors as the progression overhaul.
const builds = [
  ["greenfields", 10, 7, "rare"],
  ["darkwood", 20, 15, "epic"],
  ["ashen_mountains", 30, 20, "legendary"],
  ["wisp_fen", 35, 23, "legendary"],
  ["cinder_spire", 40, 25, "legendary"],
];
const classes = CONTENT.classes.filter(cls => cls.implemented && cls.tier === 1);
function buildPlayer(classId, level, mastery, rarity, trained = true) {
  const profile = createProfile(catalog, {
    name: "Simulation", activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    masterSeed: 41, nowWallMs: 0,
  });
  profile.character.level = level;
  profile.character.xp = catalog.levelTotals[level - 1];
  profile.character.masteryXp[classId] = catalog.masteryTotals(catalog.classDef(classId).masteryTrackId)[mastery - 1];
  for (const slot of SLOT_ORDER) {
    const piece = CONTENT.items.find(i => i.classId === classId && i.rarity === rarity && i.slot === slot
      && !i.signature && !i.huntId && !i.promotionBase && !i.uniqueEncounterId);
    profile.equipment[slot] = createInstance(profile, piece.id, { isNew: false }).id;
  }
  if (!trained) return profile;
  // Spend legal level-earned points across health, attack and armor. No exclusive gear, Hunt point or Rift Art.
  const tree = catalog.talentTrees.get(classId);
  const tracks = tree.statTracks.filter(track => track.group === "basic");
  const stats = [];
  for (let rank = 0; stats.length < level; rank++)
    for (const track of tracks) if (stats.length < level) stats.push(track.ranks[rank].id);
  const tiers = [2, 8, 16, 30, 32, 36].filter(gate => gate <= level).length;
  const skills = tree.branches[0].nodes.slice(0, tiers).map(node => node.id);
  const allocated = applyCommand(profile, catalog, { type: "setTalents", classId, talentIds: [...skills, ...stats] }, { contentTimeMs: 0 });
  assert.ok(allocated.ok, allocated.error);
  return profile;
}

function median(values) {
  assert.ok(values.length, "Median requires at least one observation");
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const rows = [];
const farming = [];
const equipment = [];
function pairedFights(profile, zone, count = samples) {
  const stageIndex = zone.stages.findIndex(stage => stage.role === "boss");
  const normal = [], unique = [];
  for (let runIndex = 1; runIndex <= count; runIndex++) {
    const boss = prepareFight(profile, catalog, { zoneId: zone.id, stageIndex, runIndex, hp100: null },
      { contentTimeMs: 0, recordEvents: false });
    normal.push(boss.summary);
    const record = { ...boss.record, encounter: { zoneId: zone.id, stageIndex, uniqueId: zone.uniqueEncounter.id } };
    unique.push(executeRecord(catalog, record, { recordEvents: false }).summary);
  }
  return { normal, unique };
}
const wins = fights => fights.filter(f => f.outcome === "victory");

function measureFarm(profile, zone) {
  let eligibleMs = 0, arrivals = 0, victories = 0, defeats = 0;
  const sessions = 12, hours = 2;
  for (let session = 0; session < sessions; session++) {
    const farmer = cloneProfile(profile);
    farmer.masterSeed = session * 1_009 + 41;
    Object.assign(farmer.adventure.zones[zone.id], { unlocked: true, cleared: true, bestStage: 20, milestone: 15, completions: 1 });
    startRun(farmer, catalog, zone.id, "farm", 0);
    advanceAdventure(farmer, catalog, hourMs * hours, {
      offline: false, contentTimeMs: 0, onEvent(event) {
        if (event.type === "uniqueWarning") arrivals++;
        if (event.type === "uniqueSettled") {
          if (event.result.outcome === "victory") victories++;
          else defeats++;
        }
      },
    });
    eligibleMs += (farmer.uniqueEncounters?.rollIndex ?? 0) * CONTENT.config.uniqueEncounters.intervalMs + (farmer.uniqueEncounters?.eligibleMs ?? 0);
  }
  const exposureHours = sessions * hours;
  const { intervalMs, chanceBp } = CONTENT.config.uniqueEncounters;
  const creditRate = eligibleMs / intervalMs * chanceBp / 10_000 / exposureHours;
  const winRate = victories + defeats ? victories / (victories + defeats) : 0;
  const mean = Array.from({ length: 10 }, (_, index) => 10 / (index + 1)).reduce((a, b) => a + b, 0);
  return { exposureHours, appearances: arrivals, victories, defeats,
    observedRate: +(arrivals / exposureHours).toFixed(3),
    expectedRateFromCredit: +creditRate.toFixed(3), winRate: +winRate.toFixed(3),
    expectedHours: winRate ? +(mean / (creditRate * winRate)).toFixed(1) : null };
}

function assertBounded(fight) {
  assert.ok(fight.durationMs <= CONTENT.config.maxFightMs);
  assert.ok(fight.hero.hp100 >= 0 && fight.hero.hp100 <= fight.hero.maxHp100);
  assert.ok(fight.counters.heroAttacks <= 1 + fight.durationMs / CONTENT.config.minAttackIntervalMs);
  for (const value of Object.values(fight.counters.procs)) assert.ok(Number.isSafeInteger(value) && value >= 0);
}

function combinationBounds() {
  const bound = [];
  for (const cls of classes) {
    const available = CONTENT.items.filter(item => item.classId === cls.id || (!item.classId && !item.classVariants));
    const exclusive = available.filter(item => item.uniqueZoneId);
    const alternatives = SLOT_ORDER.map(slot => available.filter(item => item.slot === slot));
    const combinations = SLOT_ORDER.reduce((count, slot) => count * exclusive.filter(item => item.slot === slot).length, 1);
    // Taking the maximum contribution possible in each slot bounds every
    // legal combination, including archived encounter, wardrobe and ordinary gear.
    const maxAddedDelayRate = alternatives.reduce((total, items) => total + Math.max(0, ...items.map(item =>
      (item.effect?.mechanics ?? []).reduce((delay, mechanic) =>
        delay + (mechanic.kind === "nth_hit_delay" || mechanic.kind === "critical_delay" ? mechanic.delayMs / mechanic.cooldownMs : 0), 0))), 0);
    assert.ok(maxAddedDelayRate < 0.6, "Equipment delays must leave an attack window");
    bound.push({ class: cls.name, classUniqueOutfits: combinations, maxAddedDelayRate: +maxAddedDelayRate.toFixed(3) });
  }
  return bound;
}

function equippedWith(profile, ids) {
  const candidate = cloneProfile(profile);
  for (const id of ids) {
    const item = catalog.item(id);
    candidate.equipment[item.slot] = createInstance(candidate, item.id, { isNew: false }).id;
  }
  return candidate;
}

function assessGear(profile, zone, classId) {
  const pool = catalog.uniqueRewardPool(zone.id, classId);
  const options = SLOT_ORDER.map(slot => pool.filter(id => catalog.item(id).slot === slot));
  const combinations = options.reduce((outfits, choices) => outfits.flatMap(outfit => choices.map(id => [...outfit, id])), [[]]);
  // Single upgrades keep the remaining ordinary loadout. Same-zone outfits
  // exercise all sixteen alternatives. The last two builds mix zones and wardrobes.
  const wardrobe = CONTENT.previousSharedUniqueCatalog.items
    .slice(CONTENT.previousEquipmentCatalog.itemCount).filter(item => item.classId === classId);
  const earlier = catalog.uniqueRewardPool("greenfields", classId);
  const cases = [
    { strategy: "ordinary", ids: [] },
    ...pool.map(id => ({ strategy: "one piece", ids: [id] })),
    ...combinations.map(ids => ({ strategy: "unique outfit", ids })),
    { strategy: "mixed wardrobe", ids: [...wardrobe.map(item => item.id), ...[pool[0], pool[4], pool[9]]] },
    { strategy: "mixed early/late", ids: [earlier[1], pool[2], earlier[3], pool[5], pool[7], pool[9]] },
  ];
  return cases.map(({ strategy, ids }) => {
    const equipped = equippedWith(profile, ids);
    const { unique, normal } = pairedFights(equipped, zone, 8);
    const pack = prepareFight(equipped, catalog, { zoneId: zone.id, stageIndex: zone.stages.findIndex(stage => stage.enemies.length >= 2),
      runIndex: 1, hp100: null }, { contentTimeMs: 0, recordEvents: true });
    for (const fight of [...unique, ...normal, pack.summary]) assertBounded(fight);
    for (const event of pack.events) if (event.type === "ward") assert.ok(event.ward >= 0 && event.ward <= event.cap);
    const time = fights => wins(fights).length ? +(median(wins(fights).map(fight => fight.durationMs)) / 1_000).toFixed(2) : null;
    const surviving = wins(unique);
    return { strategy, ids, bossWins: wins(normal).length, uniqueWins: surviving.length, bossSeconds: time(normal),
      uniqueSeconds: time(unique), survival: surviving.length ? +median(surviving.map(fight => fight.hero.hp100 / fight.hero.maxHp100)).toFixed(3) : null };
  });
}

for (const [zoneId, level, mastery, rarity] of builds) {
  const zone = catalog.zone(zoneId);
  for (const cls of classes) {
    const p = buildPlayer(cls.id, level, mastery, rarity);
    const { normal, unique } = pairedFights(p, zone);
    const time = fights => wins(fights).length ? +(median(wins(fights).map(f => f.durationMs)) / 1000).toFixed(1) : null;
    const pressure = f => f.counters.damageTaken100 + (f.counters.absorbed100 ?? 0);
    const pressureRatios = unique.flatMap((f, index) =>
      f.outcome === "victory" && normal[index].outcome === "victory" && pressure(normal[index]) > 0
        ? [pressure(f) / pressure(normal[index])] : []);
    rows.push({ zone: zone.name, class: cls.name, bossWins: wins(normal).length, uniqueWins: wins(unique).length,
      bossSeconds: time(normal), uniqueSeconds: time(unique), incomingRatio: +median(pressureRatios).toFixed(2) });
    farming.push({ zone: zone.name, class: cls.name, ...measureFarm(p, zone) });
    equipment.push({ zone: zone.name, class: cls.name, cases: assessGear(p, zone, cls.id) });
  }
}
console.log("Paired seeds per build", samples);
console.table(rows);
console.table(farming);
for (const [zoneId] of builds) {
  const zone = catalog.zone(zoneId);
  const fixtures = rows.filter(row => row.zone === zone.name);
  const ratio = median(fixtures.map(row => row.incomingRatio));
  assert.ok(ratio >= 1.75 && ratio <= 2.25, zone.name + " median pressure outside the target range");
  assert.ok(fixtures.every(row => row.bossWins === samples && row.uniqueWins > 0 && row.uniqueSeconds > row.bossSeconds),
    zone.name + " must present a longer, beatable fight for every reference build");
  console.log(zone.name, ratio.toFixed(2) + "× median pressure");
}

// First-clear characters who can beat a zone boss may still lose a unique.
const earlyHunts = [];
for (const [zoneId, level, mastery, rarity] of [
  ["greenfields", 9, 4, "common"], ["greenfields", 9, 4, "uncommon"], ["cinder_spire", 36, 22, "legendary"],
]) {
  const p = buildPlayer("monk", level, mastery, rarity, false);
  const { normal, unique } = pairedFights(p, catalog.zone(zoneId));
  earlyHunts.push({ zone: zoneId, level, mastery, rarity, bossWins: wins(normal).length, uniqueWins: wins(unique).length });
}
console.log("Monk with unspent skill and stat points, paired seeds per build", samples);
console.table(earlyHunts);
const combatAudit = equipment.flatMap(row => row.cases);
const bounds = combinationBounds();
console.table(bounds);
console.log(`Combat audit: ${combatAudit.length} build evaluations, ${combatAudit.length * 17} fights.`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ rows, farming, equipment, earlyHunts, bounds }, null, 2));
