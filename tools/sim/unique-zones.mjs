// Run with node --import tsx tools/sim/unique-zones.mjs from the repository root.
import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, advanceAdventure, applyCommand, createInstance, createProfile, executeRecord, prepareFight, startRun,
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
function pairedFights(profile, zone) {
  const stageIndex = zone.stages.findIndex(stage => stage.role === "boss");
  const normal = [], unique = [];
  for (let runIndex = 1; runIndex <= samples; runIndex++) {
    const boss = prepareFight(profile, catalog, { zoneId: zone.id, stageIndex, runIndex, hp100: null },
      { contentTimeMs: 0, recordEvents: false });
    normal.push(boss.summary);
    const record = { ...boss.record, encounter: { zoneId: zone.id, stageIndex, uniqueId: zone.uniqueEncounter.id } };
    unique.push(executeRecord(catalog, record, { recordEvents: false }).summary);
  }
  return { normal, unique };
}
const wins = fights => fights.filter(f => f.outcome === "victory");

for (const [zoneId, level, mastery, rarity] of builds) {
  const zone = catalog.zone(zoneId);
  const { intervalMs, chanceBp } = CONTENT.config.uniqueEncounters;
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
    if (cls.id === "monk") {
      Object.assign(p.adventure.zones[zoneId], { unlocked: true, cleared: true, bestStage: 20, milestone: 15, completions: 1 });
      startRun(p, catalog, zoneId, "farm", 0);
      advanceAdventure(p, catalog, hourMs, { offline: false, contentTimeMs: 0 });
      const eligibleMs = p.uniqueEncounters.rollIndex * intervalMs + p.uniqueEncounters.eligibleMs;
      farming.push({ zone: zone.name, eligibleMinutes: +(eligibleMs / 60_000).toFixed(1),
        expectedPerHour: +(eligibleMs / intervalMs * chanceBp / 10_000).toFixed(3) });
    }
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
