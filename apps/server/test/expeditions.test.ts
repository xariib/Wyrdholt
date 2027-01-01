import { afterEach, describe, expect, it } from "vitest";
import { createProfile, grantPartyGold, replayBellwarden, serializeSave, sha256Hex } from "@emberbound/game-core";
import { authorityApi } from "../src/api";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";
import { liveEvents, loadLiveConfig } from "../src/live/config";
import { SocialAuthority } from "../src/social/service";

const config = loadLiveConfig();
const { content } = config;
const classes = ["monk", "mage", "warrior", "ranger"];
const rest = 4 * 60 * 60 * 1000;
const origin = "https://expeditions.test";
const stores: SqliteAuthorityStore[] = [];
afterEach(() => {
  for (const store of stores.splice(0)) store.close();
});

async function team(size: number) {
  const store = new SqliteAuthorityStore(":memory:");
  stores.push(store);
  const clock = { now: Date.UTC(2027, 0, 3, 23, 59, 59) };
  const now = () => clock.now;
  const cloud = new CloudSaves(content, store, now);
  const social = new SocialAuthority(content, store, now);
  const handle = authorityApi(store, config, { now, origins: [origin], allowRegistration: true });
  const members = [];
  for (let i = 0; i < size; i++) {
    const username = "sailor_" + i;
    const accountId = "login-" + sha256Hex(username);
    const token = "T".repeat(41) + String(i).padStart(2, "0");
    const profile = createProfile(content, {
      name: "Sailor " + i, activeClassId: classes[i % 4]!, alternateClassId: classes[(i + 1) % 4]!,
      masterSeed: 11 + i, nowWallMs: now(),
    });
    const link = await cloud.link({ username, salt: "a".repeat(32), save: serializeSave(profile, now()) }, token);
    if (!link.ok) throw Error(link.error);
    members.push({ accountId, token, profile, cursor: link.cursor, id: link.profileId });
  }
  const leader = members[0]!;
  const result = await social.createGuild(leader, "Breakwater", true);
  if (!result.ok) throw Error(result.error);
  const guildId = result.guild.id;
  for (const member of members.slice(1)) expect(await social.join(member, guildId)).toEqual({ ok: true });
  async function view(member = leader) {
    const socialView = await social.view(member);
    if (!socialView.ok || !socialView.expedition) throw Error("Missing view");
    return socialView.expedition;
  }
  async function request(member = leader) {
    const { current, serial } = await view(member);
    return { guildId: current!.guildId, cycle: current!.cycle, phase: current!.phase, serial };
  }
  function call(path: string, input: Record<string, unknown>, token = leader.token) {
    return handle({
      method: "POST", url: "/v1/expeditions/" + path, origin,
      authorization: "Bearer " + token, readBody: async () => input,
    });
  }
  return { members, leader, store, clock, social, cloud, view, request, guildId, call };
}

