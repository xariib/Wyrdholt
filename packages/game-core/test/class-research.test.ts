import { describe, expect, it } from "vitest";
import {
  advanceLibrary, applyCommand, BESTIARY_SAVE_SCHEMA_VERSION, CLASS_PROJECT_IDS, CLASS_PROJECTS, CLASS_RESEARCH,
  classProject, cloneProfile, createLibrary, currentBuild, equippedInstances, libraryProgress, meetsClassGate,
  parseSave, prepareFight, replayFight, researchCommand, researchUnlocked, resolveHeroStats, runBuildLab,
  serializeSave, settleLibrary, startRun, validLibrary, type Profile, type ResearchCommand, type StudyClassId,
} from "../src";
import { content, newProfile } from "./helpers";

const hour = 3600000;
const opts = { contentTimeMs: 0, recordEvents: true } as const;
const classes = Object.keys(CLASS_RESEARCH) as StudyClassId[];

function restore(p: Profile) {
  const saved = parseSave(serializeSave(p, p.clock.lastSettledWallMs));
  if (!saved.ok) throw Error(saved.reason);
  return saved.profile;
}

function veteran(cls: string) {
  const p = newProfile(5, cls, cls === "mage" ? "monk" : "mage");
  p.character.xp = content.levelTotals[39]!;
  p.character.level = 40;
  p.character.masteryXp[cls] = content.masteryTotals(content.classDef(cls).masteryTrackId)[24]!;
  p.adventure.zones.greenfields!.bestStage = 6;
  p.gold = 10000000;
  return p;
}

