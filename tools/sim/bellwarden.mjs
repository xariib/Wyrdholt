// node --import tsx tools/sim/bellwarden.mjs
// Hold builds constant to isolate visit frequency. No live server or save files.
import assert from "node:assert/strict";
import { deriveSeed, partySnapshot, replayBellwarden, runBellwarden } from "@emberbound/game-core";
import { EXPEDITION_RECOVERY_MS, expeditionGoal } from "../../apps/server/src/social/expeditions.ts";
import {
  content, newProfile, setLevel, setMastery, withLegendaryLadderGear, withMythicTempoGear,
} from "../../packages/game-core/test/helpers.ts";

const hour = 3600000;
const classes = ["mage", "monk", "warrior", "ranger"];
const phases = [1, 2, 3];
function build(id, level = 1, path) {
  const profile = newProfile(1, id, id === "mage" ? "monk" : "mage");
  setLevel(profile, level);
  setMastery(profile, id, Math.min(20, level));
  if (level === 22) withLegendaryLadderGear(profile);
  if (level === 40) withMythicTempoGear(profile);
  if (path) profile.character.talents = { [id]: path.nodes.map(node => node.id) };
  return partySnapshot(content, id, 1, profile);
}

// Each member arrives independently, evenly staggered over their check-in
// interval. Stop on the last hit of the first cycle. No carry between phases.
function cycle(size, interval, first, seed) {
  const goal = expeditionGoal(size);
  const actors = Array.from({ length: size }, (_, i) => ({
    member: build(classes[(first + i) % classes.length]), ready: 0,
  }));
  let step = 0, at = 0, attempts = 0;
  for (const phase of phases) {
    let remaining = goal;
    while (remaining > 0) {
      assert(step < 500, "Cycle stalled");
      const actor = actors[step % size];
      at = Math.floor(interval * hour * step++ / size);
      if (at < actor.ready) continue;
      const fight = runBellwarden(content, actor.member, phase, deriveSeed(seed, "attempt/" + attempts++));
      assert(fight.progress > 0 && fight.progress <= 100);
      remaining -= Math.min(fight.progress, remaining);
      actor.ready = at + EXPEDITION_RECOVERY_MS;
    }
  }
  return { hours: at / hour, attempts };
}

console.log(content.snapshot.contentVersion, "Fresh heroes, four starting classes × eight seeds per row");
const range = values => [Math.min(...values), Math.max(...values)];
for (const size of [1, 3, 6, 20]) {
  for (const interval of [2, 8, 24, 48]) {
    const runs = classes.flatMap((_, i) => Array.from({ length: 8 }, (_, j) => cycle(size, interval, i, j + 1)));
    console.log(JSON.stringify({ size, interval, goal: expeditionGoal(size),
      attempts: range(runs.map(r => r.attempts)), hours: range(runs.map(r => r.hours)) }));
  }
}

console.log("Fixed builds × three phases × eight seeds. No stat points, promotion or relics.");
for (const id of classes) {
  const paths = content.talentTrees.get(id).branches;
  for (const [level, path] of [[1], [22], ...paths.map(p => [40, p])]) {
    const member = build(id, level, path);
    const results = phases.map(phase => {
      const fights = Array.from({ length: 8 }, (_, i) => runBellwarden(content, member, phase, i + 1));
      for (const { record, progress, hash } of fights) {
        assert(progress > 0 && progress <= 100);
        assert.equal(replayBellwarden(content, JSON.parse(JSON.stringify(record))).hash, hash);
      }
      return { progress: range(fights.map(f => f.progress)), ms: range(fights.map(f => f.summary.durationMs)) };
    });
    console.log(JSON.stringify({ id, level, path: path?.name, results }));
  }
}
