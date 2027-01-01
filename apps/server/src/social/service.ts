import { collect, ledger, recordClan, transact, weekView } from "./weekly";
import { cloneProfile, vaultRoll, grantDelivery, currentBuild, equippedInstances, grantPartyGold, heroStatsFor, huntWeekAt, partySnapshot, replayPartyFight, runPartyDungeon, sha256Hex, type ContentIndex } from "@emberbound/game-core";
import { SLOT_ORDER, type ClanBuild, type ClanMember, type PartyFightRecord, type SocialHero } from "@emberbound/shared-types";
import { hasLogin } from "../authority/standings";
import type { AccountIdentity, AuthorityProfile, AuthorityStore, ProfileChange } from "../authority/profiles";
import type { DungeonReceipt, Guild, GuildDirectoryRecord, GuildRaid, RaidReceipt, SocialState } from "./state";
import { alreadyLed, PRESENCE_MS, pruneLobby, publicRaid } from "./lobby";
import { claimExpedition, contribute, expeditionView } from "./expeditions";

const DAY = 24 * 60 * 60 * 1_000;
const PROJECT_COST = 60;
const ONLINE_WINDOW_MS = 90_000;
const REQUEST_ID = /^[a-z0-9][a-z0-9_-]{0,79}$/i;
const PROFILE_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const error = (message: string) => ({ ok: false as const, error: message });
const ok = { ok: true as const };
const loginRequired = () => error("Create a username and password to join or start a clan.");
const buildKey = (guildId: string, id: string) => sha256Hex(guildId + "/" + id);
type Roster = [AuthorityProfile, AuthorityProfile, AuthorityProfile];

function areFriends(state: SocialState, a: string, b: string): boolean {
  return state.friendRequests[a]?.includes(b) === true && state.friendRequests[b]?.includes(a) === true;
}

function shareGuild(state: SocialState, a: string, b: string): boolean {
  return Boolean(state.memberships[a] && state.memberships[a] === state.memberships[b]);
}

function credit(profile: AuthorityProfile, gold: number): ProfileChange {
  const update = { ...profile, profile: { ...profile.profile }, revision: profile.revision + 1 };
  if (!Number.isSafeInteger(update.revision) || !grantPartyGold(update.profile, gold)) throw new Error("Profile counter exhausted");
  // The next device replay consumes this credit once, in the order it reached the player.
  if (profile.cloud) update.cloud = { ...profile.cloud, pendingGold: profile.cloud.pendingGold + gold };
  return { accountId: profile.accountId, revision: profile.revision, update };
}

export class SocialAuthority {
  constructor(private readonly content: ContentIndex, private readonly store: AuthorityStore, private readonly now = Date.now) {}

  private guildDirectory(state: SocialState): GuildDirectoryRecord[] {
    return Object.values(state.guilds)
      .map(({ id, name, open, members, renown }) => ({ id, name, open, renown, memberCount: members.length }));
  }

