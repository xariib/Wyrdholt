import { afterEach, expect, it, vi } from "vitest";
import { PATH_DAY, serializeSave } from "@emberbound/game-core";
import { content } from "../../../packages/game-core/test/helpers";
import { claim, command, veteran } from "../../../packages/game-core/test/fixtures/firstDays";
import { CloudSync } from "../src/game/cloudSync";
import type { GameSession } from "../src/game/session";
import { authorityRequest, savedConnection } from "../src/platform/onlineAccount";

vi.mock("../src/platform/onlineAccount", () => ({
  savedConnection: () => ({ origin: "https://example.invalid", key: "test" }),
  saveConnection: () => true,
  authorityRequest: vi.fn(),
}));
afterEach(() => vi.unstubAllGlobals());

it("retries the same Seven Fires command and capability after a lost response and restart", async () => {
  const entries = new Map<string, string>();
  const storage = "wyrdholt.cloud.journal.v1";
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
  const journal = () => JSON.parse(entries.get(storage)!);
  const p = veteran("monk");
  const start = p.clock.lastSettledWallMs;
  for (let day = 1; day < 7; day++) command(p, claim(p, day), start + day * PATH_DAY);
  const at = start + 7 * PATH_DAY;
  const save = serializeSave(p, at);
  const receipt = { profileId: "oak", cursor: "initial", revision: 1, pendingGold: 0 };
  const session = { content } as GameSession;
  const first = new CloudSync(session);
  first.restored({ profile: p, save, ...receipt, account: savedConnection() }, [], save);
  const cmd = claim(p, 7);
  command(p, cmd, at);
  first.record({ kind: "command", at, command: cmd });
  const request = vi.mocked(authorityRequest).mockReset();
  request.mockRejectedValueOnce(new Error("Lost response"));
  const paid = serializeSave(p, at);
  first.checkpoint()!(paid, true);
  await vi.waitFor(() => expect(first.snapshot().syncing).toBe(false));
  const pending = journal().pending;
  expect(pending.firstDaysVersion).toBe(1);
  expect(request.mock.calls[0]![2]).toMatchObject({
    requestId: pending.requestId, firstDaysVersion: 1, steps: [{ kind: "command", at, command: cmd }],
  });
  request.mockResolvedValueOnce({ ...receipt, cursor: pending.requestId });
  const second = new CloudSync(session);
  second.resume(p, JSON.parse(paid).checksum);
  second.checkpoint()!(paid, true);
  await vi.waitFor(() => expect(second.snapshot().syncing).toBe(false));
  expect(request.mock.calls[1]![2]).toEqual(request.mock.calls[0]![2]);
  expect(journal().steps).toEqual([]);
  expect(journal().pending).toBeUndefined();
  expect(p.elderSparks).toBe(10);
});
