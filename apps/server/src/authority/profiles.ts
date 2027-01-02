import {
  FIRST_FIELD_EVENT, bossProgress, canonicalJson, createProfile, currentBuild, dailyHuntsAt, encodeProfile, equippedInstances, fieldMissionBoard,
  prepareUniqueEncounter, reservedInstanceIds, riftUnlocked, riftWindowAt, salvageGoldForRarity,
  type ContentIndex, type Profile,
} from "@emberbound/game-core";
import { executeAuthorityCommand, parseCommandEnvelope, type CommandJournalEntry } from "./commands";
import type { GuildDirectoryRecord, SocialState } from "../social/state";
import type { RosterRow } from "./presence";
import type { StandingRow } from "./standings";
import type { CrucibleQuery, CrucibleRow } from "./crucible";

/** The transport supplies the authenticated account id. Requests carry no owner id. */
export interface AccountIdentity { accountId: string }
export interface CharacterChoice { name: string; activeClassId: string; alternateClassId: string }

export interface LeaderboardSubmission {
  format: "wyrdholt-leaderboard-submission/1";
  seasonId: string;
  revision: number;
}

export interface LeaderboardEntry {
  profileId: string;
  displayName: string;
  seasonId: string;
  tier: number;
  seals?: number;
  submittedAtMs: number;
}

export interface AuthorityProfile {
  accountId: string;
  profileId: string;
  revision: number;
  profile: Profile;
  lastCommand?: CommandJournalEntry;
  leaderboard: Record<string, LeaderboardEntry>;
  cloud?: {
    /** Set only after authority replay of the matching saved Crucible transcript. */
    crucibleWeek?: number;
    /** Validated scores received on time. Never import these from a device. */
    podium?:Record<string,import("@emberbound/game-core").CrucibleScore>;
    salt?: string;
    cursor: string;
    requestHash?: string;
    pendingGold: number;
    deliveries?: import("@emberbound/game-core").WorldDelivery[];
    leadMs: number;
    // Imported claims never enter public standings as verified progress.
    imported?: { event: number; seals: number; tiers: Record<string, number> };
  };
}

/** Store implementations atomically commit a revision and its journal entry. */
export interface AuthorityStore {
  read(accountId: string): Promise<AuthorityProfile | null>;
  readProfile(profileId: string): Promise<AuthorityProfile | null>;
  pulse(accountId: string, atMs: number): Promise<void>;
  roster(ids: string[]): Promise<RosterRow[]>;
  insert(record: AuthorityProfile, credentialHash?: string): Promise<boolean>;
  commit(expectedRevision: number, record: AuthorityProfile, journal?: CommandJournalEntry): Promise<boolean>;
  rankings(seasonId: string): Promise<LeaderboardEntry[]>;
  standings(zones: string, accountId: string | null, offset: number): Promise<StandingRow[]>;
  crucible(query: CrucibleQuery): Promise<CrucibleRow[]>;
  readSocial(): Promise<SocialState>;
  readGuildDirectory?(): Promise<GuildDirectoryRecord[]>;
  commitSocial(expectedRevision: number, state: SocialState, profiles: ProfileChange[]): Promise<boolean>;
}

export interface ProfileChange { accountId: string; revision: number; update?: AuthorityProfile }

// Keep long-running idle inventories compact in the hosted database as on device.
export function hostedBody(record: AuthorityProfile) {
  return JSON.stringify(record.cloud ? { ...record, profile: encodeProfile(record.profile) } : record);
}

const refusal = (error: string) => ({ ok: false as const, error });
const receipt = (record: AuthorityProfile) => ({
  ok: true as const, profileId: record.profileId, revision: record.revision, result: record.lastCommand?.result ?? null,
});

