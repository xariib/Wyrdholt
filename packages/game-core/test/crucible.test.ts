import { describe, expect, it } from "vitest";
import {
  compareCrucibleScores, CRUCIBLE_PINS, cruciblePin, crucibleSparksFor, CRUCIBLE_ARMS, CRUCIBLE_BOONS, CRUCIBLE_CLASSES, CRUCIBLE_LEVEL, CRUCIBLE_MASTERY,
  crucibleOffers, crucibleResetAt, crucibleWeekAt, prepareCrucibleWave, recordCrucibleBest, replayCrucible,
  verifyCrucible, type CrucibleBoon, type CrucibleClass, type CrucibleSubmission,
} from "../src/crucible";
import { readyArms } from "../src/crucible/catalog";
import { applyBp } from "../src/math/fixed";
import { replayPathBattle } from "../src/paths/battle";
import { ReplayMismatchError } from "../src/replay/replay";
import { clone, content } from "./helpers";

const balanced: CrucibleBoon[] = ["edge", "renewal", "heart", "hunt", "roots", "feast"];
const defensive: CrucibleBoon[] = ["roots", "hunt", "edge", "feast", "heart", "renewal"];
function attempt(week: number, classId: CrucibleClass, count = 16, policy = balanced): CrucibleSubmission {
  const choices = Array.from({ length: count }, (_, i) => {
    const offers = crucibleOffers(week, (i + 1) * 3);
    return policy.find(id => offers.includes(id))!;
  });
  return { week, classId, choices };
}

