import { afterEach, describe, expect, it } from "vitest";
import {
  applyCommand, createProfile, crucibleResetAt, crucibleWeekAt,
  parseSave, replayCrucible, serializeSave, sha256Hex,
  type CrucibleClass, type CrucibleSubmission, type Profile,
} from "@emberbound/game-core";
import { authorityApi } from "../src/api";
import type { crucibleStandings } from "../src/authority/crucible";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";
import { loadLiveConfig } from "../src/live/config";

const config = loadLiveConfig();
type Standings = NonNullable<Awaited<ReturnType<typeof crucibleStandings>>>;
const readPage = async (response: Response) => await response.json() as Standings;
const { content } = config;
const start = Date.UTC(2027, 0, 1);
const week = crucibleWeekAt(start);
const stores: SqliteAuthorityStore[] = [];
function fixture() {
  const store = new SqliteAuthorityStore(":memory:");
  stores.push(store);
  return store;
}
afterEach(() => {
  for (const store of stores.splice(0)) store.close();
});

function character(name: string, nowWallMs = start) {
  return createProfile(content, { activeClassId: "monk", alternateClassId: "ranger", name, masterSeed: 11, nowWallMs });
}

const token = (i: number) => String(i).padStart(43, "0");
const accountId = (i: number) => "login-" + sha256Hex("fixture-" + i);
const profileId = (i: number) => "hero-" + String(i).padStart(3, "0");
function route(store: SqliteAuthorityStore, now = start) {
  const api = authorityApi(store, config, { origins: [], allowRegistration: false, now: () => now });
  return (i: number, query = "") => api({
    method: "GET", url: "/v1/crucible" + query, origin: null, authorization: "Bearer " + token(i),
    readBody: async () => { throw Error("GET must not read a body"); },
  });
}

// Every score comes from a game command. Simulate legacy verification markers
// and catalog changes only at the server storage boundary.
async function entrant(store: SqliteAuthorityStore, i: number, input: CrucibleSubmission,
  options: { unverified?: boolean; verified?: number; rulesVersion?: string; contentVersion?: string } = {}) {
  const at = Math.min(start, crucibleResetAt(input.week) - 1);
  const profile = character("Hero " + i, at);
  expect(applyCommand(profile, content, { type: "submitCrucible", input }, { contentTimeMs: at }).ok).toBe(true);
  if (options.rulesVersion) profile.crucible!.rulesVersion = options.rulesVersion;
  if (options.contentVersion) profile.crucible!.contentVersion = options.contentVersion;
  expect(await store.insert({
    accountId: accountId(i), profileId: profileId(i), profile, revision: 1, leaderboard: {},
    cloud: { cursor: "fixture", leadMs: 0, pendingGold: 0,
      ...(options.unverified ? {} : { crucibleWeek: options.verified ?? input.week }) },
  }, sha256Hex(token(i)))).toBe(true);
  return profile.crucible!.score;
}

