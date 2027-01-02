import { describe, expect, it } from "vitest";
import {
  advanceGame, advanceLibrary, applyCommand, BESTIARY_SAVE_SCHEMA_VERSION, bestiaryContentValid,
  cloneProfile, createLibrary, deriveSeed, encounterVariant, knowledge, MONSTER_IDS, MONSTER_PROJECTS,
  MONSTER_RESEARCH_RULES_VERSION, monsterResearchId, parseSave, prepareFight, prepareUniqueEncounter,
  replayFight, researchCommand, researchQuote, runBuildLab, serializeSave, settleLibrary, simulateOffline, startRun,
  validLibrary, variantFor, variantChanceMilli, VARIANTS, type MonsterVariant, type Profile, type ResearchCommand,
} from "../src";
import { creditUniqueEncounterTime } from "../src/adventure/unique";
import { beginBestiary, monsterStageGold } from "../src/bestiary/knowledge";
import { content, newProfile } from "./helpers";

const hour = 3600000;
const opts = { contentTimeMs: 0, recordEvents: true, offline: false, worldRules: 2 } as const;

function encounter(p: Profile, stage = 0) {
  const run = startRun(p, content, "greenfields", "push", 0);
  run.phase = "fight";
  run.stageIndex = stage;
  return prepareFight(p, content, run, opts);
}

function restore(p: Profile) {
  const result = parseSave(serializeSave(p, p.clock.lastSettledWallMs));
  if (!result.ok) throw Error(result.reason);
  return result.profile;
}