describe("Bellwarden expeditions", () => {
  it("advertises the expedition anonymously alongside the original events without reading a profile", async () => {
    const store = new SqliteAuthorityStore(":memory:");
    stores.push(store);
    const at = Date.UTC(2027, 0, 3);
    const handle = authorityApi(store, config, { now: () => at, origins: [origin], allowRegistration: false });
    const response = await handle({
      method: "GET", url: "/v1/events", origin, authorization: null, readBody: async () => ({}),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...liveEvents(config, at), expeditionVersion: 1 });
    expect((await store.readSocial()).expeditions).toBeUndefined();
  });

  it.each([1, 3, 6, 20])("rotates without a reset or live roster in a clan of %i", async size => {
    const { members, store, clock, social, view, request } = await team(size);
    expect((await store.readSocial()).expeditions).toBeUndefined();
    const first = await view();
    expect(first).toMatchObject({ version: 1, serial: 1, readyAtMs: 0, rewards: [], pages: [], completedPhases: 0,
      current: { goal: Math.min(440, 140 + 60 * (size - 1)), phase: 1, cycle: 1 } });
    const participants = new Map<string, Set<number>>();
    // Everyone checks in separately. The first cycle can end before all 20 have checked in.
    for (let turn = 0; turn < 80; turn++) {
      const member = members[turn % size]!;
      const input = await request(member);
      if (turn >= size && input.cycle > 1) break;
      const result = await social.expedition(member, "contribute", input);
      if (!result.ok || !("receipt" in result)) throw Error(JSON.stringify(result));
      const { progress, fight } = result.receipt;
      expect(fight.record.member.profileId).toBe(member.id);
      expect(fight.record.phase).toBe(input.phase);
      expect(replayBellwarden(content, fight.record)).toEqual(fight);
      expect(progress).toBeGreaterThan(0);
      expect(progress).toBeLessThanOrEqual(fight.progress);
      if (input.cycle === 1) {
        const phases = participants.get(member.id) ?? new Set<number>();
        phases.add(input.phase);
        participants.set(member.id, phases);
      }
      clock.now += Math.ceil(rest / size);
    }
    expect((await view()).current!.cycle).toBe(2);
    for (const member of members) {
      const { rewards, serial, last, pages, earnedGold, completedPhases } = await view(member);
      const phases = [...(participants.get(member.id) ?? [])];
      expect(serial).toBeGreaterThan(1);
      expect(last!.serial).toBe(serial - 1);
      expect(rewards.filter(r => r.cycle === 1).map(r => r.phase)).toEqual(phases);
      expect(earnedGold).toBe(rewards.reduce((sum, r) => sum + r.gold, 0));
      expect(completedPhases).toBe(rewards.length);
      if (size === 1) {
        expect(pages).toEqual([1, 2, 3]);
        expect(earnedGold).toBe(50);
      }
    }
  });

  it("reconnects after a lost response and rejects new, forged or stale inputs across Monday UTC", async () => {
    const { call, clock, view, request, leader, store, social } = await team(1);
    const input = await request();
    expect((await call("contribute", input, "invalid")).status).toBe(401);
    for (const override of [{ phase: 3 }, { guildId: "unknown" }, { cycle: 2 }, { serial: 2 }]) {
      expect((await call("contribute", { ...input, ...override })).status).toBe(409);
    }
    const forged = { ...input, progress: 9999, seed: -7, profileId: "unknown", gold: 9999 };
    const [a, b] = await Promise.all([call("contribute", forged), call("contribute", forged)]);
    expect(a.status).toBe(200);
    const accepted = await a.json();
    expect(await b.json()).toEqual(accepted);
    const first = await view();
    expect(first.current!.mine).toBe(first.last!.progress);
    expect(first.current!.progress).toBe(first.last!.fight.progress);
    expect(first.current!.progress).toBeLessThanOrEqual(100);
    expect(first.last!.fight.record.seed).toBeGreaterThanOrEqual(0);
    expect(first.last!.fight.record.member.profileId).toBe(leader.id);
    expect(first.readyAtMs).toBe(clock.now + rest);
    clock.now += 2_000;
    // Legacy guild and weekly operations must preserve the new ledger.
    expect((await social.setBorrowing(leader, true)).ok).toBe(true);
    expect(await (await call("contribute", input)).json()).toEqual(accepted);
    expect((await call("contribute", await request())).status).toBe(409);
    expect((await view()).current).toEqual(first.current);
    clock.now = first.readyAtMs;
    expect((await call("contribute", await request())).status).toBe(200);
    expect((await call("contribute", input)).status).toBe(409);
    expect((await store.read(leader.accountId))!.revision).toBe(0);
  });

  it("keeps claims from prior voyages distinct even when collected out of order", async () => {
    const { leader, clock, store, social, view, request } = await team(1);
    for (let turn = 0; turn < 40 && (await view()).current!.cycle < 3; turn++) {
      expect((await social.expedition(leader, "contribute", await request())).ok).toBe(true);
      clock.now += rest;
    }
    const end = await view();
    expect(end.current).toMatchObject({ cycle: 3, phase: 1, totalMine: 0 });
    expect(end.earnedGold).toBe(100);
    expect(end.completedPhases).toBe(6);
    expect(end.rewards).toHaveLength(6);
    expect(end.pages).toEqual([1, 2, 3]);
    for (const { id, gold } of end.rewards.reverse()) {
      expect(await social.expedition(leader, "claim", { id })).toEqual({ ok: true, gold });
      expect(await social.expedition(leader, "claim", { id })).toEqual({ ok: true, gold });
    }
    expect(await view()).toMatchObject({ earnedGold: 100, rewards: [], completedPhases: 6 });
    expect((await store.read(leader.accountId))!.cloud!.pendingGold).toBe(100);
  });

  it("pays even a departed contributor once, including concurrent claim, retry and cloud acknowledgement", async () => {
    const { members, leader, clock, store, social, view, request, call, cloud } = await team(3);
    const sailor = members[1]!;
    const input = await request(sailor);
    const accepted = await social.expedition(sailor, "contribute", input);
    expect(accepted.ok).toBe(true);
    expect((await social.leave(sailor)).ok).toBe(true);
    expect((await view()).current!.goal).toBe(260);
    expect((await social.createGuild(sailor, "Reef")).ok).toBe(true);
    expect(await social.expedition(sailor, "contribute", input)).toEqual(accepted);
    expect((await social.expedition(sailor, "contribute", await request(sailor))).ok).toBe(false);
    for (let i = 0; i < 10 && (await view()).current!.phase === 1; i++) {
      expect((await social.expedition(leader, "contribute", await request())).ok).toBe(true);
      clock.now += rest;
    }
    clock.now += 30 * 86_400_000;
    const after = await view(sailor);
    expect(after.current).toMatchObject({ progress: 0, mine: 0, totalMine: 0 });
    expect(after.rewards).toMatchObject([{ guildName: "Breakwater", gold: 10, phase: 1, cycle: 1 }]);
    expect((await social.leave(sailor)).ok).toBe(true);
    expect((await view(sailor)).current).toBeUndefined();
    const { id } = after.rewards[0]!;
    expect((await call("claim", { id })).status).toBe(409);
    expect((await call("claim", { id: id + "0" }, sailor.token)).status).toBe(409);
    const claim = async () => (await call("claim", { id }, sailor.token)).json();
    const paid = { ok: true, gold: 10 };
    expect(await Promise.all([claim(), claim()])).toEqual([paid, paid]);
    expect(await view(sailor)).toMatchObject({ pages: [1], completedPhases: 1, earnedGold: 10, rewards: [] });
    expect(await cloud.download(sailor.accountId)).toMatchObject({ pendingGold: 10, revision: 1 });
    const p = sailor.profile;
    expect(grantPartyGold(p, 10)).toBe(true);
    const sync = () => cloud.sync(sailor.accountId, {
      requestId: "delivered", cursor: sailor.cursor, historyVersion: 1, workshopVersion: 1,
      steps: [{ kind: "reward", gold: 10, at: clock.now, catalog: content.snapshot.contentVersion }],
      checksum: JSON.parse(serializeSave(p, clock.now)).checksum,
    });
    expect(await sync()).toMatchObject({ ok: true, pendingGold: 0, revision: 2 });
    expect(await claim()).toEqual(paid);
    expect(await sync()).toMatchObject({ ok: true, pendingGold: 0, revision: 2 });
    expect((await store.read(sailor.accountId))!.profile.gold).toBe(p.gold);
  });
});
