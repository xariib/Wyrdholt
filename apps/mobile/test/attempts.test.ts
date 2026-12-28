/** Push attempt history (C1 retune): stored beside the save, shown on the result screens. */
import { beforeEach, describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, applyCommand, createProfile } from "@emberbound/game-core";
import { attemptHistory, attemptLabel, attemptProgress, buildChanges, buildState, recordAttempt } from "../src/game/attempts";

const content = new ContentIndex(CONTENT);

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

beforeEach(() => {
  (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
});

describe("attempt history", () => {
  const p = createProfile(content, { name: "Tester", activeClassId: "monk", alternateClassId: "mage", masterSeed: 5, nowWallMs: 1_000 });
  const boss = { zoneId: "darkwood", cleared: false, stage: 10, stagesTotal: 10, enemyHp100: 4_100, enemyMaxHp100: 10_000 };

  it("recognizes Attack training even with identical level, Mastery and gear", () => {
    const hero = structuredClone(p);
    recordAttempt(hero, content, boss, "online", 1);
    const attack = content.talentTrees.get("monk")!.statTracks!.find(t => t.name === "Attack")!.ranks[0]!;
    expect(applyCommand(hero, content, { type: "setTalents", classId: "monk", talentIds: [attack.id] }, { contentTimeMs: 1000 }).ok).toBe(true);
    expect(buildChanges(attemptHistory(hero, "darkwood")[0]!, buildState(hero, content), content)).toEqual(["Attack 0 → 1"]);
  });

  it("records attempts per character and zone, newest last, at most 8", () => {
    for (let i = 0; i < 10; i += 1) recordAttempt(p, content, { ...boss, enemyHp100: 5_000 - i * 100 }, "online", i);
    const h = attemptHistory(p, "darkwood");
    expect(h).toHaveLength(8);
    expect(h[h.length - 1]!.enemyLeftBp).toBe(4_100);
    const other = createProfile(content, { name: "Other", activeClassId: "mage", alternateClassId: "monk", masterSeed: 6, nowWallMs: 1_000 });
    expect(attemptHistory(other, "darkwood")).toHaveLength(0);
  });

  it("only compares HP for matching encounters and reports less progress without reversing it", () => {
    const state = { ...buildState(p, content), encounterKey: "catalog/rules/stage" };
    recordAttempt(p, content, boss, "online", 1, state);
    recordAttempt(p, content, { ...boss, enemyHp100: 3261 }, "offline", 2, state);
    recordAttempt(p, content, { ...boss, enemyMaxHp100: 11_000 }, "online", 3, state);
    const [a, b, c] = attemptHistory(p, "darkwood");
    expect(attemptProgress(a, b!)).toBe("Enemy HP 41% → 32.61%");
    expect(attemptProgress(b, a!)).toBe("Enemy HP 32.61% → 41%");
    expect(attemptProgress(b, c!)).toBe("Stage 10");
    expect(attemptProgress(a, { ...b!, stage: 7 })).toBe("Stage 10 → 7");
    expect(buildChanges(a!, b!, content)).toEqual([]);
  });

  it("keeps missing and malformed details neutral even if the visible equipment matches", () => {
    const state = buildState(p, content);
    recordAttempt(p, content, boss, "online", 1, state);
    const old = attemptHistory(p, "darkwood")[0]!;
    delete old.details;
    expect(buildChanges(old, state, content)).toEqual(["Partial build history"]);
    expect(attemptProgress(old, old)).toBe("Stage 10");
    old.details = JSON.parse('{"talentIds":[null],"art":false}');
    expect(buildChanges(old, state, content)).toEqual(["Partial build history"]);
  });

  it("distinguishes paths, skill choices, gear effects and Rift ranks, ignoring talent order", () => {
    const state = buildState(p, content);
    recordAttempt(p, content, boss, "online", 1, state);
    const old = attemptHistory(p, "darkwood")[0]!;
    const path = content.talentTrees.get("monk")!.branches[0]!;
    const ids = path.nodes.slice(0, 2).map(node => node.id);
    const changed = structuredClone(state);
    changed.details!.talentIds = ids;
    expect(buildChanges(old, changed, content)).toEqual([path.name]);
    old.details!.talentIds = ids.slice(0, 1);
    expect(buildChanges(old, changed, content)).toEqual([path.nodes[1]!.name]);
    old.details!.talentIds = ids.slice().reverse();
    expect(buildChanges(old, changed, content)).toEqual([]);
    old.details!.art = "Stillwater Breath R1";
    changed.details!.art = "Stillwater Breath R2";
    old.gear.ring = changed.gear.ring = "ring";
    old.details!.items.ring = "{}";
    changed.details!.items.ring = '{"upgrade":{"level":1}}';
    expect(buildChanges(old, changed, content)).toEqual(["Stillwater Breath R2", "1 gear slot changed"]);
  });

  it("labels Boss, Elite and plain stages, and clears", () => {
    recordAttempt(p, content, boss, "offline", 1);
    recordAttempt(p, content, { ...boss, stage: 5, enemyHp100: 2_500 }, "online", 2);
    recordAttempt(p, content, { ...boss, stage: 3, enemyHp100: 1_000 }, "online", 3);
    recordAttempt(p, content, { ...boss, cleared: true }, "online", 4);
    expect(attemptHistory(p, "darkwood").map((a) => attemptLabel(a, content))).toEqual(["Boss 41%", "Elite (stage 5) 25%", "stage 3 10%", "cleared"]);
  });

  it("describes what changed between two attempts in player terms", () => {
    const before = { ...buildState(p, content), level: 9, rank: 5 };
    recordAttempt(p, content, boss, "online", 1, before);
    const prev = attemptHistory(p, "darkwood")[0]!;
    expect(buildChanges(prev, before, content)).toEqual([]);
    const after = { ...before, level: 10, rank: 7, gear: { ...before.gear, weapon: "bloodletter" } };
    expect(buildChanges(prev, after, content)).toEqual(["level 9 → 10", "Mastery M5 → M7", "1 gear slot changed"]);
  });

  it("works without storage (history is only a convenience)", () => {
    (globalThis as { localStorage?: unknown }).localStorage = undefined;
    expect(() => recordAttempt(p, content, boss, "online", 1)).not.toThrow();
    expect(attemptHistory(p, "darkwood")).toHaveLength(1);
  });

  it("does not display stale results if a later history write exceeds quota", () => {
    recordAttempt(p, content, boss, "online", 1);
    localStorage.setItem = () => { throw new Error("Quota exceeded"); };
    recordAttempt(p, content, { ...boss, stage: 7 }, "online", 2);
    expect(attemptHistory(p, "darkwood").map(a => a.stage)).toEqual([10, 7]);
  });
  it("keeps recording earned progress when optional history contains malformed entries", () => {
    const key = `${p.createdAtWallMs}-${p.masterSeed}`;
    for (const value of [null, [], { [key]: "old" }, { [key]: { darkwood: {} } }, { [key]: { darkwood: [null, {}] } }]) {
      localStorage.setItem("emberbound.attempts.v1", JSON.stringify(value));
      expect(attemptHistory(p, "darkwood")).toEqual([]);
      recordAttempt(p, content, boss, "online", 1);
      expect(attemptHistory(p, "darkwood")).toHaveLength(1);
    }
  });
});