describe("Living Bestiary", () => {
  it("counts a variant on settlement exactly once, with no side effects on previous rules, replays or Lab", () => {
    const p = newProfile(27);
    const fight = encounter(p);
    expect(fight.summary.outcome).toBe("victory");
    expect(encounterVariant(fight.record, 0)).toBe("albino");
    const legacy = cloneProfile(p);
    advanceGame(legacy, content, fight.summary.durationMs, { ...opts, worldRules: 1 });
    expect(legacy.bestiary).toBeUndefined();
    advanceGame(p, content, fight.summary.durationMs - 1, opts);
    expect(p.bestiary).toBeUndefined();
    advanceGame(p, content, 1, opts);
    expect(p.schema).toBe(BESTIARY_SAVE_SCHEMA_VERSION);
    expect(p.gold).toBe(legacy.gold);
    expect(p.inventory).toEqual(legacy.inventory);
    expect(p.character).toEqual(legacy.character);
    expect(knowledge(p, "meadow_slime")).toMatchObject({ defeats: 1, rank: 1, next: 10, variants: { albino: 1 } });
    expect(bestiaryContentValid(p, content)).toBe(true);
    const before = serializeSave(p, 0);
    expect(replayFight(content, fight.record).events).toEqual(fight.events);
    runBuildLab(p, content, { zoneId: "greenfields", mode: "hundred", seed: 1, atMs: 0 });
    advanceGame(p, content, 0, opts);
    expect(serializeSave(restore(p), 0)).toBe(before);
  });

  it("records only dead enemies even when a group defeats the hero", () => {
    const p = newProfile(1);
    const fight = encounter(p, 9);
    expect(fight.summary.outcome).toBe("defeat");
    expect(fight.summary.enemies.map(enemy => enemy.alive)).toEqual([false, true, true]);
    advanceGame(p, content, fight.summary.durationMs, opts);
    expect(knowledge(p, "field_wolf").defeats).toBe(1);
    expect(knowledge(p, "thornback_boar").defeats).toBe(0);
    expect(p.bestiary?.surveyed).toEqual([]);
    expect(restore(p)).toEqual(p);
  });

  it("imports only verified prior boss victories, including shared bosses, and exposes both complete ladders", () => {
    const p = newProfile();
    p.stats.fights = 5000;
    Object.assign(p.adventure.zones.greenfields!, { bestStage: 17 });
    Object.assign(p.adventure.zones.darkwood!, { unlocked: true, cleared: true, completions: 8 });
    Object.assign(p.adventure.zones.wisp_fen!, { unlocked: true, cleared: true, completions: 2 });
    const book = beginBestiary(p, content);
    expect(knowledge(p, "hollow_matron", true)).toMatchObject({ defeats: 10, rank: 3, next: 25, variants: {} });
    expect(Object.keys(book.entries)).toEqual(["hollow_matron"]);
    expect(beginBestiary(restore(p), content)).toEqual(book);
    for (const [boss, gates] of [[false, [1, 10, 50, 250, 1000, 5000]], [true, [1, 3, 10, 25, 50, 100]]] as const) {
      const id = boss ? "elder_root" : "field_wolf";
      for (const [i, defeats] of gates.entries()) {
        book.entries[id] = { defeats };
        expect(knowledge(p, id, boss)).toMatchObject({ rank: i + 1, next: gates[i + 1] ?? null });
      }
    }
  });

  it("keeps unique rewards and rank credit atomic at activation and on reload", () => {
    const p = newProfile(5);
    p.character.level = 40;
    p.character.xp = content.levelTotals[39]!;
    startRun(p, content, "greenfields", "push", 0);
    const config = content.snapshot.config.uniqueEncounters!;
    creditUniqueEncounterTime(p, content, "greenfields", config.intervalMs * 10000, opts);
    if (p.uniqueEncounters?.preparation) advanceGame(p, content, p.uniqueEncounters.preparation.remainingMs, opts);
    const fight = prepareUniqueEncounter(content, p.uniqueEncounters!.active!, true);
    expect(fight.summary.outcome).toBe("victory");
    expect(encounterVariant(fight.record, 0)).toBeUndefined();
    advanceGame(p, content, fight.summary.durationMs, opts);
    const id = fight.record.encounter.uniqueId!;
    expect(knowledge(restore(p), id, true)).toMatchObject({ defeats: 1, next: 3, variants: {} });
    const old = cloneProfile(p);
    delete old.bestiary;
    old.schema = 13;
    expect(beginBestiary(old, content).entries[id]).toEqual({ defeats: 1 });
  });

  it("rejects forged tallies, invalid research regions, unknown species at catalog import and downgraded state", () => {
    const p = newProfile(27);
    advanceGame(p, content, encounter(p).summary.durationMs, opts);
    const bad = (change: (p: Profile) => void) => {
      const copy = cloneProfile(p);
      change(copy);
      expect(parseSave(serializeSave(copy, 0)).ok).toBe(false);
    };
    bad(c => { c.schema--; });
    bad(c => { delete c.bestiary; });
    bad(c => { c.bestiary!.entries.meadow_slime!.variants!.albino = 2; });
    bad(c => { c.bestiary!.surveyed.push("worldtree"); });
    bad(c => { c.bestiary!.goldRemainder = 1; });
    bad(c => { c.bestiary!.entries.meadow_slime!.defeats = 4; });
    const fraction = cloneProfile(p);
    fraction.bestiary!.entries.meadow_slime!.defeats = 1.5;
    expect(bestiaryContentValid(fraction, content)).toBe(false);
    expect(() => serializeSave(fraction, 0)).toThrow();
    p.bestiary!.entries.unknown = { defeats: 1 };
    expect(bestiaryContentValid(p, content)).toBe(false);
  });

  it("checks all five rates across independent seeds and preserves every variant when research improves", () => {
    const base: Partial<Record<MonsterVariant, number>> = {};
    const full: Partial<Record<MonsterVariant, number>> = {};
    let changed = 0;
    for (let i = 0; i < 100; i++) {
      const seed = deriveSeed(i, "bestiary/test");
      for (let k = 0; k < 1000; k++) {
        const first = variantFor(seed, k), second = variantFor(seed, k, 5);
        if (first) base[first] = (base[first] ?? 0) + 1;
        if (second) full[second] = (full[second] ?? 0) + 1;
        if (first && first !== second) changed++;
      }
    }
    expect(changed).toBe(0);
    for (const key of Object.keys(VARIANTS) as MonsterVariant[]) {
      const n = VARIANTS[key].chanceBp * 10;
      expect(variantChanceMilli(key, 0)).toBe(n);
      expect(variantChanceMilli(key, 5)).toBe(n * 1.5);
      expect(base[key]).toBeGreaterThan(n * 0.65);
      expect(base[key]).toBeLessThan(n * 1.35);
      expect(full[key]).toBeGreaterThan(base[key]!);
    }
  });
});

