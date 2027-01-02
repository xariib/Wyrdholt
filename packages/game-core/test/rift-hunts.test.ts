import { describe, expect, it } from "vitest";
import { SLOT_ORDER, type PartyFightRecord } from "@emberbound/shared-types";
import {
  activeBossAttempt, advanceGame, applyCommand, applyPendingBuild, bossProgress, buildEncounter, cloneProfile, combineRuleEffects,
  createInstance, currentBuild, parseSave, partySnapshot, prepareBossFight, prepareSparringFight, replayFight, replayPartyFight, riftUnlocked, riftWindowAt,
  serializeSave, simulateOffline, startRun, validateProfile, type Profile,
} from "@emberbound/game-core";
import { canDiscoverItem } from "../src/items/inventory";
import { content, newProfile, setLevel, setMastery } from "./helpers";

const monday = Date.UTC(2026, 10, 23), tuesday = Date.UTC(2026, 10, 24), friday = Date.UTC(2026, 10, 27);
const iron = "hunt_rift_ironroot", glass = "hunt_rift_glasswing";
const enter = (p: Profile, bossId: string, at: number) =>
  applyCommand(p, content, { type: "startBoss", tier: 1, autoPush: false, bossId }, { contentTimeMs: at });
const train = (p: Profile, artId: string, rank: number) => applyCommand(p, content, { type: "attuneRiftArt", artId, rank }, { contentTimeMs: monday });
function reload(p: Profile) {
  const saved = parseSave(serializeSave(p, monday));
  if (!saved.ok) throw new Error(saved.reason);
  return saved.profile;
}
function geared(cls = "monk", alt = "mage") {
  const p = newProfile(34, cls, alt);
  setLevel(p, 12);
  setMastery(p, cls, 10);
  for (const slot of SLOT_ORDER) {
    const item = content.snapshot.items.find(i => i.classId === cls && i.slot === slot && !i.huntId && i.rarity === "epic")!;
    p.equipment[slot] = createInstance(p, item.id, { isNew: false }).id;
  }
  p.adventure.zones.greenfields!.bestStage = 6;
  return p;
}
function fight(p: Profile) { return prepareBossFight(content, activeBossAttempt(p)!, true)!; }

