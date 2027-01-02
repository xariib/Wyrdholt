import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyCommand, createInstance, createProfile, crucibleWeekAt, parseSave, replayCrucible, serializeSave,
  startGearHistory, upgradeClassGearIfSafe, type CrucibleSubmission,
} from "@emberbound/game-core";
import { loadLiveConfig } from "../src/live/config";
import worker from "../src/realms-worker";
import { RealmsStore } from "../src/authority/d1";
import { emptySocialState } from "../src/social/state";

class TestStatement {
  constructor(readonly db: DatabaseSync, readonly sql: string, readonly args: (string | number | null)[] = [],
    readonly afterSelect?: () => Promise<void>) {}
  bind(...args: (string | number | null)[]) { return new TestStatement(this.db, this.sql, args, this.afterSelect); }
  async first<T>() { return this.db.prepare(this.sql).get(...this.args) as T ?? null; }
  async all<T>() {
    const results = this.db.prepare(this.sql).all(...this.args) as T[];
    await this.afterSelect?.();
    return { results };
  }
  async run() { return { meta: { changes: Number(this.db.prepare(this.sql).run(...this.args).changes) } }; }
}

class TestDatabase {
  readonly db = new DatabaseSync(":memory:");
  afterSelect?: () => Promise<void>;
  constructor() {
    const migrations = new URL("../realms/drizzle/", import.meta.url);
    for (const name of readdirSync(migrations).filter(file => file.endsWith(".sql")).sort()) {
      this.db.exec(readFileSync(new URL(name, migrations), "utf8"));
    }
  }
  prepare(query: string) { return new TestStatement(this.db, query, [], this.afterSelect); }
  async batch(statements: TestStatement[]) {
    this.db.exec("BEGIN");
    try {
      for (const statement of statements) await statement.run();
      this.db.exec("COMMIT");
      return [];
    } catch (error) { this.db.exec("ROLLBACK"); throw error; }
  }
}

function loginFixture(name: string, bestStage = 1) {
  const at = Date.now();
  const profile = createProfile(loadLiveConfig().content, { name, activeClassId: "monk", alternateClassId: "ranger", masterSeed: 11, nowWallMs: at });
  profile.adventure.zones.greenfields!.bestStage = bestStage;
  const token = createHash("sha256").update(crypto.randomUUID()).digest("base64url");
  return { token, data: { username: name.toLowerCase().replaceAll(" ", "_"), salt: "a".repeat(32), save: serializeSave(profile, at) } };
}

