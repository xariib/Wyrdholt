import { describe, expect, it, vi } from "vitest";
import { CONTENT, FORGE_V1 } from "@emberbound/game-content";
import { SLOT_ORDER } from "@emberbound/shared-types";
import {
  Prng, advanceAdventure, applyCommand, applyPendingBuild, canUseItem, cloneProfile, createInstance, createProfile, currentBuild, eligibleForgeIds,
  equippedInstances, fuse, isItemLocked, parseSave, prepareFight, prepareUniqueEncounter, previewBulkSalvage, replayFight,
  resolveHeroStats, selectedUniqueGear, serializeSave, setItemLock, simulateOffline, startRun, uniqueEncounterContentValid,
  uniqueEncounterSeed, upgradeClassGearIfSafe, type Profile,
} from "../src";
import { canDiscoverItem } from "../src/items/inventory";
import { content, newProfile, setLevel, setMastery, withMythicTempoGear } from "./helpers";

const live = { contentTimeMs: 0, offline: false };
const shared = content.forFightVersion(CONTENT.previousSharedUniqueCatalog!.contentVersion);
const classes = CONTENT.classes.filter(cls => cls.implemented).map(cls => cls.id);
const zones = CONTENT.zones.filter(zone => zone.implemented && !zone.hidden).map(zone => zone.id);

function hunter(classId: string) {
  const profile = newProfile(93, classId, classes.find(id => id !== classId)!);
  setLevel(profile, 40);
  setMastery(profile, classId, 25);
  for (const zone of Object.values(profile.adventure.zones)) {
    Object.assign(zone, { unlocked: true, cleared: true, bestStage: 20, milestone: 15 });
  }
  for (const slot of SLOT_ORDER) {
    const item = CONTENT.items.find(item => item.slot === slot && item.classId === classId && item.rarity === "legendary" && canDiscoverItem(item, classId, 40))!;
    profile.equipment[slot] = createInstance(profile, item.id, { isNew: false }).id;
  }
  const tree = content.talentTrees.get(classId)!;
  const tracks = tree.statTracks!.filter(track => track.group === "basic");
  const stats = tracks[0]!.ranks.flatMap((_, rank) => tracks.map(track => track.ranks[rank]!.id)).slice(0, 40);
  const talentIds = [...tree.branches[0]!.nodes.slice(0, 6).map(node => node.id), ...stats];
  expect(applyCommand(profile, content, { type: "setTalents", classId, talentIds }, live).ok).toBe(true);
  return profile;
}

function restore(profile: Profile) {
  const restored = parseSave(serializeSave(profile, 0));
  if (!restored.ok) throw new Error(restored.reason);
  expect(uniqueEncounterContentValid(restored.profile, content)).toBe(true);
  return restored.profile;
}

function arm(profile: Profile, zoneId: string, catalog = content, withQueuedSwitch = false) {
  const run = startRun(profile, catalog, zoneId, "farm", 0);
  let rollIndex = (profile.uniqueEncounters?.rollIndex ?? 0) + 1;
  while (!new Prng(uniqueEncounterSeed(profile.masterSeed, rollIndex, "appearance")).rollBp(100)) rollIndex++;
  profile.uniqueEncounters = { rollIndex: rollIndex - 1, eligibleMs: 59_999, active: null,
    lastResult: profile.uniqueEncounters?.lastResult ?? null };
  advanceAdventure(profile, catalog, 1, live);
  if (withQueuedSwitch) {
    expect(applyCommand(profile, catalog, { type: "setActiveClass", classId: profile.character.alternateClassId }, live))
      .toEqual({ ok: true, queued: true });
  }
  const stage = prepareFight(profile, catalog, run, { ...live, recordEvents: false });
  expect(stage.summary.outcome).toBe("victory");
  return stage.summary.durationMs - run.elapsedMs;
}

