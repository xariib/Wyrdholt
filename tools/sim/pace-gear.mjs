// node --import tsx tools/sim/pace-gear.mjs [17|29]
// A follow-up after the Monk's first two schedules diverged. The campaign never adopts the other outfit.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ContentIndex, activeBossAttempt, applyCommand, canUseItem, cloneProfile, createTraining,
  currentBuild, findInstance, settleOffline } from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { itemBonuses } from "../../apps/mobile/src/ui/gearModel.ts";

const content = new ContentIndex(CONTENT);
const target = { zoneId: "cinder_spire", stageIndex: 19 };
const hours = 24;
const read = (cls, seed, pattern) => {
  const name = [cls, seed, pattern].join("-");
  const state = JSON.parse(readFileSync("artifacts/18-4-matrix/" + name + ".state"));
  const p = state.profile;
  assert.equal(p.character.level, 40);
  assert.equal(p.character.activeClassId, cls);
  assert.equal(p.masterSeed, seed);
  assert.equal(p.adventure.zones[target.zoneId].cleared, true);
  assert.equal(state.contentVersion, CONTENT.contentVersion);
  return state;
};

function compare(cls, seed) {
  const original = read(cls, seed, "long"), other = read(cls, seed, "short");
  assert.equal(original.model, other.model);
  const player = cloneProfile(original.profile);
  if (activeBossAttempt(player) || player.uniqueEncounters?.active || player.uniqueEncounters?.preparation) {
    return { skipped: "Encounter in progress" };
  }
  const time = player.clock.lastSettledWallMs;
  function command(profile, action) {
    const result = applyCommand(profile, content, action, { contentTimeMs: time });
    assert(result.ok, result.error);
  }
  const swaps = [];
  for (const slot of SLOT_ORDER) {
    const equipped = findInstance(player, player.equipment[slot]);
    const wanted = findInstance(other.profile, other.profile.equipment[slot]);
    assert(equipped && wanted);
    const matches = copy => copy.baseId === wanted.baseId && itemBonuses(copy) === itemBonuses(wanted)
      && canUseItem(content.item(copy.baseId), cls, copy);
    if (matches(equipped)) continue;
    const substitute = player.inventory.instances.find(matches);
    if (!substitute) return { skipped: "Unowned item " + wanted.baseId };
    swaps.push({ slot, instanceId: substitute.id });
  }
  // Take an identical break in both scenarios so that queued equipment is applied at a real boundary.
  command(player, { type: "startFarm", zoneId: "greenfields" });
  command(player, { type: "loadout", slot: 1, action: "save" });
  for (const swap of swaps) command(player, { type: "equip", ...swap });
  command(player, { type: "loadout", slot: 2, action: "save" });
  const builds = [1, 2].map(slot => ({ kind: "loadout", slot }));
  const job = createTraining(player, content, { target, trials: 100, builds });
  for (let i = 0; i < 100; i++) job.step();
  const { sides } = job.result();
  assert.equal(sides[0].fight.record.seed, sides[1].fight.record.seed);
  const farm = sides.map(({ dps100, wins, durationMs, fight }, i) => {
    const p = cloneProfile(player);
    command(p, { type: "loadout", slot: i + 1, action: "equip" });
    command(p, { type: "startFarm", zoneId: target.zoneId });
    assert.deepEqual(currentBuild(p), fight.record.build);
    const index = p.adventure.run.runIndex;
    const start = p.adventure.zones[target.zoneId].completions;
    const report = settleOffline(p, content, time + hours * 3_600_000);
    assert.equal(report.simulatedMs, hours * 3_600_000);
    assert.equal(report.xp, 0);
    return { index, wins, dps100, durationMs, clears: p.adventure.zones[target.zoneId].completions - start,
      gold: report.gold, drops: report.itemsFound };
  });
  assert.equal(farm[0].index, farm[1].index);
  if (!swaps.length) assert.deepEqual(farm[0], farm[1]);
  return { swaps: swaps.length, long: farm[0], short: farm[1] };
}

const seeds = process.argv[2] ? [Number(process.argv[2])] : [17, 29];
for (const seed of seeds) for (const cls of ["monk", "mage", "ranger", "warrior"]) {
  console.log(JSON.stringify({ cls, seed, ...compare(cls, seed) }));
}
