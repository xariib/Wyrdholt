import type { CommandJournalEntry } from "./commands";
import { decodeProfile } from "@emberbound/game-core";
import { hostedBody, type AuthorityProfile, type AuthorityStore, type LeaderboardEntry, type ProfileChange } from "./profiles";
import { emptySocialState, type GuildDirectoryRecord, type SocialState } from "../social/state";
import { pulseSql, rosterSql, type RosterRow } from "./presence";
import { standingsSql, type StandingRow } from "./standings";
import { crucibleQuery, type CrucibleQuery, type CrucibleRow } from "./crucible";

type BoundValue = string | number | null;
interface Statement {
  bind(...values: BoundValue[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface RealmsDatabase {
  prepare(query: string): Statement;
  batch(statements: Statement[]): Promise<unknown[]>;
}

// UTF-8 needs at most three bytes per UTF-16 code unit. Each chunk stays well
// below D1's 2 MB row limit; avoid passing halves of a surrogate pair to SQLite.
const CHUNK_UNITS = 48 * 1024;
const READ_PAGE = 32;
type SocialStream = "state" | "guilds";
type SocialRow = { revision: number; position: number | null; body: string };

function splitJson(value: unknown): string[] {
  const body = JSON.stringify(value);
  const chunks: string[] = [];
  for (let start = 0; start < body.length;) {
    let end = Math.min(start + CHUNK_UNITS, body.length);
    const last = body.charCodeAt(end - 1);
    if (end < body.length && last >= 0xd800 && last <= 0xdbff) end--;
    chunks.push(body.slice(start, end));
    start = end;
  }
  return chunks;
}

function directoryOf(state: SocialState): GuildDirectoryRecord[] {
  return Object.values(state.guilds).filter(guild => guild.members.length).map(guild => ({
    id: guild.id, name: guild.name, memberCount: guild.members.length, open: guild.open === true,
    ...(guild.renown ? { renown: guild.renown } : {}),
  }));
}

export class RealmsStore implements AuthorityStore {
  constructor(private readonly db: RealmsDatabase) {}
  private priorSocial?: { revision: number; state: string[]; guilds: string[] };

  private async profile(query: string, ...args: BoundValue[]): Promise<AuthorityProfile | null> {
    const row = await this.db.prepare(query).bind(...args).first<{ body: string }>();
    if (!row) return null;
    const record = JSON.parse(row.body);
    if (record.cloud) record.profile = decodeProfile(record.profile);
    return record;
  }

  async authenticate(hash: string) {
    const row = await this.db.prepare("SELECT account_id FROM profiles WHERE credential_hash = ?").bind(hash).first<{account_id: string}>();
    return row?.account_id ?? null;
  }
  read(accountId: string) { return this.profile("SELECT body FROM profiles WHERE account_id = ?", accountId); }
  readProfile(profileId: string) { return this.profile("SELECT body FROM profiles WHERE profile_id = ?", profileId); }

  async pulse(accountId: string, atMs: number) {
    await this.db.prepare(pulseSql).bind(atMs, accountId).run();
  }

  async roster(ids: string[]) {
    return (await this.db.prepare(rosterSql).bind(JSON.stringify(ids)).all<RosterRow>()).results;
  }

  async insert(record: AuthorityProfile, credentialHash?: string) {
    if (!credentialHash) return false;
    const query = this.db.prepare("INSERT OR IGNORE INTO profiles (account_id, profile_id, credential_hash, revision, body) VALUES (?, ?, ?, ?, ?)");
    return (await query.bind(record.accountId, record.profileId, credentialHash, record.revision, hostedBody(record)).run()).meta.changes === 1;
  }

  // A failed guard aborts the D1 batch, including profile rewards and journal entries.
  private profileGuard(accountId: string, revision: number, profileId?: string) {
    return this.db.prepare("INSERT INTO revision_guard SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE account_id = ? AND revision = ? AND (? IS NULL OR profile_id = ?))")
      .bind(accountId, revision, profileId ?? null, profileId ?? null);
  }

  private replace(record: AuthorityProfile) {
    return this.db.prepare("UPDATE profiles SET revision = ?, body = ? WHERE account_id = ? AND profile_id = ?")
      .bind(record.revision, hostedBody(record), record.accountId, record.profileId);
  }

  private async checkedBatch(statements: Statement[]) {
    try { await this.db.batch(statements); return true; }
    catch (error) {
      if (error instanceof Error && (error.message.includes("expected_revision") || String(error.cause).includes("expected_revision"))) return false;
      throw error;
    }
  }

  async commit(revision: number, record: AuthorityProfile, journal?: CommandJournalEntry) {
    if (record.revision !== revision + 1) return false;
    const statements = [this.profileGuard(record.accountId, revision, record.profileId), this.replace(record)];
    if (journal) statements.push(this.db.prepare("INSERT INTO command_journal VALUES (?, ?, ?)").bind(record.accountId, record.revision, JSON.stringify(journal)));
    return this.checkedBatch(statements);
  }

  async standings(zones: string, accountId: string | null, offset: number) {
    return (await this.db.prepare(standingsSql).bind(zones, accountId, accountId, offset).all<StandingRow>()).results;
  }

  async crucible(query: CrucibleQuery) {
    const { sql, values } = crucibleQuery(query);
    return (await this.db.prepare(sql).bind(...values).all<CrucibleRow>()).results;
  }

  async rankings(seasonId: string) {
    const path = "$.leaderboard." + seasonId;
    const { results } = await this.db.prepare("SELECT json_extract(body, ?) AS entry FROM profiles WHERE json_type(body, ?) = 'object'")
      .bind(path, path).all<{entry: string}>();
    return results.map(row => JSON.parse(row.entry) as LeaderboardEntry);
  }

  private async socialStream(stream: SocialStream) {
    // The pointer and chunks in each page come from one SELECT. A revision
    // change between pages restarts the snapshot before anything is returned.
    for (let attempt = 0; attempt < 4; attempt++) {
      const chunks: string[] = [];
      let revision: number | undefined;
      for (;;) {
        const { results } = await this.db.prepare(
          "SELECT s.revision, c.position, COALESCE(c.body, s.body) AS body FROM social s " +
          "LEFT JOIN social_chunks c ON c.stream = ? AND c.position >= ? " +
          "WHERE s.singleton = 1 ORDER BY c.position LIMIT ?"
        ).bind(stream, chunks.length, READ_PAGE + 1).all<SocialRow>();
        const first = results[0];
        if (!first) return null;
        if (revision !== undefined && first.revision !== revision) break;
        revision = first.revision;
        if (first.position === null) {
          if (chunks.length || !first.body) throw new Error("Missing social chunks");
          return { revision, legacy: true, chunks: [first.body] };
        }
        for (const row of results.slice(0, READ_PAGE)) {
          if (row.position !== chunks.length) throw new Error("Incomplete social snapshot");
          chunks.push(row.body);
        }
        if (results.length <= READ_PAGE) return { revision, legacy: false, chunks };
      }
    }
    throw new Error("Social snapshot changed during read");
  }

  async readSocial() {
    const snapshot = await this.socialStream("state");
    if (!snapshot) return emptySocialState();
    const state = JSON.parse(snapshot.chunks.join("")) as SocialState;
    if (state.revision !== snapshot.revision) throw new Error("Invalid social revision");
    this.priorSocial = snapshot.legacy ? undefined : {
      revision: snapshot.revision, state: snapshot.chunks, guilds: splitJson(directoryOf(state)),
    };
    return state;
  }

  async readGuildDirectory(): Promise<GuildDirectoryRecord[]> {
    const snapshot = await this.socialStream("guilds");
    if (!snapshot) return [];
    const data = JSON.parse(snapshot.chunks.join(""));
    return snapshot.legacy ? directoryOf(data as SocialState) : data as GuildDirectoryRecord[];
  }

  private writeChunks(stream: SocialStream, chunks: string[], previous?: string[]) {
    const statements: Statement[] = [];
    for (let i = 0; i < chunks.length; i++) {
      if (chunks[i] !== previous?.[i]) {
        statements.push(this.db.prepare("INSERT INTO social_chunks (stream, position, body) VALUES (?, ?, ?) " +
          "ON CONFLICT(stream, position) DO UPDATE SET body=excluded.body").bind(stream, i, chunks[i]!));
      }
    }
    if (!previous || previous.length > chunks.length) {
      statements.push(this.db.prepare("DELETE FROM social_chunks WHERE stream = ? AND position >= ?").bind(stream, chunks.length));
    }
    return statements;
  }

  async commitSocial(revision: number, state: SocialState, profiles: ProfileChange[]) {
    if (state.revision !== revision + 1 || new Set(profiles.map(p => p.accountId)).size !== profiles.length) return false;
    const statements = [
      this.db.prepare("INSERT INTO revision_guard SELECT 0 WHERE COALESCE((SELECT revision FROM social WHERE singleton = 1), 0) <> ?").bind(revision),
    ];
    for (const change of profiles) {
      if (change.update && (change.update.accountId !== change.accountId || change.update.revision !== change.revision + 1)) return false;
      statements.push(this.profileGuard(change.accountId, change.revision, change.update?.profileId));
      if (change.update) statements.push(this.replace(change.update));
    }
    const previous = this.priorSocial?.revision === revision ? this.priorSocial : undefined;
    statements.push(...this.writeChunks("state", splitJson(state), previous?.state));
    statements.push(...this.writeChunks("guilds", splitJson(directoryOf(state)), previous?.guilds));
    // An empty legacy body is the marker for chunked storage. Guards, changes to
    // member profiles, both streams and the new revision commit in one transaction.
    statements.push(this.db.prepare("INSERT INTO social VALUES (1, ?, '') ON CONFLICT(singleton) DO UPDATE SET revision=excluded.revision, body=''")
      .bind(state.revision));
    return this.checkedBatch(statements);
  }
}
