import { describe, expect, it } from "vitest";
import { SLOT_ORDER, type SlotId } from "@emberbound/shared-types";
import {
  ANCIENT_PRICES, ANCIENT_RULES_VERSION, ANCIENT_SAVE_SCHEMA_VERSION, ANCIENT_SETS,
  activeRegalia, regaliaView, ancientContentValid, ancientPiece, ancientQuote, ancientRing, ancientWeapon, applyCommand,
  awakenedItem, canAwaken, cloneProfile, collectionForge, collectionRegions, collectionSource,
  createInstance, eligibleForgeIds, findInstance, heroStatsFor, isAncientOrder, isItemLocked, parseSave,
  prepareFight, previewSalvage, replayFight, replayPathBattle, runBuildLab, serializeSave, setItemLock,
  socketCapacity, startGearHistory, startRun, type AncientOrder, type Profile,
} from "../src";
import { canDiscoverItem } from "../src/items/inventory";
import { eligibleItems } from "../src/loot/loot";
import { withMythicTempoGear, content, newProfile, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

const previous = content.forFightVersion("emberbound-content/0.33.0-four-paths");
const classes = ["warrior", "mage", "ranger", "monk"];
const opts = { contentTimeMs: 0, recordEvents: true };
type Action<T = AncientOrder> = T extends AncientOrder ? Omit<T, "revision" | "classId"> : never;
function order(p: Profile, action: Action): AncientOrder {
  return { ...action, revision: p.paths?.revision ?? 0, classId: p.character.activeClassId };
}
function buy(p: Profile, action: Action) {
  const cmd = order(p, action);
  const result = applyCommand(p, content, { type: "ancient", input: cmd }, { contentTimeMs: p.paths?.lastAt ?? 0 });
  if (!result.ok) throw Error(result.error);
  return cmd;
}
function restore(p: Profile) {
  const saved = parseSave(serializeSave(p, 0));
  if (!saved.ok) throw Error(saved.reason);
  return saved.profile;
}
/** Funded fixture for the spending and equipment tests. The acquisition test
 * below earns real Wyrdsteel through the ordinary Path command pipeline. */
function funded(cls = "warrior", seed = 12) {
  const p = newProfile(seed, cls, cls === "mage" ? "monk" : "mage");
  setLevel(p, 40);
  setMastery(p, cls, 25);
  p.adventure.zones.greenfields!.bestStage = 20;
  startGearHistory(p, content);
  p.schema = 13;
  p.paths = { lastAt: 0, revision: 8000, misses: 0, waystones: 0, wyrdsteel: 4000, shrine: {},
    progress: { forge: { wins: 4000, dailies: 0, tiers: 3, best: 0, paidDay: -1, deeds: [] } } };
  return p;
}

describe("The Ancient Forge", () => {
  it.each(classes)("pins the %s transformation to one class and never changes combat",cls=>{
    const p=funded(cls);
    expect(ancientQuote(p,content,order(p,{action:"regalia"})).ok).toBe(false);
    withMythicTempoGear(p);
    expect(regaliaView(p,content).count).toBe(6);
    const run=startRun(p,content,"greenfields","push",0);
    run.phase="fight";
    run.stageIndex=19;
    const battle=prepareFight(p,content,run,opts);
    const first=buy(p,{action:"regalia"});
    const q=restore(p);
    expect(activeRegalia(q)).toBe(cls);
    expect(prepareFight(q,content,q.adventure.run!,opts)).toEqual(battle);
    expect(ancientQuote(q,content,first).ok).toBe(false);
    expect(ancientQuote(q,content,order(q,{action:"regalia"})).ok).toBe(false);
    buy(q,{action:"transform",enabled:false});
    expect(activeRegalia(restore(q))).toBeUndefined();
    buy(q,{action:"transform",enabled:true});
    expect(restore(q).paths!.wyrdsteel).toBe(3960);
    const fake=cloneProfile(q);
    fake.ancient!.regalia![q.character.alternateClassId]=true;
    expect(parseSave(serializeSave(fake,0)).ok).toBe(false);
    q.character.activeClassId=q.character.alternateClassId;
    expect(activeRegalia(q)).toBeUndefined();
  });
  it("preserves prior Adventure, Boss and social hashes and replays the original Last Stand ring", () => {
    expect(previous.hash).toBe("199844cb5d855c5dd8cb63b33ac16c13b56e92a16ca8fd939452cb6b86c9b757");
    expect(previous.bossHash).toBe("0f58e5bf3fc8874531ee079490bf538c96f388ef4e3352d7367870a5006cea36");
    expect(previous.socialHash).toBe("8e2045289d063bf922092c92ffb6d74f98bc27b1a12ad101b940bbb3b3cfe5f1");
    expect(previous.gearSets.size).toBe(7);
    expect(content.forFightVersion("emberbound-content/0.34.0-ancient-forge").gearSets.size).toBe(11);
    const p = newProfile(11, "warrior", "mage");
    p.contentVersion = previous.snapshot.contentVersion;
    p.equipment.ring = createInstance(p, "thornbound_ring_warrior", { isNew: false }).id;
    const run = startRun(p, previous, "greenfields", "push", 0);
    run.stageIndex = 5;
    run.phase = "fight";
    const original = prepareFight(p, previous, run, opts);
    expect(prepareFight(restore(p), content, run, opts)).toEqual(original);
    expect(replayFight(content, original.record).events).toEqual(original.events);
    p.contentVersion = content.snapshot.contentVersion;
    const now = prepareFight(p, content, run, opts);
    expect(now.events).toEqual(original.events);
    expect(now.summary).toEqual(original.summary);
    expect(now.hero.activeEffects.map(e => e.name)).toContain("Briar Reprisal");
  });

  it("spends actual earned Wyrdsteel once after a retry, without touching combat RNG", () => {
    const p = withLegendaryLadderGear(newProfile(3, "warrior", "mage"));
    setLevel(p, 40);
    p.adventure.zones.greenfields!.bestStage = 20;
    for (let day = 0; day < 10; day++) {
      const t = day * 86400000;
      expect(applyCommand(p, content, { type: "paths", input: { revision: p.paths?.revision ?? 0, action: "start",
        id: "forge", difficulty: 0, room: 0, curses: [] } }, { contentTimeMs: t }).ok).toBe(true);
      const f = p.paths!.active!.fight!;
      const end = t + replayPathBattle(content, f.record, f.input, false).summary.durationMs;
      expect(applyCommand(p, content, { type: "paths", input: { revision: p.paths!.revision, action: "finish" } },
        { contentTimeMs: end }).ok).toBe(true);
    }
    const before = cloneProfile(p);
    const input = buy(p, { action: "random", set: "molten" });
    expect(p.paths!.wyrdsteel).toBe(before.paths!.wyrdsteel - 10);
    expect(p.adventure).toEqual(before.adventure);
    expect(p.masterSeed).toBe(before.masterSeed);
    expect(p.schema).toBe(ANCIENT_SAVE_SCHEMA_VERSION);
    const loaded = restore(p);
    const after = serializeSave(loaded, 0);
    expect(applyCommand(loaded, content, { type: "ancient", input }, { contentTimeMs: p.paths!.lastAt }).ok).toBe(false);
    expect(serializeSave(loaded, 0)).toEqual(after);
  });

  it("excludes 104 permanent definitions from normal drops, milestones, salvage and Forge outputs", () => {
    const designs = content.snapshot.items.filter(item => item.ancient);
    expect(designs).toHaveLength(104);
    const p = funded();
    for (const item of designs) {
      expect(collectionSource(content, item).kind).toBe("ancient");
      expect(collectionForge(content, item, p)).toBeUndefined();
      expect(collectionRegions(content, item, item.classId!, 40)).toEqual([]);
      expect(canDiscoverItem(item, item.classId!, 40)).toBe(false);
    }
    for (const cls of classes) for (const rarity of ["legendary", "mythic"]) {
      expect(eligibleItems(content, rarity, 40, cls, 40).map(i => i.id))
        .toEqual(eligibleItems(previous, rarity, 40, cls, 40).map(i => i.id));
    }
    buy(p, { action: "piece", set: "wayfarer", slot: "head" });
    const copy = p.inventory.instances.at(-1)!;
    expect(isItemLocked(p, copy.id)).toBe(true);
    setItemLock(p, copy.id, false);
    expect(eligibleForgeIds(p, content)).not.toContain(copy.id);
    expect(previewSalvage(p, content, copy.id).ok).toBe(false);
  });

  it("draws only missing pieces in the chosen set over 100 seeds without leaking the next roll", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const p = funded("ranger", seed);
      const input = { action: "random", set: "crimson" } as const;
      const before = serializeSave(p, 0);
      expect(ancientQuote(p, content, order(p, input))).toEqual({ ok: true, cost: 10 });
      expect(serializeSave(p, 0)).toEqual(before);
      const second = restore(p);
      const ids = new Set<string>();
      for (let n = 0; n < 6; n++) {
        buy(p, input);
        buy(second, input);
        expect(p.ancient!.last).toEqual(second.ancient!.last);
        expect(p.ancient!.last!.baseId).toContain("ancient_crimson_");
        ids.add(p.ancient!.last!.baseId);
        if (!n) seen.add(p.ancient!.last!.baseId);
      }
      expect(ids.size).toBe(6);
      expect(() => buy(p, input)).toThrow();
      expect(ancientContentValid(restore(p), content)).toBe(true);
    }
    expect(seen.size).toBe(6);
  });

  it("binds paid designs to the selected class and rolls back stale, invalid or unaffordable attempts", () => {
    const p = funded();
    const before = serializeSave(p, 0);
    for (const input of [
      { revision: p.paths!.revision, classId: "mage", action: "weapon" },
      { revision: p.paths!.revision - 1, classId: "warrior", action: "ring" },
      { revision: p.paths!.revision, classId: "warrior", action: "glow", enabled: true },
    ] as const) {
      expect(applyCommand(p, content, { type: "ancient", input }, opts).ok).toBe(false);
    }
    expect(isAncientOrder({ ...order(p, { action: "weapon" }), cost: 1 })).toBe(false);
    expect(isAncientOrder({ ...order(p, { action: "ring" }), classId: "constructor" })).toBe(false);
    expect(isAncientOrder({ ...order(p, { action: "ring" }), action: "piece", set: "thornbound", slot: "amulet" })).toBe(false);
    expect(serializeSave(p, 0)).toEqual(before);
    p.paths!.wyrdsteel = 9;
    const low = cloneProfile(p);
    expect(() => buy(p, { action: "random", set: "wayfarer" })).toThrow();
    expect(p).toEqual(low);
  });

  it("charges exact prices, preserves ownership and locks, toggles cosmetic Aurora without combat power", () => {
    const p = funded();
    buy(p, { action: "weapon" });
    expect(p.ancient!.last!.baseId).toBe(ancientWeapon("warrior"));
    buy(p, { action: "ring" });
    expect(p.ancient!.last!.baseId).toBe(ancientRing("warrior"));
    buy(p, { action: "piece", set: "thornbound", slot: "ring" });
    buy(p, { action: "random", set: "thornbound" });
    const before = heroStatsFor(p, content);
    buy(p, { action: "aurora" });
    expect(p.ancient!.aurora).toBe(true);
    buy(p, { action: "glow", enabled: false });
    expect(p.ancient!.aurora).toBe(false);
    expect(() => buy(p, { action: "aurora" })).toThrow();
    expect(() => buy(p, { action: "weapon" })).toThrow();
    expect(heroStatsFor(p, content)).toEqual(before);
    expect(p.paths!.wyrdsteel).toBe(4000 - 215);
    expect(p.ancient!.spent).toBe(215);
    expect(restore(p)).toEqual(p);
    const bad = (change: (p: Profile) => void) => {
      const copy = cloneProfile(p);
      change(copy);
      expect(parseSave(serializeSave(copy, 0)).ok).toBe(false);
    };
    bad(c => { c.ancient!.spent--; });
    bad(c => { c.ancient!.rolls++; });
    bad(c => { c.paths!.wyrdsteel++; });
    bad(c => { delete c.ancient; });
    bad(c => { c.schema--; });
    bad(c => { c.inventory.instances.at(-1)!.ancientOrder = "piece"; });
  });
});