describe("Rift Hunts and zone guardians", () => {
  it("can still replay a party snapshot from before the Rift catalog", () => {
    const prior = content.forFightVersion("emberbound-content/0.13.0-build-progression");
    const member = (cls: string) => {
      const p = geared(cls, cls === "mage" ? "warrior" : "mage");
      p.contentVersion = prior.snapshot.contentVersion;
      return partySnapshot(prior, cls, 1, p);
    };
    const record: PartyFightRecord = { format: "emberbound-party-fight-record/1", seed: 18, contentHash: prior.socialHash,
      encounter: { kind: "dungeon", id: "briar_vault", wave: 1 }, members: [member("monk"), member("mage"), member("ranger")] };
    expect(replayPartyFight(content, record).hash).toBe(replayPartyFight(prior, record).hash);
  });
  it.each([["greenfields", 9], ["darkwood", 15], ["ashen_mountains", 25]] as const)("raises %s boss pressure progressively and preserves its old replay catalog", (zone, target) => {
    if(zone==="darkwood") {
      const prior=content.forFightVersion("emberbound-content/0.39.0-long-road");
      expect(prior.zone(zone).stages[19]!.levelPressure).toEqual({level:18,damageBpPerLevel:9000});
      expect(content.zone(zone).stages[19]!.levelPressure).toEqual({level:15,damageBpPerLevel:3700});
    }
    const archived = content.forFightVersion("emberbound-content/0.13.0-build-progression");
    expect(archived.hash).toBe("ae981912f2baf844e0b6e56e7914dc180ba89c98744b81b53d39fcc002e9e16f");
    expect(archived.riftArts.size).toBe(0);
    const damage = (level: number) => buildEncounter(content, zone, 19, combineRuleEffects(content, []), level).enemies[0]!.hitDamage100;
    expect(damage(target - 3)).toBeGreaterThan(damage(target - 2));
    expect(damage(target - 1)).toBeGreaterThan(damage(target));
    expect(damage(target + 1)).toBe(damage(target));
    expect(content.zone(zone).stages[19]!.hpBudget).toBeGreaterThan(archived.zone(zone).stages[9]!.hpBudget);
  });

  it("opens at stage six, rotates the daily roster at the UTC boundary and assigns a single drop to the entering class", () => {
    expect(riftWindowAt(tuesday - 1)).toMatchObject({ endsAtMs: tuesday });
    expect(riftWindowAt(tuesday)).toMatchObject({ endsAtMs: tuesday + 86_400_000 });
    expect(riftWindowAt(friday).index).toBe(riftWindowAt(tuesday).index + 3);
    const p = geared();
    p.adventure.zones.greenfields!.bestStage = 5;
    expect(riftUnlocked(p)).toBe(false);
    expect(enter(p, iron, monday).ok).toBe(false);
    p.adventure.zones.greenfields!.bestStage++;
    expect(enter(p, glass, tuesday - 1).ok).toBe(false);
    expect(enter(p, iron, tuesday - 1).ok).toBe(true);
    const actual = fight(p);
    expect(actual.summary.outcome).toBe("victory");
    const copy = reload(p);
    expect(applyCommand(copy, content, { type: "setActiveClass", classId: "mage" }, { contentTimeMs: tuesday }).ok).toBe(true);
    expect(simulateOffline(copy, content, actual.summary.durationMs, tuesday - 1).riftShards).toBe(3);
    expect(copy.rift!.shards).toBe(3);
    expect(copy.character.xp - p.character.xp).toBe(content.hunts.get(iron)!.xp);
    expect(copy.character.masteryXp.monk! - p.character.masteryXp.monk!).toBe(content.hunts.get(iron)!.mastery);
    expect(copy.inventory.instances.at(-1)?.baseId).toBe(content.hunts.get(iron)!.rewards.monk);
    expect(copy.character.huntTalentClasses).toBeUndefined();
    expect(copy.character.activeClassId).toBe("mage");
    expect(bossProgress(reload(copy), iron)?.riftBests?.monk).toEqual({ level: 12, durationMs: actual.summary.durationMs });
    expect(enter(copy, iron, tuesday).ok).toBe(false);
    expect(enter(copy, glass, tuesday).ok).toBe(true);
    expect(enter(copy, glass, tuesday).ok).toBe(false);
    advanceGame(p, content, actual.summary.durationMs, { contentTimeMs: monday, offline: false });
    expect(enter(reload(p), iron, monday).ok).toBe(false);
    expect(enter(p, glass, tuesday).ok).toBe(true);
    simulateOffline(p, content, fight(p).summary.durationMs, tuesday);
    expect(p.rift!.shards).toBe(6);
    expect(enter(p, glass, tuesday).ok).toBe(false);
    expect(enter(p, iron, monday).ok).toBe(false);
    expect(enter(p, iron, friday).ok).toBe(true);
  });

  it("leaves losses retryable and ordinary farming, forging and practice ineligible for exclusive rewards", () => {
    const p = newProfile(34, "mage", "warrior");
    p.adventure.zones.greenfields!.bestStage = 6;
    setLevel(p, 3);
    const before = cloneProfile(p);
    prepareSparringFight(p, content, { bossId: iron, tier: 1 });
    expect(p).toEqual(before);
    expect(enter(p, iron, monday).ok).toBe(true);
    const loss = fight(p);
    expect(loss.summary.outcome).toBe("defeat");
    simulateOffline(p, content, loss.summary.durationMs, monday);
    expect(p.rift!.shards).toBe(0);
    expect(p.inventory.instances).toHaveLength(0);
    expect(enter(reload(p), iron, monday).ok).toBe(true);
    const items = content.snapshot.items.filter(item => !item.promotionBase && item.huntId && content.hunts.get(item.huntId)?.rift);
    expect(items).toHaveLength(16);
    for (const item of items) expect(canDiscoverItem(item, item.classId!, 30)).toBe(false);
  });

  it.each(["warrior", "monk", "mage", "ranger"])("gives %s two different functional arts and three usable ranks", cls => {
    const p = geared(cls, cls === "mage" ? "warrior" : "mage");
    expect(enter(p, iron, monday).ok).toBe(true);
    const initial = fight(p);
    simulateOffline(p, content, initial.summary.durationMs, monday);
    const arts = [...content.riftArts.values()].filter(art => art.classId === cls);
    expect(arts).toHaveLength(2);
    p.rift!.shards = 60;
    for (const art of arts) {
      for (const rank of [1, 2, 3]) {
        expect(train(p, art.id, rank).ok).toBe(true);
        const paid = p.rift!.shards;
        expect(train(p, art.id, rank).ok).toBe(true);
        expect(p.rift!.shards).toBe(paid);
        const practice = prepareSparringFight(p, content, { bossId: iron, tier: 1 });
        expect(practice.hero.mechanics).toContainEqual(art.ranks[rank - 1]!.mechanic);
        expect(practice.record.build.riftArt).toEqual({ id: art.id, rank });
        expect(replayFight(content, practice.record).summary).toEqual(practice.summary);
      }
    }
    expect(p.rift!.shards).toBe(0);
    expect(train(p, arts[0]!.id, 3).ok).toBe(true);
    expect(reload(p).rift).toEqual(p.rift);
  });

  it("locks the current art rank until the fight ends and rejects a mismatched save, overspend or unlearned class", () => {
    const p = geared();
    expect(enter(p, iron, monday).ok).toBe(true);
    simulateOffline(p, content, fight(p).summary.durationMs, monday);
    const art = "monk_rift_breath";
    expect(train(p, art, 1).ok).toBe(false);
    p.rift!.shards = 15;
    expect(train(p, "ranger_rift_volley", 1).ok).toBe(false);
    expect(train(p, art, 3).ok).toBe(false);
    expect(train(p, art, 1).ok).toBe(true);
    applyPendingBuild(p, content);
    expect(enter(p, glass, tuesday).ok).toBe(true);
    const original = fight(p);
    expect(train(p, art, 2)).toMatchObject({ ok: true, queued: true });
    expect(currentBuild(p).riftArt).toEqual({ id: art, rank: 1 });
    expect(train(p, art, 2).ok).toBe(true);
    expect(p.rift!.shards).toBe(0);
    const loaded = reload(p);
    expect(fight(loaded).events).toEqual(original.events);
    simulateOffline(loaded, content, original.summary.durationMs, tuesday);
    expect(currentBuild(loaded).riftArt).toEqual({ id: art, rank: 2 });
    const adventure = startRun(loaded, content, "greenfields", "trail", 0);
    adventure.phase = "fight";
    loaded.rift!.shards = 15;
    expect(train(loaded, art, 3)).toEqual({ ok: true, queued: true });
    expect(currentBuild(reload(loaded)).riftArt?.rank).toBe(2);
    expect(applyCommand(loaded, content, { type: "setTalents", classId: "monk", talentIds: [] }, { contentTimeMs: tuesday }).ok).toBe(true);
    expect(reload(loaded).schema).toBe(8);
    const malformed = cloneProfile(loaded);
    malformed.schema = 7;
    expect(validateProfile(malformed)).toBeTruthy();
    malformed.schema = 8;
    malformed.rift!.shards = -1;
    expect(parseSave(serializeSave(malformed, tuesday)).ok).toBe(false);
  });
});
