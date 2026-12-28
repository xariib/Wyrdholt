import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmdirSync, unlinkSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CONTENT, FORGE_V1 } from "@emberbound/game-content";
import { activeBossAttempt, advanceAdventure, ContentIndex, createBossFightRecord, createInstance, createProfile, deriveSeed, fieldMissionBoard, FIRST_FIELD_EVENT, FORGE_RULES_VERSION, prepareFight, prepareUniqueEncounter, Prng, replayFight, replayPartyFight, startRun } from "@emberbound/game-core";
import type { PartyFightRecord } from "@emberbound/shared-types";
import { catalogChain } from "../../../packages/game-core/test/fixtures/catalog-chain";
import { executeAuthorityCommand, parseCommandEnvelope, verifyAuthorityReplay } from "../src/authority/commands";
import { ProfileAuthority } from "../src/authority/profiles";
import { SqliteAuthorityStore } from "../src/authority/sqlite";
import { createAuthorityHttp } from "../src/http";
import { liveEvents, loadLiveConfig } from "../src/live/config";

const DAY = 86_400_000;
const command = (requestId: string, revision: number, value: unknown) => ({ format: "wyrdholt-command/1", requestId, revision, command: value });

describe("authoritative profiles", () => {
  it("verifies archived 0.26 commands without rewriting a command that used the new catalog", () => {
    const { content } = loadLiveConfig();
    const { prior: old, elder, next } = catalogChain(content);
    const before = createProfile(old, { name: "Scout", activeClassId: "monk", alternateClassId: "mage", masterSeed: 93, nowWallMs: 0 });
    const request = parseCommandEnvelope(command("old_push", 0, { type: "startPush", zoneId: "greenfields" }))!;
    const entry26 = executeAuthorityCommand(old, before, request, 0);
    const entry27 = executeAuthorityCommand(elder, before, request, 0);
    if (!entry26.ok || !entry27.ok) throw Error("Failed to start push");
    for (const catalog of [elder, next]) {
      expect(verifyAuthorityReplay(catalog, before, entry26.entry)).toEqual(entry26.profile);
      expect(verifyAuthorityReplay(catalog, before, entry27.entry)).toEqual(entry27.profile);
    }
    const stale = executeAuthorityCommand(old, entry27.profile, parseCommandEnvelope(command("stale", 1, null))!, 0);
    if (!stale.ok) throw Error(stale.error);
    expect(verifyAuthorityReplay(next, entry27.profile, stale.entry)).toBeNull();
    for (const contentHash of [elder.longTermHash, "unrecognized"]) {
      expect(verifyAuthorityReplay(next, before, { ...entry26.entry, contentHash })).toBeNull();
    }
  });

  it("replays both the original single-payout mission journal and new tiered claims", () => {
    const { content } = loadLiveConfig();
    const at = FIRST_FIELD_EVENT;
    const before = createProfile(content, { name: "Scout", activeClassId: "monk", alternateClassId: "mage", masterSeed: 93, nowWallMs: at });
    before.fieldMissions = { ...fieldMissionBoard(before, at).state, orders: { e0_0_1: 3 } };
    const legacy = parseCommandEnvelope(command("old_claim", 0, { type: "claimFieldMission", id: "e0_0_1" }))!;
    const paid = executeAuthorityCommand(content, before, legacy, at, undefined, 1);
    if (!paid.ok) throw Error(paid.error);
    expect(paid.entry.fieldMissionRules).toBeUndefined();
    expect(paid.profile.fieldMissions).toEqual({ ...before.fieldMissions, seals: 12, orders: { e0_0_1: -1 } });
    expect(verifyAuthorityReplay(content, before, paid.entry)).toEqual(paid.profile);
    const request = parseCommandEnvelope(command("collect", 0, { type: "claimFieldRewards", event: 0, earned: 0 }))!;
    const current = executeAuthorityCommand(content, before, request, at);
    if (!current.ok) throw Error(current.error);
    expect(current.entry.fieldMissionRules).toBe(2);
    expect(current.profile.fieldMissions).toMatchObject({ seals: 12, orders: { e0_0_1: 3 }, claimedTiers: { e0_0_1: 1 } });
    expect(verifyAuthorityReplay(content, before, current.entry)).toEqual(current.profile);
  });

  it("shows elapsed unique combat without revealing the future reward, and settles one copy across a retried sync", async () => {
    const content = new ContentIndex({ ...CONTENT, config: { ...CONTENT.config,
      uniqueEncounters: { ...CONTENT.config.uniqueEncounters!, intervalMs: 100, chanceBp: 10_000 } } });
    const store = new SqliteAuthorityStore(":memory:");
    try {
      let now = 1000;
      const authority = new ProfileAuthority(content, store, () => now);
      const owner = { accountId: "unique-hunter" };
      await authority.create(owner, { name: "Hunter", activeClassId: "monk", alternateClassId: "mage" });
      const original = (await store.read(owner.accountId))!;
      const p = original.profile;
      p.masterSeed = 93;
      p.character.level = 40;
      p.character.xp = content.levelTotals[39]!;
      p.character.masteryXp.monk = content.masteryTotals("mastery_monk")[24]!;
      const run = startRun(p, content, "greenfields", "push", 0);
      const stage = prepareFight(p, content, run, { recordEvents: false, contentTimeMs: now });
      advanceAdventure(p, content, stage.summary.durationMs, { offline: false, contentTimeMs: now });
      const attempt = p.uniqueEncounters!.active!;
      expect(attempt.elapsedMs).toBe(0);
      expect(p.uniqueEncounters!.preparation).toBeUndefined();
      const fight = prepareUniqueEncounter(content, attempt, true);
      expect(fight.summary.outcome).toBe("victory");
      const hit = fight.events!.find(e => e.type === "hit" && e.tgt === "e0")!;
      attempt.elapsedMs = hit.t;
      await store.commit(0, { ...original, revision: 1 });
      const view = await authority.view(owner);
      expect(view).toMatchObject({ uniqueEncounter: { active: { name: "Harvest Hart", elapsedMs: hit.t, durationMs: 90_000, hp100: hit.hp } } });
      expect(JSON.stringify(view)).not.toContain(attempt.rewardBaseId);
      now += fight.summary.durationMs - hit.t;
      const sync = command("settle-hart", 1, null);
      const receipt = await authority.submit(owner, sync);
      expect(receipt.ok).toBe(true);
      expect(await authority.submit(owner, sync)).toEqual(receipt);
      const after = await authority.view(owner);
      expect(after).toMatchObject({ uniqueEncounter: { lastResult: { outcome: "victory", reward: { baseId: attempt.rewardBaseId } } } });
      if (after.ok) expect(after.inventory.filter(i => i.baseId === attempt.rewardBaseId)).toHaveLength(1);
    } finally { store.close(); }
  });

  it("reopens the same account, content and command journal after a server restart", async () => {
    const directory = mkdtempSync(join(tmpdir(), "wyrdholt-authority-test-"));
    const file = join(directory, "test.sqlite");
    const { content } = loadLiveConfig();
    let store: SqliteAuthorityStore | undefined;
    try {
      store = new SqliteAuthorityStore(file);
      const authority = new ProfileAuthority(content, store, () => 10_000);
      const identity = { accountId: "persistent-account" };
      const created = await authority.create(identity, { name: "Persistent", activeClassId: "mage", alternateClassId: "ranger" }, "credential-hash");
      expect(created.ok).toBe(true);
      await authority.submit(identity, command("push", 0, { type: "startPush", zoneId: "greenfields" }));
      store.archiveContent(content.longTermHash, content.snapshot);
      store.close();
      store = undefined;
      store = new SqliteAuthorityStore(file);
      expect(store.authenticate("credential-hash")).toBe(identity.accountId);
      expect(await store.read(identity.accountId)).toMatchObject({ revision: 1, profile: { character: { name: "Persistent" } } });
      expect(store.journal(identity.accountId)).toHaveLength(1);
      expect(store.archivedContent(content.longTermHash)).toEqual(content.snapshot);
    } finally {
      store?.close();
      for (const target of [file, `${file}-wal`, `${file}-shm`]) if (existsSync(target)) unlinkSync(target);
      rmdirSync(directory);
    }
  });

  it("uses the account, rejects developer commands, and replays a single committed command under retry", async () => {
    const { content } = loadLiveConfig();
    const store = new SqliteAuthorityStore(":memory:");
    try {
      let now = 1000;
      const authority = new ProfileAuthority(content, store, () => now);
      const owner = { accountId: "owner" };
      const other = { accountId: "other" };
      const choice = { name: "Owner", activeClassId: "monk", alternateClassId: "mage" };
      expect((await authority.create(owner, choice)).ok).toBe(true);
      expect((await authority.create(owner, choice)).ok).toBe(false);
      expect((await authority.view(other)).ok).toBe(false);
      const before = (await store.read(owner.accountId))!.profile;
      const push = command("first", 0, { type: "startPush", zoneId: "greenfields" });
      expect((await authority.submit(owner, command("bad", 0, { type: "advance", ms: DAY }))).ok).toBe(false);
      expect((await authority.submit(owner, command("dev", 0, { type: "devUnlockZones" }))).ok).toBe(false);
      const results = await Promise.all([authority.submit(owner, push), authority.submit(owner, push)]);
      expect(results[0]).toEqual(results[1]);
      expect(results[0]).toMatchObject({ ok: true, revision: 1 });
      const [first] = store.journal(owner.accountId);
      expect(first).toBeDefined();
      expect(store.journal(owner.accountId)).toHaveLength(1);
      expect(verifyAuthorityReplay(content, before, first!)).toEqual((await store.read(owner.accountId))!.profile);
      expect(verifyAuthorityReplay(content, before, { ...first!, afterHash: "bogus" })).toBeNull();
      expect((await authority.submit(owner, command("first", 1, null))).ok).toBe(false);
      now += 30_000;
      const sync = await authority.submit(owner, command("sync", 1, null));
      expect(sync).toMatchObject({ ok: true, revision: 2 });
      expect((await store.read(owner.accountId))!.profile.clock.simulatedMs).toBe(30_000);
      expect((await authority.view(owner))).not.toHaveProperty("masterSeed");
    } finally { store.close(); }
  });

  it("settles online Forge from server entropy even when materials were picked for a known seed", async () => {
    const { content } = loadLiveConfig();
    const store = new SqliteAuthorityStore(":memory:");
    try {
      const now = 10_000;
      const identity = { accountId: "smith" };
      const authority = new ProfileAuthority(content, store, () => now);
      await authority.create(identity, { name: "Smith", activeClassId: "monk", alternateClassId: "mage" });
      const original = (await store.read(identity.accountId))!;
      const before = original.profile;
      before.masterSeed = 1042;
      before.gold = 100;
      before.adventure.zones.greenfields!.cleared = true;
      const commonHead = CONTENT.items.find(item => item.rarity === "common" && item.slot === "head")!;
      const materials = Array.from({ length: 100 }, () => createInstance(before, commonHead.id, { isNew: false }).id);
      const candidates = materials.slice(4).map(id => [...materials.slice(0, 4), id]);
      const instanceIds = candidates.find(ids => new Prng(deriveSeed(before.masterSeed,
        `${FORGE_RULES_VERSION}|${FORGE_V1.version}|1|head|common|${ids.join(",")}`)).rollBp(500))!;
      expect(instanceIds).toBeDefined();
      expect(await store.commit(0, { ...original, revision: 1 })).toBe(true);
      const request = parseCommandEnvelope(command("forge", 1, { type: "forge", input: {
        transactionId: 1, configVersion: FORGE_V1.version, slot: "head", rarity: "common", instanceIds,
      } }))!;
      const legacy = executeAuthorityCommand(content, before, request, now);
      if (!legacy.ok) throw new Error(legacy.error);
      expect(legacy.entry.result.forge).toMatchObject({ critical: false, outputRarity: "uncommon" });
      expect(verifyAuthorityReplay(content, before, legacy.entry)).toEqual(legacy.profile);

      const response = await authority.submit(identity, { ...request, forgeSeed: 0 });
      expect(response).toMatchObject({ ok: true, revision: 2 });
      const [entry] = store.journal(identity.accountId);
      expect(entry?.forgeSeed).toEqual(expect.any(Number));
      expect(entry?.result.forge?.seed).toBe(entry?.forgeSeed);
      expect(verifyAuthorityReplay(content, before, entry!)).toEqual((await store.read(identity.accountId))!.profile);
      expect(verifyAuthorityReplay(content, before, { ...entry!, forgeSeed: (entry!.forgeSeed! + 1) >>> 0 })).toBeNull();
      expect(await authority.submit(identity, request)).toEqual(response);
      expect(store.journal(identity.accountId)).toHaveLength(1);
    } finally { store.close(); }
  });
});

