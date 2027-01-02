import { describe, expect, it } from "vitest";
import { applyBp } from "../src/math/fixed";
import { deriveSeed } from "../src/math/prng";
import {
  PATH_CURSES, preparePathBattle, replayPathBattle, validPathBattleInput, type PathBattleInput,
} from "../src/paths/battle";
import { ReplayMismatchError, replayFight } from "../src/replay/replay";
import { clone, content, newProfile, setLevel, setMastery, withLegacyStarterGear } from "./helpers";

const start: PathBattleInput = { seed: 123, stage: 3, role: "wolf", difficulty: 0, hp100: null };

describe("Four Paths battle snapshots", () => {
  it("isolates Farm and queued gear, preserves HP and reproduces every event without a profile", () => {
    const p = withLegacyStarterGear(newProfile());
    p.pending = { activeClassId: "mage", equipment: { head: null } };
    const before = clone(p);
    const curses = ["ironhide"] as const;
    const input = { ...start, hp100: 101, attackBp: 2000, armorBp: 3500, curses };
    const fight = preparePathBattle(p, content, input);
    expect(p).toEqual(before);
    expect(fight.events?.length).toBeGreaterThan(0);
    expect(fight.record.startHp100).toBe(101);
    expect(fight.record.build.classId).toBe("monk");
    expect(fight.record.build.equipment.head).toBe(p.equipment.head);
    expect(fight.pathInput.curses).not.toBe(curses);
    const saved = clone({ record: fight.record, input: fight.pathInput });
    p.inventory.instances[0]!.provenance!.source = "different";
    p.equipment = {};
    setLevel(p, 8);
    expect(fight.record).toEqual(saved.record);
    expect(replayPathBattle(content, saved.record, saved.input)).toEqual(fight);
    const quiet = replayPathBattle(content, saved.record, saved.input, false);
    expect(quiet.events).toBeNull();
    expect(quiet.summary).toEqual({ ...fight.summary, eventCount: 0 });
    expect(() => replayFight(content, saved.record)).toThrow(ReplayMismatchError);
  });

  it("binds the role, difficulty, curses and hero to the same record", () => {
    const { record } = preparePathBattle(newProfile(), content, start, false);
    for (const change of [{ role: "boar" }, { attackBp: 1 }, { curses: ["silence"] },
      { difficulty: 1 }, { hp100: 1 }, { seed: 3 }, { stage: 2 }] as const) {
      expect(() => replayPathBattle(content, record, { ...start, ...change })).toThrow(ReplayMismatchError);
    }
    record.build.characterLevel++;
    expect(() => replayPathBattle(content, record, start)).toThrow(ReplayMismatchError);
  });

  it("rejects malformed, unbounded and duplicate inputs", () => {
    for (const change of [{ stage: 0 }, { stage: 21 }, { role: "other" }, { seed: -1 }, { seed: 2 ** 32 },
      { difficulty: 5 }, { hp100: 0 }, { attackBp: 0.1 }, { armorBp: -1 }, { vitalityBp: 50001 },
      { curses: ["fury","fury"] }, { curses: ["other"] }, { curses: [null] }, { reward: 20 }]) {
      expect(validPathBattleInput({ ...start, ...change })).toBe(false);
    }
  });

  it("applies boons and six distinct curses to real hero and enemy stats", () => {
    const p = newProfile();
    const base = preparePathBattle(p, content, start);
    const cursed = preparePathBattle(p, content, {
      ...start, hp100: 999999, attackBp: 2000, armorBp: 3500, curses: PATH_CURSES,
    });
    expect(cursed.record.startHp100).toBe(applyBp(base.hero.maxHp100, 8000));
    expect(cursed.pathInput.hp100).toBe(cursed.record.startHp100);
    expect(cursed.hero.attack100).toBe(applyBp(base.hero.attack100, 12000));
    expect(cursed.hero.armor).toBe(applyBp(base.hero.armor, 13500));
    expect(cursed.hero.mechanics).toEqual([]);
    expect(base.hero.mechanics.length).toBeGreaterThan(0);
    expect(cursed.setup.enemies).toHaveLength(3);
    expect(cursed.setup.stage.hpBudget).toBe(applyBp(base.setup.stage.hpBudget, 12500));
    expect(cursed.setup.stage.dpsBudget100).toBe(applyBp(base.setup.stage.dpsBudget100, 12500));
    expect(cursed.setup.enemies[0]!.armor).toBe(base.setup.enemies[0]!.armor + 25);
    expect(cursed.setup.enemies[0]!.attackRateMilli).toBe(applyBp(base.setup.enemies[0]!.attackRateMilli, 12000));
    expect(replayPathBattle(content, cursed.record, cursed.pathInput)).toEqual(cursed);
  });

  it("uses healing, shell and root channel mechanics and increases the budget on each difficulty", () => {
    const p = newProfile();
    for (const [role, proc] of [["wolf", "rekindle"], ["boar", "kiln_shell"], ["boss", "root_pulse"]] as const) {
      const { summary } = preparePathBattle(p, content, { ...start, role });
      expect(summary.counters.procs[proc]).toBeGreaterThan(0);
    }
    let hp = 0, damage = 0;
    for (const difficulty of [0, 1, 2, 3, 4] as const) {
      const { stage } = preparePathBattle(p, content, { ...start, difficulty }).setup;
      expect(stage.hpBudget).toBeGreaterThan(hp);
      expect(stage.dpsBudget100).toBeGreaterThan(damage);
      hp = stage.hpBudget;
      damage = stage.dpsBudget100;
    }
  });
});

