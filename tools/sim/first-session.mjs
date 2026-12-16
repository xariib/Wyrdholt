// Compare the same starts with and without a little help. No real saves or network.
import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, advanceAdventure, applyCommand, createProfile, currentBuild, riftUnlocked, simulateOffline,
  TALENT_TIER_LEVELS, talentPoints,
} from "@emberbound/game-core";
import { resumeAfterDefeat } from "../../apps/mobile/src/game/settlement.ts";

const content = new ContentIndex(CONTENT);
const samples = Number(process.argv[2] ?? 32);
assert(Number.isSafeInteger(samples) && samples > 0);
const start = Date.UTC(2026, 11, 16, 19);
const classes = CONTENT.classes.filter(c => c.implemented && c.tier === 1);
const zoneId = "greenfields";
const median = values => {
  const sorted = values.slice().sort((a, b) => a - b);
  return (sorted[Math.floor((values.length - 1) / 2)] + sorted[Math.floor(values.length / 2)]) / 2;
};

function play(classId, seed, { train, gear }) {
  const p = createProfile(content, { activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    name: "Scout", masterSeed: seed, nowWallMs: start });
  let now = start;
  const send = command => {
    const result = applyCommand(p, content, command, { contentTimeMs: now });
    assert(result.ok, result.error);
  };
  const push = () => send({ type: "startPush", zoneId });
  const progress = p.adventure.zones[zoneId];
  const tree = content.talentTrees.get(classId);
  const spend = () => {
    const level = p.character.level;
    const attack = tree.statTracks.find(track => track.ranks[0].stats?.attack);
    const count = Math.min(talentPoints(level), TALENT_TIER_LEVELS.filter(l => l <= level).length);
    const ids = [...tree.branches[0].nodes.slice(0, count), ...attack.ranks.slice(0, level)].map(n => n.id);
    if (train && ids.length > (currentBuild(p).talentIds?.length ?? 0)) send({ type: "setTalents", classId, talentIds: ids });
    if (!gear) return;
    const slots = new Set(Object.keys(currentBuild(p).equipment));
    for (const item of p.inventory.instances) {
      const { slot } = content.item(item.baseId);
      if (!slots.has(slot)) {
        send({ type: "equip", slot, instanceId: item.id });
        slots.add(slot);
      }
    }
  };
  const failures = [];
  const onEvent = event => {
    if (event.type !== "runEnded" || event.result.mode !== "push" || event.result.kind === "cleared") return;
    failures.push(event.result);
    assert(p.gold >= event.result.totals.gold && p.character.xp >= event.result.totals.xp);
  };
  push();
  for (let second = 1; second <= 1800; second++) {
    now += 1000;
    advanceAdventure(p, content, 1000, { offline: false, onEvent, contentTimeMs: now });
    if (p.adventure.activity === "idle" && !progress.cleared) {
      assert(resumeAfterDefeat(p, content, now));
      spend();
    }
    if (second % 300 === 0 && second < 1800 && !progress.cleared && p.adventure.activity === "farm" && !p.uniqueEncounters?.active) {
      spend();
      push();
    }
  }
  const session = { firstStage: failures[0]?.stage ?? 0, seconds: (failures[0]?.runElapsedMs ?? 0) / 1000,
    losses: failures.length, level: p.character.level, elite: riftUnlocked(p), boss: failures.some(f => f.stage === f.stagesTotal) || progress.cleared,
    cleared: progress.cleared };
  if (!progress.cleared) {
    simulateOffline(p, content, 12.5 * 3600000, now);
    now += 12.5 * 3600000;
    spend();
    if (!progress.cleared) push();
    advanceAdventure(p, content, 600000, { offline: false, contentTimeMs: now });
  }
  return { ...session, morning: p.adventure.zones[zoneId].cleared };
}

console.log(CONTENT.contentVersion, samples, "seeds per class per approach");
for (const { id } of classes) {
  for (const [label, plan] of Object.entries({ unchanged: {}, gear: { gear: true }, points: { train: true }, both: { gear: true, train: true } })) {
    const rows = Array.from({ length: samples }, (_, i) => play(id, i + 1, plan));
    const summary = Object.fromEntries(Object.keys(rows[0]).map(key => {
      const values = rows.map(row => row[key]);
      return [key, typeof values[0] === "boolean" ? values.filter(Boolean).length :
        [Math.min(...values), +median(values).toFixed(1), Math.max(...values)]];
    }));
    console.log(id, label, JSON.stringify(summary));
  }
}
