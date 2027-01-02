import type { BossFightRecord, BuildSnapshot, FightRecord, ItemInstance } from "@emberbound/shared-types";
import { MANA_SURGE } from "../combat/manaSurge";
import { MONSTER_IDS } from "../bestiary/research";
import { classProject } from "../library/classes";
import { challengeProject } from "../paths/studies";
import { generalProject } from "../library/general";
import type { ContentIndex } from "../content";
import { adventureBossPhase, kingForms } from "../encounter/budget";

/**
 * Rules version: bump whenever authoritative game-core behavior changes
 * (combat math, mechanic interpretation, run flow, loot, rewards).
 * Replays and golden hashes are only comparable within one rules version.
 */
// 0.3.0 (C1 retune): the Mastery foundation is applied in hundredths of attack.
export const RULES_VERSION = "emberbound-rules/0.3.0";
export const LONG_TERM_RULES_VERSION = "emberbound-rules/0.4.0-c5";
export const ELDER_ROOT_RULES_VERSION = "emberbound-rules/0.4.2-elder-root";
export const CLASS_IDENTITY_RULES_VERSION = "emberbound-rules/0.4.3-class-identity";

// The pinned tree owns intermediate and Hunt mechanics too. A character
// need not have bought the last point for those earlier nodes to apply.
function usesClassIdentity(content: ContentIndex, build: BuildSnapshot): boolean {
  const ids = build.talentIds;
  if (!ids?.length) return false;
  return content.talentTrees.get(build.classId)?.branches.some(path =>
    path.nodes.at(-1)?.mechanic?.kind === "path_finisher" && ids.includes(path.nodes[0]!.id)) ?? false;
}

export function bossRulesVersion(
  content: ContentIndex, encounter: BossFightRecord["encounter"], build: BuildSnapshot, longTerm: boolean,
): string {
  if (kingForms(content, encounter.bossId, encounter.tier) || usesClassIdentity(content, build)) {
    return CLASS_IDENTITY_RULES_VERSION;
  }
  return longTerm ? LONG_TERM_RULES_VERSION : RULES_VERSION;
}

/** Encounter rules cover the whole fight, including promoted builds and optional Surge inputs. */
export function adventureRulesVersion(
  content: ContentIndex, encounter: FightRecord["encounter"], hasSurge: boolean, build: BuildSnapshot,
): string {
  if (usesClassIdentity(content, build)
    || (encounter.uniqueId === undefined && adventureBossPhase(content, encounter.zoneId, encounter.stageIndex))) {
    return CLASS_IDENTITY_RULES_VERSION;
  }
  if (encounter.uniqueId === undefined && content.rootHeal(encounter.zoneId, encounter.stageIndex)) {
    return ELDER_ROOT_RULES_VERSION;
  }
  return hasSurge ? MANA_SURGE.rulesVersion : build.promoted ? LONG_TERM_RULES_VERSION : RULES_VERSION;
}

/** Save schema version for the fresh TypeScript save format (no Godot import). */
export const SAVE_SCHEMA_VERSION = 1;
export const TOWN_SAVE_SCHEMA_VERSION = 24;
export const FORGOTTEN_SAVE_SCHEMA_VERSION = 25;
export const ASCENSION_SAVE_SCHEMA_VERSION = 26;
export const FIRST_DAYS_SAVE_SCHEMA_VERSION = 27;
export const ASCENSION_RULES_VERSION = "emberbound-rules/0.4.17-ascension";
export const GENERAL_RULES_VERSION = "emberbound-rules/0.4.15-general-research";
export const RELIC_SAVE_SCHEMA_VERSION = 23;
export const RELIC_RULES_VERSION = "emberbound-rules/0.4.14-relics";
export const CHALLENGE_SAVE_SCHEMA_VERSION = 22;
export const CHALLENGE_RULES_VERSION = "emberbound-rules/0.4.13-challenge-research";
export const ANCIENT_SAVE_SCHEMA_VERSION = 21;
export const ANCIENT_RULES_VERSION = "emberbound-rules/0.4.12-ancient-forge";
export const BESTIARY_SAVE_SCHEMA_VERSION = 20;
export const MONSTER_RESEARCH_RULES_VERSION = "emberbound-rules/0.4.11-monster-research";
export const BOSS_SAVE_SCHEMA_VERSION = 4;
export const LONG_TERM_SAVE_SCHEMA_VERSION = 5;
// Schema 6 belongs to the retired 0.5.0 Hunt save format.
export const TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION = 7;
export const RIFT_SAVE_SCHEMA_VERSION = 8;
export const UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION = 9;
export const UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION = 10;
export const GEAR_HISTORY_SAVE_SCHEMA_VERSION = 11;
export const LEGEND_SAVE_SCHEMA_VERSION = 19;
export const BURIED_SAVE_SCHEMA_VERSION = 18;
export const ELDER_RESEARCH_SAVE_SCHEMA_VERSION = 17;
export const ELDER_RESEARCH_RULES_VERSION = "emberbound-rules/0.4.8-elder-research";
export const ELDER_SAVE_SCHEMA_VERSION = 16;
export const ELDER_RULES_VERSION = "emberbound-rules/0.4.7-elder-arms";
export const SPECIAL_SAVE_SCHEMA_VERSION = 15;
export const LIBRARY_SAVE_SCHEMA_VERSION = 14;
export const PATHS_SAVE_SCHEMA_VERSION = 13;
export const WORKSHOP_SAVE_SCHEMA_VERSION = 12;
export const WORKSHOP_RULES_VERSION = "emberbound-rules/0.4.4-workshop";
export const SHRINE_RULES_VERSION = "emberbound-rules/0.4.5-shrine";
export const RESEARCH_RULES_VERSION = "emberbound-rules/0.4.6-library";

/** New build mechanics take precedence over the encounter's original version. */
export function buildRulesVersion(build: BuildSnapshot, items: Iterable<ItemInstance>): string | undefined {
  if (build.elder?.some(clock => clock.rootWard)) return "emberbound-rules/0.4.18-root-ward";
  if (build.elder?.some(clock => clock.ascension)) return ASCENSION_RULES_VERSION;
  if (build.research && Object.keys(build.research).some(generalProject)) return GENERAL_RULES_VERSION;
  if (build.relic) return RELIC_RULES_VERSION;
  let tempered = false, ancient = false;
  for (const item of items) {
    if (item.runes) return RELIC_RULES_VERSION;
    if (item.awakened || item.baseId.startsWith("ancient_")) ancient = true;
    if (item.tempering) tempered = true;
  }
  if (build.research && Object.keys(build.research).some(challengeProject)) return CHALLENGE_RULES_VERSION;
  if (ancient) return ANCIENT_RULES_VERSION;
  if (build.research && (MONSTER_IDS.some(id => build.research?.[id]) || Object.keys(build.research).some(classProject))) {
    return MONSTER_RESEARCH_RULES_VERSION;
  }
  if (build.elder?.some(clock => clock.study)) return ELDER_RESEARCH_RULES_VERSION;
  if (build.elder) return ELDER_RULES_VERSION;
  if (build.research) return RESEARCH_RULES_VERSION;
  if (build.shrine) return SHRINE_RULES_VERSION;
  return tempered ? WORKSHOP_RULES_VERSION : undefined;
}
