import { describe, expect, it } from "vitest";
import {
  applyCommand, createInstance, parseSave, replayFight, serializeSave,
} from "@emberbound/game-core";
import { startRun } from "../src/adventure/run";
import { runBuildLab, type LabRequest } from "../src/lab/buildLab";
import { isLabCommand } from "../src/lab/loadout";
import { content, newProfile, setLevel, setMastery, withLegacyStarterGear } from "./helpers";

const request: LabRequest = { mode: "fight", zoneId: "greenfields", stageIndex: 5, seed: 70, atMs: 2000 };
function profile() {
  const p = withLegacyStarterGear(newProfile(123, "warrior", "monk"));
  setLevel(p, 15);
  setMastery(p, "warrior", 20);
  return p;
}

describe("Build Lab isolated trials", () => {
  it("restarts only the Arms selected in Sync without making the preview applicable", () => {
    const p = profile();
    p.clock.simulatedMs = 62_000;
    const base = { power: 0, cooldown: 0, secondary: 0, startMs: 0, enabled: true };
    p.elder = { revision: 1, order: ["worldtree", "treasure", "starfall"], owned: {
      worldtree: { ...base, cooldown: 6 }, treasure: { ...base, startMs: 2_000 }, starfall: { ...base },
    }};
    const before = serializeSave(p, request.atMs);
    const plan = runBuildLab(p, content, { ...request, build: { align: ["worldtree", "treasure"] } });
    expect(plan.snapshot.build.elder!.map(arm => arm.nextMs)).toEqual([60_000, 60_000, 38_000]);
    expect(plan.owned).toBe(false);
    expect(plan.selection).toBeUndefined();
    expect(serializeSave(p, request.atMs)).toBe(before);
  });

  it("replays the visible fight, pairs seeds with the hundred trials and leaves live state untouched", () => {
    const p = profile();
    const run = startRun(p, content, "greenfields", "push", 0);
    run.phase = "fight";
    run.elapsedMs = 20;
    p.clock.simulatedMs = 20;
    p.pending = { equipment: { weapon: null } };
    const before = serializeSave(p, request.atMs);
    const one = runBuildLab(p, content, request);
    expect(one.owned).toBe(true);
    expect(one.fight!.events).toEqual(replayFight(content, one.snapshot).events);
    expect(one.stats.fights).toBe(1);
    expect(one.stats.damageDealt100).toBe(one.fight!.summary.counters.damageDealt100);
    expect(one.stats.meanHp100).toBe(one.fight!.summary.hero.hp100);
    const many = runBuildLab(p, content, { ...request, mode: "hundred" });
    expect(many.snapshot).toEqual(one.snapshot);
    expect(many).not.toHaveProperty("fight");
    expect(many.stats.fights).toBe(100);
    expect(many.stats.wins + many.stats.defeats + many.stats.timeouts).toBe(100);
    expect(many.stats).toEqual(runBuildLab(p, content, { ...request, mode: "hundred" }).stats);
    expect(runBuildLab(p, content, { ...request, seed: 99 }).snapshot.seed).not.toBe(many.snapshot.seed);
    expect(serializeSave(p, request.atMs)).toBe(before);
  });

  it("projects unowned classes, equipment, stats, skills, Rift Arts, research and synchronized arms", () => {
    const p = profile(), before = serializeSave(p, 0);
    for (const classId of ["warrior", "ranger", "monk", "mage"]) {
      const weapon = content.snapshot.items.find(item => item.slot === "weapon" && item.classId === classId)!;
      const tree = content.talentTrees.get(classId)!;
      const art = [...content.riftArts.values()].find(a => a.classId === classId)!;
      const talentIds = [tree.branches[0]!.nodes[0]!.id, tree.statTracks![0]!.ranks[0]!.id];
      const result = runBuildLab(p, content, { ...request, build: {
        classId, level: 20, masteryRank: 10, gear: { weapon: weapon.id }, talentIds,
        research: { vitality: 10, weapon: 4 }, riftArt: { id: art.id, rank: 1 },
        arms: { worldtree: { cooldown: 6 }, treasure: {}, starfall: { cooldown: 8 } }, align: true,
      } });
      expect(result.owned).toBe(false);
      expect(result.selection).toBeUndefined();
      expect(result.snapshot.build).toMatchObject({
        classId, characterLevel: 20, talentIds, research: { vitality: 10, weapon: 4 }, riftArt: { id: art.id, rank: 1 },
      });
      expect(result.snapshot.build.elder!.map(arm => arm.nextMs)).toEqual([60000, 60000, 60000]);
      expect(result.fight!.hero.masteryRank).toBe(10);
      expect(result.fight!.events).toEqual(replayFight(content, result.snapshot).events);
    }
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("collects only settled fights over thirty minutes and eight hours of real Farm with normal rewards", () => {
    const p = profile(), before = serializeSave(p, 0);
    const build = { arms: { storm: { cooldown: 10 } } };
    const farm = runBuildLab(p, content, { ...request, build, mode: "farm" });
    const offline = runBuildLab(p, content, { ...request, build, mode: "offline" });
    expect(farm.stats.elapsedMs).toBe(1800000);
    expect(offline.stats.elapsedMs).toBe(28800000);
    expect(offline.stats.capped).toBe(false);
    expect(offline.stats.loot).toBeGreaterThan(farm.stats.loot);
    expect(offline.stats.wins).toBeGreaterThan(farm.stats.wins);
    for (const result of [farm, offline]) {
      expect(result.fight).toBeUndefined();
      expect(result.stats.elderDamage100).toBeGreaterThan(0);
      expect(result.stats.elderDamage100).toBeLessThanOrEqual(result.stats.damageDealt100);
      expect(result.stats.elapsedMs).toBeGreaterThan(result.stats.combatMs);
      expect(result.stats.wins + result.stats.defeats + result.stats.timeouts).toBe(result.stats.fights);
      expect(result.stats.xp).toBeGreaterThan(0);
      expect(result.stats.mastery).toBeGreaterThan(0);
      expect(result.stats.gold).toBeGreaterThan(0);
      expect(result.stats.procs.elder_storm).toBeGreaterThan(0);
    }
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("honours XP caps instead of counting nominal rewards", () => {
    const p = profile();
    setLevel(p, content.levelTotals.length);
    setMastery(p, "warrior", content.masteryTotals(content.classDef("warrior").masteryTrackId).length);
    const result = runBuildLab(p, content, request);
    expect(result.stats).toMatchObject({ wins: 1, xp: 0, mastery: 0 });
  });

  it("rejects malformed or unavailable projections before modifying the real character", () => {
    const p = profile(), before = serializeSave(p, 0);
    expect(() => runBuildLab(p, content, { ...request, stageIndex: -1 })).toThrow();
    expect(() => runBuildLab(p, content, { ...request, seed: 1.5 })).toThrow();
    expect(() => runBuildLab(p, content, { ...request, build: { gear: { weapon: 999 } } })).toThrow();
    expect(() => runBuildLab(p, content, { ...request, build: { arms: { storm: { cooldown: 99 } } } })).toThrow();
    expect(() => runBuildLab(p, content, { ...request, build: { research: { armor: 999 } } })).toThrow();
    expect(serializeSave(p, 0)).toBe(before);
  });
});

describe("Build Lab real ownership", () => {
  const opts = { contentTimeMs: request.atMs };
  it("saves a named slot without applying, then queues the build without overwriting any slots", () => {
    const p = profile();
    expect(applyCommand(p, content, { type: "loadout", action: "save", name: "Guard", slot: 2 }, opts).ok).toBe(true);
    const old = p.equipment.weapon!;
    const item = createInstance(p, "briar_edge", { isNew: false });
    const result = runBuildLab(p, content, { ...request,
      build: { gear: { weapon: item.id, chest: null }, talentIds: ["warrior_stat_health_1"] },
    });
    expect(result.owned).toBe(true);
    const build = result.selection!;
    expect(applyCommand(p, content, { type: "lab", action: "save", slot: 2, build }, opts).ok).toBe(true);
    expect(p.savedLoadouts?.["warrior/2"]?.weapon).toBe(item.id);
    expect(p.savedLoadouts?.["warrior/2"]?.chest).toBeUndefined();
    expect(p.loadoutBuilds?.["warrior/2"]?.name).toBe("Guard");
    expect(p.equipment.weapon).toBe(old);
    expect(p.character.talents?.warrior).toBeUndefined();
    const stored = JSON.stringify([p.savedLoadouts, p.loadoutBuilds]);
    const run = startRun(p, content, "greenfields", "push", 0);
    run.phase = "fight";
    expect(applyCommand(p, content, { type: "lab", action: "apply", build }, opts)).toEqual({ ok: true, queued: true });
    expect(p.pending?.equipment?.weapon).toBe(item.id);
    expect(p.pending?.talents?.warrior).toEqual(["warrior_stat_health_1"]);
    expect(p.equipment.weapon).toBe(old);
    expect(JSON.stringify([p.savedLoadouts, p.loadoutBuilds])).toBe(stored);
    expect(parseSave(serializeSave(p, 0)).ok).toBe(true);
  });

  it("rejects stale items, changed classes, unknown properties and imaginary purchase data atomically", () => {
    const p = profile();
    const item = createInstance(p, "briar_edge", { isNew: false });
    const build = runBuildLab(p, content, { ...request, build: { gear: { weapon: item.id } } }).selection!;
    p.inventory.instances.pop();
    const before = serializeSave(p, 0);
    const command = { type: "lab", action: "save", slot: 1, build } as const;
    expect(applyCommand(p, content, command, opts)).toMatchObject({ ok: false, error: expect.stringMatching(/item/) });
    expect(applyCommand(p, content, { ...command, build: { classId: "monk" } }, opts))
      .toMatchObject({ ok: false, error: expect.stringMatching(/class/) });
    expect(applyCommand(p, content, { ...command, build: { classId: "warrior", arms: { winter: { enabled: true } } } }, opts).ok).toBe(false);
    for (const change of [{ attack: 99 }, { research: { weapon: 9 } }, { gear: { weapon: "briar_edge" } },
      { arms: { storm: { cooldown: 8 } } }, { level: 40 }]) expect(isLabCommand({ ...command, build: { ...build, ...change } })).toBe(false);
    expect(isLabCommand({ ...command, slot: 4 })).toBe(false);
    expect(serializeSave(p, 0)).toBe(before);
  });

  it("does not bypass class path resets when saving or applying another allocation", () => {
    const p = profile();
    const first = content.talentTrees.get("warrior")!.branches[0]!.nodes[0]!.id;
    expect(applyCommand(p, content, { type: "setTalents", classId: "warrior", talentIds: [first] }, opts).ok).toBe(true);
    const before = serializeSave(p, 0);
    const build = { classId: "warrior", talentIds: [] };
    expect(runBuildLab(p, content, { ...request, build }).selection).toBeUndefined();
    expect(applyCommand(p, content, { type: "lab", action: "apply", build }, opts).ok).toBe(false);
    expect(applyCommand(p, content, { type: "lab", action: "save", slot: 1, build }, opts).ok).toBe(false);
    expect(serializeSave(p, 0)).toBe(before);
  });
});
