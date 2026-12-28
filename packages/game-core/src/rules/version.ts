import type { FightRecord } from "@emberbound/shared-types";
import { MANA_SURGE } from "../combat/manaSurge";
import type { ContentIndex } from "../content";

/**
 * Rules version: bump whenever authoritative game-core behavior changes
 * (combat math, mechanic interpretation, run flow, loot, rewards).
 * Replays and golden hashes are only comparable within one rules version.
 */
// 0.3.0 (C1 retune): the Mastery foundation is applied in hundredths of attack.
export const RULES_VERSION = "emberbound-rules/0.3.0";
export const LONG_TERM_RULES_VERSION = "emberbound-rules/0.4.0-c5";
export const ELDER_ROOT_RULES_VERSION = "emberbound-rules/0.4.2-elder-root";

/** Encounter rules cover the whole fight, including promoted builds and optional Surge inputs. */
export function adventureRulesVersion(
  content: ContentIndex, encounter: FightRecord["encounter"], hasSurge: boolean, promoted: boolean,
): string {
  if (encounter.uniqueId === undefined && content.rootHeal(encounter.zoneId, encounter.stageIndex)) {
    return ELDER_ROOT_RULES_VERSION;
  }
  return hasSurge ? MANA_SURGE.rulesVersion : promoted ? LONG_TERM_RULES_VERSION : RULES_VERSION;
}

/** Save schema version for the fresh TypeScript save format (no Godot import). */
export const SAVE_SCHEMA_VERSION = 1;
export const BOSS_SAVE_SCHEMA_VERSION = 4;
export const LONG_TERM_SAVE_SCHEMA_VERSION = 5;
// Schema 6 belongs to the retired 0.5.0 Hunt save format.
export const TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION = 7;
export const RIFT_SAVE_SCHEMA_VERSION = 8;
export const UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION = 9;
export const UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION = 10;