describe("Class Research", () => {
  it("pins 24 Mastery gates to the catalog and restricts them to learned classes", () => {
    expect(new Set(Object.values(CLASS_RESEARCH).flat())).toEqual(new Set(CLASS_PROJECT_IDS));
    expect(CLASS_PROJECT_IDS).toHaveLength(24);
    for (const cls of classes) {
      const p = veteran(cls);
      const totals = content.masteryTotals(content.classDef(cls).masteryTrackId);
      expect(CLASS_RESEARCH[cls].map(id => CLASS_PROJECTS[id].mastery)).toEqual([1, 5, 10, 15, 20, 25]);
      for (const id of CLASS_RESEARCH[cls]) {
        const { mastery } = CLASS_PROJECTS[id];
        const gate = totals[mastery - 1]!;
        expect(classProject(id)).toBe(cls);
        expect(meetsClassGate(id, gate - 1)).toBe(false);
        expect(meetsClassGate(id, gate)).toBe(true);
        expect(researchUnlocked(libraryProgress(p), id)).toBe(true);
        expect(researchUnlocked({ greenfieldsStage: 10, cleared: [] }, id)).toBe(false);
      }
    }
    const p = newProfile(1, "warrior", "monk");
    expect(researchUnlocked(libraryProgress(p), "stoneBreathing")).toBe(true);
    expect(researchUnlocked(libraryProgress(p), "dawnReach")).toBe(false);
    expect(researchUnlocked(libraryProgress(p), "emberMemory")).toBe(false);
  });

  it("finishes all five levels per branch at the same time and cost across scheduling intervals", () => {
    let gold = 0;
    for (const cls of classes) {
      const state = createLibrary(0);
      const wallet = { gold: 1000000, waystones: 0, dust: 0 };
      const progress = libraryProgress(veteran(cls));
      type Action<T = ResearchCommand> = T extends ResearchCommand ? Omit<T, "revision"> : never;
      const play = (action: Action) => researchCommand(state, wallet, progress, { ...action, revision: state.revision }, state.updatedAtMs);
      expect(play({ action: "unlock", slot: 0 })).toBeUndefined();
      expect(play({ action: "auto", slot: 0, enabled: true })).toBeUndefined();
      for (const id of CLASS_RESEARCH[cls]) {
        expect(play({ action: "start", slot: 0, id })).toBeUndefined();
        const revision = state.revision;
        const live = structuredClone({ state, wallet });
        const end = state.updatedAtMs + 274 * hour;
        expect(advanceLibrary(state, wallet, end)).toBeUndefined();
        for (let at = live.state.updatedAtMs; at < end; at += 6 * hour) {
          expect(advanceLibrary(live.state, live.wallet, at)).toBeUndefined();
        }
        advanceLibrary(live.state, live.wallet, end);
        expect(live).toEqual({ state, wallet });
        expect(state.levels[id]).toBe(5);
        expect(state.revision).toBe(revision + 5);
      }
      expect(validLibrary(state, progress)).toBe(true);
      expect(validLibrary(state, { ...progress, masteryXp: { [cls]: 0 } })).toBe(false);
      expect(state.history).toHaveLength(30);
      gold += 1000000 - wallet.gold;
    }
    expect(gold).toBe(31 * CLASS_PROJECT_IDS.reduce((sum, id) => sum + CLASS_PROJECTS[id].baseGold, 0));
  });

  it("keeps running combat frozen, activates after settlement, and rejects invalid imports and impossible replays", () => {
    const p = veteran("warrior");
    type Action<T = ResearchCommand> = T extends ResearchCommand ? Omit<T, "revision"> : never;
    const play = (action: Action) => applyCommand(p, content, { type: "research",
      input: { ...action, revision: p.library?.revision ?? 0 } }, opts).ok;
    expect(play({ action: "unlock", slot: 0 })).toBe(true);
    expect(play({ action: "start", slot: 0, id: "venomReserves" })).toBe(false);
    expect(play({ action: "start", slot: 0, id: "wardRenewal" })).toBe(false);
    expect(play({ action: "start", slot: 0, id: "riposte" })).toBe(true);
    expect(p.schema).toBe(BESTIARY_SAVE_SCHEMA_VERSION);
    expect(restore(p)).toEqual(p);
    const run = startRun(p, content, "greenfields", "push", 0);
    run.phase = "fight";
    const before = prepareFight(p, content, run, opts);
    settleLibrary(p, 2 * hour);
    expect(prepareFight(p, content, run, opts)).toEqual(before);
    expect(restore(p)).toEqual(p);
    const later = prepareFight(p, content, { ...run, research: undefined }, opts);
    expect(later.record.build.research?.riposte).toBe(1);
    expect(replayFight(content, later.record).events).toEqual(later.events);
    const tampered = cloneProfile(p);
    tampered.character.masteryXp.warrior = 0;
    expect(parseSave(serializeSave(tampered, 0)).ok).toBe(false);
    const forged = structuredClone(later.record);
    forged.build.research = { emberMemory: 1 };
    expect(() => replayFight(content, forged)).toThrow();
    [p.character.activeClassId, p.character.alternateClassId] = [p.character.alternateClassId, p.character.activeClassId];
    expect(currentBuild(p).research).toBeUndefined();
  });

  it("applies each branch to its matching resolved stats or technique, never to the shared catalog", () => {
    for (const cls of classes) {
      const p = veteran(cls);
      const build = currentBuild(p);
      const gear = equippedInstances(p, build);
      const base = resolveHeroStats(content, build, gear);
      for (const id of CLASS_RESEARCH[cls]) {
        const hero = resolveHeroStats(content, { ...build, research: { [id]: 5 } }, gear);
        expect(hero.activeEffects.at(-1)).toEqual({ name: CLASS_PROJECTS[id].name, source: "class" });
        expect({ stats: hero.display, mechanics: hero.mechanics }, id).not.toEqual({ stats: base.display, mechanics: base.mechanics });
        expect(resolveHeroStats(content, build, gear)).toEqual(base);
      }
    }
  });

  it("projects unowned class branches in Build Lab with reproducible 100-seed trials for each class", () => {
    const p = newProfile(7);
    const before = serializeSave(p, 0);
    const request = { zoneId: "worldtree", stageIndex: 19, mode: "hundred", seed: 33, atMs: 0 } as const;
    for (const classId of classes) {
      const research = Object.fromEntries(CLASS_RESEARCH[classId].map(id => [id, 5]));
      const build = { classId, masteryRank: 25, level: 40, research };
      const study = runBuildLab(p, content, { ...request, build });
      expect(study.stats.fights).toBe(100);
      expect(study.owned).toBe(false);
      expect(study.snapshot.build.research).toEqual(research);
      expect(runBuildLab(p, content, { ...request, build }).stats).toEqual(study.stats);
      expect(() => runBuildLab(p, content, { ...request, build: { ...build, masteryRank: 24 } })).toThrow();
    }
    expect(() => runBuildLab(p, content, { ...request, build: { classId: "monk", research: { emberMemory: 1 } } })).toThrow();
    expect(serializeSave(p, 0)).toBe(before);
  });
});