function visibleUniqueEncounter(profile: Profile, content: ContentIndex) {
  const state = profile.uniqueEncounters;
  const pending = state?.preparation;
  if (pending) return {
    preparation: { occurrenceId: pending.occurrenceId, zoneId: pending.zoneId, uniqueId: pending.uniqueId, contentVersion: pending.contentVersion,
      classId: pending.classReward?.classId ?? profile.character.activeClassId,
      name: content.forFightVersion(pending.contentVersion).zone(pending.zoneId).uniqueEncounter!.name, remainingMs: pending.remainingMs },
    ...(state.lastResult ? { lastResult: state.lastResult } : {}),
  };
  if (!state?.active) return state?.lastResult ? { lastResult: state.lastResult } : undefined;
  const attempt = state.active;
  const catalog = content.forFightVersion(attempt.record.contentVersion);
  const fight = prepareUniqueEncounter(catalog, attempt, true);
  const enemy = fight.setup.enemies[0]!;
  let hp100 = enemy.maxHp100;
  for (const event of fight.events!) {
    if (event.t > attempt.elapsedMs) break;
    if (event.tgt === enemy.id && typeof event.hp === "number") hp100 = event.hp;
  }
  // Only expose the settled cursor. The replay, future events and selected drop stay on the authority.
  return {
    active: { occurrenceId: attempt.occurrenceId, contentVersion: attempt.record.contentVersion, zoneId: fight.setup.zone.id, uniqueId: enemy.archetypeId, name: enemy.name,
      classId: attempt.record.build.classId,
      elapsedMs: attempt.elapsedMs, durationMs: catalog.snapshot.config.uniqueEncounters!.durationMs,
      hp100, maxHp100: enemy.maxHp100 },
    ...(state.lastResult ? { lastResult: state.lastResult } : {}),
  };
}

export class ProfileAuthority {
  constructor(
    private readonly content: ContentIndex,
    private readonly store: AuthorityStore,
    private readonly now: () => number = Date.now,
  ) {}

  async create(identity: AccountIdentity, choice: CharacterChoice, credentialHash?: string) {
    if (!identity.accountId || typeof choice?.name !== "string" || typeof choice.activeClassId !== "string"
      || typeof choice.alternateClassId !== "string") return refusal("Invalid character request.");
    const atMs = this.now();
    if (!Number.isSafeInteger(atMs) || atMs < 0) return refusal("Authority time unavailable.");
    let profile: Profile;
    try {
      profile = createProfile(this.content, {
        name: choice.name, activeClassId: choice.activeClassId, alternateClassId: choice.alternateClassId,
        nowWallMs: atMs, masterSeed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      });
    } catch (error) {
      return refusal(error instanceof Error ? error.message : "Invalid character request.");
    }
    const record: AuthorityProfile = { accountId: identity.accountId, profileId: crypto.randomUUID(), profile, revision: 0, leaderboard: {} };
    return await this.store.insert(record, credentialHash) ? receipt(record) : refusal("This account already has a character.");
  }

  async view(identity: AccountIdentity) {
    const record = await this.store.read(identity.accountId);
    if (!record) return refusal("Create a character first.");
    const profile = record.profile;
    const ladders = Object.entries(profile.longTerm?.ladders ?? {}).map(([id, state]) => ({
      id, cleared: state.highestClearedTier, active: state.active?.record.encounter.tier ?? null, lastResult: state.lastResult,
    }));
    if (profile.ashenKing) ladders.push({ id: "ashen_king", cleared: profile.ashenKing.highestClearedTier,
      active: profile.ashenKing.active?.record.encounter.tier ?? null, lastResult: profile.ashenKing.lastResult });
    const uniqueEncounter = visibleUniqueEncounter(profile, this.content);
    const build = currentBuild(profile);
    const protectedCopies = reservedInstanceIds(profile);
    for (const id of profile.itemLocks?.lockedInstanceIds ?? []) protectedCopies.add(id);
    const atMs = this.now();
    return { ok: true as const, profileId: record.profileId, revision: record.revision,
      dailyHunts: dailyHuntsAt(this.content, atMs).filter(h => h.rift ? riftUnlocked(profile) : profile.adventure.zones[h.boss.unlockZoneId]?.cleared)
        .map(h => ({ id: h.boss.id, claimed: bossProgress(profile, h.boss.id)?.huntCompletedDay === riftWindowAt(atMs).index })),
      character: profile.character, gold: profile.gold, adventure: profile.adventure, ladders,
      training: { build, items: [...equippedInstances(profile, build).values()], talents: profile.pending?.talents },
      missionJournal: { createdAtWallMs: profile.createdAtWallMs, clock: profile.clock, fieldMissions: profile.fieldMissions },
      ...(uniqueEncounter ? { uniqueEncounter } : {}),
      equipment: profile.equipment, pendingClassId: profile.pending?.activeClassId ?? null,
      inventory: profile.inventory.instances.map(item => ({ id: item.id, baseId: item.baseId, isNew: item.isNew, boundClassId: item.boundClassId,
        salvageGold: protectedCopies.has(item.id) ? undefined : salvageGoldForRarity(this.content.items.get(item.baseId)?.rarity ?? "") })),
      discoveries: Object.fromEntries(Object.entries(profile.discoveries ?? {}).filter(([id]) => this.content.items.get(id)?.uniqueZoneId)),
      lockedItems: profile.itemLocks?.lockedInstanceIds ?? [], forgeTransactionId: profile.forge?.nextTransactionId ?? 1,
    };
  }

