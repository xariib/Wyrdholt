import { describe, expect, it } from "vitest";
import {
  applyCommand, challengeCrest, challengeJournal, CHALLENGE_IDS, CHALLENGE_PROJECTS, createLibrary, JOURNAL_GOLD, parseSave, PATH_CURSES,
  PATH_IDS, SALVAGE_RULES_VERSION, serializeSave, type Command, type PathId, type PathProgress, type Profile,
} from "../src";
import { claimJournal } from "../src/paths/journal";
import { grantThornbound } from "../src/paths/thornbound";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

function history() {
  const p = newProfile(11, "warrior", "mage");
  p.paths = { lastAt: 0, revision: 1, waystones: 0, wyrdsteel: 0, misses: 0, shrine: {}, progress: {} };
  for (const id of PATH_IDS) {
    p.paths.progress[id] = { wins: 0, tiers: 0, dailies: 0, paidDay: -1, best: 0, deeds: [] };
  }
  return p;
}

function record(p: Profile, id: PathId, updates: Partial<PathProgress>) {
  Object.assign(p.paths!.progress[id]!, updates);
}

function entry(p: Profile, id: PathId, key: string) {
  return challengeCrest(p, id).distinctions.find(d => d.id === id + "/crest/" + key)!;
}

describe("Challenge Journal crests", () => {
  it("adds 28 distinct marks without writing to a pre-Paths save or the paid ledger", () => {
    const p = newProfile();
    const before = serializeSave(p, 0);
    const marks = PATH_IDS.flatMap(id => {
      const { distinctions, level } = challengeCrest(p, id);
      expect(level).toBe(0);
      expect(distinctions).toHaveLength(7);
      expect(challengeJournal(p, id)).toHaveLength(12);
      return distinctions;
    });
    expect(new Set(marks.map(d => d.name)).size).toBe(28);
    expect(new Set(marks.map(d => d.id)).size).toBe(28);
    expect(marks.every(d => d.hint && d.current === 0 && !d.earned && d.target > 0)).toBe(true);
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("does not mistake lifetime deeds for a single run, an unlocked room for a clear or a tier for a victory condition", () => {
    const p = history();
    record(p, "path", { deeds: ["wolf", "raid", "ford"], dailies: 6, wins: 6, tiers: 1 });
    record(p, "stand", { best: 25, dailies: 7 });
    record(p, "vault", { deeds: [...PATH_CURSES], best: 4, wins: 50, tiers: 5 });
    record(p, "forge", { deeds: ["room1", "room0", "warrior", "mage"], wins: 2, tiers: 1 });
    expect(entry(p, "path", "fork").current).toBe(1);
    expect(entry(p, "path", "detours").current).toBe(1);
    expect(challengeCrest(p, "path").level).toBe(0);
    expect(challengeCrest(p, "stand").level).toBe(2);
    expect(entry(p, "stand", "gaol").earned).toBe(false);
    expect(challengeCrest(p, "vault").level).toBe(3);
    expect(entry(p, "vault", "five").current).toBe(4);
    expect(entry(p, "vault", "mirror").earned).toBe(false);
    expect(entry(p, "forge", "workshops").current).toBe(2);
    record(p, "forge", { deeds: ["room1", "room0", "room2", "warrior", "mage"], wins: 3 });
    p.paths!.buried = { cleared: [10, 4] };
    expect(entry(p, "forge", "slate").current).toBe(4);
    expect(entry(p, "forge", "lantern").current).toBe(1);
  });

  it("counts completed research levels only in their own chapter and exactly once", () => {
    for (const id of CHALLENGE_IDS) {
      const p = history();
      p.library = createLibrary(0);
      const { path, maxLevel } = CHALLENGE_PROJECTS[id];
      const { target } = entry(p, path, id);
      expect(target).toBeLessThanOrEqual(maxLevel);
      p.library.levels[id] = target - 1;
      expect(challengeCrest(p, path).level).toBe(0);
      p.library.levels[id] = target;
      expect(challengeCrest(p, path).level).toBe(1);
      p.library.levels[id] = maxLevel;
      expect(PATH_IDS.reduce((sum, chapter) => sum + challengeCrest(p, chapter).level, 0)).toBe(1);
    }
  });

  it("caps all four crests at seven while the original 12 bits pay exactly once", () => {
    const p = history();
    p.library = createLibrary(0);
    for (const id of CHALLENGE_IDS) p.library.levels[id] = 5;
    p.gearHistory = ["thornbound_ring_mage", "thornbound_ring_warrior"];
    p.paths!.buried = { cleared: [10, 10] };
    record(p, "path", { deeds: ["wolf", "boar", "ford", "raid", "sentinels"] });
    record(p, "stand", { best: 50 });
    record(p, "forge", { deeds: ["room0", "room1", "room2", "warrior", "mage"] });
    record(p, "vault", { deeds: [...PATH_CURSES], best: 6 });
    for (const id of PATH_IDS) {
      record(p, id, { hidden: true, wins: 58, tiers: 5, dailies: 20 });
      const before = structuredClone(p);
      const crest = challengeCrest(p, id);
      expect(crest.level).toBe(7);
      expect(crest.distinctions.every(d => d.earned && d.current === d.target)).toBe(true);
      expect(p).toEqual(before);
      expect(claimJournal(p, id)).toBeUndefined();
      expect(p.paths!.progress[id]!.claimed).toBe(4095);
      expect(claimJournal(p, id)).toBe("No Journal rewards ready.");
      expect(p.gold).toBe(before.gold + 12 * JOURNAL_GOLD);
      expect(challengeCrest(p, id)).toEqual(crest);
    }
  });

  const classes = ["monk", "mage", "ranger", "warrior"];
  const pairs = classes.flatMap((first, i) => classes.slice(i + 1).map(second => ({ first, second })));
  it.each(pairs)("keeps both $first and $second ring discoveries on a legacy character after switching, salvage and reload", ({ first, second }) => {
    const p = newProfile(12, first, second);
    p.adventure.zones.greenfields!.bestStage = 6;
    setLevel(p, 50);
    expect(p.gearHistory).toBeUndefined();
    let time = 0;
    const play = (command: Command) => {
      const result = applyCommand(p, content, command, { contentTimeMs: time });
      if (!result.ok) throw Error(result.error);
    };
    function clearStand() {
      withLegendaryLadderGear(p);
      play({ type: "paths", input: { action: "start", revision: p.paths?.revision ?? 0, id: "stand", difficulty: 0, room: 0, curses: [] } });
      for (let wave = 1; wave <= 50; wave++) {
        const run = p.paths!.active!;
        if (!run.fight) play({ type: "paths", input: { action: "choose", revision: p.paths!.revision, choice: run.hp * 2 < run.maxHp ? "heal" : "attack" } });
        time += 60_000;
        play({ type: "paths", input: { action: "finish", revision: p.paths!.revision } });
      }
      expect(p.paths!.receipt!.item).toBe("thornbound_ring_" + p.character.activeClassId);
    }
    clearStand();
    grantThornbound(p, content, 1, first);
    expect(entry(p, "stand", "rings").current).toBe(1);
    play({ type: "setActiveClass", classId: second });
    clearStand();
    expect(entry(p, "stand", "rings").earned).toBe(true);
    const rings = () => p.inventory.instances.filter(item => item.baseId.startsWith("thornbound_ring_"));
    for (const { id } of rings()) {
      play({ type: "setItemLock", instanceId: id, locked: false });
      play({ type: "salvage", input: { instanceId: id, rulesVersion: SALVAGE_RULES_VERSION, expectedGold: 100 } });
    }
    expect(rings()).toHaveLength(0);
    const restored = parseSave(serializeSave(p, time));
    if (!restored.ok) throw Error(restored.reason);
    expect(entry(restored.profile, "stand", "rings").earned).toBe(true);
  });
});