  private guildStandings(guilds: GuildDirectoryRecord[], week: number) {
    return guilds.filter(guild => guild.memberCount > 0)
      .map(guild => ({ id: guild.id, name: guild.name, memberCount: guild.memberCount, open: guild.open === true,
        score: guild.renown?.week === week ? guild.renown.score : 0 }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
      .map((guild, index) => ({ ...guild, rank: guild.score > 0 ? index + 1 : 0 }));
  }

  async directory(name: string, offset: number) {
    const guilds = this.store.readGuildDirectory ? await this.store.readGuildDirectory() : this.guildDirectory(await this.store.readSocial());
    const standings = this.guildStandings(guilds, huntWeekAt(this.now()));
    const search = name.trim().slice(0, 24).toLowerCase();
    const matches = standings.filter(guild => guild.name.toLowerCase().includes(search));
    const start = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
    return { guilds: matches.slice(start, start + 20), nextOffset: start + 20 < matches.length ? start + 20 : null };
  }

  async members(guildId: string) {
    if (!PROFILE_ID.test(guildId)) return error("Unknown clan.");
    const guild = (await this.store.readSocial()).guilds[guildId];
    if (!guild?.members.length) return error("This clan has disbanded.");
    const rows = await this.store.roster(guild.members);
    // Visitors can inspect a clan without obtaining character codes or activity.
    const members: ClanMember[] = rows.map(({ name, classId, level, id, frame, title }) =>
      ({ name, classId, level, ...(frame?{frame}:{}), ...(title?{title}:{}), leader: id === guild.ownerId, buildKey: buildKey(guild.id, id) }));
    return { ...ok, members: members.sort((a, b) => Number(b.leader) - Number(a.leader) || a.name.localeCompare(b.name)) };
  }

  async build(guildId: string, key: string) {
    if (!PROFILE_ID.test(guildId) || !/^[a-f0-9]{64}$/.test(key)) return error("Unknown member.");
    const guild = (await this.store.readSocial()).guilds[guildId];
    const id = guild?.members.find(member => buildKey(guildId, member) === key);
    const member = id && await this.store.readProfile(id);
    if (!member) return error("This player is no longer in the clan.");
    const build = currentBuild(member.profile);
    const items = equippedInstances(member.profile, build);
    const equipment: ClanBuild["equipment"] = {};
    for (const slot of SLOT_ORDER) {
      const item = items.get(build.equipment[slot] ?? 0);
      if (item) equipment[slot] = item.baseId;
    }
    const { display, masteryRank } = heroStatsFor(member.profile, this.content, undefined, build);
    const visible: ClanBuild = { classId: build.classId, level: build.characterLevel, masteryRank,
      stats: display, equipment, talentIds: build.talentIds ?? [], promoted: build.promoted,
      riftArt: build.riftArt, artifactAttackBp: build.artifactAttackBp };
    return { ...ok, build: visible };
  }

  private commit(state: SocialState, profiles: ProfileChange[] = []) {
    return this.store.commitSocial(state.revision, { ...state, revision: state.revision + 1 }, profiles);
  }

  private async actor(identity: AccountIdentity) {
    return identity.accountId ? this.store.read(identity.accountId) : null;
  }

  private payout(actor:AuthorityProfile, state:SocialState, extra?:import("@emberbound/game-core").WorldDelivery):ProfileChange {
    const wallet=state.weekly!.wallets[actor.profileId]!;
    const change:ProfileChange=wallet.owedGold ? credit(actor,wallet.owedGold) :
      {accountId:actor.accountId,revision:actor.revision,update:{...actor,revision:actor.revision+1}};
    const delivery=extra ?? {id:crypto.randomUUID()};
    if (wallet.owedScrap) delivery.scrap=wallet.owedScrap;
    if (delivery.scrap || delivery.tonic || delivery.cosmetic) {
      const update=change.update!;
      if (update.cloud) update.cloud={...update.cloud,deliveries:[...update.cloud.deliveries??[],delivery]};
      else {
        update.profile=cloneProfile(update.profile);
        if (!grantDelivery(update.profile,this.content,delivery)) throw Error("Delivery limit reached.");
      }
    }
    wallet.owedGold=wallet.owedScrap=0;
    return change;
  }

  async weekly(identity:AccountIdentity,input:Record<string,unknown>) {
    const actor=await this.actor(identity), state=await this.store.readSocial();
    const guild=actor && state.memberships[actor.profileId];
    if (!actor || !guild || typeof input.requestId!=="string" || !PROFILE_ID.test(input.requestId)) return error("Join a clan first.");
    const now=this.now(), l=ledger(state,now);
    if (l.week!==huntWeekAt(now)) return error("Refresh your week.");
    const result=transact(l,actor.profileId,guild,input,input.requestId);
    if (!result) return error("Check stock, balance and reset time.");
    if (result.retry) return ok;
    return await this.commit(state,[this.payout(actor,state,result.delivery)]) ? ok : error("Progress changed. Refresh.");
  }

  async expedition(identity: AccountIdentity, action: "contribute" | "claim", input: Record<string, unknown>) {
    // Recheck the latest actor and phase on a social or cloud write conflict.
    for (let attempt = 0; attempt < 6; attempt++) {
      const actor = await this.actor(identity);
      if (!actor) return error("Create a character first.");
      const state = await this.store.readSocial();
      const book = state.expeditions ??= { version: 1, trails: {}, journals: {} };
      if (book.version !== 1) return error("Update the game first.");
      const result = action === "claim" ? claimExpedition(book, actor.profileId, input.id)
        : contribute(this.content, book, this.guildFor(state, actor.profileId), actor, input, this.now());
      if (!result.ok) return result;
      const { retry, ...response } = result;
      if (retry) return response;
      const change = "gold" in result ? credit(actor, result.gold)
        : { accountId: actor.accountId, revision: actor.revision };
      if (await this.commit(state, [change])) return response;
    }
    return error("Expedition changed. Retry.");
  }

  async view(identity: AccountIdentity) {
    const profile = await this.actor(identity);
    if (!profile) return error("Create a character first.");
    const state = await this.store.readSocial();
    const id = profile.profileId;
    const guildId = state.memberships[id];
    const guild = guildId ? state.guilds[guildId] : undefined;
    const previousWeek=state.weekly?.week;
    const l=ledger(state,this.now());
    const wallet=l.wallets[id];
    if (wallet && (wallet.owedGold || wallet.owedScrap)) {
      if (!await this.commit(state,[this.payout(profile,state)])) return error("Progress changed. Refresh.");
    } else if (guild && previousWeek!==l.week) await this.commit(state);
    const friends = state.friendRequests[id] ?? [];
    const guilds = Object.values(state.guilds);
    const invitations = guilds.filter(g => g.invites.includes(id)).map(g => ({ id: g.id, name: g.name }));
    const mutual = new Set(friends.filter(friend => areFriends(state, id, friend)));
    const friendRequests = Object.entries(state.friendRequests)
      .filter(([from, recipients]) => recipients.includes(id) && !mutual.has(from)).map(([from]) => from);
    const contacts = new Set([id, ...mutual, ...(guild?.members ?? [])]);
    const rows = await this.store.roster([...new Set([...contacts, ...friendRequests])]);
    const names = new Map(rows.map(row => [row.id, row.name]));
    const atMs = this.now();
    const roster: SocialHero[] = rows.filter(hero => contacts.has(hero.id)).map(({ seenAt, frame, title, ...hero }) => {
      const age = seenAt === null ? null : Math.max(0, atMs - seenAt);
      const clan = this.guildFor(state, hero.id);
      return { ...hero, ...(frame?{frame}:{}), ...(title?{title}:{}), friend: mutual.has(hero.id), clanName: clan?.name, leader: clan?.ownerId === hero.id,
        buildKey: clan && buildKey(clan.id, hero.id),
        sharing: state.borrowing[hero.id] === true, online: age !== null && age < ONLINE_WINDOW_MS,
        minutesAway: age === null ? null : Math.floor(age / 60_000) };
    });
    roster.sort((a, b) => Number(b.online) - Number(a.online)
      || (a.minutesAway ?? Infinity) - (b.minutesAway ?? Infinity) || a.name.localeCompare(b.name));
    const borrowable = roster.filter(person => person.id !== id && person.sharing);
    const day = Math.floor(atMs / DAY);
    const week = huntWeekAt(atMs);
    const duty = state.duties?.[id];
    const accepted = duty?.day === day && duty.guildId === guildId;
    const goal = 1 + day % 2;
    const guildDuty = { day, goal, accepted, closed: duty?.day === day && (duty.claimed || duty.guildId !== guildId),
      progress: accepted ? Math.min(goal, Math.max(0, (profile.profile.fieldMissions?.totalDailyClaims ?? 0) - duty.baseline)) : 0 };
    const standings = this.guildStandings(this.guildDirectory(state), week).filter(g => g.rank > 0);
    const myRank = standings.findIndex(entry => entry.id === guildId) + 1;
    const publicGuild = guild && { ...guild, removed: undefined, invites: guild.ownerId === id ? guild.invites : undefined, raids: guild.raids.filter(raid => raid.endsAtMs > atMs)
      .map(raid => publicRaid(raid, state, id, atMs)) };
    const claimableRaids = guilds.flatMap(g => g.raids.filter(raid => raid.complete && !raid.claimed.includes(id)
      && raid.receipts.some(r => (r.damage100 > 0 || r.adds > 0) && r.party.includes(id)))
      .map(raid => ({ id: raid.id, name: this.content.raids.get(raid.raidId)?.name ?? raid.raidId })));
    return {
      ...ok, expedition: expeditionView(this.content, state.expeditions, guild, id, atMs),
      weekly:guild ? weekView(l,id,guild.id,names) : undefined, hasLogin: hasLogin(identity.accountId), guildDuty, guildRankings: standings.slice(0, 20), myGuildRank: myRank, profileId: id, borrowing: state.borrowing[id] === true, guild: publicGuild, invitations, claimableRaids, roster, borrowable,
      friendRequests, requestNames: Object.fromEntries(friendRequests.map(from => [from, names.get(from)])),
      dungeons: [...this.content.dungeons.values()].map(d => ({ id: d.id, name: d.name, rewardGold: d.rewardGold,
        guildMarks: d.guildMarks, ledToday: (state.lastDungeonStart[id] ?? -1) >= day,
        unlocked: profile.profile.adventure.zones[d.unlockZoneId]?.cleared === true })),
      raids: [...this.content.raids.values()].map(r => ({ id: r.id, name: r.name, rewardGold: r.rewardGold, phases: r.phases.map(p => ({ damageGoal100: p.damageGoal100, addGoal: p.addGoal })) })),
    };
  }

  async setBorrowing(identity: AccountIdentity, enabled: boolean) {
    const profile = await this.actor(identity);
    if (!profile || typeof enabled !== "boolean") return error("Invalid borrowing preference.");
    const state = await this.store.readSocial();
    state.borrowing[profile.profileId] = enabled;
    return await this.commit(state) ? ok : error("Social state changed. Retry.");
  }

  async friend(identity: AccountIdentity, other: string, add: boolean) {
    const profile = await this.actor(identity);
    if (!profile || typeof add !== "boolean" || !PROFILE_ID.test(other) || other === profile.profileId || !await this.store.readProfile(other)) {
      return error("Unknown friend.");
    }
    const state = await this.store.readSocial();
    const outgoing = state.friendRequests[profile.profileId] ?? [];
    state.friendRequests[profile.profileId] = add ? [...new Set([...outgoing, other])] : outgoing.filter(id => id !== other);
    return await this.commit(state) ? ok : error("Social state changed. Retry.");
  }

  private async dungeonRoster(state: SocialState, leader: AuthorityProfile, allies: unknown): Promise<Roster | null> {
    if (!Array.isArray(allies) || allies.length !== 2 || allies.some(id => typeof id !== "string" || !PROFILE_ID.test(id))
      || new Set([leader.profileId, ...allies]).size !== 3) return null;
    const available = (id: string) => state.borrowing[id] === true
      && (shareGuild(state, leader.profileId, id) || areFriends(state, leader.profileId, id));
    if (!allies.every(available)) return null;
    const [first, second] = await Promise.all(allies.map(id => this.store.readProfile(id)));
    return first && second ? [leader, first, second] : null;
  }

  async dungeon(identity: AccountIdentity, requestId: string, dungeonId: string, allies: unknown) {
    const leader = await this.actor(identity);
    const dungeon = this.content.dungeons.get(dungeonId);
    if (!leader || !dungeon || typeof requestId !== "string" || !REQUEST_ID.test(requestId)) return error("Invalid dungeon entry.");
    const state = await this.store.readSocial();
    const key = `${leader.profileId}/${requestId}`;
    const prior = state.dungeonReceipts[key];
    if (prior) return prior.dungeonId === dungeonId && Array.isArray(allies) && allies.length === 2 && allies.every((id, i) => id === prior.party[i + 1])
      ? { ...ok, receipt: prior } : error("Request ID was already used.");
    if (!leader.profile.adventure.zones[dungeon.unlockZoneId]?.cleared) return error(`Clear ${this.content.zone(dungeon.unlockZoneId).name} to enter.`);
    const atMs = this.now();
    const day = Math.floor(atMs / DAY);
    if (!Number.isSafeInteger(atMs) || atMs < leader.profile.clock.lastSettledWallMs) return error("Authority time unavailable.");
    if ((state.lastDungeonStart[leader.profileId] ?? -1) >= day) return error("This character already led a dungeon today.");
    const roster = await this.dungeonRoster(state, leader, allies);
    if (!roster) return error("Choose two different opted-in friends or guildmates.");
    const members = roster.map(p => partySnapshot(this.content, p.profileId, p.revision, p.profile)) as PartyFightRecord["members"];
    const result = runPartyDungeon(this.content, dungeonId, members, crypto.getRandomValues(new Uint32Array(1))[0]!);
    const party: DungeonReceipt["party"] = [roster[0].profileId, roster[1].profileId, roster[2].profileId];
    const receipt: DungeonReceipt = {
      requestId, dungeonId, party, won: result.won, atMs, rewards: [],
      fights: result.fights.map(f => ({ record: f.record, hash: f.hash, outcome: f.summary.outcome, durationMs: f.summary.durationMs })),
    };
    const changes: ProfileChange[] = [];
    for (const member of roster) {
      const recent = state.dailyDungeonRewards[member.profileId];
      const count = recent?.day === day ? recent.count : 0;
      if (result.won && count < 3 && (recent?.day ?? -1) <= day) {
        const change = credit(member, dungeon.rewardGold);
        changes.push(change);
        // Borrowing a snapshot preserves its existing Gold entitlement only.
        const itemId = member === roster[0] && dungeon.id === "briar_vault"
          ? vaultRoll(members[0].build.classId, crypto.getRandomValues(new Uint32Array(1))[0]!) : undefined;
        if (itemId) {
          const delivery = { id: crypto.randomUUID(), itemId };
          const update = change.update!;
          if (update.cloud) update.cloud.deliveries = [...(update.cloud.deliveries ?? []), delivery];
          else {
            update.profile = cloneProfile(update.profile);
            if (!grantDelivery(update.profile,this.content,delivery)) return error("Inventory full.");
          }
        }
        state.dailyDungeonRewards[member.profileId] = { day, count: count + 1 };
        receipt.rewards.push({ profileId: member.profileId, gold: dungeon.rewardGold, ...(itemId ? {itemId} : {}) });
      } else changes.push({ accountId: member.accountId, revision: member.revision });
    }
    const guildId = state.memberships[leader.profileId];
    const guild = guildId ? state.guilds[guildId] : undefined;
    if (guild && result.won) {
      guild.marks += dungeon.guildMarks;
      recordClan(state,leader.profileId,atMs,{party:1});
    }
    state.dungeonReceipts[key] = receipt;
    state.lastDungeonStart[leader.profileId] = day;
    if (await this.commit(state, changes)) return { ...ok, receipt };
    const saved = (await this.store.readSocial()).dungeonReceipts[key];
    return saved?.dungeonId === dungeonId && saved.party.every((id, i) => id === party[i]) ? { ...ok, receipt: saved } : error("Party or profile changed. Retry.");
  }

  async createGuild(identity: AccountIdentity, name: string, open = false) {
    if (!hasLogin(identity.accountId)) return loginRequired();
    const profile = await this.actor(identity);
    const trimmed = typeof name === "string" ? name.trim() : "";
    if (!profile || trimmed.length < 3 || trimmed.length > 24) return error("Guild names must be 3–24 characters.");
    const state = await this.store.readSocial();
    if (state.memberships[profile.profileId]) return error("Leave your current guild first.");
    const guild: Guild = { id: crypto.randomUUID(), name: trimmed, open, ownerId: profile.profileId, members: [profile.profileId], invites: [], marks: 0, expeditionTable: false, raids: [] };
    state.guilds[guild.id] = guild;
    const l=ledger(state,this.now());
    l.founded[guild.id]=this.now();
    l.size[guild.id]=guild.members.length;
    (l.joined??={})[profile.profileId]=this.now();
    state.memberships[profile.profileId] = guild.id;
    return await this.commit(state) ? { ...ok, guild } : error("Guild membership changed. Retry.");
  }

  async invite(identity: AccountIdentity, other: string) {
    if (!hasLogin(identity.accountId)) return loginRequired();
    const profile = await this.actor(identity);
    if (!profile || !PROFILE_ID.test(other)) return error("Unknown character.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, profile.profileId);
    if (!guild || guild.ownerId !== profile.profileId || state.memberships[other]) return error("Only the guild leader can invite a free character.");
    if (guild.members.length >= 20) return error("This clan is full.");
    const target = await this.store.readProfile(other);
    if (!target || !hasLogin(target.accountId)) return error("Invite a character with a game login.");
    guild.invites = [...new Set([...guild.invites, other])];
    return await this.commit(state) ? ok : error("Guild membership changed. Retry.");
  }

  async join(identity: AccountIdentity, guildId: string) {
    if (!hasLogin(identity.accountId)) return loginRequired();
    const profile = await this.actor(identity);
    if (!profile || !PROFILE_ID.test(guildId)) return error("Unknown guild.");
    const state = await this.store.readSocial();
    const guild = state.guilds[guildId];
    if (!guild?.members.length || state.memberships[profile.profileId] || guild.members.length >= 20) {
      return error("A free character and an available clan slot are required.");
    }
    if ((!guild.open || guild.removed?.includes(profile.profileId)) && !guild.invites.includes(profile.profileId)) return error("This clan requires an invitation.");
    guild.removed = guild.removed?.filter(id => id !== profile.profileId);
    (ledger(state,this.now()).joined??={})[profile.profileId]=this.now();
    guild.members.push(profile.profileId);
    guild.invites = guild.invites.filter(id => id !== profile.profileId);
    state.memberships[profile.profileId] = guildId;
    return await this.commit(state) ? ok : error("Guild membership changed. Retry.");
  }

  async leave(identity: AccountIdentity) {
    const profile = await this.actor(identity);
    if (!profile) return error("Create a character first.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, profile.profileId);
    if (!guild) return ok;
    return this.depart(state, guild, profile.profileId);
  }

  async remove(identity: AccountIdentity, guildId: string, other: string) {
    const actor = await this.actor(identity);
    if (!actor || !hasLogin(identity.accountId) || !PROFILE_ID.test(other)) return error("Unknown character.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, actor.profileId);
    if (!guild || guild.id !== guildId || guild.ownerId !== actor.profileId || other === actor.profileId
      || !guild.members.includes(other) || state.memberships[other] !== guildId) {
      return error("Only the leader can remove another member of this clan.");
    }
    guild.removed = [...(guild.removed ?? []), other];
    return this.depart(state, guild, other);
  }

  private async depart(state: SocialState, guild: Guild, id: string) {
    const l=ledger(state,this.now());
    collect(l,id);
    if (l.members[id]) l.members[id]!.departed=true;
    guild.members = guild.members.filter(member => member !== id);
    guild.invites = guild.invites.filter(member => member !== id);
    for (const raid of guild.raids) pruneLobby(raid, this.now(), id);
    delete state.memberships[id];
    const successor = guild.members[0];
    if (!successor) guild.invites = [];
    else if (guild.ownerId === id) guild.ownerId = successor;
    return await this.commit(state) ? ok : error("Guild membership changed. Retry.");
  }

  private guildFor(state: SocialState, profileId: string): Guild | undefined {
    const guildId = state.memberships[profileId];
    return guildId ? state.guilds[guildId] : undefined;
  }

  async dailyDuty(identity: AccountIdentity, day: number, claim: boolean) {
    const actor = await this.actor(identity);
    const now = this.now();
    if (!actor || !Number.isSafeInteger(now) || now < actor.profile.clock.lastSettledWallMs || day !== Math.floor(now / DAY)) return error("Refresh today's guild duty.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, actor.profileId);
    if (!guild) return error("Join a guild first.");
    const duties = state.duties ??= {};
    const previous = duties[actor.profileId];
    if (previous && (previous.day > day || previous.day === day && previous.guildId !== guild.id)) return error("This duty belongs to another day or guild.");
    const count = actor.profile.fieldMissions?.totalDailyClaims ?? 0;
    if (claim) {
      if (!previous || previous.day !== day) return error("Accept today's duty first.");
      if (previous.claimed) return ok;
      if (count - previous.baseline < 1 + day % 2) return error("Complete the daily orders first.");
      const week = huntWeekAt(now);
      previous.claimed = true;
      recordClan(state,actor.profileId,now,{duties:1});
      guild.marks += 12;
      guild.renown = { week, score: (guild.renown?.week === week ? guild.renown.score : 0) + 12 };
    } else {
      if (previous?.day === day) return ok;
      duties[actor.profileId] = { day, guildId: guild.id, baseline: count, claimed: false };
    }
    return await this.commit(state, [{ accountId: actor.accountId, revision: actor.revision }]) ? ok : error("Progress changed. Retry.");
  }

  async trainGuild(identity: AccountIdentity, rank: number) {
    const actor = await this.actor(identity);
    if (!actor) return error("Create a character first.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, actor.profileId);
    if (!guild || guild.ownerId !== actor.profileId) return error("Only the guild leader can train the raid party.");
    const owned = guild.training ?? 0;
    if (!Number.isInteger(rank) || rank < 1 || rank > 5 || rank > owned + 1) return error("Choose the next training rank.");
    if (rank <= owned) return ok;
    const cost = rank * 36;
    if (guild.marks < cost) return error("More guild marks needed.");
    guild.marks -= cost;
    guild.training = rank;
    return await this.commit(state) ? ok : error("Guild progress changed. Retry.");
  }

  async completeProject(identity: AccountIdentity) {
    const profile = await this.actor(identity);
    if (!profile) return error("Create a character first.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, profile.profileId);
    if (!guild || guild.ownerId !== profile.profileId) return error("Only the guild leader can spend guild marks.");
    if (guild.expeditionTable) return ok;
    if (guild.marks < PROJECT_COST) return error(`Earn ${PROJECT_COST} guild marks through dungeons.`);
    guild.marks -= PROJECT_COST;
    guild.expeditionTable = true;
    return await this.commit(state) ? ok : error("Guild project state changed. Retry.");
  }

  async openRaid(identity: AccountIdentity, raidId: string) {
    const profile = await this.actor(identity);
    const definition = this.content.raids.get(raidId);
    if (!profile || !definition) return error("Unknown raid.");
    const atMs = this.now();
    if (!Number.isSafeInteger(atMs) || atMs < profile.profile.clock.lastSettledWallMs) return error("Authority time unavailable.");
    const state = await this.store.readSocial();
    const guild = this.guildFor(state, profile.profileId);
    if (!guild || guild.ownerId !== profile.profileId || !guild.expeditionTable) return error("The guild leader needs a completed Expedition Table.");
    if (guild.raids.some(raid => raid.endsAtMs > atMs)) return error("The current raid window is still open.");
    const raid: GuildRaid = { id: crypto.randomUUID(), raidId, contentHash: this.content.socialHash, startsAtMs: atMs,
      endsAtMs: atMs + definition.durationMs, phase: 0, damage100: 0, adds: 0, complete: false, receipts: [], claimed: [] };
    guild.raids.push(raid);
    return await this.commit(state) ? { ...ok, raid } : error("Raid state changed. Retry.");
  }

  async lobby(identity: AccountIdentity, raidId: string, action: string, input: Record<string, unknown>) {
    const profile = await this.actor(identity);
    if (!profile || !PROFILE_ID.test(raidId)) return error("Invalid raid entry.");
    const id = profile.profileId;
    // Simultaneous heartbeats may race the same social revision. Re-read all
    // guards on conflict, including membership, round, presence and daily limit.
    for (let retry = 0; retry < 6; retry++) {
      const state = await this.store.readSocial();
      const guild = this.guildFor(state, id);
      const raid = guild?.raids.find(candidate => candidate.id === raidId);
      const now = this.now();
      if (!guild || !raid || !Number.isSafeInteger(now) || now < raid.startsAtMs || now >= raid.endsAtMs
        || raid.contentHash !== this.content.socialHash) return error("This raid is unavailable.");
      const response = () => ({ ...ok, raid: publicRaid(raid, state, id, now) });
      if (action === "start") {
        const previous = raid.receipts.find(r => r.profileId === id && r.requestId === input.requestId);
        if (previous) return Array.isArray(input.allies) && input.allies.length === previous.party.length - 1
          && input.allies.every((ally, i) => ally === previous.party[i + 1]) ? { ...response(), receipt: previous } : error("Request ID was already used.");
      }
      if (action === "watch" || raid.complete || (action === "pulse" && input.round !== raid.receipts.length)) return response();
      if (input.round !== raid.receipts.length) return error("Reopen the live raid lobby to join this attempt.");
      const wasChecking = !!raid.check;
      const previousSize = raid.lobby?.length;
      pruneLobby(raid, now, action === "leave" ? id : undefined);
      const players = raid.lobby ??= [];
      const player = players.find(p => p.id === id);
      if (action === "join") {
        if (player) {
          player.ready = false;
          player.seenAt = now;
          delete raid.check;
          if (await this.commit(state)) return response();
          continue;
        }
        if (raid.check || players.length >= 6) return error("Raid party full or starting.");
        const { name, activeClassId, level } = profile.profile.character;
        players.push({ id, name, classId: activeClassId, level, ready: false, seenAt: now });
      } else if (action !== "leave") {
        if (!player) return action === "pulse" ? response() : error("Join the raid lobby first.");
        // Avoid committing the entire social snapshot on every refresh.
        // A pending connection check always gets an immediate response.
        if (action === "pulse" && !wasChecking && previousSize === players.length && now - player.seenAt < PRESENCE_MS / 3) return response();
        player.seenAt = now;
        if (action === "ready" || action === "unready") {
          if (action === "unready") delete raid.check;
          player.ready = action === "ready";
        } else if (action === "start") {
          const { requestId, allies } = input;
          if (typeof requestId !== "string" || !REQUEST_ID.test(requestId)) return error("Invalid raid entry.");
          if (alreadyLed(state, id, now)) return error("You already led a raid attempt today.");
          const expected = players.filter(p => p.id !== id);
          if (players.length < 3 || players.length > 6 || !players.every(p => p.ready)
            || !Array.isArray(allies) || allies.length !== expected.length || !expected.every((p, i) => p.id === allies[i])) {
            return error("Wait for all 3–6 clanmates to be ready.");
          }
          if (raid.check) return raid.check.leader === id && raid.check.requestId === requestId
            ? response() : error("The party is already starting.");
          raid.check = { id: crypto.randomUUID(), leader: id, requestId, expires: now + PRESENCE_MS, confirmed: [] };
        } else if (action === "pulse") {
          const check = raid.check;
          // Each foreground client must echo THIS start's fresh challenge,
          // including the leader. A stored ready flag alone never launches.
          if (check && input.checkId === check.id && !check.confirmed.includes(id)) {
            check.confirmed.push(id);
            if (check.confirmed.length === players.length) {
              const ids = [check.leader, ...players.filter(p => p.id !== check.leader).map(p => p.id)];
              if (!players.every(p => p.ready && guild.members.includes(p.id)) || alreadyLed(state, check.leader, now)) {
                return error("The raid party changed.");
              }
              const roster = await Promise.all(ids.map(member => this.store.readProfile(member)));
              if (!roster.every((p): p is AuthorityProfile => !!p) || this.now() >= check.expires) return error("Ready check expired.");
              const receipt = this.resolveRaid(guild, raid, roster, check.requestId, now);
              if (raid.complete) for (const id of new Set(raid.receipts.flatMap(r=>r.party))) recordClan(state,id,now,{party:1});
              delete raid.check;
              delete raid.lobby;
              if (await this.commit(state, roster.map(p => ({ accountId: p.accountId, revision: p.revision })))) {
                return { ...response(), receipt };
              }
              continue;
            }
          }
        } else return error("Unknown lobby action.");
      }
      if (await this.commit(state)) return response();
    }
    return error("Party changed. Try again.");
  }

  private resolveRaid(guild: Guild, raid: GuildRaid, roster: AuthorityProfile[], requestId: string, atMs: number) {
    const goal = this.content.raids.get(raid.raidId)!.phases[raid.phase]!;
    const members = roster.map(p => partySnapshot(this.content, p.profileId, p.revision, p.profile)) as PartyFightRecord["members"];
    const record: PartyFightRecord = {
      format: "emberbound-party-fight-record/1", contentHash: raid.contentHash, members,
      ...(guild?.training ? { guildTraining: guild.training } : {}),
      encounter: { kind: "raid", id: raid.raidId, wave: raid.phase }, seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
    };
    const fight = replayPartyFight(this.content, record);
    const [boss, ...adds] = fight.summary.enemies;
    const damage100 = Math.min(goal.damageGoal100 - raid.damage100, boss ? boss.maxHp100 - boss.hp100 : 0);
    const defeatedAdds = Math.min(goal.addGoal - raid.adds, adds.filter(add => !add.alive).length);
    const receipt: RaidReceipt = { requestId, profileId: members[0].profileId, party: members.map(m => m.profileId),
      phase: raid.phase, record, hash: fight.hash, damage100, adds: defeatedAdds, atMs };
    raid.receipts.push(receipt);
    raid.damage100 += damage100;
    raid.adds += defeatedAdds;
    if (raid.damage100 === goal.damageGoal100 && raid.adds === goal.addGoal) {
      raid.phase += 1;
      raid.damage100 = 0;
      raid.adds = 0;
      raid.complete = raid.phase === this.content.raids.get(raid.raidId)?.phases.length;
    }
    return receipt;
  }

  async claimRaid(identity: AccountIdentity, raidId: string) {
    const profile = await this.actor(identity);
    if (!profile || !PROFILE_ID.test(raidId)) return error("Unknown raid.");
    const state = await this.store.readSocial();
    const raid = Object.values(state.guilds).flatMap(g => g.raids).find(r => r.id === raidId);
    const reward = raid && this.content.raids.get(raid.raidId)?.rewardGold;
    if (!raid?.complete || !reward || !raid.receipts.some(r => (r.damage100 > 0 || r.adds > 0) && r.party.includes(profile.profileId))) {
      return error("A contribution to a completed raid is required.");
    }
    if (raid.claimed.includes(profile.profileId)) return { ...ok, gold: reward };
    raid.claimed.push(profile.profileId);
    return await this.commit(state, [credit(profile, reward)]) ? { ...ok, gold: reward } : error("Raid rewards changed. Retry.");
  }
}