describe("class-exclusive encounter progression", () => {
  it("validates the roster, exact slot counts, unique identities and acquisition rules", () => {
    expect(CONTENT.config.uniqueEncounters).toEqual({ intervalMs: 60_000, chanceBp: 100, durationMs: 90_000, strengthBp: { min: 15_000, max: 17_500 } });
    expect(CONTENT.config.offlineCapMs).toBe(86_400_000);
    const all = zones.flatMap(zone => classes.flatMap(classId => {
      const current = content.zone(zone).uniqueEncounter!;
      const archive = shared.zones.get(zone)?.uniqueEncounter;
      if (!archive) expect(["ironroot_pass","moonveil_marsh","frostveil_peaks","sunken_kingdom","hollow_realm","worldtree"]).toContain(zone);
      else expect({ ...current, lootPool: archive.lootPool, classLootPools: undefined }).toEqual(archive);
      const pool = content.uniqueRewardPool(zone, classId).map(id => content.item(id));
      expect(pool).toHaveLength(10);
      expect(SLOT_ORDER.map(slot => pool.filter(item => item.slot === slot).length)).toEqual([2, 1, 2, 2, 1, 2]);
      for (const item of pool) {
        expect(item).toMatchObject({ classId, uniqueEncounterId: current.id, uniqueZoneId: zone,
          rarity: archive ? content.item(archive.lootPool[0]!).rarity : ["moonveil_marsh","ironroot_pass"].includes(zone) ? "epic" : "mythic" });
        expect(item.effect?.description).toBeTruthy();
        expect(item.buildRole).toBeTruthy();
        expect(item.artworkBase).toBeTruthy();
        expect(item.icon).toBeTruthy();
        expect(canDiscoverItem(item, classId, 40)).toBe(false);
        for (const cls of classes) expect(canUseItem(item, cls)).toBe(cls === classId);
      }
      return pool;
    }));
    expect(all.length).toBe(440);
    expect(new Set(all.map(item => item.id)).size).toBe(440);
    expect(new Set(all.map(item => item.name)).size).toBe(440);
    expect(new Set(all.map(item => item.effect?.name)).size).toBe(440);
    expect(CONTENT.items.filter(item => item.uniqueZoneId)).toHaveLength(440);
  });

  it.each(zones.flatMap(zone => classes.map(cls => [zone, cls] as const)))("delivers the same reserved reward foreground and offline in %s as %s", (zoneId, classId) => {
    const current = hunter(classId);
    if (content.zone(zoneId).order >= 5) withMythicTempoGear(current);
    advanceAdventure(current, content, arm(current, zoneId), live);
    const attempt = current.uniqueEncounters!.active!;
    const pool = content.uniqueRewardPool(zoneId, classId);
    expect(attempt.classReward?.classId).toBe(classId);
    expect(attempt.rewardBaseId).toBe(selectedUniqueGear(pool, current.masterSeed, attempt.occurrenceId));
    const offline = restore(current);
    expect(attempt.record.build.classId).toBe(classId);
    const replay = replayFight(content, attempt.record);
    expect(replay.summary.outcome).toBe("victory");
    const result = simulateOffline(offline, content, replay.summary.durationMs, 0);
    advanceAdventure(current, content, replay.summary.durationMs, live);
    expect(result.uniqueResults).toEqual([current.uniqueEncounters!.lastResult]);
    expect(offline.stats.offlineSettlements).toBe(current.stats.offlineSettlements + 1);
    current.stats.offlineSettlements++;
    expect(serializeSave(current, 0)).toEqual(serializeSave(offline, 0));
    const copy = offline.inventory.instances.find(item => item.id === attempt.reservedInstanceId)!;
    expect(copy.baseId).toBe(attempt.rewardBaseId);
    expect(isItemLocked(offline, copy.id)).toBe(true);
    expect(restore(offline).discoveries?.[copy.baseId]?.copies).toBe(1);
    expect(previewBulkSalvage(offline, content, [copy.id]).ok).toBe(false);
  });

  it("holds an already queued class switch until settlement and ignores ownership and discoveries", () => {
    const mage = hunter("mage");
    const duration = arm(mage, "greenfields", content, true);
    const withCollection = cloneProfile(mage);
    const pool = content.uniqueRewardPool("greenfields", "mage");
    for (const id of pool) {
      createInstance(withCollection, id, { isNew: false });
      (withCollection.discoveries ??= {})[id] = { copies: 20, misses: 100 };
    }
    advanceAdventure(mage, content, duration, live);
    advanceAdventure(withCollection, content, duration, live);
    const attempt = mage.uniqueEncounters!.active!;
    expect(attempt.rewardBaseId).toBe(withCollection.uniqueEncounters!.active!.rewardBaseId);
    expect(attempt.classReward?.classId).toBe("mage");
    expect(mage.pending?.activeClassId).toBe(mage.character.alternateClassId);
    expect(applyCommand(mage, content, { type: "setActiveClass", classId: mage.character.alternateClassId }, live).ok).toBe(false);
    const restored = restore(mage);
    expect(restored.uniqueEncounters!.active!.record.build.classId).toBe("mage");
    const fight = prepareUniqueEncounter(content, restored.uniqueEncounters!.active!, true);
    advanceAdventure(restored, content, fight.summary.durationMs, live);
    expect(restored.uniqueEncounters!.lastResult?.reward?.baseId).toBe(attempt.rewardBaseId);
    expect(restored.character.activeClassId).toBe(mage.character.alternateClassId);
  });

  it("catches up multiple independent encounters and stops exactly at the 24-hour offline cap", () => {
    const hero = hunter("ranger");
    const stage = arm(hero, "darkwood");
    advanceAdventure(hero, content, stage, live);
    const offline = restore(hero), capped = restore(hero);
    const oneDay = CONTENT.config.offlineCapMs;
    const results = simulateOffline(offline, content, oneDay, 0).uniqueResults!;
    const longer = simulateOffline(capped, content, oneDay + 3_600_000, 0);
    expect(longer.capped).toBe(true);
    expect(longer.simulatedMs).toBe(oneDay);
    expect(longer.uniqueResults).toEqual(results);
    expect(capped).toEqual(offline);
    expect(results.length).toBeGreaterThan(1);
    const rewards = results.flatMap(result => result.reward ? [result.reward] : []);
    expect(new Set(rewards.map(reward => reward.instanceId)).size).toBe(rewards.length);
    expect(rewards.every(reward => content.uniqueRewardPool("darkwood", "ranger").includes(reward.baseId)
      && isItemLocked(offline, reward.instanceId))).toBe(true);
    expect(restore(offline).uniqueEncounters).toEqual(offline.uniqueEncounters);
  });

  it("delivers twelve consecutive duplicate rolls and preserves every copy and discovery", () => {
    const p = hunter("monk");
    const original = Prng.prototype.nextInt;
    // Feed the bounded reward selection the same legal draw; keep appearance and all combat streams real.
    const rolls = vi.spyOn(Prng.prototype, "nextInt").mockImplementation(function (this: Prng, bound) {
      return bound === 10 ? 7 : original.call(this, bound);
    });
    try {
      const expected = content.uniqueRewardPool("greenfields", "monk")[7]!;
      for (let win = 0; win < 12; win++) {
        const stage = arm(p, "greenfields");
        advanceAdventure(p, content, stage, live);
        const fight = prepareUniqueEncounter(content, p.uniqueEncounters!.active!, false);
        advanceAdventure(p, content, fight.summary.durationMs, live);
        expect(p.uniqueEncounters!.lastResult?.reward?.baseId).toBe(expected);
      }
      const copies = p.inventory.instances.filter(copy => copy.baseId === expected);
      expect(copies).toHaveLength(12);
      expect(copies.every(copy => isItemLocked(p, copy.id))).toBe(true);
      expect(p.discoveries?.[expected]?.copies).toBe(12);
    } finally { rolls.mockRestore(); }
  });

  it.each(classes)("blocks foreign gear for %s across equip, pending, loadout, stats and Forge", classId => {
    const owner = hunter(classId);
    for (const other of classes.filter(id => id !== classId)) {
      const weapon = content.item(content.uniqueRewardPool("greenfields", other)[0]!);
      const copy = createInstance(owner, weapon.id, { isNew: false });
      expect(applyCommand(owner, content, { type: "equip", slot: "weapon", instanceId: copy.id }, live).ok).toBe(false);
      owner.savedLoadouts = { [classId]: { weapon: copy.id } };
      expect(applyCommand(owner, content, { type: "loadout", action: "equip" }, live).ok).toBe(false);
      owner.pending = { equipment: { weapon: copy.id } };
      applyPendingBuild(owner, content);
      expect(owner.equipment.weapon).not.toBe(copy.id);
      const naked = { ...currentBuild(owner), equipment: {} };
      const attempted = { ...naked, equipment: { weapon: copy.id } };
      expect(resolveHeroStats(content, attempted, equippedInstances(owner, attempted)))
        .toEqual(resolveHeroStats(content, naked, new Map()));
      expect(eligibleForgeIds(owner, content, "weapon", weapon.rarity)).not.toContain(copy.id);
      const quantity = FORGE_V1.recipes[weapon.rarity]!.count;
      const materials = Array.from({ length: quantity }, () => createInstance(owner, weapon.id, { isNew: false }).id);
      expect(fuse(owner, content, FORGE_V1, { configVersion: FORGE_V1.version, mode: "configured",
        transactionId: 1, slot: "weapon", rarity: weapon.rarity, instanceIds: materials })).toMatchObject({ ok: false });
    }
    const original = content.item(content.uniqueRewardPool("greenfields", classId)[0]!);
    const myWeapon = createInstance(owner, original.id, { isNew: false });
    expect(applyCommand(owner, content, { type: "equip", slot: "weapon", instanceId: myWeapon.id }, live).ok).toBe(true);
    expect(applyCommand(owner, content, { type: "setActiveClass", classId: owner.character.alternateClassId }, live).ok).toBe(true);
    expect(owner.equipment.weapon).not.toBe(myWeapon.id);
    expect(applyCommand(owner, content, { type: "setActiveClass", classId }, live).ok).toBe(true);
    expect(applyCommand(owner, content, { type: "equip", slot: "weapon", instanceId: myWeapon.id }, live).ok).toBe(true);
  });

  it("preserves archived ownership and active combat, with permanent deterministic legacy binding", () => {
    const old = createProfile(shared, { name: "Archived", activeClassId: "mage", alternateClassId: "monk", nowWallMs: 0, masterSeed: 93 });
    setLevel(old, 40);
    setMastery(old, "mage", 25);
    const original = createInstance(old, "tine_band", { isNew: true });
    old.equipment.ring = original.id;
    old.savedLoadouts = { mage: { ring: original.id }, monk: { ring: original.id } };
    setItemLock(old, original.id, true);
    const duration = arm(old, "greenfields", shared);
    advanceAdventure(old, shared, duration + 300_000 + 1, live);
    const oldAttempt = cloneProfile(old).uniqueEncounters!.active!;
    const migrated = restore(old);
    upgradeClassGearIfSafe(migrated, content);
    expect(migrated.uniqueEncounters!.active).toEqual(oldAttempt);
    expect(migrated.character).toEqual(old.character);
    expect(migrated.adventure).toEqual(old.adventure);
    expect(migrated.savedLoadouts).toEqual({ mage: { ring: original.id }, monk: {} });
    expect(migrated.inventory.instances.find(item => item.id === original.id)).toMatchObject({ ...original, boundClassId: "mage" });
    const once = restore(migrated);
    upgradeClassGearIfSafe(once, content);
    expect(once).toEqual(migrated);
    const fight = prepareUniqueEncounter(content, oldAttempt, false);
    advanceAdventure(once, content, fight.summary.durationMs - oldAttempt.elapsedMs, live);
    expect(once.uniqueEncounters!.lastResult?.reward).toEqual({ baseId: oldAttempt.rewardBaseId, instanceId: oldAttempt.reservedInstanceId });
    expect(restore(once).inventory.instances.find(item => item.id === oldAttempt.reservedInstanceId)?.boundClassId).toBe("mage");
    expect(isItemLocked(once, original.id)).toBe(true);
  });
});