describe("Monster Research", () => {
  it("gates nine projects by survey, runs all 45 levels offline, and revalidates the completed ledger", () => {
    const state = createLibrary(0);
    const wallet = { gold: 10000000, waystones: 0, dust: 0 };
    const surveyed: string[] = [];
    const progress = { greenfieldsStage: 6, cleared: [], surveyed };
    type Action<T = ResearchCommand> = T extends ResearchCommand ? Omit<T, "revision"> : never;
    const play = (action: Action) => researchCommand(state, wallet, progress, { ...action, revision: state.revision }, state.updatedAtMs);
    expect(play({ action: "unlock", slot: 0 })).toBeUndefined();
    expect(play({ action: "auto", slot: 0, enabled: true })).toBeUndefined();
    for (const id of MONSTER_IDS) {
      const zone = MONSTER_PROJECTS[id].zone;
      expect(monsterResearchId(zone)).toBe(id);
      expect(play({ action: "favorite", id })).toBeTruthy();
      expect(play({ action: "queue", slot: 0, id })).toBeTruthy();
      expect(play({ action: "start", slot: 0, id })).toBeTruthy();
      surveyed.push(zone);
      expect(researchQuote(state, id)!.durationMs).toBe(hour);
      expect(play({ action: "start", slot: 0, id })).toBeUndefined();
      const revision = state.revision;
      expect(advanceLibrary(state, wallet, state.updatedAtMs + 149 * hour)).toBeUndefined();
      expect(state.levels[id]).toBe(5);
      expect(state.revision).toBe(revision + 5);
    }
    expect(state.history).toHaveLength(45);
    expect(validLibrary(state, progress)).toBe(true);
    expect(validLibrary(state, { ...progress, surveyed: [] })).toBe(false);
    expect(wallet.gold).toBe(10000000 - 31 * MONSTER_IDS.reduce((sum, id) => sum + MONSTER_PROJECTS[id].baseGold, 0));
  });

  it("freezes ranks through active combat, keeps fractional Gold, and isolates Lab previews", () => {
    const p = newProfile(27);
    p.gold = 100000;
    const first = encounter(p);
    advanceGame(p, content, first.summary.durationMs, opts);
    p.adventure.zones.greenfields!.bestStage = 6;
    expect(applyCommand(p, content, { type: "research", input: { revision: 0, action: "unlock", slot: 0 } }, opts).ok).toBe(true);
    expect(applyCommand(p, content, { type: "research", input: { revision: 1, action: "start", slot: 0, id: "rootAnatomy" } }, opts).ok).toBe(true);
    settleLibrary(p, hour - 1);
    const prior = encounter(p);
    settleLibrary(p, hour);
    const after = prepareFight(p, content, p.adventure.run!, opts);
    expect(restore(p)).toEqual(p);
    expect(after.record).toEqual(prior.record);
    expect(encounter(p).record.rulesVersion).toBe(MONSTER_RESEARCH_RULES_VERSION);
    const before = serializeSave(p, 0);
    const request = { zoneId: "greenfields", mode: "fight", stageIndex: 0, seed: 1, atMs: hour } as const;
    const preview = runBuildLab(p, content, { ...request, build: { research: { rootAnatomy: 5 } } });
    expect(preview.owned).toBe(false);
    expect(preview.snapshot.build.research?.rootAnatomy).toBe(5);
    expect(replayFight(content, preview.snapshot).events).toEqual(preview.fight!.events);
    expect(serializeSave(p, 0)).toBe(before);
    expect(monsterStageGold(p, after.record, 30)).toBe(30);
    expect(monsterStageGold(p, preview.snapshot, 3)).toBe(3);
    expect(monsterStageGold(p, preview.snapshot, 7)).toBe(8);
    expect(p.bestiary!.goldRemainder).toBe(0);
  });

  it("settles the same defeats and variants offline and across frequent live save restores", () => {
    const p = newProfile(27);
    startRun(p, content, "greenfields", "trail", 0);
    let live = cloneProfile(p);
    const report = simulateOffline(p, content, hour, hour, { worldRules: 2 });
    expect(report.simulatedMs).toBe(hour);
    let cursor = 0;
    while (cursor < hour) {
      const ms = Math.min(28697, hour - cursor);
      cursor += ms;
      advanceGame(live, content, ms, { ...opts, contentTimeMs: cursor });
      live = restore(live);
    }
    expect(live.bestiary).toEqual(p.bestiary);
    expect(live.gold).toBe(p.gold);
    // Both sides must pass through the compact save, which omits provenance.
    expect(live.inventory).toEqual(restore(p).inventory);
    expect(live.legends).toEqual(p.legends);
    expect(p.stats.fights).toBeGreaterThan(100);
    expect(bestiaryContentValid(p, content)).toBe(true);
  });
});