describe("Ancient equipment and Awakening", () => {
  it.each(classes)("resolves all four complete %s sets, their talents, 2+4 mixes and the class weapon", cls => {
    const p = funded(cls);
    const all: Partial<Record<string, Partial<Record<SlotId, number>>>> = {};
    for (const set of ANCIENT_SETS) {
      p.equipment = {};
      for (const [i, slot] of SLOT_ORDER.entries()) {
        buy(p, { action: "piece", set, slot });
        const item = content.item(ancientPiece(set, slot, cls));
        p.equipment[slot] = p.ancient!.last!.id;
        const effects = heroStatsFor(p, content).activeEffects.map(e => e.name);
        const rules = content.gearSets.get(set)!;
        expect(effects.includes(item.effect!.name)).toBe(i >= 1);
        expect(effects.includes(rules.four.name)).toBe(i >= 3);
        expect(effects.includes(rules.six.name)).toBe(i === 5);
        expect(effects.includes(rules.complete.name)).toBe(i === 5);
      }
      all[set] = p.equipment;
      const run = startRun(p, content, "worldtree", "farm", 0);
      run.stageIndex = 19;
      const fight = prepareFight(p, content, run, opts);
      expect(fight.record.rulesVersion).toBe(ANCIENT_RULES_VERSION);
      expect(replayFight(content, fight.record).events).toEqual(fight.events);
    }
    for (const a of ANCIENT_SETS) for (const b of ANCIENT_SETS) {
      if (a === b) continue;
      p.equipment = { ...all[a], weapon: all[b]!.weapon, head: all[b]!.head };
      const effects = heroStatsFor(p, content).activeEffects.map(e => e.name);
      expect(effects).toContain(content.gearSets.get(a)!.four.name);
      expect(effects).not.toContain(content.gearSets.get(a)!.six.name);
      expect(effects).not.toContain(content.gearSets.get(b)!.four.name);
      expect(effects).toContain(content.item(ancientPiece(b, "weapon", cls)).effect!.name);
    }
    buy(p, { action: "weapon" });
    p.equipment.weapon = p.ancient!.last!.id;
    buy(p, { action: "ring" });
    p.equipment.ring = p.ancient!.last!.id;
    const hero = heroStatsFor(p, content);
    expect(hero.activeEffects.map(e => e.name)).toContain(content.item(ancientWeapon(cls)).effect!.name);
    expect(ancientContentValid(restore(p), content)).toBe(true);
  });

  it("keeps copy ID, tempering, loadouts and safe combat timing while promoting a Legendary", () => {
    const p = funded();
    buy(p, { action: "piece", set: "wayfarer", slot: "weapon" });
    const copy = p.inventory.instances.at(-1)!;
    const def = content.item(copy.baseId);
    p.equipment.weapon = copy.id;
    expect(applyCommand(p, content, { type: "loadout", action: "save", slot: 1 }, opts).ok).toBe(true);
    expect(applyCommand(p, content, { type: "temper", input: { id: copy.id, baseId: copy.baseId, from: null, to: "vitality" } }, opts).ok).toBe(true);
    const run = startRun(p, content, "greenfields", "push", 0);
    run.phase = "fight";
    const original = prepareFight(p, content, run, opts);
    expect(canAwaken(p, content, copy)).toBe(false);
    expect(() => buy(p, { action: "awaken", id: copy.id })).toThrow();
    expect(prepareFight(p, content, run, opts)).toEqual(original);
    run.phase = "rest";
    expect(canAwaken(p, content, copy)).toBe(true);
    const upgraded = awakenedItem(def);
    expect(upgraded.stats.attack).toBe(40);
    expect(def.stats.attack).toBe(35);
    expect(socketCapacity(def, copy)).toBe(1);
    buy(p, { action: "awaken", id: copy.id });
    expect(p.ancient!.spent).toBe(ANCIENT_PRICES.piece + ANCIENT_PRICES.awaken);
    expect(socketCapacity(def, copy)).toBe(3);
    expect(copy.awakened).toBe(true);
    expect(copy.tempering).toBe("vitality");
    expect(p.savedLoadouts!.warrior!.weapon).toBe(copy.id);
    expect(isItemLocked(p, copy.id)).toBe(true);
    expect(() => buy(p, { action: "awaken", id: copy.id })).toThrow();
    const loaded = restore(p);
    expect(findInstance(loaded, copy.id)).toEqual(copy);
    const later = prepareFight(loaded, content, loaded.adventure.run!, opts);
    expect(later.hero.attack100).toBeGreaterThan(original.hero.attack100);
    expect(replayFight(content, original.record).events).toEqual(original.events);
    expect(replayFight(content, later.record).events).toEqual(later.events);
  });

  it("permits future equipment and Awakening in the Build Lab without spending or permanent edits", () => {
    const p = funded();
    const before = serializeSave(p, 0);
    const build = { gear: { weapon: ancientWeapon("warrior"), ring: ancientRing("warrior") }, awakened: { weapon: true } };
    const request = { mode: "fight", zoneId: "worldtree", stageIndex: 19, atMs: 0, seed: 33, build } as const;
    const future = runBuildLab(p, content, request);
    expect(future.owned).toBe(false);
    expect(future.selection).toBeUndefined();
    const weapon = future.snapshot.itemInstances.find(item => item.baseId === build.gear.weapon)!;
    expect(weapon.awakened).toBe(true);
    expect(socketCapacity(content.item(build.gear.ring))).toBe(2);
    expect(replayFight(content, future.snapshot).events).toEqual(future.fight!.events);
    expect(() => runBuildLab(p, content, { ...request, build: { gear: { weapon: "wayfarer_blade" }, awakened: { weapon: true } } })).toThrow();
    expect(serializeSave(p, 0)).toEqual(before);
  });
});
