import { describe, expect, it } from "vitest";
import {
  applyCommand, beginSpecials, buriedProgress, cloneProfile, createInstance, elderCommand, fieldMissionBoard, FIRST_FIELD_EVENT,
  forgeLantern, isPathCommand, parseSave, pathsContentValid, replayDelve, replayPathBattle, serializeSave, settleLibrary,
  type BuriedAction, type Profile,
} from "@emberbound/game-core";
import { content, newProfile, setLevel, setMastery } from "./helpers";

function player(cls = "warrior", count = 3, seed = 13) {
  const p = newProfile(seed, cls, cls === "mage" ? "monk" : "mage");
  setLevel(p, 11);
  setMastery(p, cls, 7);
  Object.assign(p.adventure.zones.greenfields!, { bestStage: 20, cleared: true, completions: 2 });
  for (const item of content.snapshot.items.filter(x => x.classId === cls && x.rarity === "rare" && x.minEncounterLevel <= 5)) {
    p.equipment[item.slot] ??= createInstance(p, item.id, { isNew: false }).id;
  }
  for (const room of ([0, 1, 2] as const).slice(0, count)) {
    command(p, { action: "start", id: "forge", difficulty: 0, room, curses: [] });
    const f = p.paths!.active!.fight!;
    const fight = replayPathBattle(content, f.record, f.input, false);
    command(p, { action: "finish" }, f.at + fight.summary.durationMs);
  }
  return p;
}

function command(p: Profile, action: BuriedAction | { action: "finish" }
  | { action: "start"; id: "forge"; difficulty: 0; room: 0 | 1 | 2; curses: [] }, at = p.paths?.lastAt ?? 0) {
  const input = { ...action, revision: p.paths?.revision ?? 0 };
  const result = applyCommand(p, content, { type: "paths", input }, { contentTimeMs: at });
  if (!result.ok) throw Error(result.error);
  const save = parseSave(serializeSave(p, at));
  if (!save.ok) throw Error(save.reason);
  return input;
}

function next(p: Profile) {
  const f = p.paths!.buried!.fight!;
  const battle = replayDelve(content, f.record, f.route);
  command(p, { action: "resolveDelve" }, f.at + battle.summary.durationMs);
  return battle;
}

