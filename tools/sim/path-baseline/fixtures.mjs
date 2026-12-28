import assert from "node:assert/strict";
import { playerFor, start } from "../../fixtures/veteran.mjs";

export const classes = ["warrior", "mage", "ranger", "monk"];
export const masterSeed = 4001;
export const trials = 100;
export const stages = [
  { level: 22, rank: 11, rarity: "rare", zoneId: "darkwood" },
  { level: 40, rank: 20, rarity: "legendary", zoneId: "cinder_spire" },
];

export function targets({ level, zoneId }) {
  const stage = n => ({ zoneId, stageIndex: n - 1 });
  return {
    pack: stage(10), solo: stage(5), boss: stage(20),
    rift: { bossId: "hunt_rift_ironroot", tier: 1 },
    timed: { uniqueZone: level === 22 ? "darkwood" : "wisp_fen" },
    ...(level === 40 ? { bell: { uniqueZone: "cinder_spire" } } : {}),
  };
}

export function builds({ core, catalog }, cls, branch, stage, options = {}) {
  function command(p, input) {
    const result = core.applyCommand(p, catalog, input, { contentTimeMs: start });
    assert(result.ok && !result.queued, result.error);
  }
  const p = playerFor(core, catalog, cls, masterSeed, { ...stage, branch });
  const path = catalog.talentTrees.get(cls).branches[branch];
  const tiers = core.TALENT_TIER_LEVELS.filter(l => l <= stage.level).length;
  assert.equal(tiers, stage.level === 22 ? 7 : 14);
  const stats = p.character.talents[cls].filter(id => id.includes("_stat_"));
  assert.equal(stats.length, stage.level);
  const gear = p.inventory.instances.map(i => catalog.item(i.baseId));
  assert.equal(gear.length, 6);
  assert(gear.every(i => i.rarity === stage.rarity && !i.gearSetId && !i.signature && !i.dungeonId &&
    !i.uniqueEncounterId && !i.uniqueZoneId && !i.promotionBase && !i.huntId && i.classId === cls));
  if (stage.gearSet) {
    for (const [index, item] of gear.entries()) {
      const piece = catalog.item(stage.gearSet + "_" + item.id);
      assert.equal(piece.gearSetId, stage.gearSet);
      assert.equal(piece.rarity, stage.rarity);
      const instance = options.craft ? options.craft(p, piece) : core.createInstance(p, piece.id, { isNew: false });
      command(p, { type: "equip", slot: piece.slot, instanceId: instance.id });
      gear[index] = catalog.item(instance.baseId);
    }
  }
  // Isolate progression at the target. No Crown or Rift Art.
  for (const zone of catalog.zones.values()) {
    if (zone.hidden || !p.adventure.zones[zone.id]) continue;
    const cleared = zone.order <= catalog.zone(stage.zoneId).order;
    p.adventure.zones[zone.id] = { unlocked: cleared, cleared, bestStage: cleared ? 20 : 0,
      completions: +cleared, milestone: cleared ? 15 : 0, checkpoint: null };
  }
  p.character.huntTalentClasses = [cls];
  const picks = options.picks ?? (stage.level === 22 ? ["main", "shelter"] : ["main", "hold", "fork", "shelter"]);
  assert.equal(picks[0], "main");
  const profiles = {};
  for (const [slot, pick] of picks.entries()) {
    const n = pick === "hold" ? tiers - 1 : tiers;
    const alt = { early: 3, fork: 7, deep: 11 }[pick];
    const nodes = path.nodes.slice(0, n).map((node, i) => alt === i ? node.alternative : node);
    const hunt = path.hunt[pick === "shelter" || pick === "hunt2" ? 1 : 0];
    const ids = [...stats, ...nodes.map(node => node.id), hunt.id];
    command(p, { type: "setTalents", classId: cls, talentIds: ids });
    assert.deepEqual(core.currentBuild(p).talentIds.slice().sort(), ids.slice().sort());
    if (slot) command(p, { type: "loadout", action: "save", slot, name: pick });
    profiles[pick] = structuredClone(p);
  }
  command(p, { type: "setTalents", classId: cls, talentIds: profiles.main.character.talents[cls] });
  profiles.main = p;
  return { path, profiles, picks, gear: gear.map(i => i.id) };
}

// Unique encounters are unavailable in Training Grounds. Reserve the first
// actual appearance on a disposable copy using that seed's combat stream.
export function unique({ core, catalog }, p, zoneId, seed) {
  const copy = structuredClone(p);
  copy.masterSeed = seed;
  assert(copy.adventure.zones[zoneId].cleared);
  core.startRun(copy, catalog, zoneId, "farm", 1200);
  const tuning = catalog.snapshot.config.uniqueEncounters;
  assert.equal(tuning.durationMs, 90000);
  core.creditUniqueEncounterTime(copy, catalog, zoneId, 2048 * tuning.intervalMs, { offline: false, contentTimeMs: start });
  const active = copy.uniqueEncounters?.active;
  assert(active && active.rewardBaseId);
  assert.equal(active.record.seed, core.uniqueEncounterSeed(seed, active.occurrenceId, "combat"));
  assert.equal(active.record.startHp100, null);
  return { copy, attempt: active };
}
