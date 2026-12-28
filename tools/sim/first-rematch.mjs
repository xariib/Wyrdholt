// Paired Greenfields retries. Use the same starts as first-session.mjs.
import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, advanceAdventure, applyCommand, createProfile, currentBuild } from "@emberbound/game-core";
import { resumeAfterDefeat } from "../../apps/mobile/src/game/settlement.ts";

const samples = Number(process.argv[2] ?? 32);
assert(Number.isSafeInteger(samples) && samples > 0);
const content = new ContentIndex(CONTENT);
const start = Date.UTC(2026, 11, 16, 19);
const zoneId = "greenfields";
const now = p => start + p.clock.simulatedMs;

function send(p, command) {
  const result = applyCommand(p, content, command, { contentTimeMs: now(p) });
  assert(result.ok, result.error);
}

function push(p) {
  send(p, { type: "startPush", zoneId });
  const { runIndex } = p.adventure.run;
  assert.deepEqual(currentBuild(p).equipment, {});
  // Foreground stops at the defeat itself. Never simulate the next activity.
  advanceAdventure(p, content, 600_000, { offline: false, contentTimeMs: now(p) });
  const result = p.adventure.lastResult;
  assert.equal(result?.mode, "push");
  assert.equal(result.kind, "defeat");
  return { runIndex, stage: result.stage };
}

function pair(classId, masterSeed, attackId) {
  const p = createProfile(content, {
    name: "Scout", activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    masterSeed, nowWallMs: start,
  });
  const first = push(p);
  const lostAt = now(p);
  // The app starts safe Farm even on an immediate retry. This consumes one
  // run index and therefore changes the seed of the next Push.
  assert.equal(resumeAfterDefeat(p, content, lostAt)?.mode, "trail");
  const trained = structuredClone(p);
  send(trained, { type: "setTalents", classId, talentIds: [attackId] });
  assert.deepEqual(currentBuild(trained), { ...currentBuild(p), talentIds: [attackId] });
  assert.equal(now(p), lostAt);
  assert.equal(now(trained), lostAt);
  const retry = push(p);
  const attack = push(trained);
  assert.equal(retry.runIndex, attack.runIndex);
  return { first: first.stage, retry: retry.stage, attack: attack.stage };
}

function report(label, rows) {
  const counts = key => ({
    farther: rows.filter(row => row[key] > row.first).length,
    same: rows.filter(row => row[key] === row.first).length,
    earlier: rows.filter(row => row[key] < row.first).length,
  });
  console.log(label, JSON.stringify({ starts: rows.length, retry: counts("retry"), attack: counts("attack") }));
}

console.log(CONTENT.contentVersion, zoneId, "seeds 1 to", samples, "per class");
const all = [];
for (const { id } of CONTENT.classes.filter(c => c.implemented && c.tier === 1)) {
  const attack = content.talentTrees.get(id).statTracks.find(track => track.ranks[0].stats?.attack);
  const rows = Array.from({ length: samples }, (_, i) => pair(id, i + 1, attack.ranks[0].id));
  report(id, rows);
  all.push(...rows);
}
report("total", all);
