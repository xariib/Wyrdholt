import { afterEach, expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, serializeSave } from "@emberbound/game-core";
import { CloudSync } from "../src/game/cloudSync";
import type { GameSession } from "../src/game/session";
import { authorityRequest, savedConnection } from "../src/platform/onlineAccount";

vi.mock("../src/platform/onlineAccount", () => ({
  savedConnection: () => ({ origin: "https://example.invalid", key: "test" }),
  saveConnection: () => true,
  authorityRequest: vi.fn(),
}));
afterEach(() => vi.unstubAllGlobals());

it("retries the exact pending 0.26 upload before sending merged 0.27 frames", async () => {
  const entries = new Map<string, string>();
  const storage = "wyrdholt.cloud.journal.v1";
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
  const content = new ContentIndex(CONTENT).forFightVersion(CONTENT.previousEnemyCatalog!.contentVersion);
  const profile = createProfile(content, { name: "Oak", activeClassId: "monk", alternateClassId: "mage", masterSeed: 17, nowWallMs: 0 });
  const save = serializeSave(profile, 0);
  const receipt = { profileId: "oak", cursor: "initial", revision: 1, pendingGold: 0 };
  const journal = () => JSON.parse(entries.get(storage)!);
  const session = {} as GameSession;
  new CloudSync(session).restored({ profile, save, ...receipt, account: savedConnection() }, [{ kind: "prepare", at: 0 }], save);
  expect(journal().steps).toEqual([{ kind: "prepare", at: 0, catalog27: true }]);

  const prior = journal();
  prior.steps = [{ kind: "live", ms: 5000, at: 5000, catalog26: true }];
  prior.pending = { requestId: "retry", checksum: prior.checksum, end: 1 };
  entries.set(storage, JSON.stringify(prior));
  const request = vi.mocked(authorityRequest);
  request.mockImplementation(async (_account, _path, payload) => ({ ...receipt, cursor: payload!.requestId }));
  const sync = new CloudSync(session);
  sync.resume(profile, prior.checksum);
  sync.record({ kind: "live", at: 5500, ms: 500 }, true);
  sync.record({ kind: "live", at: 6000, ms: 500 }, true);
  sync.checkpoint()!(save, true);
  await vi.waitFor(() => expect(sync.snapshot().syncing).toBe(false));
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[0]![2]).toEqual({ cursor: "initial", requestId: "retry", checksum: prior.checksum, steps: prior.steps });
  expect(request.mock.calls[1]![2]).toMatchObject({ cursor: "retry", steps: [{ kind: "live", at: 6000, ms: 1000, catalog27: true }] });
  expect(journal().steps).toEqual([]);
});