  async submit(identity: AccountIdentity, value: unknown) {
    const request = parseCommandEnvelope(value);
    if (!identity.accountId || !request) return refusal("Invalid command request.");
    const state = await this.store.read(identity.accountId);
    if (!state) return refusal("Create a character first.");
    if (state.cloud) return refusal("Update the game to continue this linked save.");
    const previous = state.lastCommand;
    if (previous?.request.requestId === request.requestId) {
      return canonicalJson(previous.request) === canonicalJson(request) ? receipt(state) : refusal("Request ID was already used.");
    }
    if (state.revision !== request.revision || state.revision === Number.MAX_SAFE_INTEGER) return refusal("Profile revision changed.");
    const atMs = this.now();
    if (!Number.isSafeInteger(atMs) || atMs < state.profile.clock.lastSettledWallMs) return refusal("Authority time unavailable.");
    const forgeSeed = request.command?.type === "forge" && request.command.input.transactionId === (state.profile.forge?.nextTransactionId ?? 1)
      ? crypto.getRandomValues(new Uint32Array(1))[0]! : undefined;
    const next = executeAuthorityCommand(this.content, state.profile, request, atMs, forgeSeed);
    if (!next.ok) return next;
    const updated = { ...state, profile: next.profile, revision: state.revision + 1, lastCommand: next.entry };
    if (await this.store.commit(state.revision, updated, next.entry)) return receipt(updated);
    const latest = await this.store.read(identity.accountId);
    return latest?.lastCommand && canonicalJson(latest.lastCommand.request) === canonicalJson(request)
      ? receipt(latest) : refusal("Profile revision changed.");
  }

  async submitLeaderboard(identity: AccountIdentity, input: LeaderboardSubmission) {
    if (!identity.accountId || input?.format !== "wyrdholt-leaderboard-submission/1" || typeof input.seasonId !== "string") {
      return refusal("Invalid leaderboard submission.");
    }
    const state = await this.store.read(identity.accountId);
    if (!state) return refusal("Create a character first.");
    const submittedAtMs = this.now();
    if (!Number.isSafeInteger(submittedAtMs) || submittedAtMs < state.profile.clock.lastSettledWallMs) return refusal("Authority time unavailable.");
    const board = fieldMissionBoard(state.profile, submittedAtMs);
    const field = submittedAtMs >= FIRST_FIELD_EVENT && input.seasonId === "field_" + board.event;
    if (!field && !this.content.seasons.has(input.seasonId)) return refusal("Unknown season.");
    const tier = bossProgress(state.profile, input.seasonId)?.highestClearedTier ?? 0;
    const imported = state.cloud?.imported;
    if (imported && !field && tier <= (imported.tiers[input.seasonId] ?? 0)) return refusal("Clear a new tier after linking.");
    const seals = field ? Math.max(0, board.earnedSeals - (imported?.event === board.event ? imported.seals : 0)) : undefined;
    const score = seals ?? tier;
    if (!score) return refusal(field ? imported ? "Claim an event mission after linking." : "Claim an event mission first." : "Clear a tier first.");
    const existing = state.leaderboard[input.seasonId];
    if (existing && (existing.seals ?? existing.tier) >= score) return { ok: true as const, entry: existing, revision: state.revision };
    if (state.revision !== input.revision || state.revision === Number.MAX_SAFE_INTEGER) return refusal("Profile revision changed.");
    const entry: LeaderboardEntry = { profileId: state.profileId, displayName: state.profile.character.name, seasonId: input.seasonId, tier, submittedAtMs,
      ...(seals !== undefined ? { seals } : {}) };
    const updated = { ...state, revision: state.revision + 1, leaderboard: { ...state.leaderboard, [input.seasonId]: entry } };
    return await this.store.commit(state.revision, updated) ? { ok: true as const, entry, revision: updated.revision } : refusal("Profile revision changed.");
  }

  async leaderboard(seasonId: string): Promise<LeaderboardEntry[]> {
    if (!this.content.seasons.has(seasonId) && !/^field_(0|[1-9][0-9]{0,8})$/.test(seasonId)) return [];
    const results = await this.store.rankings(seasonId);
    return results.sort((a, b) => (b.seals ?? b.tier) - (a.seals ?? a.tier) || a.submittedAtMs - b.submittedAtMs || a.profileId.localeCompare(b.profileId));
  }
}
