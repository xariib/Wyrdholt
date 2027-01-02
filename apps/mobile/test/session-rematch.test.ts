import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceAdventure, cloneProfile, createInstance, currentBuild, MemorySaveFs, prepareFight, simulateOffline,
} from "@emberbound/game-core";
import { attemptHistory, fightBuildState, retryTarget } from "../src/game/attempts";
import { GameSession } from "../src/game/session";
import { settleForDisplay } from "../src/game/settlement";

vi.mock("../src/platform/device", () => ({ randomSeed: () => 1, DEV_TOOLS: true }));
vi.mock("../src/platform/perfMonitor", () => ({
  perfMonitor: { mark: vi.fn(), markStartup: vi.fn(), start: vi.fn(), pause: vi.fn(), recordCatchUp: vi.fn() },
}));

const zone = "greenfields";
let session: GameSession;
let fs: MemorySaveFs;
let frame: FrameRequestCallback;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 16, 19));
  vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => { frame = next; return 1; });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  fs = new MemorySaveFs();
  session = new GameSession({ fs, ownership: work => work() });
  await session.init();
  expect((await session.createCharacter("Scout", "monk", "mage")).status).toBe("created");
});

afterEach(async () => {
  session.handleBackground();
  await session.saveNow();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function playSecond() {
  await vi.advanceTimersByTimeAsync(1_000);
  frame(performance.now());
}

async function returnAfterAbsence() {
  vi.setSystemTime(Date.now() + 10 * 60_000);
  const settled = session.handleForeground();
  await vi.advanceTimersByTimeAsync(1);
  await settled;
}

describe("Push attempt history", () => {
  it("uses the losing fight before its queued skill and class switch take effect", async () => {
    const p = session.profile!;
    p.character.level = 2;
    p.character.xp = session.content.levelTotals[1]!;
    p.adventure.run!.hp100 = 100;
    advanceAdventure(p, session.content, p.adventure.run!.restMs + 1, { offline: false, contentTimeMs: Date.now() });
    const losing = prepareFight(p, session.content, p.adventure.run!, { contentTimeMs: Date.now(), recordEvents: true });
    expect(losing.summary.outcome).toBe("defeat");
    const skill = session.content.talentTrees.get("monk")!.branches[0]!.nodes[0]!.id;
    expect(await session.saveTalents("monk", [skill])).toEqual({ ok: true, queued: true });
    expect(session.dispatch({ type: "setActiveClass", classId: "mage" })).toEqual({ ok: true, queued: true });
    for (let i = 0; i < 10 && !session.getSnapshot().runResult; i++) await playSecond();
    expect(session.profile!.character.activeClassId).toBe("mage");
    expect(session.profile!.character.talents?.monk).toEqual([skill]);
    const { classId, details } = fightBuildState(losing.record, session.content);
    expect(attemptHistory(session.profile!, zone)).toMatchObject([
      { classId, details, source: "online", outcome: "failed" },
    ]);
  });

  it("uses choices applied between offline fights and ignores later Farm gains", async () => {
    const p = session.profile!;
    p.character.level = 2;
    p.character.xp = session.content.levelTotals[1]!;
    advanceAdventure(p, session.content, p.adventure.run!.restMs + 1, { offline: false, contentTimeMs: Date.now() });
    const skill = session.content.talentTrees.get("mage")!.branches[0]!.nodes[0]!.id;
    expect(session.dispatch({ type: "setActiveClass", classId: "mage" })).toEqual({ ok: true, queued: true });
    expect(await session.saveTalents("mage", [skill])).toEqual({ ok: true, queued: true });
    expect(currentBuild(session.profile!).classId).toBe("monk");
    const reference = cloneProfile(session.profile!);
    advanceAdventure(reference, session.content, 600_000, { offline: false, contentTimeMs: Date.now() });
    expect(reference.adventure.lastResult?.kind).toBe("defeat");
    expect(currentBuild(reference)).toMatchObject({ classId: "mage", talentIds: [skill] });
    session.handleBackground();
    await session.saveNow();
    await returnAfterAbsence();
    expect(session.getSnapshot().offline?.mode).toBe("main-thread-short");
    expect(session.profile!.character.level).toBeGreaterThan(reference.character.level);
    const history = attemptHistory(session.profile!, zone);
    expect(history).toMatchObject([
      { classId: "mage", level: reference.character.level, source: "offline", details: { talentIds: [skill] } },
    ]);
    expect(retryTarget(session.profile!, session.content)?.stage).toBe(reference.adventure.lastResult?.stage);
  });

  it("announces the crossed stage once on retry and never opens a result for automatic Farm", async () => {
    const notices = new Set<number>();
    session.subscribe(() => {
      const toast = session.getSnapshot().toast;
      if (toast?.pastStage) notices.add(toast.id);
    });
    for (let i = 0; i < 90 && !session.getSnapshot().runResult; i++) await playSecond();
    const first = session.getSnapshot().runResult!;
    expect(first.kind).toBe("defeat");
    expect(notices.size).toBe(0);
    session.dismissRunResult();
    session.profile!.adventure.run!.hp100 = 100;
    for (let i = 0; i < 5; i++) await playSecond();
    expect(session.profile!.stats.defeats).toBe(2);
    expect(session.getSnapshot().runResult).toBeNull();
    expect(attemptHistory(session.profile!, zone)).toHaveLength(1);
    expect((await session.saveTalents("monk", ["monk_stat_attack_1"])).ok).toBe(true);
    expect((await session.changeActivity("startPush", zone)).ok).toBe(true);
    for (let i = 0; i < 180 && !session.getSnapshot().runResult; i++) await playSecond();
    expect(session.getSnapshot().runResult!.stage).toBeGreaterThan(first.stage);
    expect(notices.size).toBe(1);
  });

  it("only adds the kept DEV settlement to history", async () => {
    for (const keep of [false, true]) {
      const work = session.simulateOfflineReturn(1, keep);
      await vi.advanceTimersByTimeAsync(35);
      await work;
      expect(attemptHistory(session.profile!, zone)).toHaveLength(keep ? 1 : 0);
    }
  });

  it("publishes the attempt once when restoring a suspended Push", async () => {
    const text = session.exportSave();
    vi.setSystemTime(Date.now() + 600_000);
    const preview = session.prepareImport(text);
    if (preview.status !== "ready") throw new Error("Cannot review test save");
    const work = session.importSave(text, preview.intent);
    await vi.advanceTimersByTimeAsync(1);
    expect((await work).status).toBe("imported");
    expect(attemptHistory(session.profile!, zone)).toMatchObject([{ source: "offline", outcome: "failed" }]);
    expect((await session.importSave(text, preview.intent)).status).toBe("rejected");
    expect(attemptHistory(session.profile!, zone)).toHaveLength(1);
  });

  it("restores the retry target without inventing a build for an already failed save", async () => {
    const p = session.profile!;
    advanceAdventure(p, session.content, 600_000, { offline: false, contentTimeMs: Date.now() });
    expect(p.adventure.activity).toBe("idle");
    const text = session.exportSave();
    const preview = session.prepareImport(text);
    if (preview.status !== "ready") throw new Error("Cannot review test save");
    const work = session.importSave(text, preview.intent);
    await vi.advanceTimersByTimeAsync(1);
    expect((await work).status).toBe("imported");
    expect(session.profile!.adventure.activity).toBe("farm");
    expect(retryTarget(session.profile!, session.content)?.stage).toBe(p.adventure.lastResult!.stage);
    expect(attemptHistory(session.profile!, zone)).toEqual([]);
  });

  it("retains a legacy item in the record while migrating the owned copy", () => {
    const p = session.profile!;
    p.contentVersion = "emberbound-content/0.6.0-class-gear";
    const ring = createInstance(p, "ember_seal", { isNew: false });
    p.equipment.ring = ring.id;
    p.adventure.run!.phase = "fight";
    p.adventure.run!.hp100 = 100;
    const { pushRecord } = settleForDisplay(p, session.content, 60_000, Date.now());
    expect(ring.baseId).toBe("ember_seal_monk");
    expect(pushRecord?.itemInstances).toMatchObject([{ id: ring.id, baseId: "ember_seal" }]);
  });

  it("keeps the original boss build across a clear and subsequent farming without changing settlement", () => {
    const p = session.profile!;
    p.character.level = 24;
    p.character.xp = session.content.levelTotals[24]! - 1;
    p.adventure.run!.stageIndex = session.content.zone(zone).stages.length - 1;
    const copy = cloneProfile(p);
    const expected = simulateOffline(copy, session.content, 600_000, Date.now(), {worldRules:1});
    const { summary, pushRecord } = settleForDisplay(p, session.content, 600_000, Date.now());
    expect(summary.push.status).toBe("cleared");
    expect(pushRecord?.build.characterLevel).toBe(24);
    expect(p.character.level).toBeGreaterThan(24);
    expect(summary).toEqual(expected);
    expect(p).toEqual(copy);
  });

  it("does not publish an offline attempt when the new save fails", async () => {
    session.handleBackground();
    await session.saveNow();
    fs.failAt = { op: "write" };
    await returnAfterAbsence();
    expect(session.getSnapshot().phase).toBe("storage-blocked");
    expect(attemptHistory(session.profile!, zone)).toEqual([]);
    expect(retryTarget(session.profile!, session.content)).toBeNull();
  });
});