describe("authenticated Crucible standings", () => {
  it("ranks only verified current results, shares ties and keeps my rank across page boundaries", async () => {
    const store = fixture(), page = route(store);
    const top = completedAttempt(start, "ranger", 2);
    const firstScore = await entrant(store, 0, top);
    await entrant(store, 1, top);
    const moreHp = await entrant(store, 2, completedAttempt(start, "mage", 2));
    const lessHp = await entrant(store, 3, completedAttempt(start, "ranger", 1));
    const slower = await entrant(store, 4, completedAttempt(start, "warrior", 2));
    expect(lessHp.completed).toBe(moreHp.completed);
    expect(lessHp.enemyHp100).toBeLessThan(moreHp.enemyHp100);
    expect(lessHp.durationMs).toBeGreaterThan(moreHp.durationMs);
    expect(slower.completed).toBe(firstScore.completed);
    expect(slower.durationMs).toBeGreaterThan(firstScore.durationMs);
    const mid = completedAttempt(), old = completedAttempt(start - 7 * 86400000);
    for (let i = 5; i < 24; i++) await entrant(store, i, mid);
    await entrant(store, 24, completedAttempt(start, "mage"));
    await entrant(store, 25, top, { unverified: true });
    await entrant(store, 26, old);
    await entrant(store, 27, top, { verified: week - 1 });
    await entrant(store, 28, old, { verified: week });
    await entrant(store, 29, top, { rulesVersion: "other-rules" });
    await entrant(store, 30, top, { contentVersion: "other-content" });
    expect((await page(999)).status).toBe(401);
    expect((await page(1, "?scope=unknown")).status).toBe(400);
    expect((await page(1, "?offset=-1")).status).toBe(400);
    expect((await page(1, "?offset=1.5")).status).toBe(400);
    const res = await page(24);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const first = await readPage(res);
    expect(first).toMatchObject({ week, resetAtMs: crucibleResetAt(week), nextOffset: 20, myRank: 25 });
    expect(first.entries).toHaveLength(20);
    expect(first.entries[0]).toEqual({ displayName: "Hero 0", classId: "ranger", rank: 1, me: false, ...firstScore });
    expect(first.entries.slice(0, 5).map((e: { rank: number }) => e.rank)).toEqual([1, 1, 3, 4, 5]);
    expect(first.entries.slice(0, 5).map((e: { displayName: string }) => e.displayName))
      .toEqual(["Hero 0", "Hero 1", "Hero 4", "Hero 3", "Hero 2"]);
    const second = await readPage(await page(24, "?scope=global&offset=20"));
    expect(second.entries).toHaveLength(5);
    expect(second.entries.at(-1)).toMatchObject({ displayName: "Hero 24", rank: 25, me: true });
    expect(second.nextOffset).toBeNull();
    expect(await (await page(0, "?offset=30")).json()).toMatchObject({ entries: [], myRank: 1, nextOffset: null });
    expect(await (await page(25)).json()).toMatchObject({ myRank: null });
    const after = route(store, crucibleResetAt(week));
    expect(await (await after(24)).json()).toMatchObject({ entries: [], week: week + 1, myRank: null });
  });

  it("scopes by caller and current mutual friends or clan, without accepting other users' IDs", async () => {
    const store = fixture(), page = route(store);
    const low = completedAttempt(), high = completedAttempt(start, "warrior", 2);
    for (let i = 1; i <= 4; i++) await entrant(store, i, i % 2 ? low : high);
    const social = await store.readSocial();
    const [me, friend, request, clan] = [profileId(1), profileId(2), profileId(3), profileId(4)] as const;
    social.friendRequests = { [me]: [friend, request], [friend]: [me], [clan]: [me] };
    social.memberships = { [me]: "grove", [clan]: "grove" };
    social.guilds.grove = {
      id: "grove", name: "Grove", ownerId: me, members: [me, clan], invites: [request], marks: 0,
      expeditionTable: false, raids: [],
    };
    social.revision++;
    expect(await store.commitSocial(0, social, [])).toBe(true);
    const friends = await (await page(1, "?scope=friends&profileId=hero-004")).json();
    expect(friends).toMatchObject({ myRank: 2, entries: [{ displayName: "Hero 2" }, { displayName: "Hero 1", me: true }] });
    expect(await (await page(1, "?scope=clan")).json()).toMatchObject({
      myRank: 2, entries: [{ displayName: "Hero 4" }, { displayName: "Hero 1", me: true }],
    });
    expect(await (await page(3, "?scope=clan&guildId=grove")).json()).toMatchObject({ entries: [], myRank: null });
    social.friendRequests[friend] = [];
    social.revision++;
    expect(await store.commitSocial(1, social, [])).toBe(true);
    expect(await (await page(1, "?scope=friends")).json()).toMatchObject({ myRank: 1, entries: [{ displayName: "Hero 1" }] });
  });
});