describe("The Buried Forge", () => {
  it("uses Brann’s durable homecoming and all three workshop seals, preserving old saves until entry", () => {
    const p = player("mage", 2);
    expect(p.schema).toBe(13);
    expect(buriedProgress(p, content).clue).toContain("The Foundry");
    const before = cloneProfile(p);
    expect(() => command(p, { action: "delve", route: 0 })).toThrow("The Foundry");
    expect(p).toEqual(before);
    const ready = player();
    ready.adventure.zones.greenfields!.completions = 1;
    expect(() => command(ready, { action: "delve", route: 1 })).toThrow("Brann");
    ready.adventure.zones.greenfields!.cleared = false;
    expect(() => command(ready, { action: "delve", route: 1 })).toThrow("Greenfields");
    expect(ready.paths?.buried).toBeUndefined();
  });

  it("rejects premature, stale, parallel or forged commands and pins the fight across reloads", () => {
    const p = player();
    for (const bad of [{ action: "delve", route: 2 }, { action: "delve" }, { action: "resolveDelve", win: true }]) {
      expect(isPathCommand({ revision: 6, ...bad })).toBe(false);
    }
    const old = command(p, { action: "delve", route: 0 });
    expect(p.schema).toBe(18);
    expect(p.special).toBeUndefined();
    expect(p.elder).toBeUndefined();
    const at = p.paths!.lastAt;
    const save = parseSave(serializeSave(p, at));
    if (!save.ok) throw Error(save.reason);
    expect(pathsContentValid(save.profile, content, at)).toBe(true);
    const f = save.profile.paths!.buried!.fight!;
    expect(() => replayDelve(content, f.record, 1)).toThrow();
    const before = cloneProfile(p);
    expect(() => command(p, { action: "resolveDelve" })).toThrow("Still fighting");
    expect(() => command(p, { action: "start", id: "forge", difficulty: 0, room: 0, curses: [] })).toThrow();
    expect(() => command(p, { action: "delve", route: 1 })).toThrow();
    expect(applyCommand(p, content, { type: "paths", input: old }, { contentTimeMs: at }).ok).toBe(false);
    expect(p).toEqual(before);
    for (const change of [(profile: Profile) => profile.paths!.buried!.fight!.route = 1,
      (profile: Profile) => profile.paths!.buried!.cleared[0] = 10,
      (profile: Profile) => profile.paths!.buried!.fight!.record.build.characterLevel++,
      (profile: Profile) => profile.paths!.buried!.fight!.record.seed++,
      (profile: Profile) => delete profile.paths!.buried,
      (profile: Profile) => profile.adventure.zones.greenfields!.completions = 1]) {
      const bad = cloneProfile(p);
      change(bad);
      expect(parseSave(serializeSave(bad, at)).ok).toBe(false);
    }
    p.equipment = {};
    expect(next(p)).toEqual(next(save.profile));
  });

  it("keeps every earned checkpoint and the same seed across defeat, retreat and retry", () => {
    const p = player();
    command(p, { action: "delve", route: 0 });
    next(p);
    p.equipment = {};
    setLevel(p, 1);
    setMastery(p, "warrior", 1);
    command(p, { action: "delve", route: 0 });
    const loss = next(p);
    expect(loss.summary.outcome).not.toBe("victory");
    expect(p.paths?.buried?.cleared).toEqual([1, 0]);
    command(p, { action: "delve", route: 0 });
    command(p, { action: "leaveDelve" });
    command(p, { action: "delve", route: 0 });
    expect(next(p)).toEqual(loss);
  });

  it("migrates Elder research saves on entry and keeps the earned ranks in the fight snapshot", () => {
    const p = player("mage", 3, 40);
    const now = FIRST_FIELD_EVENT + 14 * 86400000;
    p.clock.lastSettledWallMs = now;
    p.gold = 500000;
    beginSpecials(p, content, now);
    p.elderSparks = p.special!.eventSparks = 24;
    p.special!.priorEvents = [{ event: 0, points: 750 }];
    p.fieldMissions = { ...fieldMissionBoard(p, now).state, totalDailyClaims: 75 };
    expect(elderCommand(p, { action: "unlock", id: "worldtree", revision: 0 })).toBeUndefined();
    for (const input of [{ action: "unlock", slot: 0, revision: 0 },
      { action: "start", slot: 0, id: "ancientKnowledge", revision: 1 }] as const) {
      expect(applyCommand(p, content, { type: "research", input }, { contentTimeMs: now }).ok).toBe(true);
    }
    settleLibrary(p, now + 6 * 3600000);
    p.clock.lastSettledWallMs = now + 6 * 3600000;
    expect(p.schema).toBe(17);
    expect(parseSave(serializeSave(p, p.clock.lastSettledWallMs)).ok).toBe(true);
    command(p, { action: "delve", route: 1 }, p.clock.lastSettledWallMs);
    expect(p.schema).toBe(18);
    expect(next(p).record.build.elder?.[0]?.study).toEqual([1, 0, 0]);
    expect(p.elderSparks).toBe(14);
  });

  it.each(["warrior", "mage", "monk", "ranger"])("completes both routes as %s without duplicate loot or Farm changes", cls => {
    const p = player(cls);
    applyCommand(p, content, { type: "startFarm", zoneId: "greenfields" }, { contentTimeMs: p.paths!.lastAt });
    const before = cloneProfile(p);
    expect(buriedProgress(p, content).stories).toHaveLength(1);
    for (const route of [0, 1] as const) {
      for (let step = 0; step < 10; step++) {
        command(p, { action: "delve", route });
        const fight = next(p);
        expect(fight.summary.outcome).toBe("victory");
        expect(fight.setup.stage.index).toBe(step);
        if (step === 9) {
          expect(fight.setup.enemies[0]!.name).toBe("The Hollow Smith");
          const effects = fight.events!.filter(e => e.type === "status").map(e => e.status);
          expect(effects).toContain("gathering_charge");
          expect(effects).toContain(route === 0 ? "frost_mantle" : "drake_eruption");
        }
        expect(forgeLantern(p)).toBe(route === 1 || step === 9);
      }
      expect(() => command(p, { action: "delve", route })).toThrow("Route complete");
    }
    expect(buriedProgress(p, content).stories).toHaveLength(5);
    expect(p.paths?.buried?.cleared).toEqual([10, 10]);
    expect(p.adventure).toEqual(before.adventure);
    expect(p.gold).toBe(before.gold);
    expect(p.inventory).toEqual(before.inventory);
    expect(p.paths?.waystones).toBe(before.paths?.waystones);
    expect(p.paths?.progress).toEqual(before.paths?.progress);
    expect(p.paths?.receipt).toEqual(before.paths?.receipt);
  });
});