describe("party and live authority over HTTP", () => {
  it("runs dungeons, guild raids and a seasonal ranking with retry-safe rewards", async () => {
    const config = loadLiveConfig();
    const { content } = config;
    const season = [...content.seasons.values()][0]!;
    let now = season.startMs + DAY;
    const store = new SqliteAuthorityStore(":memory:");
    const http = createAuthorityHttp(store, config, { origins: ["http://localhost:5173"], allowRegistration: true, now: () => now });
    await new Promise<void>(resolve => http.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
    type Api = Record<string, any>;
    const call = async (path: string, token?: string, body?: unknown): Promise<Api> => {
      const response = await fetch(`${origin}/v1/${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return response.json() as Promise<Api>;
    };

    try {
      expect((await call("profile")).ok).toBe(false);
      // Seed authenticated login identities without cloud cursors to exercise
      // legacy command replay and social rewards together in this fixture.
      const seedLogin = async (name: string, activeClassId: string): Promise<Api> => {
        const token = createHash("sha256").update(name).digest("base64url");
        const identity = { accountId: "login-" + createHash("sha256").update(name).digest("hex") };
        return { token, ...await new ProfileAuthority(content, store, () => now).create(identity,
          { name, activeClassId, alternateClassId: "monk" }, createHash("sha256").update(token).digest("hex")) };
      };
      const accounts = await Promise.all(["warrior", "mage", "ranger"].map(id => seedLogin("Tester " + id, id)));
      expect(accounts.every(account => account.ok)).toBe(true);
      for (const account of accounts) {
        const key = createHash("sha256").update(account.token).digest("hex");
        const record = (await store.read(store.authenticate(key)!))!;
        const profile = record.profile;
        profile.character.level = 30;
        profile.character.xp = content.levelTotals[29]!;
        const cls = content.classDef(profile.character.activeClassId);
        profile.character.masteryXp[cls.id] = content.masteryTotals(cls.masteryTrackId)[19]!;
        for (const zone of Object.values(profile.adventure.zones)) Object.assign(zone, { unlocked: true, cleared: true, completions: 1, bestStage: 10 });
        for (const item of CONTENT.previousSharedUniqueCatalog!.items.filter(item => item.rarity === "legendary")) {
          profile.equipment[item.slot] = createInstance(profile, item.id, { isNew: false }).id;
        }
        expect(await store.commit(0, { ...record, revision: 1 })).toBe(true);
        expect((await call("borrowing", account.token, { enabled: true })).ok).toBe(true);
      }
      const [leader, first, second] = accounts;
      const guild = await call("guilds", leader!.token, { name: "Ashen Council" });
      for (const ally of [first!, second!]) {
        expect((await call("guilds/invite", leader!.token, { profileId: ally.profileId })).ok).toBe(true);
        expect((await call("guilds/join", ally.token, { guildId: guild.guild.id })).ok).toBe(true);
      }
      const before = (await store.readSocial()).revision;
      await call("presence", first!.token, {});
      now += 89_999;
      expect((await call("social", leader!.token)).roster[0]).toMatchObject({ id: first!.profileId, online: true });
      now++;
      const away = await call("social", leader!.token);
      expect(away.roster[0]).toMatchObject({ id: first!.profileId, online: false, minutesAway: 1 });
      expect(away.borrowable).toHaveLength(2);
      expect((await store.readSocial()).revision).toBe(before);
      expect((await call("guilds/project", leader!.token, {})).ok).toBe(false);
      const alliesFor = (account: Api) => accounts.filter(ally => ally !== account).map(ally => ally.profileId);
      const attempt = { requestId: "briar-1", dungeonId: "briar_vault", allies: alliesFor(leader!) };
      expect((await call("dungeons", leader!.token, { ...attempt, allies: [first!.profileId, first!.profileId] })).ok).toBe(false);
      // Fixed server entropy forces a Treads award on both concurrent attempts.
      const rolls=vi.spyOn(crypto,"getRandomValues").mockImplementation(array=>{
        if (array instanceof Uint32Array) array.fill(12);
        return array;
      });
      const pair = await Promise.all([call("dungeons", leader!.token, attempt), call("dungeons", leader!.token, attempt)])
        .finally(()=>rolls.mockRestore());
      expect(pair[0]!.receipt.rewards.filter((r:{itemId?:string})=>r.itemId)).toEqual([
        {profileId:leader!.profileId,gold:75,itemId:"vault_warrior_boots"},
      ]);
      for(const actor of accounts) {
        const profile=(await store.readProfile(actor.profileId))!.profile;
        const copies=profile.inventory.instances.filter(i=>i.baseId.startsWith("vault_"));
        expect(copies).toHaveLength(actor===leader?1:0);
        if(copies.length) expect(profile.itemLocks?.lockedInstanceIds).toContain(copies[0]!.id);
      }
      expect(pair[0]).toEqual(pair[1]);
      expect(pair[0]).toMatchObject({ ok: true, receipt: { won: true } });
      const fight = pair[0]!.receipt.fights[0] as { record: PartyFightRecord; hash: string };
      expect(replayPartyFight(content, fight.record).hash).toBe(fight.hash);
      expect(new Set(replayPartyFight(content, fight.record).events.filter(event => event.type === "attack" && String(event.src).startsWith("hero")).map(event => event.src))).toEqual(new Set(["hero", "hero1", "hero2"]));
      expect((await call("profile", leader!.token)).gold).toBe(75);
      expect((await call("profile", first!.token)).gold).toBe(75);
      expect((await call("dungeons", leader!.token, { ...attempt, requestId: "different" })).ok).toBe(false);
      for (const ally of [first!, second!]) {
        expect((await call("dungeons", ally.token, { ...attempt, allies: alliesFor(ally) })).receipt.won).toBe(true);
      }
      expect((await call("guilds/project", first!.token, {})).ok).toBe(false);
      expect((await call("guilds/project", leader!.token, {})).ok).toBe(true);
      const opened = await call("raids", leader!.token, { raidId: "cinder_breach" });
      expect(opened.ok).toBe(true);
      const raidId = opened.raid.id;
      const lobby = (actor: Api, id: string, round: number, action: string, checkId?: string) =>
        call("raids/lobby", actor.token, { raidId: id, round, action, checkId });
      async function assemble(team: Api[], id: string, round: number) {
        for (const actor of team) {
          expect((await lobby(actor, id, round, "join")).ok).toBe(true);
          expect((await lobby(actor, id, round, "ready")).ok).toBe(true);
        }
      }
      async function confirm(team: Api[], id: string, round: number, checkId: string) {
        expect(checkId).toBeTruthy();
        let result: Api = {};
        for (const actor of team) result = await lobby(actor, id, round, "pulse", checkId);
        expect(result.receipt).toBeDefined();
        const replay = replayPartyFight(content, result.receipt.record);
        expect(replay.hash).toEqual(result.receipt.hash);
        expect(replay.summary.party).toHaveLength(team.length);
        return result;
      }
      // Borrowing permission only works for dungeons. The old raid request must fail closed.
      expect((await call("raids/contribute", leader!.token, { raidId, requestId: "old", allies: alliesFor(leader!) })).ok).toBe(false);
      await assemble(accounts, raidId, 0);
      const early = { raidId, round: 0, requestId: "early", allies: alliesFor(leader!) };
      await lobby(first!, raidId, 0, "unready");
      expect((await call("raids/contribute", leader!.token, early)).ok).toBe(false);
      await lobby(first!, raidId, 0, "ready");
      const check = (await call("raids/contribute", leader!.token, early)).raid.lobby.checkId;
      await lobby(first!, raidId, 0, "pulse", check);
      await lobby(leader!, raidId, 0, "pulse", check);
      now += 16_000;
      const expired = await lobby(second!, raidId, 0, "pulse", check);
      expect(expired.raid.lobby).toMatchObject({ round: 0, players: [], canLead: true });
      expect(expired.receipt).toBeUndefined();
      let complete = false;
      let round = 0;
      let firstReceipt: Api | undefined;
      for (let day = 0; day < 3 && !complete; day += 1) {
        for (const [index, account] of accounts.entries()) {
          await assemble(accounts, raidId, round);
          const payload = { raidId, round, requestId: `raid-${day}-${index}`, allies: alliesFor(account) };
          const launch = await call("raids/contribute", account.token, payload);
          const result = await confirm(accounts, raidId, round++, launch.raid.lobby.checkId);
          expect(result.ok, String(result.error)).toBe(true);
          if (!firstReceipt) {
            firstReceipt = result;
            expect((await call("raids/contribute", account.token, payload)).receipt).toEqual(firstReceipt.receipt);
          }
          const social = await call("social", leader!.token);
          complete = social.guild.raids.find((raid: Api) => raid.id === raidId).complete;
          if (complete) break;
        }
        if (!complete) now += DAY;
      }
      expect(complete).toBe(true);
      const beforeClaim = (await call("profile", first!.token)).gold;
      expect((await call("raids/claim", first!.token, { raidId })).ok).toBe(true);
      expect((await call("raids/claim", first!.token, { raidId })).ok).toBe(true);
      expect((await call("profile", first!.token)).gold).toBe(beforeClaim + 300);

      for (const account of accounts) expect((await call("guilds/leave", account.token, {})).ok).toBe(true);
      const secondGuild = (await call("guilds", leader!.token, { name: "Cinder Council" })).guild;
      for (const ally of [first!, second!]) {
        expect((await call("guilds/invite", leader!.token, { profileId: ally.profileId })).ok).toBe(true);
        expect((await call("guilds/join", ally.token, { guildId: secondGuild.id })).ok).toBe(true);
      }
      const socialState = await store.readSocial();
      socialState.guilds[secondGuild.id]!.expeditionTable = true;
      expect(await store.commitSocial(socialState.revision, { ...socialState, revision: socialState.revision + 1 }, [])).toBe(true);
      const secondRaid = await call("raids", leader!.token, { raidId: "cinder_breach" });
      expect(secondRaid.ok).toBe(true);
      const team = [...accounts];
      for (let i = 0; i < 4; i++) {
        const ally = await seedLogin("Scout" + i, "mage");
        expect((await lobby(ally, secondRaid.raid.id, 0, "join")).ok).toBe(false);
        await call("guilds/invite", leader!.token, { profileId: ally.profileId });
        await call("guilds/join", ally.token, { guildId: secondGuild.id });
        if (i < 3) team.push(ally);
        else {
          await assemble(team, secondRaid.raid.id, 0);
          expect((await lobby(ally, secondRaid.raid.id, 0, "join")).ok).toBe(false);
        }
      }
      const nextAttempt = { raidId: secondRaid.raid.id, round: 0, requestId: "other-guild", allies: team.slice(1).map(a => a.profileId) };
      expect(await call("raids/contribute", leader!.token, nextAttempt)).toMatchObject({ ok: false, error: "You already led a raid attempt today." });
      now += DAY;
      await assemble(team, secondRaid.raid.id, 0);
      const launch = await call("raids/contribute", leader!.token, nextAttempt);
      expect(launch.ok).toBe(true);
      const full = await confirm(team, secondRaid.raid.id, 0, launch.raid.lobby.checkId);
      expect(full.receipt.party).toEqual(team.map(a => a.profileId));
      expect(full.raid.lobby.players).toEqual([]);
      expect(() => replayPartyFight(content, { ...fight.record, members: full.receipt.record.members })).toThrow();
      expect(() => replayPartyFight(content, { ...full.receipt.record, members: [...full.receipt.record.members, ...fight.record.members] })).toThrow();

      const view = await call("profile", leader!.token);
      const event = await call("events");
      expect(event.active).toBe(season.boss.id);
      const start = await call("commands", leader!.token, command("season", view.revision, { type: "startBoss", bossId: season.boss.id, tier: 1, autoPush: false }));
      expect(start.ok).toBe(true);
      const profile = (await store.readProfile(view.profileId))!.profile;
      now += replayFight(content, activeBossAttempt(profile)!.record).summary.durationMs + 100;
      const settled = await call("commands", leader!.token, command("season-sync", start.revision, null));
      expect(settled.ok).toBe(true);
      const ranked = await call("leaderboard", leader!.token, { format: "wyrdholt-leaderboard-submission/1", seasonId: season.boss.id, revision: settled.revision, tier: 999 });
      expect(ranked.entry.tier).toBe(1);
      expect((await call(`leaderboard?season=${season.boss.id}`)).entries).toEqual([{ ...ranked.entry, clanName: "Cinder Council" }]);
      await call("guilds/leave", leader!.token, {});
      expect((await call(`leaderboard?season=${season.boss.id}`)).entries).toEqual([ranked.entry]);
      expect(store.archivedContent(fight.record.contentHash)).toEqual(content.snapshot);
    } finally {
      await new Promise<void>(resolve => http.close(() => resolve()));
      store.close();
    }
  });

  it("adds a future rotation without invalidating pinned seasons or raids and rejects overlap", () => {
    const base = loadLiveConfig();
    const [first, last] = [...base.content.seasons.values()];
    const manifest = { format: "wyrdholt-live-config/1", version: "winter", rotations: [{ id: "red_moon", template: first!.boss.id,
      name: "Red Moon", startMs: last!.endMs, days: 42, tierDays: 7 }] };
    const update = loadLiveConfig(manifest);
    expect(update.hash).not.toBe(base.hash);
    expect(update.content.seasonHashes.get(first!.boss.id)).toBe(base.content.seasonHashes.get(first!.boss.id));
    expect(update.content.socialHash).toBe(base.content.socialHash);
    expect(liveEvents(update, last!.endMs).active).toBe("season_red_moon");
    const archived = new ContentIndex({ ...CONTENT.previousSharedUniqueCatalog!, longTerm: update.content.snapshot.longTerm });
    const profile = createProfile(archived, { name: "Returning player", activeClassId: "monk", alternateClassId: "mage", masterSeed: 93, nowWallMs: 0 });
    const record = createBossFightRecord(profile, archived, { bossId: "season_red_moon", tier: 1, attemptIndex: 1 });
    expect(replayFight(update.content, record)).toEqual(replayFight(archived, record));
    const { prior, elder, next } = catalogChain(update.content);
    for (const version of [prior, elder]) {
      const owner = createProfile(version, { name: "Returning player", activeClassId: "monk", alternateClassId: "mage", masterSeed: 93, nowWallMs: 0 });
      const rotated = createBossFightRecord(owner, version, { bossId: "season_red_moon", tier: 1, attemptIndex: 1 });
      expect(replayFight(next, rotated)).toEqual(replayFight(version, rotated));
      expect(next.forFightVersion(version.snapshot.contentVersion).longTermHash).toBe(version.longTermHash);
    }
    expect(() => loadLiveConfig({ ...manifest, rotations: [{ ...manifest.rotations[0], startMs: last!.startMs }] })).toThrow("Invalid season");
  });
});
