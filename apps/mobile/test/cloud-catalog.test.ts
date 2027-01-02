import { afterEach, expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, serializeSave } from "@emberbound/game-core";
import { catalogChain } from "../../../packages/game-core/test/fixtures/catalog-chain";
import { CloudSync } from "../src/game/cloudSync";
import type { GameSession } from "../src/game/session";
import { authorityRequest, savedConnection } from "../src/platform/onlineAccount";

vi.mock("../src/platform/onlineAccount", () => ({
  savedConnection: () => ({ origin: "https://example.invalid", key: "test" }),
  saveConnection: () => true,
  authorityRequest: vi.fn(),
}));
afterEach(() => vi.unstubAllGlobals());

const { prior, elder, next } = catalogChain(new ContentIndex(CONTENT));
it.each([
  { previous: prior.forFightVersion(CONTENT.previousChallengeCatalog!.contentVersion), active: prior, pending: {}, marker: { catalog26: true } },
  { previous: prior, active: elder, pending: { catalog26: true }, marker: { catalog27: true } },
  { previous: elder, active: next, pending: { catalog27: true }, marker: { catalog: next.snapshot.contentVersion } },
])("retries pending input before sending merged frames for $active.snapshot.contentVersion", async ({ previous, active, pending, marker }) => {
  const entries = new Map<string, string>();
  const storage = "wyrdholt.cloud.journal.v1";
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
  const profile = createProfile(previous, { name: "Oak", activeClassId: "monk", alternateClassId: "mage", masterSeed: 17, nowWallMs: 0 });
  const save = serializeSave(profile, 0);
  const receipt = { profileId: "oak", cursor: "initial", revision: 1, pendingGold: 0 };
  const journal = () => JSON.parse(entries.get(storage)!);
  const session = { content: active } as GameSession;
  new CloudSync(session).restored({ profile, save, ...receipt, account: savedConnection() }, [{ kind: "prepare", at: 0 }], save);
  expect(journal().steps).toEqual([{ kind: "prepare", at: 0, ...marker }]);

  const saved = journal();
  saved.steps = [{ kind: "live", ms: 5000, at: 5000, ...pending }];
  saved.pending = { requestId: "retry", checksum: saved.checksum, end: 1 };
  entries.set(storage, JSON.stringify(saved));
  const request = vi.mocked(authorityRequest).mockReset();
  request.mockImplementation(async (_account, _path, payload) => ({ ...receipt, cursor: payload!.requestId }));
  const sync = new CloudSync(session);
  sync.resume(profile, saved.checksum);
  sync.record({ kind: "live", at: 5500, ms: 500 }, true);
  sync.record({ kind: "live", at: 6000, ms: 500 }, true);
  sync.checkpoint()!(save, true);
  await vi.waitFor(() => expect(sync.snapshot().syncing).toBe(false));
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[0]![2]).toEqual({ cursor: "initial", requestId: "retry", checksum: saved.checksum, steps: saved.steps, historyVersion: 1, workshopVersion: 1, pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1, elderVersion: 1, labVersion: 1, studyVersion: 1, delveVersion: 1, worldVersion: 2, ancientVersion: 1, challengeVersion: 1, relicVersion: 1, townVersion: 1, forgottenVersion: 1, ascensionVersion: 1, temperVersion: 1 });
  expect(request.mock.calls[1]![2]).toMatchObject({ cursor: "retry", steps: [{ kind: "live", at: 6000, ms: 1000, ...marker }] });
  expect(journal().steps).toEqual([]);
});
