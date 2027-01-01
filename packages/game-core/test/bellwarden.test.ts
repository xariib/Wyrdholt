import { describe, expect, it } from "vitest";
import {
  partySnapshot, replayBellwarden, ReplayMismatchError, runBellwarden,
} from "@emberbound/game-core";
import { clone, content, newProfile, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

function starter(classId = "mage") {
  return newProfile(1, classId, classId === "mage" ? "monk" : "mage");
}

describe("Bellwarden expedition", () => {
  it.each(["monk", "mage", "warrior", "ranger"])("replays all phases from a detached %s snapshot", classId => {
    const profile = starter(classId);
    const before = clone(profile);
    const member = partySnapshot(content, "solo", 3, profile);
    for (const phase of [1, 2, 3] as const) {
      for (const seed of [0, 1, 0xffffffff]) {
        const fight = runBellwarden(content, member, phase, seed);
        const hp = fight.summary.enemies.reduce((n, enemy) => n + enemy.maxHp100, 0);
        const lost = fight.summary.enemies.reduce((n, enemy) => n + enemy.maxHp100 - enemy.hp100, 0);
        expect(fight.progress).toBe(Math.floor(100 * lost / hp));
        expect(fight.progress).toBeGreaterThan(0);
        expect(fight.progress === 100).toBe(fight.summary.outcome === "victory");
        expect(replayBellwarden(content, clone(fight.record))).toEqual(fight);
      }
    }
    expect(profile).toEqual(before);
  });

  it("counts two attacking choristers and allows split attacks before the first kill", () => {
    const profile = starter("ranger");
    setLevel(profile, 6);
    setMastery(profile, "ranger", 5);
    const member = partySnapshot(content, "solo", 1, profile);
    const { events } = runBellwarden(content, member, 1, 1);
    expect(events.filter(e => e.type === "spawn").map(e => e.actor)).toEqual(["hero", "e0", "e1", "e2"]);
    for (const src of ["e0", "e1", "e2"]) {
      expect(events.some(e => e.type === "attack" && e.src === src)).toBe(true);
    }
    expect(events.slice(0, events.findIndex(e => e.type === "death"))
      .some(e => e.type === "hit" && e.via === "split_arrow" && e.tgt === "e1")).toBe(true);
  });

  it("alternates direct guards while Burn keeps ticking", () => {
    const { events, summary } = runBellwarden(content, partySnapshot(content, "solo", 1, starter()), 2, 1);
    const guards = events.filter(e => e.type === "status" && String(e.status).startsWith("mirror_"));
    expect(guards.slice(0, 3).map(e => [e.t, e.status])).toEqual([
      [0, "mirror_physical"], [2500, "mirror_magic"], [5000, "mirror_physical"],
    ]);
    expect(summary.counters.procs.mirror_magic).toBeGreaterThan(0);
    expect(events.some(e => e.t > 2500 && e.t < 5000 && e.type === "tick" && e.status === "burn")).toBe(true);
  });

  it("resolves one warned surge and awards partial progress on defeat", () => {
    const fight = runBellwarden(content, partySnapshot(content, "solo", 1, starter()), 3, 1);
    const { events } = fight;
    expect(events.some(e => e.type === "tick" && e.status === "death_knell")).toBe(true);
    const warning = events.find(e => e.type === "status" && e.status === "tidal_surge")!;
    expect(warning.until).toBe(warning.t + 2000);
    expect(events.filter(e => e.via === "tidal_surge")).toMatchObject([
      { type: "hit", tgt: "hero", t: warning.until },
    ]);
    expect(fight.summary.outcome).toBe("defeat");
    expect(fight.progress).toBe(88);
  });

  it("cancels the burst when a geared hero finishes during the warning", () => {
    const profile = withLegendaryLadderGear(starter());
    setLevel(profile, 12);
    setMastery(profile, "mage", 12);
    const fight = runBellwarden(content, partySnapshot(content, "solo", 2, profile), 3, 1);
    expect(fight.events.some(e => e.status === "tidal_surge" && e.reason === "boss_down")).toBe(true);
    expect(fight.events.some(e => e.via === "tidal_surge")).toBe(false);
    expect(fight.progress).toBe(100);
    profile.equipment = {};
    expect(replayBellwarden(content, clone(fight.record))).toEqual(fight);
  });

  it("rejects foreign rules, non-uint32 seeds, unrecognized phases and seasonal bonuses", () => {
    const { record } = runBellwarden(content, partySnapshot(content, "solo", 1, starter()), 2, 1);
    for (const patch of [{ format: "old" }, { contentHash: "old" }, { phase: 4 }, { seed: -1 }, { seed: 1.5 }]) {
      expect(() => replayBellwarden(content, Object.assign(clone(record), patch))).toThrow(ReplayMismatchError);
    }
    record.member.build.seasonRelicAttackBp = 100;
    expect(() => replayBellwarden(content, record)).toThrow(ReplayMismatchError);
  });
});
