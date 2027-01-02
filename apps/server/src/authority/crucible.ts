import {
  CRUCIBLE_CONTENT, CRUCIBLE_RULES, crucibleResetAt, crucibleWeekAt,
  type CrucibleScore,
} from "@emberbound/game-core";
import type { AuthorityStore } from "./profiles";

const PAGE_SIZE = 20;
export interface CrucibleRow extends CrucibleScore {
  displayName: string;
  classId: string;
  rank: number;
  position: number;
  me: number;
}

export interface CrucibleQuery {
  accountId: string;
  week: number;
  offset: number;
  /** Null means the whole world. Only the server derives this list. */
  members: string[] | null;
  podium?:boolean;
}

// A best and its verification marker live in the same revision. Legacy imports
// cannot opt themselves in by adding Crucible fields to their device profile.
// Rank before paging. Identical scores share a place, with a stable page order.
// Returning the caller's row alongside the page avoids a second global ranking.
export function crucibleQuery({ accountId, week, offset, members, podium }: CrucibleQuery) {
  if(podium){
    // No names or other players' rows leave the store for this lookup.
    const path="$.cloud.podium.w"+week;
    return {
      sql:`WITH scores AS (
        SELECT account_id = ? AS me, json_extract(body, ?) AS score FROM profiles
        WHERE json_type(body, ?) = 'object'
      ), places AS (
        SELECT me,rank() OVER (ORDER BY json_extract(score,'$.completed') DESC,
          json_extract(score,'$.enemyHp100'), json_extract(score,'$.durationMs')) AS rank FROM scores
      ) SELECT me, rank, 0 AS position, '' AS displayName, '' AS classId,
        0 AS completed, 0 AS enemyHp100, 0 AS durationMs FROM places WHERE me AND rank<=3`,
      values:[accountId,path,path]
    };
  }
  const values: (string | number)[] = [accountId, week, week, CRUCIBLE_RULES, CRUCIBLE_CONTENT];
  if (members) values.push(JSON.stringify(members));
  values.push(offset + 1, offset + PAGE_SIZE + 1);
  const sql = `
    WITH scores AS (
      SELECT profile_id, account_id = ? AS me,
        json_extract(body, '$.profile.character.name') AS displayName,
        json_extract(body, '$.profile.crucible.submission.classId') AS classId,
        json_extract(body, '$.profile.crucible.score.completed') AS completed,
        json_extract(body, '$.profile.crucible.score.enemyHp100') AS enemyHp100,
        json_extract(body, '$.profile.crucible.score.durationMs') AS durationMs
      FROM profiles
      WHERE json_extract(body, '$.cloud.crucibleWeek') = ?
        AND json_extract(body, '$.profile.crucible.submission.week') = ?
        AND json_extract(body, '$.profile.crucible.rulesVersion') = ?
        AND json_extract(body, '$.profile.crucible.contentVersion') = ?
        ${members ? "AND profile_id IN (SELECT value FROM json_each(?))" : ""}
    ), ranked AS (
      SELECT displayName, classId, completed, enemyHp100, durationMs, me,
        rank() OVER (ORDER BY completed DESC, enemyHp100, durationMs) AS rank,
        row_number() OVER (ORDER BY completed DESC, enemyHp100, durationMs, profile_id) AS position
      FROM scores
    )
    SELECT * FROM ranked WHERE me OR position BETWEEN ? AND ? ORDER BY position`;
  return { sql, values };
}

async function memberIds(store: AuthorityStore, accountId: string, scope: "clan" | "friends"): Promise<string[]> {
  const own = await store.read(accountId);
  if (!own) return [];
  const id = own.profileId;
  const social = await store.readSocial();
  if (scope === "friends") {
    const mutual = (social.friendRequests[id] ?? []).filter(other => social.friendRequests[other]?.includes(id));
    return [id, ...mutual];
  }
  const guildId = social.memberships[id];
  const guild = guildId && social.guilds[guildId];
  if (!guild || !guild.members.includes(id)) return [];
  return guild.members.filter(member => social.memberships[member] === guildId);
}

export async function crucibleStandings(store: AuthorityStore, accountId: string, params: URLSearchParams, now: number) {
  const scope = params.get("scope") ?? "global";
  const raw = params.get("offset") ?? "0";
  if ((scope !== "global" && scope !== "friends" && scope !== "clan") || !/^\d{1,9}$/.test(raw)) return null;
  const offset = Number(raw);
  const week = crucibleWeekAt(now);
  const members = scope === "global" ? null : await memberIds(store, accountId, scope);
  const rows = members?.length === 0 ? [] : await store.crucible({ accountId, week, offset, members });
  const awards=scope==="global" && offset===0 && params.get("honors")==="1"
    ? await store.crucible({accountId,week:week-1,offset:0,members:null,podium:true}) : [];
  const page = rows.filter(row => row.position > offset && row.position <= offset + PAGE_SIZE + 1);
  const entries = page.slice(0, PAGE_SIZE).map(({ rank, displayName, classId, completed, enemyHp100, durationMs, me }) =>
    ({ rank, displayName, classId, completed, enemyHp100, durationMs, me: !!me }));
  return {
    week, resetAtMs: crucibleResetAt(week), entries,
    ...(awards[0]&&{honor:{week:week-1,rank:awards[0].rank}}),
    nextOffset: page.length > PAGE_SIZE ? offset + PAGE_SIZE : null,
    myRank: rows.find(row => row.me)?.rank ?? null,
  };
}
