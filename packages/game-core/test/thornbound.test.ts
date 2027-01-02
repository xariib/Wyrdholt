import { describe, expect, it } from "vitest";
import {
  collectionForge, collectionRegions, collectionSource, eligibleForgeIds, isItemLocked, parseSave,
  previewSalvage, serializeSave,
} from "@emberbound/game-core";
import { canDiscoverItem } from "../src/items/inventory";
import { previewLootCleanup, setLootRule } from "../src/items/lootRules";
import { eligibleItems } from "../src/loot/loot";
import { preparePathBattle, replayPathBattle } from "../src/paths/battle";
import { grantThornbound } from "../src/paths/thornbound";
import { content, newProfile } from "./helpers";

const worldtree = content.forFightVersion("emberbound-content/0.32.0-worldtree");
const classes = ["monk", "mage", "warrior", "ranger"];

describe("Thornbound Ring", () => {
  it("preserves the prior Worldtree combat hashes and cannot pay out from an archived catalog", () => {
    expect(worldtree.hash).toBe("015131a647e6ffcfc7693270b086dd33bb234e65702a8765e6f726ebf0f18cd9");
    expect(worldtree.bossHash).toBe("ed3dd25e07c3a8b5b5e2a7521849f93288cb249b73236db38f84f87398e7b90a");
    const p = newProfile();
    const before = serializeSave(p, 0);
    expect(grantThornbound(p, worldtree, 123, "monk")).toBeUndefined();
    expect(grantThornbound(p, content, 123, "ranger")).toBeUndefined();
    expect(serializeSave(p, 0)).toEqual(before);
  });

  it.each(classes)("reserves the first %s copy and delivers duplicates without consuming Farm RNG", cls => {
    const p = newProfile(29, cls, cls === "mage" ? "monk" : "mage");
    const before = structuredClone(p.adventure);
    const id = "thornbound_ring_" + cls;
    for (const seed of [0, 0xffffffff]) expect(grantThornbound(p, content, seed, cls)).toBe(id);
    const [first, next] = p.inventory.instances.slice(-2);
    expect(first?.isNew && next?.isNew).toBe(true);
    expect(first?.provenance?.source).toBe("last_stand");
    expect(p.stats.itemsFound).toBe(2);
    expect(p.adventure).toEqual(before);
    expect(isItemLocked(p, first!.id)).toBe(true);
    expect(previewSalvage(p, content, first!.id).ok).toBe(false);
    expect(eligibleForgeIds(p, content, "ring", "epic")).toEqual([next!.id]);
    const restored = parseSave(serializeSave(p, 0));
    if (!restored.ok) throw new Error(restored.reason);
    // Informational provenance is omitted by compact saves. The item itself
    // must keep its exclusive source and survive automatic loot rules.
    expect(serializeSave(restored.profile, 0)).toEqual(serializeSave(p, 0));
    expect(isItemLocked(restored.profile, first!.id)).toBe(true);
    expect(setLootRule(restored.profile, content, "epic", "salvage").ok).toBe(true);
    expect(previewLootCleanup(restored.profile, content).salvaged).toBe(0);
  });

  it.each(classes)("keeps %s ordinary drops, caches and Forge pools unchanged", cls => {
    const item = content.item("thornbound_ring_" + cls);
    expect(collectionSource(content, item)).toMatchObject({ kind: "path", label: "The Last Stand" });
    expect(collectionForge(content, item, newProfile())).toBeUndefined();
    expect(collectionRegions(content, item, cls, 40)).toEqual([]);
    expect(canDiscoverItem(item, cls, 40)).toBe(false);
    for (const level of [1, 5, 9, 20, 40]) {
      expect(eligibleItems(content, "epic", level, cls, level).map(i => i.id))
        .toEqual(eligibleItems(worldtree, "epic", level, cls, level).map(i => i.id));
    }
  });

  it.each(classes)("replays %s Briar Reprisal with a three-second cooldown", cls => {
    const p = newProfile(29, cls, cls === "mage" ? "monk" : "mage");
    grantThornbound(p, content, 19, cls);
    p.equipment.ring = p.inventory.instances.at(-1)!.id;
    const fight = preparePathBattle(p, content, { seed: 123, stage: 5, role: "elite", difficulty: 0, hp100: null });
    const hits = fight.events!.filter(e => e.type === "hit" && e.via === "briar_reprisal_" + cls);
    expect(hits.length).toBeGreaterThan(1);
    for (let i = 1; i < hits.length; i++) expect(hits[i]!.t - hits[i-1]!.t).toBeGreaterThanOrEqual(3000);
    expect(replayPathBattle(content, fight.record, fight.pathInput)).toEqual(fight);
  });
});
