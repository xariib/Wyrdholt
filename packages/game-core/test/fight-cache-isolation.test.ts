import { describe, expect, it } from "vitest";
import { FightCache, heroStatsFor, prepareFight, replayFight, startRun } from "@emberbound/game-core";
import { content, newProfile, withLegacyStarterGear } from "./helpers";

describe("replacing a profile invalidates combat caches", () => {
  it.each([true, false])("cannot transfer cached gear strength between backups (strong first=%s)", strongFirst => {
    const first = withLegacyStarterGear(newProfile(17, "warrior", "mage")), second = withLegacyStarterGear(newProfile(17, "warrior", "mage"));
    const strong = strongFirst ? first : second;
    strong.inventory.instances.find(i => i.id === strong.equipment.weapon)!.baseId = "kingsfall";
    const cache = new FightCache();
    const oldStats = heroStatsFor(first, content, cache);
    const expected = heroStatsFor(second, content);
    expect(oldStats.attack100).not.toBe(expected.attack100);
    cache.clearFights(); // Restore/reset/catch-up calls this before publishing a replacement.
    expect(heroStatsFor(second, content, cache)).toEqual(expected);
    const run = startRun(second, content, "greenfields", "trail", 0);
    const cached = prepareFight(second, content, run, { contentTimeMs: 0, recordEvents: true, cache });
    const uncached = prepareFight(second, content, run, { contentTimeMs: 0, recordEvents: true });
    expect(cached.summary).toEqual(uncached.summary);
    expect(cached.events).toEqual(uncached.events);
  });
});

describe("combat identity of an owned copy", () => {
  const options = { contentTimeMs: 0, recordEvents: true };
  it("uses the current base even if an instance ID was reused", () => {
    const p = withLegacyStarterGear(newProfile(17, "warrior", "mage"));
    const run = startRun(p, content, "greenfields", "trail", 0);
    const cache = new FightCache();
    const warmed = prepareFight(p, content, run, { ...options, cache });
    const copy = p.inventory.instances.find(i => i.id === p.equipment.weapon)!;
    copy.baseId = "kingsfall";
    const expected = prepareFight(p, content, run, options);
    expect(warmed.hero.attack100).not.toBe(expected.hero.attack100);
    expect(heroStatsFor(p, content, cache)).toEqual(expected.hero);
    for (const reuseFights of [true, false]) {
      const after = prepareFight(p, content, run, { ...options, cache, reuseFights });
      expect(after.hero).toEqual(expected.hero);
      expect(after.record).toEqual(expected.record);
      expect(after.events).toEqual(expected.events);
    }
  });

  it.each([true, false])("detaches all bonus fields from future edits (logged=%s)", recordEvents => {
    const p = withLegacyStarterGear(newProfile(17, "warrior", "mage"));
    const run = startRun(p, content, "greenfields", "trail", 0);
    const copy = p.inventory.instances.find(i => i.id === p.equipment.weapon)!;
    copy.modifiers = ["first"];
    copy.upgrade = { level: 1 };
    copy.rolls = { a: 2, b: 4 };
    copy.seasonal = { seasonId: "test", state: { stacks: 3 } };
    const cache = new FightCache();
    const prepare = () => prepareFight(p, content, run, { ...options, recordEvents, cache });
    const original = prepare();
    const snapshot = structuredClone(original.record);
    const sameHero = original.hero;
    copy.rolls = { b: 4, a: 2 };
    copy.isNew = !copy.isNew;
    expect(prepare()).toBe(original);
    const changes = [
      () => { copy.modifiers![0] = "second"; },
      () => { copy.rolls!.a = 3; },
      () => { copy.upgrade!.level++; },
      () => { copy.seasonal!.state.stacks!++; },
    ];
    let previous = original;
    for (const change of changes) {
      change();
      const next = prepare();
      expect(next).not.toBe(previous);
      expect(next.hero).not.toBe(previous.hero);
      expect(next.record.itemInstances.find(item => item.id === copy.id)).toEqual(copy);
      expect(next.hero).toEqual(sameHero); // Markers carry no stats in the 0.28 catalog.
      expect(prepare()).toBe(next);
      previous = next;
    }
    expect(original.record).toEqual(snapshot);
    const replay = replayFight(content, snapshot);
    // The full replay always records events. Fast-forward intentionally records none.
    expect(replay.summary.eventCount).toBe(replay.events.length);
    expect(original.summary).toEqual({ ...replay.summary, eventCount: recordEvents ? replay.events.length : 0 });
    if (recordEvents) expect(replay.events).toEqual(original.events);
    else expect(original.events).toBeNull();
  });
});
