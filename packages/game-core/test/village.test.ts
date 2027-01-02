import { describe, expect, it } from "vitest";
import { CONTENT, VILLAGE_CHAPTERS } from "@emberbound/game-content";
import { serializeSave, villageLevel, villageVisit, type Profile } from "@emberbound/game-core";
import { content, newProfile } from "./helpers";

function resident(level: number) {
  const p = newProfile();
  for (const chapter of VILLAGE_CHAPTERS.slice(0, level)) {
    Object.assign(p.adventure.zones[chapter.zoneId]!, { cleared: true, unlocked: true, completions: 1 });
  }
  return p;
}

describe("village history", () => {
  it("binds each chapter to one playable region without adding anything to the combat catalog", () => {
    expect(CONTENT).not.toHaveProperty("village");
    const zones = [...content.zones.values()].filter(z => !z.hidden && z.id !== "moonveil_marsh" && z.id !== "ironroot_pass").sort((a, b) => a.order - b.order);
    expect(VILLAGE_CHAPTERS.map(c => c.zoneId)).toEqual(zones.map(z => z.id));
    expect(new Set(VILLAGE_CHAPTERS.map(c => c.name)).size).toBe(9);
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])("restores step %i on first visit, with no change to the profile", level => {
    const p = resident(level);
    const before = serializeSave(p, 0);
    expect(villageLevel(p)).toBe(level);
    VILLAGE_CHAPTERS.forEach((chapter, i) => {
      expect(villageVisit(p, content, chapter.zoneId)).toMatchObject({
        available: i <= level, discovered: i < level, cleared: i < level, complete: false,
      });
    });
    expect(serializeSave(p, 0)).toEqual(before);
  });

  it("reveals the discovery after the second elite, without crediting a failed boss attempt", () => {
    const p = resident(1);
    const z = p.adventure.zones.darkwood!;
    z.bestStage = 10;
    expect(villageVisit(p, content, "darkwood").discovered).toBe(false);
    z.milestone = 10;
    z.bestStage = 20;
    expect(villageVisit(p, content, "darkwood")).toMatchObject({ discovered: true, cleared: false });
    expect(villageLevel(p)).toBe(1);
  });

  it("credits sparse older saves and ignores hidden or unrelated zones", () => {
    const p = resident(0);
    p.adventure.zones.test_grounds = { ...p.adventure.zones.greenfields!, cleared: true };
    expect(villageLevel(p)).toBe(0);
    p.adventure.zones.wisp_fen!.cleared = true;
    expect(villageLevel(p)).toBe(4);
    expect(villageVisit(p, content, "darkwood").cleared).toBe(true);
    expect(villageVisit(p, content, "wisp_fen").achieved).toBe(1);
  });

  it("allows farm victories and recorded ladder victories to resolve the villagers' requests", () => {
    const p = resident(5);
    p.adventure.zones.greenfields!.completions = 2;
    p.adventure.zones.wisp_fen!.completions = 9;
    p.ashenKing = { version: 1, highestClearedTier: 3, attemptCount: 3, active: null, lastResult: null };
    const hunt = { ...p.ashenKing, highestClearedTier: 0 };
    p.longTerm = { version: 1, ladders: { hunt_gloamweaver: hunt } };
    expect(villageVisit(p, content, "greenfields")).toMatchObject({ achieved: 2, complete: true });
    expect(villageVisit(p, content, "wisp_fen")).toMatchObject({ achieved: 3, complete: true });
    expect(villageVisit(p, content, "ashen_mountains")).toMatchObject({ achieved: 1, complete: true });
    expect(villageVisit(p, content, "darkwood").complete).toBe(false);
    for (const history of [{ huntCompletedWeek: 0 }, { huntCompletedDay: 0 }]) {
      p.longTerm.ladders.hunt_gloamweaver = { ...hunt, ...history };
      expect(villageVisit(p, content, "darkwood").complete).toBe(true);
    }
  });

  it("recognizes Bell Keeper gear for any class after salvage, excluding failed drops and other uniques", () => {
    const p: Profile = resident(5);
    for (const item of content.items.values()) {
      if (!item.uniqueEncounterId) continue;
      p.discoveries = { [item.id]: { copies: 0, misses: 1 } };
      expect(villageVisit(p, content, "cinder_spire").complete).toBe(false);
      p.discoveries[item.id]!.copies++;
      expect(villageVisit(p, content, "cinder_spire").complete).toBe(item.uniqueEncounterId === "bell_keeper");
    }
    expect(p.inventory.instances).toHaveLength(0);
  });
});
