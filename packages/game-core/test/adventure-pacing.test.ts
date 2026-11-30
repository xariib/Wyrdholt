import { describe, expect, it } from "vitest";
import {
  advanceAdventure, applyBp, buildEncounter, combineRuleEffects, parseSave, prepareFight, replayFight,
  serializeSave, simulateOffline, stageReward, startRun, type AdventureEvent,
} from "@emberbound/game-core";
import { content, newProfile, setLevel } from "./helpers";

const prior = content.forFightVersion("emberbound-content/0.11.0-level-skills");
const options = { contentTimeMs: 0, recordEvents: false };

describe("Adventure pacing", () => {
  it("replays the previous Drake's two levels of pressure with its original catalog", () => {
    const released = content.forFightVersion("emberbound-content/0.13.0-build-progression");
    const damage = (index: number, level: number) =>
      buildEncounter(released, "ashen_mountains", index, combineRuleEffects(released, []), level).enemies[0]!.hitDamage100;
    expect(damage(9, 10)).toBe(damage(9, 18));
    expect(damage(9, 18)).toBeGreaterThan(damage(9, 19));
    expect(damage(9, 19)).toBeGreaterThan(damage(9, 20));
    expect(damage(9, 20)).toBe(damage(9, 30));
    expect(damage(8, 15)).toBe(damage(8, 25));
    const p = newProfile();
    p.contentVersion = released.snapshot.contentVersion;
    setLevel(p, 19);
    const run = startRun(p, released, "ashen_mountains", "push", 0);
    run.stageIndex = 9;
    const fight = prepareFight(p, content, run, { ...options, recordEvents: true });
    expect(fight.setup.enemies[0]!.hitDamage100).toBe(damage(9, 19));
    setLevel(p, 20);
    expect(replayFight(content, fight.record).summary).toEqual(fight.summary);
  });

  it.each([24, 25])("pays both stage and cache XP at the fight's starting level %i", level => {
    const p = newProfile();
    setLevel(p, level);
    if (level === 24) p.character.xp = content.levelTotals[24]! - 1;
    const run = startRun(p, content, "greenfields", "push", 0);
    run.stageIndex = 19;
    const fight = prepareFight(p, content, run, options);
    expect(fight.summary.outcome).toBe("victory");
    const { stage, zone } = fight.setup;
    const base = stageReward(content, zone, stage);
    const xp = level === 25 ? applyBp(base.xp, 5_400) : base.xp;
    const cacheXp = level === 25 ? applyBp(zone.cache.xp, 5_400) : zone.cache.xp;
    const events: AdventureEvent[] = [];
    const summary = simulateOffline(p, content, fight.summary.durationMs, 0, { onEvent: e => events.push(e) });
    expect(summary.xp).toBe(xp + cacheXp);
    expect(summary.mastery).toBe(base.mastery + zone.cache.mastery);
    expect(events.find(e => e.type === "fightSettled")).toMatchObject({ xp });
    const cleared = events.find(e => e.type === "zoneCleared");
    expect(cleared).toBeDefined();
    expect(cleared?.cacheXp ?? zone.cache.xp).toBe(cacheXp);
    expect(p.character.level).toBe(25);
  });

  it("settles a saved fight on its released catalog and pays the new rate on the next fight", () => {
    expect(prior.hash).toBe("47f104f7f0a1b60fbcd3ac85dc4b855bd62bff69f5178c731df4a4bd1d706bc3");
    const p = newProfile();
    p.contentVersion = prior.snapshot.contentVersion;
    setLevel(p, 26);
    const run = startRun(p, prior, "greenfields", "trail", 0);
    const fight = prepareFight(p, prior, run, options);
    advanceAdventure(p, prior, 1, { ...options, offline: false });
    const read = parseSave(serializeSave(p, 0));
    if (!read.ok) throw new Error(read.reason);
    const restored = read.profile;
    expect(replayFight(content, fight.record).hash).toBe(replayFight(prior, fight.record).hash);
    const base = stageReward(prior, fight.setup.zone, fight.setup.stage);
    const first = simulateOffline(restored, content, fight.summary.durationMs - 1, 0);
    expect(first.xp).toBe(base.xp);
    expect(restored.contentVersion).toBe(content.snapshot.contentVersion);
    const next = prepareFight(restored, content, restored.adventure.run!, options);
    const second = simulateOffline(restored, content, content.snapshot.config.restMs + next.summary.durationMs, 0);
    expect(second.xp).toBe(applyBp(base.xp, 5_400));
    expect(restored.character.level).toBe(26);
  });
});
