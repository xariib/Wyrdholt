import { describe, expect, it } from "vitest";
import { FIRST_FIELD_EVENT, fieldMissionBoard } from "@emberbound/game-core";
import { ProfileAuthority } from "../src/authority/profiles";
import { SqliteAuthorityStore } from "../src/authority/sqlite";
import { loadLiveConfig } from "../src/live/config";
import { SocialAuthority } from "../src/social/service";

describe("daily guild duty and event standings", () => {
  it("uses verified orders, keeps the score after spending, and separates daily and weekly resets", async () => {
    const { content } = loadLiveConfig();
    const store = new SqliteAuthorityStore(":memory:");
    let now = FIRST_FIELD_EVENT;
    const day = Math.floor(now / 86_400_000);
    const profiles = new ProfileAuthority(content, store, () => now);
    const social = new SocialAuthority(content, store, () => now);
    const owner = { accountId: "login-" + "a".repeat(64) };
    try {
      await profiles.create(owner, { name: "Scout", activeClassId: "mage", alternateClassId: "monk" });
      const read = async () => (await store.read(owner.accountId))!;
      const initial = await read();
      initial.profile.gold = 120;
      await store.commit(0, { ...initial, revision: 1 });
      await social.createGuild(owner, "Fenwardens");
      expect((await social.dailyDuty(owner, day, true)).ok).toBe(false);
      expect((await social.dailyDuty(owner, day, false)).ok).toBe(true);
      const send = async (command: unknown) => {
        const { revision } = await read();
        expect((await profiles.submit(owner, { format: "wyrdholt-command/1", requestId: "act_" + revision, revision, command })).ok).toBe(true);
      };
      const orders = fieldMissionBoard(initial.profile, now).orders;
      const supply = orders.find(o => o.work === "supply" && !o.daily)!;
      const daily = orders.find(o => o.work === "supply" && o.daily)!;
      for (let progress = 0; progress < supply.target; progress++) await send({ type: "supplyFieldCamp", id: supply.id, progress });
      await send({ type: "claimFieldMission", id: daily.id });
      await send({ type: "claimFieldMission", id: supply.id });
      expect((await social.dailyDuty(owner, day, true)).ok).toBe(true);
      expect((await social.dailyDuty(owner, day, true)).ok).toBe(true);
      expect(await social.view(owner)).toMatchObject({ guild: { marks: 12 }, guildRankings: [{ name: "Fenwardens", score: 12 }], myGuildRank: 1 });
      expect((await social.trainGuild(owner, 1)).ok).toBe(false);
      await send({ type: "buyFieldOffer", offer: "booster", event: 0, purchases: 0 });
      const submit = async () => profiles.submitLeaderboard(owner, { format: "wyrdholt-leaderboard-submission/1", seasonId: "field_0", revision: (await read()).revision });
      expect((await submit()).ok).toBe(true);
      expect(await profiles.leaderboard("field_0")).toMatchObject([{ displayName: "Scout", seals: 12 }]);
      const oldGuild = (await store.readSocial()).memberships[initial.profileId];
      await social.leave(owner);
      await social.createGuild(owner, "Wayfarers");
      expect((await social.dailyDuty(owner, day, false)).ok).toBe(false);
      now += 86_400_000;
      expect((await social.dailyDuty(owner, day + 1, false)).ok).toBe(true);
      expect((await social.dailyDuty(owner, day + 1, true)).ok).toBe(false);
      const state = await store.readSocial();
      const guild = state.guilds[state.memberships[initial.profileId]!]!;
      guild.marks = 50;
      await store.commitSocial(state.revision, { ...state, revision: state.revision + 1 }, []);
      expect((await social.trainGuild(owner, 1)).ok).toBe(true);
      expect((await social.trainGuild(owner, 1)).ok).toBe(true);
      expect(await social.view(owner)).toMatchObject({ guild: { training: 1, marks: 14 } });
      expect((await store.readSocial()).guilds[oldGuild!]!.marks).toBe(12);
      now += 14 * 86_400_000;
      expect((await submit()).ok).toBe(false);
      expect(await social.view(owner)).toMatchObject({ guildRankings: [] });
    } finally { store.close(); }
  });
});