function completedAttempt(at = start, classId: CrucibleClass = "warrior", choice = 0): CrucibleSubmission {
  const input: CrucibleSubmission = { week: crucibleWeekAt(at), classId, choices: [] };
  for (let i = 0; i <= 16; i++) {
    const attempt = replayCrucible(content, input);
    if (attempt.status !== "choice") return input;
    input.choices = [...input.choices, attempt.offers[choice]!];
  }
  throw Error("Crucible did not terminate");
}

describe("server-verified Crucible saves", () => {
  const enrollment = (p: Profile, username: string) => ({ username, save: serializeSave(p, start), salt: "a".repeat(32) });
  it("links a real offline best and never admits an edited record or fake transcript", async () => {
    const store = fixture(), page = route(store);
    const cloud = new CloudSaves(content, store, () => start);
    const p = character("Rowan");
    const input = completedAttempt();
    expect(applyCommand(p, content, { type: "submitCrucible", input }, { contentTimeMs: start }).ok).toBe(true);
    const correct = p.crucible!;
    expect((await cloud.link(enrollment(p, "rowan"), token(1))).ok).toBe(true);
    expect(await (await page(1)).json()).toMatchObject({ myRank: 1, entries: [{ ...correct.score, displayName: "Rowan", me: true }] });
    const forged = structuredClone(p);
    forged.crucible!.score.durationMs++;
    expect((await cloud.link(enrollment(forged, "changedtime"), token(2))).ok).toBe(false);
    const incomplete = structuredClone(p);
    incomplete.crucible!.submission.choices = [];
    expect((await cloud.link(enrollment(incomplete, "unfinished"), token(3))).ok).toBe(false);
    // Both counters still agree. Only the replayed milestones can detect this edit.
    const changedPayout = structuredClone(p);
    const wrong = p.elderSparks === 8 ? 7 : 8;
    changedPayout.elderSparks = wrong;
    changedPayout.special!.crucibleSparks = wrong;
    expect((await cloud.link(enrollment(changedPayout, "changedpayout"), token(5))).ok).toBe(false);
    expect((await readPage(await page(1))).entries).toHaveLength(1);
  });

  it("uses the server's Monday boundary, even during the normal one-minute clock tolerance", async () => {
    const store = fixture(), reset = crucibleResetAt(week);
    let now = reset - 1;
    const cloud = new CloudSaves(content, store, () => now);
    const p = character("Birch");
    const command = { type: "submitCrucible", input: completedAttempt(reset) } as const;
    expect(applyCommand(p, content, command, { contentTimeMs: reset }).ok).toBe(true);
    const offline = { username: "birch", salt: "a".repeat(32), save: serializeSave(p, reset) };
    expect((await cloud.link(offline, token(6))).ok).toBe(false);
    now = reset;
    expect((await cloud.link(offline, token(6))).ok).toBe(true);
    expect(await (await route(store, now)(6)).json()).toMatchObject({
      week: week + 1, myRank: 1, entries: [{ displayName: "Birch", ...p.crucible!.score }],
    });
  });

  it("allows an older offline week without publishing it, then admits the new week at server reset", async () => {
    const store = fixture(), reset = crucibleResetAt(week);
    let now = reset - 1;
    const cloud = new CloudSaves(content, store, () => now);
    const p = character("Grove"), account = "login-" + sha256Hex("grove");
    const command = { type: "submitCrucible", input: completedAttempt() } as const;
    expect(applyCommand(p, content, command, { contentTimeMs: start }).ok).toBe(true);
    const old = enrollment(p, "older");
    const linked = await cloud.link(enrollment(p, "grove"), token(7));
    if (!linked.ok) throw Error(linked.error);
    expect((await readPage(await route(store, now)(7))).myRank).toBe(1);
    const first = p.elderSparks!;
    const next = { ...command, input: completedAttempt(reset) };
    expect(applyCommand(p, content, next, { contentTimeMs: reset }).ok).toBe(true);
    const sync = { cursor: linked.cursor, requestId: "next-week", historyVersion: 1, workshopVersion: 1,
      pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1,
      steps: [{ kind: "command", at: reset, catalog: content.snapshot.contentVersion, command: next }],
      checksum: JSON.parse(serializeSave(p, reset)).checksum };
    expect((await cloud.sync(account, sync)).ok).toBe(false);
    now = reset;
    expect((await cloud.link(old, token(8))).ok).toBe(true);
    const page = route(store, now);
    expect(await (await page(7)).json()).toMatchObject({ entries: [], myRank: null });
    expect((await cloud.sync(account, sync)).ok).toBe(true);
    expect(await (await page(7)).json()).toMatchObject({ week: week + 1, entries: [{ ...p.crucible!.score, me: true }] });
    expect((await readPage(await page(8))).myRank).toBeNull();
    const honors=await readPage(await page(7,"?honors=1"));
    expect(honors.honor).toEqual({week,rank:1});
    expect((await readPage(await page(8,"?honors=1"))).honor).toBeUndefined();
    expect((await readPage(await page(7,"?scope=clan&honors=1"))).honor).toBeUndefined();
    expect((await readPage(await route(store,crucibleResetAt(week+2))(7,"?honors=1"))).honor).toBeUndefined();
    expect(p.elderSparks).toBeGreaterThan(first);
    // Keep the correct current score and totals but corrupt its prior week's transcript.
    const forgedHistory = structuredClone(p);
    expect(forgedHistory.special!.priorWeeks).toHaveLength(1);
    forgedHistory.special!.priorWeeks[0]!.choices = [];
    const link = { username: "leaf", salt: "a".repeat(32), save: serializeSave(forgedHistory, reset) };
    expect((await cloud.link(link, token(9))).ok).toBe(false);
    expect((await cloud.link({ ...link, save: serializeSave(p, reset) }, token(9))).ok).toBe(true);
  });

  it("replays the cloud command and keeps the accepted score and Sparks exactly once after a lost response", async () => {
    const store = fixture(), page = route(store);
    const cloud = new CloudSaves(content, store, () => start);
    const p = character("Willow"), account = "login-" + sha256Hex("willow");
    const linked = await cloud.link(enrollment(p, "willow"), token(4));
    if (!linked.ok) throw Error(linked.error);
    const command = { type: "submitCrucible", input: completedAttempt() } as const;
    expect(applyCommand(p, content, command, { contentTimeMs: start }).ok).toBe(true);
    const step = { kind: "command", at: start, catalog: content.snapshot.contentVersion, command };
    const sync = { cursor: linked.cursor, requestId: "submit-crucible", historyVersion: 1, workshopVersion: 1,
      pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1, steps: [step], checksum: JSON.parse(serializeSave(p, start)).checksum };
    const fake = { ...step, command: { ...command, input: { ...command.input, score: p.crucible!.score } } };
    expect((await cloud.sync(account, { ...sync, crucibleVersion: undefined })).ok).toBe(false);
    expect((await cloud.sync(account, { ...sync, steps: [fake] })).ok).toBe(false);
    expect((await cloud.sync(account, { ...sync, checksum: "incorrect" })).ok).toBe(false);
    expect((await readPage(await page(4))).entries).toHaveLength(0);
    const saved = await cloud.sync(account, sync);
    if (!saved.ok) throw Error(saved.error);
    expect(await cloud.sync(account, sync)).toEqual(saved);
    const restored = await cloud.download(account);
    if (!restored.ok) throw Error(restored.error);
    const parsed = parseSave(restored.save);
    if (!parsed.ok) throw Error(parsed.reason);
    expect(parsed.profile.crucible).toEqual(p.crucible);
    expect(p.elderSparks).toBeGreaterThan(0);
    expect(p.elderSparks).toBeLessThanOrEqual(8);
    expect(parsed.profile.elderSparks).toBe(p.elderSparks);
    expect(await (await page(4)).json()).toMatchObject({ entries: [{ ...p.crucible!.score, me: true }] });
  });
});
