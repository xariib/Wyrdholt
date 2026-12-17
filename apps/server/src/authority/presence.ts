// Independent of save revisions, raid readiness and the shared social snapshot.
export const pulseSql = `
  INSERT INTO presence (profile_id, seen_at)
  SELECT profile_id, ? FROM profiles WHERE account_id = ?
  ON CONFLICT(profile_id) DO UPDATE SET seen_at = excluded.seen_at
  WHERE excluded.seen_at > presence.seen_at`;

// Project only the fields needed for a roster. A single bound JSON array also
// works for friend lists longer than the D1 parameter limit.
export const rosterSql = `
  SELECT p.profile_id AS id, json_extract(p.body, '$.profile.character.name') AS name,
    json_extract(p.body, '$.profile.character.activeClassId') AS classId,
    (SELECT value FROM json_each(p.body, '$.profile.fieldMissions.wearing') WHERE value GLOB 'frame_[0-6]' LIMIT 1) AS frame,
    (SELECT value FROM json_each(p.body, '$.profile.fieldMissions.wearing') WHERE value GLOB 'title_[0-6]' LIMIT 1) AS title,
    json_extract(p.body, '$.profile.character.level') AS level, s.seen_at AS seenAt
  FROM profiles p LEFT JOIN presence s ON s.profile_id = p.profile_id
  WHERE p.profile_id IN (SELECT value FROM json_each(?))`;

export interface RosterRow {
  id: string;
  name: string;
  level: number;
  classId: string;
  seenAt: number | null;
  title?: string | null;
  frame?: string | null;
}
