import type { FightOutcome, PartyFightRecord, RaidLobbyView } from "@emberbound/shared-types";

export interface DungeonReceipt {
  requestId: string;
  dungeonId: string;
  party: [string, string, string];
  won: boolean;
  atMs: number;
  fights: { record: PartyFightRecord; hash: string; outcome: FightOutcome; durationMs: number }[];
  rewards: { profileId: string; gold: number; itemId?: string }[];
}

export interface RaidReceipt {
  requestId: string;
  profileId: string;
  party: string[];
  phase: number;
  record: PartyFightRecord;
  hash: string;
  damage100: number;
  adds: number;
  atMs: number;
}

export interface GuildRaid {
  id: string;
  raidId: string;
  contentHash: string;
  startsAtMs: number;
  endsAtMs: number;
  phase: number;
  damage100: number;
  adds: number;
  complete: boolean;
  receipts: RaidReceipt[];
  claimed: string[];
  lobby?: (RaidLobbyView["players"][number] & { seenAt: number })[];
  check?: { id: string; leader: string; requestId: string; expires: number; confirmed: string[] };
}

export interface Guild {
  id: string;
  name: string;
  open?: boolean;
  ownerId: string;
  members: string[];
  invites: string[];
  /** Removed players need a fresh invitation, including in an open clan. */
  removed?: string[];
  marks: number;
  training?: number;
  renown?: { week: number; score: number };
  expeditionTable: boolean;
  raids: GuildRaid[];
}

export type GuildDirectoryRecord = Pick<Guild, "id" | "name" | "open" | "renown"> & { memberCount: number };

export interface SocialState {
  expeditions?: import("./expeditions").Expeditions;
  weekly?: import("./weekly").Ledger;
  revision: number;
  borrowing: Record<string, boolean>;
  friendRequests: Record<string, string[]>;
  dungeonReceipts: Record<string, DungeonReceipt>;
  lastDungeonStart: Record<string, number>;
  dailyDungeonRewards: Record<string, { day: number; count: number }>;
  guilds: Record<string, Guild>;
  memberships: Record<string, string>;
  duties?: Record<string, { day: number; guildId: string; baseline: number; claimed: boolean }>;
}

export const emptySocialState = (): SocialState => ({
  revision: 0, borrowing: {}, friendRequests: {}, dungeonReceipts: {}, lastDungeonStart: {}, dailyDungeonRewards: {}, guilds: {}, memberships: {},
});
