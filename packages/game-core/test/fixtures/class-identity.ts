import { applyCommand, createInstance, createProfile, type ContentIndex } from "@emberbound/game-core";

/** Reproduce the two snapshots from path-boss-study without loading a scratch engine. */
export function trainedPlayer(catalog: ContentIndex, classId: string, branch: number, level: 22 | 40) {
  const nowWallMs = Date.UTC(2026, 11, 16, 19);
  const p = createProfile(catalog, {
    name: "Scout", activeClassId: classId, alternateClassId: classId === "mage" ? "monk" : "mage",
    masterSeed: 4001, nowWallMs,
  });
  const end = level === 40;
  for (const zone of catalog.zones.values()) {
    if (zone.hidden || zone.order > catalog.zone(end ? "cinder_spire" : "darkwood").order) continue;
    Object.assign(p.adventure.zones[zone.id]!, { unlocked: true, cleared: true, bestStage: 20, completions: 1, milestone: 15 });
  }
  p.character.level = level;
  p.character.xp = catalog.levelTotals[level - 1]!;
  p.character.masteryXp[classId] = catalog.masteryTotals(catalog.classDef(classId).masteryTrackId)[end ? 19 : 10]!;
  p.character.huntTalentClasses = [classId];
  const tree = catalog.talentTrees.get(classId)!;
  const path = tree.branches[branch]!;
  const ranks = (key: "attack" | "hp" | "armor", count: number) =>
    tree.statTracks!.find(t => t.ranks[0]!.stats?.[key])!.ranks.slice(0, count);
  const hunt = path.hunt![["Mirrorcraft", "Forked Bow"].includes(path.name) ? 1 : 0]!;
  const talentIds = [
    ...ranks("attack", 14), ...ranks("hp", end ? 14 : 8), ...ranks("armor", end ? 12 : 0),
    ...path.nodes.slice(0, end ? 14 : 7), hunt,
  ].map(node => node.id);
  const decision = applyCommand(p, catalog, { type: "setTalents", classId, talentIds }, { contentTimeMs: nowWallMs });
  if (!decision.ok || decision.queued) throw new Error("Veteran talent selection failed");
  for (const slot of ["weapon", "head", "chest", "gloves", "boots", "ring"] as const) {
    const item = catalog.snapshot.items.find(i => i.classId === classId && i.slot === slot && i.rarity === (end ? "legendary" : "rare")
      && !i.dungeonId && !i.huntId && !i.uniqueEncounterId && !i.signature && !i.promotionBase)!;
    p.equipment[slot] = createInstance(p, item.id, { isNew: false }).id;
  }
  return p;
}