describe("hosted clan and rankings service", () => {
  const databases: TestDatabase[] = [];
  function fixture() { const db = new TestDatabase(); databases.push(db); return db; }
  afterEach(() => { for (const db of databases.splice(0)) db.db.close(); });

  it("uses the current verified Crucible score in a compact D1 profile without publishing private fields", async () => {
    const db = fixture(), { content } = loadLiveConfig();
    const { token, data } = loginFixture("Moss");
    const parsed = parseSave(data.save);
    if (!parsed.ok) throw Error(parsed.reason);
    const { profile } = parsed;
    const now = profile.createdAtWallMs, week = crucibleWeekAt(now);
    const input: CrucibleSubmission = { week, classId: "warrior", choices: [] };
    for (let i = 0; i < 16; i++) {
      const attempt = replayCrucible(content, input);
      if (attempt.status !== "choice") break;
      input.choices = [...input.choices, attempt.offers[0]!];
    }
    expect(applyCommand(profile, content, { type: "submitCrucible", input }, { contentTimeMs: now }).ok).toBe(true);
    const link = await worker.fetch(new Request("https://wyrdholt.test/v1/cloud/link", {
      method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, save: serializeSave(profile, now) }),
    }), { DB: db });
    expect(link.status).toBe(201);
    const response = await worker.fetch(new Request("https://wyrdholt.test/v1/crucible?scope=global", {
      headers: { Authorization: "Bearer " + token },
    }), { DB: db });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      week, myRank: 1, nextOffset: null,
      entries: [{ rank: 1, me: true, displayName: "Moss", classId: "warrior", ...profile.crucible!.score }],
    });
  });

  it("upgrades an existing collection through the Android journal and refuses old writes after a rune edit", async () => {
    const db = fixture();
    const { content } = loadLiveConfig();
    const at = Date.now();
    const p = createProfile(content, { name:"Hazel", activeClassId:"monk", alternateClassId:"mage", masterSeed:8, nowWallMs:at });
    const chest = content.snapshot.items.find(i => i.classId==="monk" && i.slot==="chest" && !i.dungeonId && !i.classVariants)!;
    const copy = createInstance(p,chest.id,{isNew:false});
    startGearHistory(p,content);
    const {token,data} = loginFixture("Hazel");
    const call = (path:string, body?:object) => worker.fetch(new Request("https://wyrdholt.test/v1/cloud"+path, {
      method:body?"POST":"GET", headers:{ Origin:"https://localhost", "Content-Type":"application/json", Authorization:"Bearer "+token },
      body:body ? JSON.stringify(body) : undefined
    }),{ DB:db });
    const link=await call("/link",{...data,save:serializeSave(p,at)});
    expect(link.status).toBe(201);
    const {cursor}=await link.json() as {cursor:string};
    const legacy={cursor,requestId:"old",historyVersion:1,steps:[],checksum:JSON.parse(serializeSave(p,at)).checksum};
    expect((await call("/sync",legacy)).status).toBe(200);
    expect((await call("/sync",{...legacy,workshopVersion:1})).status).toBe(200);
    const command={type:"temper",input:{id:copy.id,baseId:copy.baseId,from:null,to:"oak"}} as const;
    expect(applyCommand(p,content,command,{contentTimeMs:at}).ok).toBe(true);
    const checksum=JSON.parse(serializeSave(p,at)).checksum;
    const journal={cursor:"old",requestId:"edit",historyVersion:1,workshopVersion:1,checksum,
      steps:[{kind:"command",at,catalog:content.snapshot.contentVersion,command}]};
    expect((await call("/sync",journal)).status).toBe(200);
    expect((await call("/sync",journal)).status).toBe(200);
    expect((await call("/sync",{...legacy,cursor:"edit",requestId:"late",checksum})).status).toBe(409);
    const restored=await (await call("")).json() as {save:string};
    expect(JSON.parse(restored.save).checksum).toBe(checksum);
    expect(parseSave(restored.save)).toMatchObject({ok:true,profile:{schema:12,inventory:{instances:[{id:copy.id,tempering:"oak"}]}}});
  });

  it("links a device save once, replays offline commands and refuses stale devices and forged progress", async () => {
    const db = fixture();
    const { content } = loadLiveConfig();
    const at = Date.now();
    const profile = createProfile(content, { name: "Rowan", activeClassId: "mage", alternateClassId: "warrior", masterSeed: 11, nowWallMs: at });
    profile.character.xp = content.levelTotals[6]!;
    profile.character.level = 7;
    profile.gold = 765;
    const item = content.snapshot.items[0]!;
    for (let i = 0; i < 15_000; i++) createInstance(profile, item.id, { isNew: false });
    const key = createHash("sha256").update(crypto.randomUUID()).digest("base64url");
    const call = (path: string, payload?: object, token = key) => worker.fetch(new Request("https://wyrdholt.test/v1/cloud" + path, {
      method: payload ? "POST" : "GET",
      headers: { Origin: "https://localhost", "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: payload ? JSON.stringify(payload) : undefined,
    }), { DB: db });
    const link = { username: "adventurer", salt: "11223344556677889900aabbccddeeff", save: serializeSave(profile, at) };
    expect(link.save.length).toBeGreaterThan(65_536);
    expect((await call("/link", { ...link, save: "invalid" })).status).toBe(409);
    const wrong = { ...profile, character: { ...profile.character, alternateClassId: "mage" } };
    expect((await call("/link", { ...link, save: serializeSave(wrong, at) })).status).toBe(409);
    const linked = await call("/link", link);
    expect(linked.status).toBe(201);
    const { profileId, cursor } = await linked.json() as { profileId: string; cursor: string };
    expect((await call("/link", link)).status).toBe(409);
    expect((await call("", undefined, "a".repeat(43))).status).toBe(401);
    expect(await (await call("/salt", { username: link.username })).json()).toEqual({ ok: true, salt: link.salt });
    const read = async () => {
      const snapshot = await (await call("")).json() as { save: string; profileId: string };
      expect(snapshot.profileId).toBe(profileId);
      const parsed = parseSave(snapshot.save);
      if (!parsed.ok) throw new Error(parsed.reason);
      return parsed.profile;
    };
    expect((await read()).inventory.instances).toHaveLength(15_000);
    const command = { type: "setActiveClass", classId: "warrior" } as const;
    expect(applyCommand(profile, content, command, { contentTimeMs: at }).ok).toBe(true);
    const checksum = JSON.parse(serializeSave(profile, at)).checksum;
    const batch = { cursor, requestId: "first", steps: [{ kind: "command", at, command }], checksum };
    expect((await call("/sync", { ...batch, checksum: "bad" })).status).toBe(409);
    expect((await call("/sync", { ...batch, steps: [{ kind: "reward", gold: 900, at }] })).status).toBe(409);
    expect((await call("/sync", { ...batch, steps: [{ kind: "command", at, command: { type: "devUnlockZones" } }] })).status).toBe(409);
    expect((await call("/sync", batch)).status).toBe(200);
    expect((await call("/sync", batch)).status).toBe(200);
    expect((await call("/sync", { ...batch, checksum: "other" })).status).toBe(409);
    expect((await call("/sync", { ...batch, requestId: "other" })).status).toBe(409);
    const saved = await read();
    expect(saved.character).toEqual(profile.character);
    expect(saved.gold).toBe(765);
    expect(saved.masterSeed).toBe(11);
    expect(db.db.prepare("SELECT revision FROM profiles").get()?.revision).toBe(1);
    // A dungeon leader can earn Gold for this character while its device is offline.
    const store = new RealmsStore(db);
    const ally = (await store.readProfile(profileId))!;
    ally.profile.gold += 75;
    ally.cloud!.pendingGold = 75;
    expect(await store.commit(1, { ...ally, revision: 2 })).toBe(true);
    const rewarded = { cursor: "first", requestId: "credit", steps: [{ kind: "reward", gold: 75, at }],
      checksum: JSON.parse(serializeSave({ ...profile, gold: 840 }, at)).checksum };
    expect((await call("/sync", rewarded)).status).toBe(200);
    expect((await call("/sync", rewarded)).status).toBe(200);
    expect((await call("/sync", { ...rewarded, cursor: "credit", requestId: "duplicate" })).status).toBe(409);
    expect((await read()).gold).toBe(840);
  });

  it("serves the Android origin, lists clans before signup and enforces each clan's entry rules", async () => {
    const db = fixture();
    const call = (path: string, payload?: object, token = "") => worker.fetch(new Request("https://wyrdholt.test/v1/" + path, {
      method: payload ? "POST" : "GET",
      headers: { Origin: "https://localhost", "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: payload ? JSON.stringify(payload) : undefined,
    }), { DB: db });
    const directory = await call("guilds");
    expect(directory.headers.get("Access-Control-Allow-Origin")).toBe("https://localhost");
    expect(await directory.json()).toEqual({ guilds: [], nextOffset: null });
    expect((await call("profile")).status).toBe(401);
    async function register(name: string) {
      const { token, data } = loginFixture(name);
      const response = await call("cloud/link", data, token);
      expect(response.status).toBe(201);
      return { token, ...await response.json() as { profileId: string } };
    }
    const [leader, other] = [await register("Keeper"), await register("Tracker")];
    expect((await call("presence", {})).status).toBe(401);
    expect((await call("presence", { profileId: other.profileId, atMs: 1 }, leader.token)).status).toBe(200);
    expect((await call("presence", {}, leader.token)).status).toBe(200);
    const snapshot = async (token: string) => await (await call("social", undefined, token)).json() as Record<string, any>;
    expect((await snapshot(other.token)).roster).toMatchObject([{ id: other.profileId, online: false, minutesAway: null }]);
    const opened = await (await call("guilds", { name: "Fen Watch", open: true }, leader.token)).json() as {guild: {id: string}};
    expect((await call("guilds/join", { guildId: opened.guild.id }, other.token)).status).toBe(200);
    const search = await (await call("guilds?name=Fen")).json();
    expect(search).toEqual({ guilds: [{ id: opened.guild.id, name: "Fen Watch", open: true, score: 0, memberCount: 2, rank: 0 }], nextOffset: null });
    const members = "guilds/members?id=" + opened.guild.id;
    expect((await call(members)).status).toBe(401);
    const visitor = await register("Guest");
    const roster = await (await call(members, undefined, visitor.token)).json() as {members: { buildKey: string }[]};
    expect(roster).toEqual({ ok: true, members: [
      { buildKey: expect.any(String), name: "Keeper", leader: true, level: 1, classId: "monk" },
      { buildKey: expect.any(String), name: "Tracker", leader: false, level: 1, classId: "monk" },
    ] });
    const legacy = await (await call("register", { name: "Legacy", activeClassId: "monk", alternateClassId: "mage" })).json() as {token: string; profileId: string};
    expect((await call("guilds", { name: "Legacy clan" }, legacy.token)).status).toBe(409);
    expect((await call("guilds/join", { guildId: opened.guild.id }, legacy.token)).status).toBe(409);
    expect((await call("guilds/invite", { profileId: legacy.profileId }, leader.token)).status).toBe(409);
    const buildPath = "guilds/build?id=" + opened.guild.id + "&member=" + roster.members[1]!.buildKey;
    expect((await call(buildPath)).status).toBe(401);
    const inspected = await (await call(buildPath, undefined, visitor.token)).json();
    expect(inspected).toMatchObject({ build: { classId: "monk", equipment: {}, masteryRank: 1 } });
    expect(JSON.stringify(inspected)).not.toMatch(/profileId|inventory|gold|accountId|cursor|masterSeed|salt/);
    expect((await snapshot(other.token)).roster).toMatchObject([
      { id: leader.profileId, online: true, minutesAway: 0, leader: true, sharing: false },
      { id: other.profileId, online: false, leader: false },
    ]);
    expect((await snapshot(other.token)).borrowable).toEqual([]);
    expect(db.db.prepare("SELECT COUNT(*) AS n FROM presence").get()?.n).toBe(1);
    expect(db.db.prepare("SELECT MAX(revision) AS r FROM profiles").get()?.r).toBe(0);
    const remove = (token: string, profileId: string) => call("guilds/remove", { guildId: opened.guild.id, profileId }, token);
    expect((await remove(other.token, leader.profileId)).status).toBe(409);
    expect((await remove(leader.token, leader.profileId)).status).toBe(409);
    expect((await remove(leader.token, visitor.profileId)).status).toBe(409);
    expect((await remove(leader.token, other.profileId)).status).toBe(200);
    expect((await call(buildPath, undefined, visitor.token)).status).toBe(404);
    expect((await call("guilds/join", { guildId: opened.guild.id }, other.token)).status).toBe(409);
    expect((await call("guilds/invite", { profileId: other.profileId }, leader.token)).status).toBe(200);
    expect((await call("guilds/join", { guildId: opened.guild.id }, other.token)).status).toBe(200);
    await call("guilds/leave", {}, other.token);
    expect((await snapshot(other.token)).roster).toHaveLength(1);
    await call("friends", { profileId: leader.profileId, add: true }, other.token);
    expect((await snapshot(other.token)).roster).toHaveLength(1);
    await call("friends", { profileId: other.profileId, add: true }, leader.token);
    expect((await snapshot(other.token)).roster[0]).toMatchObject({ name: "Keeper", friend: true, online: true });
    await call("guilds/leave", {}, leader.token);
    expect((await call(members, undefined, visitor.token)).status).toBe(404);
    expect((await call("guilds/join", { guildId: opened.guild.id }, other.token)).status).toBe(409);
    const closed = await (await call("guilds", { name: "Lanterns" }, leader.token)).json() as {guild: {id: string}};
    expect((await call("guilds/join", { guildId: closed.guild.id }, other.token)).status).toBe(409);
    expect((await call("guilds/invite", { profileId: other.profileId }, leader.token)).status).toBe(200);
    expect((await call("guilds/join", { guildId: closed.guild.id }, other.token)).status).toBe(200);
    expect(await (await call("leaderboard?season=field_0")).json()).toEqual({ entries: [] });
  });

  it.each([
    ["emberbound-content/0.28.0-class-identity", "cinder_spire", "frostveil_peaks"],
    ["emberbound-content/0.29.0-frostveil", "frostveil_peaks", "sunken_kingdom"],
    ["emberbound-content/0.30.0-sunken-kingdom", "sunken_kingdom", "hollow_realm"],
    ["emberbound-content/0.31.0-hollow-realm", "hollow_realm", "worldtree"],
  ] as const)("syncs %s, ranks actual progress after %s and refuses a catalog downgrade", async (version, origin, destination) => {
    const db = fixture();
    const { content } = loadLiveConfig();
    const old = content.forFightVersion(version);
    const at = Date.now();
    const p = createProfile(old,{name:"Snow",activeClassId:"monk",alternateClassId:"mage",masterSeed:1,nowWallMs:at});
    for (const zone of Object.values(p.adventure.zones)) {
      Object.assign(zone,{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
    }
    p.adventure.zoneId = origin;
    startGearHistory(p,old);
    const {token,data} = loginFixture("Snow");
    const call = (path:string,body?:object) => worker.fetch(new Request("https://wyrdholt.test/v1/"+path,{
      method:body ? "POST" : "GET",
      headers:{Origin:"https://localhost","Content-Type":"application/json",Authorization:"Bearer "+token},
      body:body ? JSON.stringify(body) : undefined,
    }),{DB:db});
    const linked = await call("cloud/link",{...data,save:serializeSave(p,at)});
    expect(linked.status).toBe(201);
    const {cursor} = await linked.json() as {cursor:string};
    const catalog = content.snapshot.contentVersion;
    const before = {kind:"prepare",at,catalog:old.snapshot.contentVersion};
    upgradeClassGearIfSafe(p,content);
    const sync = (cursor:string,requestId:string,steps:object[]) => call("cloud/sync",{
      cursor,requestId,steps,historyVersion:1,workshopVersion:1,checksum:JSON.parse(serializeSave(p,at)).checksum,
    });
    expect((await sync(cursor,"opened",[before,{kind:"prepare",at,catalog}])).status).toBe(200);
    expect(await (await call("leaderboard")).json()).toMatchObject({entries:[{zoneId:origin,cleared:true}]});
    expect((await sync("opened","downgrade",[before])).status).toBe(409);
    const command = {type:"startPush",zoneId:destination} as const;
    expect(applyCommand(p,content,command,{contentTimeMs:at}).ok).toBe(true);
    expect((await sync("opened","pushed",[{kind:"command",at,catalog,command}])).status).toBe(200);
    expect(await (await call("leaderboard")).json()).toMatchObject({entries:[{zoneId:destination,stage:1,cleared:false}]});
  });

  it("ranks synced records across zones and pages, sharing ties and retaining earlier bests", async () => {
    const db = fixture();
    const store = new RealmsStore(db);
    const call = (path: string, token?: string, data?: object) => worker.fetch(new Request("https://wyrdholt.test/v1/" + path, {
      method: data ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
      body: data && JSON.stringify(data),
    }), { DB: db });
    const add = async (name: string, stage: number) => {
      const { token, data } = loginFixture(name, stage);
      const { profileId } = await (await call("cloud/link", token, data)).json() as {profileId: string};
      return { token, profileId };
    };
    const read = async (path: string, token?: string) => await (await call(path, token)).json() as Record<string, any>;
    const winner = await add("Willow", 20);
    const next = await add("Root", 20);
    for (const id of [winner.profileId, next.profileId]) {
      const row = (await store.readProfile(id))!;
      row.profile.adventure.zones.greenfields!.cleared = true;
      Object.assign(row.profile.adventure.zones.darkwood!, { unlocked: true, bestStage: id === winner.profileId ? 1 : 0 });
      expect(await store.commit(row.revision, { ...row, revision: row.revision + 1 })).toBe(true);
    }
    for (let i = 0; i < 19; i++) await add("Tie " + i, 20);
    const last = await add("Acorn", 2);
    const guest = await add("Invalid", 999);
    expect((await call("leaderboard/me")).status).toBe(401);
    expect(await read("leaderboard/me", guest.token)).toEqual({ rank: null });
    expect(await read("leaderboard/me", last.token)).toEqual({ rank: 22 });
    const page = await read("leaderboard");
    expect(page.nextOffset).toBe(20);
    expect(page.entries.slice(0, 3)).toMatchObject([
      { rank: 1, displayName: "Willow", zoneId: "darkwood", stage: 1 },
      { rank: 2, displayName: "Root", zoneId: "greenfields", cleared: true },
      { rank: 3, zoneId: "greenfields", stage: 20, cleared: false },
    ]);
    expect(await read("leaderboard?offset=20")).toMatchObject({ entries: [{ rank: 3 }, { rank: 22, displayName: "Acorn" }], nextOffset: null });
  });

  it("requires a fresh response from every client before a shared D1 raid attack", async () => {
    const db = fixture();
    const store = new RealmsStore(db);
    async function post(path: string, data: object, token = "") {
      const response = await worker.fetch(new Request("https://wyrdholt.test/v1/" + path, {
        method: "POST", headers: { Origin: "https://localhost", "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(data),
      }), { DB: db });
      expect(response.ok).toBe(true);
      return await response.json() as Record<string, any>;
    }
    const team: {token: string; profileId: string}[] = [];
    for (let i = 1; i <= 6; i++) {
      const { data, token } = loginFixture("Team " + i);
      team.push({ profileId: (await post("cloud/link", data, token)).profileId, token });
    }
    const leader = team[0]!;
    const { guild } = await post("guilds", { name: "Oak", open: true }, leader.token);
    for (const ally of team.slice(1)) await post("guilds/join", { guildId: guild.id }, ally.token);
    const state = await store.readSocial();
    state.guilds[guild.id]!.expeditionTable = true;
    expect(await store.commitSocial(state.revision, { ...state, revision: state.revision + 1 }, [])).toBe(true);
    const raidId = (await post("raids", { raidId: "cinder_breach" }, leader.token)).raid.id;
    const call = (token: string, action: string, checkId?: string) =>
      post("raids/lobby", { raidId, round: 0, action, checkId }, token);
    for (const member of team) {
      await call(member.token, "join");
      await call(member.token, "ready");
    }
    const attack = { raidId, round: 0, requestId: "wave", allies: team.slice(1).map(a => a.profileId) };
    const launch = () => post("raids/contribute", attack, leader.token);
    const first = await launch();
    const old = first.raid.lobby.checkId;
    await call(team[2]!.token, "leave");
    expect((await call(leader.token, "watch")).raid.lobby.checkId).toBeUndefined();
    await call(team[2]!.token, "join");
    for (const member of team) await call(member.token, "ready");
    const second = await post("raids/contribute", {
      ...attack, allies: (await call(leader.token, "watch")).raid.lobby.players.slice(1).map((p: { id: string }) => p.id),
    }, leader.token);
    const checkId = second.raid.lobby.checkId;
    expect(checkId).not.toEqual(old);
    for (const member of team.slice(1)) await call(member.token, "pulse", checkId);
    const stale = await call(leader.token, "pulse", old);
    expect(stale.raid.lobby.round).toBe(0);
    const finished = await call(leader.token, "pulse", checkId);
    expect(finished.receipt.party).toHaveLength(6);
    const duplicate = await call(leader.token, "pulse", checkId);
    expect(duplicate.raid.lobby).toMatchObject({ round: 1, canLead: false, players: [] });
    expect(duplicate.raid).not.toHaveProperty("receipts");
    expect((await store.readSocial()).guilds[guild.id]!.raids[0]!.receipts).toHaveLength(1);
  });

  it("rolls back stale social and profile revisions on the hosted database", async () => {
    const store = new RealmsStore(fixture());
    const updated = { ...emptySocialState(), revision: 1 };
    expect(await store.commitSocial(0, updated, [{accountId: "missing", revision: 0}])).toBe(false);
    expect((await store.readSocial()).revision).toBe(0);
    expect(await store.commitSocial(0, updated, [])).toBe(true);
    expect(await store.commitSocial(0, { ...updated, borrowing: { wrong: true } }, [])).toBe(false);
    expect((await store.readSocial()).borrowing).toEqual({});
  });

  it("migrates existing guilds and returns only directory data before and after the first write", async () => {
    const db = fixture(), store = new RealmsStore(db);
    const state = { ...emptySocialState(), revision: 12 };
    const guild = { id: "first", name: "Fen Watch", ownerId: "owner", members: ["owner"], invites: ["private-invite"],
      renown: { week: 3, score: 24 }, marks: 32, expeditionTable: false, raids: [] };
    state.guilds[guild.id] = guild;
    db.db.prepare("INSERT INTO social VALUES (1, ?, ?)").run(12, JSON.stringify(state));
    const projection = [{ id: "first", name: "Fen Watch", memberCount: 1, open: false, renown: { week: 3, score: 24 } }];
    expect(await store.readSocial()).toEqual(state);
    expect(await store.readGuildDirectory()).toEqual(projection);
    expect(await store.commitSocial(12, { ...state, revision: 13 }, [])).toBe(true);
    expect(db.db.prepare("SELECT body FROM social").get()!.body).toBe("");
    expect(await new RealmsStore(db).readGuildDirectory()).toEqual(projection);
    expect(await new RealmsStore(db).readSocial()).toEqual({ ...state, revision: 13 });
    const publicJson = db.db.prepare("SELECT body FROM social_chunks WHERE stream = 'guilds'").get()!.body;
    expect(JSON.parse(String(publicJson))).toEqual(projection);
  });

  it("stores more than D1's row limit of fight receipts across pages and rejects stale updates", async () => {
    const db = fixture(), owner = new RealmsStore(db), rival = new RealmsStore(db);
    const state = emptySocialState();
    const party: [string, string, string] = ["09375324-7208-4135-a869-126872d9fd25",
      "b521e9c2-92e9-4c54-875c-a2d2089ba927", "df76f229-6b19-46ae-a830-960e2b27dacd"];
    for (let i = 0; i < 10_000; i++) {
      const requestId = "completion_" + i;
      state.dungeonReceipts[party[0] + ":" + requestId] = {
        requestId, dungeonId: "briar_vault", won: true, party, atMs: i,
        rewards: [{ profileId: party[0], gold: 80 }], fights: [],
      };
    }
    state.revision = 1;
    expect(Buffer.byteLength(JSON.stringify(state))).toBeGreaterThan(2_000_000);
    expect(await owner.commitSocial(0, state, [])).toBe(true);
    expect(db.db.prepare("SELECT MAX(length(CAST(body AS BLOB))) AS bytes FROM social_chunks").get()!.bytes).toBeLessThan(2_000_000);
    const digest = (value: typeof state) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
    expect(digest(await rival.readSocial())).toBe(digest(state));
    const next = await owner.readSocial();
    next.borrowing[party[0]] = true;
    next.revision++;
    expect(await owner.commitSocial(1, next, [])).toBe(true);
    expect(await rival.commitSocial(1, { ...emptySocialState(), revision: 2 }, [])).toBe(false);
    expect(digest(await rival.readSocial())).toBe(digest(next));
    expect(await rival.readGuildDirectory()).toEqual([]);
    // Replace the state immediately after reading page one. The reader must restart
    // on the new revision instead of combining old and new pages.
    db.afterSelect = async () => {
      db.afterSelect = undefined;
      expect(await rival.commitSocial(2, { ...emptySocialState(), revision: 3 }, [])).toBe(true);
    };
    expect(await owner.readSocial()).toEqual({ ...emptySocialState(), revision: 3 });
    expect(db.db.prepare("SELECT COUNT(*) AS pieces FROM social_chunks WHERE stream = 'state'").get()!.pieces).toBe(1);
  });
});
