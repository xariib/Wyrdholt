import type { AdventureStanding } from "@emberbound/shared-types";
import type { ContentIndex } from "@emberbound/game-core";

// Only cloud/link creates login IDs. Legacy registration assigns UUIDs even
// after the first sync. A recovered username account retains its login ID.
export function hasLogin(accountId: string) {
  return /^login-[a-f0-9]{64}$/.test(accountId);
}

export type StandingRow = Omit<AdventureStanding, "cleared"> & { cleared: number };

export function zoneOrder(content: ContentIndex) {
  return JSON.stringify(content.snapshot.zones.filter(zone => !zone.hidden).sort((a, b) => a.order - b.order)
    .map(zone => ({ id: zone.id, stages: zone.stages.length })));
}

// Rank the whole world before selecting a page or the caller. Count only zones
// reached in sequence. Unlocking the next zone alone does not count as entry.
export const standingsSql = `
  WITH catalog AS (
    SELECT key AS position, value ->> 'id' AS zoneId, value ->> 'stages' AS stages FROM json_each(?)
  ), heroes AS MATERIALIZED (
    SELECT account_id, profile_id AS profileId, json_extract(body, '$.profile.character.name') AS displayName,
      (SELECT value FROM json_each(body, '$.profile.fieldMissions.wearing') WHERE value GLOB 'title_[0-6]' LIMIT 1) AS title,
      json_extract(body, '$.profile.adventure.zones') AS zones
    FROM profiles WHERE account_id GLOB 'login-*'
  ), progress AS (
    SELECT account_id, profileId, displayName, title, position, zoneId, stages,
      json_extract(zones, '$.' || zoneId || '.cleared') IS 1 AS cleared,
      json_extract(zones, '$.' || zoneId || '.bestStage') AS best
    -- A pre-expansion save can already own the exit beyond a new crossing.
    -- Such a gap counts for ordering only, never as a clear or a stage.
    , (zoneId IN ('moonveil_marsh','ironroot_pass') AND json_extract(zones, '$.ashen_mountains.unlocked') IS 1) AS bypass
    FROM heroes CROSS JOIN catalog
    WHERE json_extract(zones, '$.' || zoneId || '.unlocked') IS 1 OR bypass
  ), reached AS (
    SELECT *, CASE WHEN cleared THEN stages ELSE best END AS stage,
      sum(cleared OR bypass) OVER (PARTITION BY profileId ORDER BY position) - (cleared OR bypass) AS previousClears
    FROM progress
  ), bestZone AS (
    SELECT *, row_number() OVER (PARTITION BY profileId ORDER BY position DESC) AS priority
    FROM reached WHERE previousClears = position AND (cleared OR (typeof(best) = 'integer' AND best BETWEEN 1 AND stages))
  ), ranked AS (
    SELECT account_id, profileId, displayName, title, zoneId, stage, cleared,
      rank() OVER (ORDER BY position DESC, stage DESC, cleared DESC) AS rank
    FROM bestZone WHERE priority = 1
  )
  SELECT profileId, displayName, title, zoneId, stage, cleared, rank FROM ranked
  WHERE (? IS NULL OR account_id = ?) ORDER BY rank, profileId LIMIT 21 OFFSET ?`;