describe("The Crucible", () => {
  it("wears only the highest current-week pin without granting more Sparks", () => {
    expect(CRUCIBLE_PINS.map(p => p.wave)).toEqual([30, 35, 40, 45, 50]);
    expect(cruciblePin(0)).toBeUndefined();
    for (let completed = 25; completed <= 50; completed++) {
      expect(cruciblePin(completed)).toBe(CRUCIBLE_PINS[Math.floor((completed - 30) / 5)]);
      expect(crucibleSparksFor({ completed, durationMs: 1, enemyHp100: 0 })).toBe(8);
    }
  });

  it("uses the same seed, six fixed items and Mastery for all contenders, with no account input", () => {
    const reference = replayCrucible(content, attempt(2951, "warrior"));
    for (const id of CRUCIBLE_CLASSES) {
      const input = attempt(2951, id);
      const run = replayCrucible(content, input);
      const fight = prepareCrucibleWave(content, input, 1);
      expect(fight.hero.level).toBe(CRUCIBLE_LEVEL);
      expect(fight.hero.masteryRank).toBe(CRUCIBLE_MASTERY);
      expect(fight.record.itemInstances).toHaveLength(6);
      expect(fight.record.build).toEqual({
        classId: id, masteryXp: 3310, characterLevel: 7, artifactId: null,
        equipment: { weapon: 1, head: 2, chest: 3, gloves: 4, boots: 5, ring: 6 },
      });
      expect(run.seed).toBe(reference.seed);
      expect(run.waves).toHaveLength(50);
      expect(run.status).toBe("victory");
      expect(run.score.enemyHp100).toBe(0);
      expect(run.score.durationMs).toBe(run.waves.reduce((sum, w) => sum + w.durationMs, 0));
      for (const { wave, input } of run.waves) {
        const { seed, stage, difficulty } = reference.waves[wave - 1]!.input;
        const role = wave % 10 === 0 ? "boss" : wave % 5 === 0 ? "elite" : "normal";
        expect(input).toMatchObject({ seed, stage, difficulty, role });
      }
    }
  });

  it("waits at each choice, then reproduces old fights and every event from detached inputs", () => {
    const input = attempt(2951, "ranger");
    const complete = replayCrucible(content, input);
    for (let i = 0; i < 16; i++) {
      const prefix = attempt(2951, "ranger", i);
      const partial = replayCrucible(content, prefix);
      expect(partial.status).toBe("choice");
      expect(partial.waves).toEqual(complete.waves.slice(0, 3 * (i + 1)));
      expect(new Set(partial.offers).size).toBe(3);
      expect(partial.offers).toContain(input.choices[i]);
    }
    for (const n of [1, 5, 10, 25, 50]) {
      const fight = prepareCrucibleWave(content, input, n);
      expect(fight.events?.length).toBeGreaterThan(0);
      expect(replayPathBattle(content, clone(fight.record), clone(fight.pathInput))).toEqual(fight);
      expect(fight.summary.durationMs).toBe(complete.waves[n - 1]!.durationMs);
      expect(fight.summary.hero.hp100).toBe(complete.waves[n - 1]!.hpLeft100);
    }
  });

  it("charges across waves at the exact millisecond and spends each activation once", () => {
    const spent = { eclipse: 0, guardian: 0, blood: 0 };
    expect(readyArms(44999, spent)).toEqual([]);
    expect(readyArms(45000, spent)).toEqual(["eclipse"]);
    expect(readyArms(50000, spent)).toEqual(["guardian"]);
    expect(readyArms(55000, spent)).toEqual(["blood"]);
    expect(readyArms(55000, spent)).toEqual([]);
    expect(readyArms(89999, spent)).toEqual([]);
    expect(readyArms(90000, spent)).toEqual(["eclipse"]);
    const queued = { eclipse: 0, guardian: 0, blood: 0 };
    expect(readyArms(105000, queued)).toEqual(["eclipse", "guardian", "blood"]);
    expect(readyArms(105001, queued)).toEqual(["eclipse", "guardian"]);
    expect(readyArms(105002, queued)).toEqual([]);
  });

  it("applies the charged attack, armor and life drain to real Path waves", () => {
    const input = attempt(2952, "mage", 6, defensive);
    const run = replayCrucible(content, input);
    const { eclipse, guardian, blood } = CRUCIBLE_ARMS;
    for (const [id, arm] of Object.entries(CRUCIBLE_ARMS)) {
      const first = run.waves.find(w => w.arms.some(name => name === id))!;
      expect(first.startMs).toBeGreaterThanOrEqual(arm.cooldownMs);
      expect(run.waves[first.wave - 2]!.startMs).toBeLessThan(arm.cooldownMs);
    }
    const edge = run.waves.find(w => w.arms.includes("eclipse"))!;
    const roots = run.waves.find(w => w.arms.includes("guardian"))!;
    const counts = (n: number, id: CrucibleBoon) =>
      input.choices.slice(0, Math.floor((n - 1) / 3)).filter(choice => choice === id).length;
    expect(edge.input.attackBp).toBe(eclipse.attackBp + counts(edge.wave, "edge") * CRUCIBLE_BOONS.edge.attackBp
      + (edge.wave % 5 === 0 ? counts(edge.wave, "hunt") * CRUCIBLE_BOONS.hunt.eliteAttackBp : 0));
    expect(roots.input.armorBp).toBe(guardian.armorBp + counts(roots.wave, "roots") * CRUCIBLE_BOONS.roots.armorBp);
    const hit = run.waves.find(w => w.arms.includes("blood"))!;
    const { summary, hero } = prepareCrucibleWave(content, input, hit.wave);
    const heal = applyBp(summary.counters.damageDealt100, blood.drainBp);
    const natural = applyBp(hero.maxHp100, 100 + 200 * counts(hit.wave, "renewal"));
    expect(hit.afterRecovery100).toBe(summary.hero.hp100 + natural + heal);
    expect(run.waves[hit.wave]!.input.hp100).toBe(summary.hero.hp100 + natural + heal);
    expect(heal).toBeGreaterThan(0);
  });

  it("rejects unearned boons, extra choices after defeat, illegal checkpoints and client scores", () => {
    const input = attempt(2952, "mage", 6, defensive);
    const now = crucibleResetAt(input.week) - 1;
    const unavailable = balanced.find(id => !crucibleOffers(input.week, 3).includes(id));
    for (const change of [
      { week: -1 }, { week: input.week + 1 }, { classId: "constructor" }, { score: 50 }, { sparks: 100 },
      { level: 30 }, { seed: 1 }, { equipment: {} }, { startWave: 20 }, { choices: [] }, { choices: [null] },
      { choices: Array(17).fill("edge") }, { choices: ["constructor"] }, { choices: [unavailable] },
      { choices: attempt(2952, "mage", 7, defensive).choices },
    ]) expect(() => verifyCrucible(content, now, { ...input, ...change })).toThrow(ReplayMismatchError);
    expect(() => prepareCrucibleWave(content, input, 22)).toThrow("Unreached wave");
    expect(() => prepareCrucibleWave(content, input, 0)).toThrow("Invalid wave");
  });

  it("ranks clear count, remaining combined enemy HP, then total combat time, with exact ties", () => {
    const input = attempt(2950, "monk", 13, defensive);
    const { score } = replayCrucible(content, input);
    const final = prepareCrucibleWave(content, input, 40);
    expect(final.summary.enemies).toHaveLength(2);
    expect(score.enemyHp100).toBe(final.summary.enemies.reduce((hp, e) => hp + e.hp100, 0));
    expect(compareCrucibleScores(score, clone(score))).toBe(0);
    expect(compareCrucibleScores(score, { ...score, completed: 38, enemyHp100: 0 })).toBeLessThan(0);
    expect(compareCrucibleScores(score, { ...score, enemyHp100: score.enemyHp100 + 1, durationMs: 1 })).toBeLessThan(0);
    expect(compareCrucibleScores(score, { ...score, durationMs: score.durationMs - 1 })).toBeGreaterThan(0);
  });

  it("credits only new milestones and rolls over at Monday 00:00 UTC", () => {
    const old = attempt(2952, "mage", 6, defensive);
    const reset = crucibleResetAt(old.week);
    expect(new Date(reset).getUTCDay()).toBe(1);
    expect(reset % 86400000).toBe(0);
    expect(crucibleWeekAt(reset - 1)).toBe(old.week);
    expect(crucibleWeekAt(reset)).toBe(old.week + 1);
    const first = recordCrucibleBest(content, reset - 1, undefined, old);
    expect(first).toMatchObject({ sparks: 6, improved: true, best: { score: { completed: 20 } } });
    const clear = attempt(2952, "mage");
    const next = recordCrucibleBest(content, reset - 1, clone(first.best), clear);
    expect(next).toMatchObject({ sparks: 2, improved: true, best: { score: { completed: 50 } } });
    for (const retry of [old, clear]) {
      expect(recordCrucibleBest(content, reset - 1, clone(next.best), retry)).toEqual({
        best: next.best, improved: false, sparks: 0,
      });
    }
    expect(() => verifyCrucible(content, reset, clear)).toThrow("Wrong Crucible week");
    const current = attempt(2953, "monk");
    expect(replayCrucible(content, current).seed).not.toBe(replayCrucible(content, clear).seed);
    const fresh = recordCrucibleBest(content, reset, next.best, current);
    expect(fresh).toMatchObject({ sparks: 8, improved: true });
    expect(() => recordCrucibleBest(content, reset - 1, fresh.best, clear)).toThrow("Clock rollback");
  });

  it.each(CRUCIBLE_CLASSES)("%s can reach every Spark milestone across 100 weekly seeds", classId => {
    for (let week = 2950; week < 3050; week++) {
      const run = replayCrucible(content, attempt(week, classId, 8));
      expect(run.score.completed, String(week)).toBeGreaterThanOrEqual(25);
    }
  });
});
