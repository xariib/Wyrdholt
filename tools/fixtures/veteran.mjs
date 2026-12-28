import assert from "node:assert/strict";

export const start = Date.UTC(2026, 11, 16, 19);

// Isolate the unlocked ladder. Equip six ordinary class drops, no sets,
// signature targets, promotion, arts or Crown before tier 1.
export function playerFor(core, catalog, cls, seed, { level, rank, rarity, branch = 0 }) {
  const player = core.createProfile(catalog, {
    name: "Scout", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage",
    masterSeed: seed, nowWallMs: start,
  });
  for (const id of ["greenfields", "darkwood", "ashen_mountains"]) {
    Object.assign(player.adventure.zones[id], { unlocked: true, cleared: true, completions: 1, bestStage: 20, milestone: 15 });
  }
  player.character.level = level;
  player.character.xp = catalog.levelTotals[level - 1];
  player.character.masteryXp[cls] = catalog.masteryTotals(catalog.classDef(cls).masteryTrackId)[rank - 1];
  const send = command => {
    const result = core.applyCommand(player, catalog, command, { contentTimeMs: start });
    assert(result.ok, result.error);
  };
  const tree = catalog.talentTrees.get(cls);
  const nodes = tree.branches[branch].nodes.slice(0, core.TALENT_TIER_LEVELS.filter(l => l <= level).length);
  const ranks = (key, n) => tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks.slice(0, Math.max(0, n));
  const talentIds = [...nodes, ...ranks("attack", 14), ...ranks("hp", level - 14), ...ranks("armor", level - 28)].map(node => node.id);
  assert.equal(talentIds.length, nodes.length + level);
  send({ type: "setTalents", classId: cls, talentIds });
  for (const slot of ["weapon", "head", "chest", "gloves", "boots", "ring"]) {
    const item = catalog.snapshot.items.find(i => i.classId === cls && i.slot === slot && i.rarity === rarity
      && !i.dungeonId && !i.huntId && !i.uniqueEncounterId && !i.signature && !i.promotionBase);
    assert(item && item.minEncounterLevel <= level);
    const instance = core.createInstance(player, item.id, { isNew: false });
    send({ type: "equip", slot, instanceId: instance.id });
  }
  return player;
}
