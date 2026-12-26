import assert from 'node:assert/strict';
import { CONTENT } from '@emberbound/game-content';
import { ContentIndex, advanceGame, applyCommand, createInstance, createProfile, prepareBossFight, prepareFight, serializeSave, parseSave, startRun } from '@emberbound/game-core';

export const kit = [
  'bulwark_kingsfall_mythic', 'tempo_cinder_crown_warrior_mythic', 'bulwark_last_light_vest_warrior_mythic',
  'precision_hands_of_the_dawn_warrior_mythic', 'bulwark_ghostwalk_warrior_mythic', 'precision_oath_of_embers_warrior_mythic',
];

export function mythicFixture() {
  const content = new ContentIndex(CONTENT);
  const now = Date.now();
  const context = { contentTimeMs: now, offline: false, recordEvents: false };
  const p = createProfile(content, { name: 'Alden', activeClassId: 'warrior', alternateClassId: 'monk', masterSeed: 1, nowWallMs: now });
  p.character.level = 40;
  p.character.xp = content.levelTotals[39];
  p.character.masteryXp.warrior = content.masteryTotals(content.classDef('warrior').masteryTrackId)[24];
  p.gold = 78420;

  for (const zone of CONTENT.zones.filter(z => z.implemented && !z.hidden)) {
    Object.assign(p.adventure.zones[zone.id], { unlocked: true, cleared: true, completions: 1, bestStage: zone.stages.length });
  }
  for (const id of kit) {
    const item = content.item(id);
    assert.equal(item.rarity, 'mythic');
    const copy = createInstance(p, id, { isNew: false });
    assert(applyCommand(p, content, { type: 'equip', slot: item.slot, instanceId: copy.id }, context).ok);
  }
  assert.equal(Object.keys(p.equipment).length, 6);
  const tree = CONTENT.talentTrees.find(tree => tree.classId === 'warrior');
  const talents = tree.branches[0].nodes.slice(0, 6).map(node => node.id);
  for (const [index, track] of tree.statTracks.filter(track => track.group === 'basic').entries()) {
    const budget = index === 2 ? 12 : 14;
    talents.push(...track.ranks.slice(0, budget).map(rank => rank.id));
  }
  const assigned = applyCommand(p, content, { type: 'setTalents', classId: 'warrior', talentIds: talents }, context);
  assert(assigned.ok, assigned.error);

  for (let tier = 1; tier <= 5; tier++) {
    const started = applyCommand(p, content, { type: 'startBoss', tier, autoPush: false }, context);
    assert(started.ok, started.error);
    const attempt = prepareBossFight(content, p.ashenKing.active, false);
    assert.equal(attempt.summary.outcome, 'victory');
    advanceGame(p, content, attempt.summary.durationMs, context);
  }
  assert.equal(p.ashenKing.highestClearedTier, 5);
  const zone = content.zone('cinder_spire');
  const run = startRun(p, content, zone.id, 'push', 0);
  run.stageIndex = zone.stages.length - 1;
  advanceGame(p, content, 1, context);
  const fight = prepareFight(p, content, run, { ...context, recordEvents: true });
  const saved = parseSave(serializeSave(p, now));
  assert(saved.ok, saved.reason);
  return { p, fight, zone };
}
