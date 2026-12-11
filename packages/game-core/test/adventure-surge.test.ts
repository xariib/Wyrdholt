import { describe, expect, it } from "vitest";
import { advanceGame, cloneProfile, FightCache, MANA_SURGE, parseSave, prepareFight, replayFight, serializeSave, simulateOffline, startRun } from "@emberbound/game-core";
import { content, newProfile, run, setLevel, setMastery, withLegacyStarterGear } from "./helpers";

const clock = { contentTimeMs: 0, recordEvents: true, offline: false };
function fixture() {
  const p = withLegacyStarterGear(newProfile(17, "mage", "monk"));
  setLevel(p, 16);
  setMastery(p, "mage", 7);
  run(p, { type: "devUnlockZones" });
  const stage = startRun(p, content, "darkwood", "push", 0);
  stage.stageIndex = 8;
  stage.phase = "fight";
  const command = { type: "channelMana", runIndex: stage.runIndex, stageIndex: stage.stageIndex } as const;
  return { p, stage, command };
}

describe("Channel Mana in Adventure", () => {
  it("uses the current fight clock and rejects early, duplicate, stale and resting inputs", () => {
    const { p, stage, command } = fixture();
    advanceGame(p, content, MANA_SURGE.chargeMs - 1, clock);
    expect(run(p, command).ok).toBe(false);
    advanceGame(p, content, 1, clock);
    expect(run(p, { ...command, runIndex: stage.runIndex + 1 }).ok).toBe(false);
    expect(run(p, { ...command, stageIndex: stage.stageIndex - 1 }).ok).toBe(false);
    expect(run(p, command).ok).toBe(true);
    expect(stage.surgeAtMs).toBe(2000);
    expect(run(p, command).ok).toBe(false);
    const charged = prepareFight(p, content, stage, clock);
    advanceGame(p, content, charged.summary.durationMs - stage.elapsedMs, clock);
    expect(stage.surgeAtMs).toBeUndefined();
    expect(run(p, command).ok).toBe(false);
    advanceGame(p, content, stage.restMs + MANA_SURGE.chargeMs, clock);
    expect(run(p, { ...command, stageIndex: stage.stageIndex }).ok).toBe(true);
  });

  it("preserves the log through a simultaneous attack, reschedules the windup, expires and replays", () => {
    const { p, stage, command } = fixture();
    const options = { ...clock, cache: new FightCache() };
    const base = prepareFight(p, content, stage, options);
    const attacks = base.events!.filter(e => e.type === "attack" && e.src === "hero");
    const at = attacks[2]!.t;
    advanceGame(p, content, at, options);
    expect(run(p, command).ok).toBe(true);
    const charged = prepareFight(p, content, stage, options);
    expect(charged.key).not.toBe(base.key);
    const events = charged.events!;
    const start = events.findIndex(e => e.type === "status" && e.status === MANA_SURGE.statusId);
    expect(events.slice(0, start)).toEqual(base.events!.filter(e => e.t <= at));
    expect(events[start]).toMatchObject({ t: at, until: at + 4000, haste: 5000 });
    expect(events).toContainEqual({ type: "status_end", t: at + 4000, tgt: "hero", status: MANA_SURGE.statusId });
    const during = events.filter(e => e.type === "attack" && e.src === "hero" && e.t > at);
    const baseInterval = attacks[2]!.t - attacks[1]!.t;
    expect(Math.abs((during[0]!.t - at) * 1.5 - baseInterval)).toBeLessThan(2);
    const after = during.filter(e => e.t > at + 4000);
    expect(after[1]!.t - after[0]!.t).toBe(baseInterval);
    expect(replayFight(content, charged.record)).toMatchObject({ events, summary: charged.summary });
    expect(() => replayFight(content, { ...base.record, surgeAtMs: at })).toThrow();
    expect(() => replayFight(content, { ...charged.record, surgeAtMs: 1999 })).toThrow();
  });

  it("settles the saved action identically live and offline, and reads saves without the input", () => {
    const { p, stage, command } = fixture();
    expect(parseSave(serializeSave(p, 0)).ok).toBe(true);
    advanceGame(p, content, 2215, clock);
    expect(run(p, command).ok).toBe(true);
    const parsed = parseSave(serializeSave(p, 2215));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.profile.adventure.run?.surgeAtMs).toBe(2215);
    const fight = prepareFight(p, content, stage, clock);
    const offline = parsed.profile;
    const remaining = fight.summary.durationMs - 2215;
    advanceGame(p, content, remaining, clock);
    simulateOffline(offline, content, remaining, 0);
    expect(offline.adventure.run).toEqual(p.adventure.run);
    expect(offline.gold).toBe(p.gold);
    expect(offline.character).toEqual(p.character);
    const corrupt = cloneProfile(p);
    corrupt.adventure.run!.surgeAtMs = -1;
    expect(parseSave(serializeSave(corrupt, 0))).toMatchObject({ ok: false, reason: "invalid:run-mana-surge" });
  });
});
