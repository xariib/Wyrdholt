// node --import tsx tools/sim/drake-study/return.mjs [seeds per row]
// Recreate the six item IDs earned in the level-40 short-visit study (seed 17).
// No save files required. These full-health rematches do not award anything.
import assert from "node:assert/strict";
import { constants, setPriority } from "node:os";
import { candidate, control, original, variants } from "./catalogs.mjs";

setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
const samples = Number(process.argv[2] ?? 64);
assert(Number.isSafeInteger(samples) && samples > 0);
const full = variants.at(-1);
const gear = {
  monk: ["cinder_spire_rend_monk", "last_light_vest_monk", "cadence"],
  mage: ["tempo_starfall_spire", "tempo_last_light_vest_mage", "nova"],
  warrior: ["tempo_kingsfall", "tempo_last_light_vest_warrior", "breaker"],
  ranger: ["tempo_venomstring", "tempo_last_light_vest_ranger", "volley"],
};

function rematch(cls, branch, seed, shift = 0) {
  const p = original.createProfile(control, { name: "Scout", activeClassId: cls,
    alternateClassId: cls === "mage" ? "monk" : "mage", masterSeed: seed, nowWallMs: 0 });
  p.character.level = 40;
  p.character.xp = control.levelTotals[39];
  p.character.masteryXp[cls] = 7005010;
  p.character.huntTalentClasses = [cls];
  const progress = { version: 1, active: null, lastResult: null };
  p.ashenKing = { ...progress, highestClearedTier: 5, attemptCount: 5 };
  p.longTerm = { version: 1, ladders: { ["trial_" + cls]: { ...progress, highestClearedTier: 1, attemptCount: 1 } } };
  const [weapon, chest, art] = gear[cls];
  const artId = cls + "_rift_" + art;
  p.rift = { shards: 0, latestWindow: 0, ranks: { [artId]: 3 }, equipped: { [cls]: { id: artId, rank: 3 } } };
  const form = cls === "monk" || cls === "ranger" ? "precision" : "tempo";
  for (const id of [weapon, chest, form + "_oath_of_embers_" + cls, form + "_cinder_crown_" + cls,
    "tempo_ghostwalk_" + cls, "tempo_hands_of_the_dawn_" + cls]) {
    const item = control.item(id + "_mythic");
    p.equipment[item.slot] = original.createInstance(p, item.id, { isNew: false }).id;
  }
  const tree = control.talentTrees.get(cls), path = tree.branches[branch];
  const points = [14, 14, 12 - shift, shift];
  const nodes = [...path.nodes, path.hunt[0], ...points.flatMap((n, i) => tree.statTracks[i].ranks.slice(0, n))];
  const result = original.applyCommand(p, control, { type: "setTalents", classId: cls, talentIds: nodes.map(n => n.id) },
    { contentTimeMs: 0 });
  assert(result.ok, result.error);
  const run = original.startRun(p, control, "ashen_mountains", "farm", 0);
  run.stageIndex = 19;
  const compare = surgeAtMs => {
    const play = (core, catalog) => {
      const copy = core.cloneProfile(p);
      copy.contentVersion = catalog.snapshot.contentVersion;
      if (surgeAtMs !== undefined) {
        core.advanceAdventure(copy, catalog, surgeAtMs, { offline: false, contentTimeMs: 0 });
        const command = core.applyCommand(copy, catalog, { type: "channelMana", runIndex: run.runIndex, stageIndex: run.stageIndex },
          { contentTimeMs: surgeAtMs });
        assert(command.ok, command.error);
        assert.equal(copy.adventure.run.surgeAtMs, surgeAtMs);
      }
      return core.prepareFight(copy, catalog, copy.adventure.run, { recordEvents: true, contentTimeMs: 0 });
    };
    const a = play(original, control), b = play(candidate, full);
    assert.deepEqual(a.record.build, b.record.build);
    assert.equal(a.record.seed, b.record.seed);
    assert.equal(a.summary.outcome, "victory");
    assert.equal(b.summary.outcome, "victory");
    assert.equal(b.record.itemInstances.length, 6);
    const cue = b.events.find(e => e.status === "drake_eruption" && e.type === "status");
    const end = b.events.find(e => e.status === "drake_eruption" && e.type === "status_end");
    assert(cue && end);
    return { start: cue.t, stopped: end.reason === "boss_down", finish: b.summary.durationMs - cue.t };
  };
  const auto = compare();
  const channel = delay => {
    const active = compare(Math.max(original.MANA_SURGE.chargeMs, auto.start + delay));
    assert.equal(active.start, auto.start);
    return active;
  };
  return { auto, active: channel(0), after250: channel(250), after500: channel(500) };
}

console.log("Class | Path | Shift | Auto stops/min/median | At cue stops/min/median | Stops +250/+500 ms");
for (const shift of [0, 6]) for (const cls of Object.keys(gear)) for (const [i, path] of control.talentTrees.get(cls).branches.entries()) {
  const pairs = Array.from({ length: samples }, (_, index) => rematch(cls, i, index + 1, shift));
  const stats = key => {
    const rows = pairs.map(p => p[key]);
    const finish = rows.map(r => r.finish).sort((a, b) => a - b);
    const median = (finish[Math.floor((samples - 1) / 2)] + finish[Math.floor(samples / 2)]) / 2;
    return [rows.filter(r => r.stopped).length, finish[0], median];
  };
  console.log([cls, path.name, shift, ...stats("auto"), ...stats("active"), stats("after250")[0], stats("after500")[0]].join(" | "));
}
