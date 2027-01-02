import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile } from "@emberbound/game-core";
import { beaconTrail, nextBeacon, letters } from "../src/ui/beaconModel";

const content = new ContentIndex(CONTENT);
const hero = (activeClassId = "ranger") => createProfile(content, {
  name: "Scout", activeClassId, alternateClassId: activeClassId === "mage" ? "monk" : "mage",
  masterSeed: 137, nowWallMs: 1,
});

describe("Beacons", () => {
  it.each(["monk","mage","warrior","ranger"])("reads all eleven routes and their three letters for %s", cls => {
    const p = hero(cls);
    const all = beaconTrail(p,content);
    expect(all).toHaveLength(11);
    for (const { zone, pieces, lights } of all) {
      expect(letters[zone.id]).toHaveLength(3);
      expect(pieces).toHaveLength(10);
      expect(lights).toBe(0);
      expect(pieces.every(p => p.item.classId === cls && p.item.uniqueZoneId === zone.id)).toBe(true);
    }
    expect(nextBeacon(all).zone.id).toBe("greenfields");
    expect(nextBeacon(all,"unknown").zone.id).toBe("greenfields");
    expect(nextBeacon(all,"worldtree").state?.unlocked).toBeFalsy();
  });

  it("counts designs once across inventory and history, keeps the road when switching class", () => {
    const p = hero();
    const pool = content.uniqueRewardPool("greenfields","ranger");
    const state = p.adventure.zones.greenfields!;
    const place = () => beaconTrail(p,content)[0]!;
    state.bestStage = 20;
    createInstance(p,pool[0]!,{ isNew:false });
    createInstance(p,pool[0]!,{ isNew:false });
    p.gearHistory = undefined;
    const before = JSON.stringify(p);
    expect(place()).toMatchObject({ lights:0, count:1 });
    expect(JSON.stringify(p)).toEqual(before);
    state.cleared = true;
    p.gearHistory = pool.slice(0,4).sort();
    expect(place()).toMatchObject({ lights:1, count:4 });
    p.gearHistory = pool.slice(0,5).sort();
    expect(place()).toMatchObject({ lights:2, count:5 });
    p.gearHistory = [...pool].sort();
    expect(place()).toMatchObject({ lights:3, count:10 });
    p.character.activeClassId = "mage";
    expect(place()).toMatchObject({ lights:1, count:0 });
    p.character.activeClassId = "ranger";
    expect(place().lights).toBe(3);
  });
});