describe("Normal difficulty, 100 independent routes per class", () => {
  it.each(["warrior", "monk", "mage", "ranger"])("%s has a viable route to each early reward", classId => {
    const starter = newProfile(1, classId, classId === "mage" ? "warrior" : "mage");
    const geared = withLegacyStarterGear(clone(starter));
    setLevel(geared, 4);
    setMastery(geared, classId, 2);
    const wins = { path: 0, stand: 0, wolf: 0, boar: 0, boss: 0, vault: 0 };
    for (let seed = 1; seed <= 100; seed++) {
      let hp100: number | null = null;
      for (const step of [0, 2, 4, 6]) {
        const fight = preparePathBattle(starter, content, {
          seed: deriveSeed(seed, "path/" + step), stage: step === 0 ? 1 : step === 6 ? 3 : 2,
          role: step === 6 ? seed % 2 ? "wolf" : "boar" : "normal", difficulty: 0,
          hp100, attackBp: step ? 2000 : 0,
        }, false);
        if (fight.summary.outcome !== "victory") break;
        const max = fight.hero.maxHp100;
        hp100 = Math.min(max, fight.summary.hero.hp100 + Math.floor(max / 5) + (step ? Math.floor(max * 2 / 5) : 0));
        if (step === 6) wins.path++;
      }
      hp100 = null;
      for (let step = 0; step < 5; step++) {
        const fight = preparePathBattle(starter, content, {
          seed: deriveSeed(seed, "stand/" + step), stage: 2 + Math.floor(step * 17 / 49),
          role: step === 4 ? "elite" : "normal", difficulty: 0, hp100,
        }, false);
        if (fight.summary.outcome !== "victory") break;
        const max = fight.hero.maxHp100;
        hp100 = Math.min(max, fight.summary.hero.hp100 + (step === 2 ? Math.floor(max * 2 / 5) : 0));
        if (step === 4) wins.stand++;
      }
      for (const [id, stage] of [["wolf", 8], ["boar", 8], ["boss", 9], ["vault", 12]] as const) {
        const fight = preparePathBattle(geared, content, {
          ...start, seed: deriveSeed(seed, id), role: id === "vault" ? "boss" : id, stage,
        }, false);
        if (fight.summary.outcome === "victory") wins[id]++;
      }
    }
    for (const [path, count] of Object.entries(wins)) expect(count, path).toBeGreaterThanOrEqual(90);
  });
});
