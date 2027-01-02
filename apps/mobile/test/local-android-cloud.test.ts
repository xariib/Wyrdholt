import { afterEach, expect, it, vi } from "vitest";
import {
  DEFAULT_SAVE_PATHS, MemorySaveFs, applyCommand, createProfile, serializeSave, sha256Hex, startGearHistory,
} from "@emberbound/game-core";
import { CloudSaves } from "../../server/src/authority/cloud";
import { SqliteAuthorityStore } from "../../server/src/authority/sqlite";
import { loadLiveConfig } from "../../server/src/live/config";

vi.mock("../src/platform/device", () => ({ DEV_TOOLS: false }));
vi.mock("../src/platform/perfMonitor", () => ({
  perfMonitor: { mark: vi.fn(), markStartup: vi.fn(), start: vi.fn(), pause: vi.fn(), recordCatchUp: vi.fn() },
}));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each(["true", "false"])("local Android keeps the linked journal without contacting the world (online flag %s)", async online => {
  vi.stubEnv("VITE_WYRDHOLT_LOCAL_ANDROID", "true");
  vi.stubEnv("VITE_WYRDHOLT_ONLINE_PLAY", online);
  const { GameSession } = await import("../src/game/session");
  const { authorityRequest, savedConnection, saveConnection } = await import("../src/platform/onlineAccount");
  expect((await import("../src/platform/onlineMode")).onlinePlayEnabled).toBe(false);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const start = Date.UTC(2027, 0, 2);
  // The main-thread offline runner yields via a real setTimeout.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(start);
  const { content } = loadLiveConfig();
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const cloud = new CloudSaves(content, store, () => Date.now());
    const profile = createProfile(content, {
      name: "Oak", activeClassId: "monk", alternateClassId: "mage", masterSeed: 17, nowWallMs: start,
    });
    startGearHistory(profile, content);
    expect(applyCommand(profile, content, { type: "startFarm", zoneId: "greenfields" }, { contentTimeMs: start }).ok).toBe(true);
    const save = serializeSave(profile, start);
    const checksum = JSON.parse(save).checksum;
    const account = { username: "test_oak", origin: "https://world.invalid", key: "t".repeat(43) };
    const receipt = await cloud.link({ username: account.username, salt: "0".repeat(32), save }, account.key);
    if (!receipt.ok) throw Error(receipt.error);
    const accountKey = "wyrdholt.online.account.v1";
    const journalKey = "wyrdholt.cloud.journal.v1";
    const steps = [{ kind: "prepare", at: start, catalog: content.snapshot.contentVersion }];
    const pending = { requestId: "previous", checksum, end: 1 };
    const values = new Map([
      [accountKey, JSON.stringify(account)],
      [journalKey, JSON.stringify({
        owner: start + "/" + profile.masterSeed, login: sha256Hex(account.origin + "/" + account.key),
        checksum, receipt, pending, lastSync: start, steps, start: 0, end: 1,
      })],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
    const fs = new MemorySaveFs();
    fs.files.set(DEFAULT_SAVE_PATHS.main, save);
    const session = new GameSession({ fs, ownership: work => work() });
    vi.setSystemTime(start + 45_000);
    await session.init();
    expect(session.cloud.snapshot()).toMatchObject({ account, linked: true });
    expect(session.profile!.character.xp).toBeGreaterThan(profile.character.xp);
    expect(session.dispatch({ type: "setActiveClass", classId: "mage" }).ok).toBe(true);
    session.handleBackground();
    expect((await session.saveNow()).status).toBe("saved");
    const local = fs.files.get(DEFAULT_SAVE_PATHS.main)!;
    session.cloud.checkpoint()!(local, true);
    expect(session.cloud.snapshot().syncing).toBeFalsy();
    await expect(session.cloud.sync()).rejects.toThrow("paused");
    await expect(session.cloud.link(account.origin, "other", "test")).rejects.toThrow("paused");
    await expect(authorityRequest(account, "presence", {})).rejects.toThrow("paused");
    await expect(authorityRequest(account, "social")).rejects.toThrow("paused");
    expect(saveConnection({ origin: account.origin, key: "" })).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    const journal = JSON.parse(values.get(journalKey)!);
    expect(journal.steps.slice(0, 1)).toEqual(steps);
    expect(journal.pending).toEqual(pending);
    expect(journal.steps.slice(1).map((step: { kind: string }) => step.kind)).toEqual(["prepare", "offline", "command"]);
    expect(journal.checksum).toEqual(JSON.parse(local).checksum);
    session.cloud.disconnect();
    expect(savedConnection()).toEqual(account);
    expect(JSON.parse(values.get(journalKey)!)).toEqual(journal);
    // Replay the original batch, then the offline append, against a disposable
    // in-memory authority as a subsequent connected build would do.
    const id = "login-" + sha256Hex(account.username);
    const flags = { historyVersion: 1, workshopVersion: 1, worldVersion: 1 };
    expect(await cloud.sync(id, { ...flags, cursor: receipt.cursor, requestId: pending.requestId, checksum, steps }))
      .toMatchObject({ ok: true, cursor: pending.requestId });
    expect(await cloud.sync(id, { ...flags, cursor: pending.requestId, requestId: "after",
      checksum: journal.checksum, steps: journal.steps.slice(1) })).toMatchObject({ ok: true, cursor: "after" });
  } finally { store.close(); }
});
