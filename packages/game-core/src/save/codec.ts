import { RESOLVE_TRAINING } from "../adventure/resolve";
import { SLOT_ORDER, type ItemInstance, type BuildSnapshot } from "@emberbound/shared-types";
import { ASHEN_KING_ID, bossFightSeed } from "../boss/attempt";
import { uniqueEncounterSeed } from "../adventure/unique";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import type { Profile } from "../profile/types";
import { BOSS_SAVE_SCHEMA_VERSION, GEAR_HISTORY_SAVE_SCHEMA_VERSION, LONG_TERM_SAVE_SCHEMA_VERSION, RIFT_SAVE_SCHEMA_VERSION, RULES_VERSION, SAVE_SCHEMA_VERSION, TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION } from "../rules/version";
import { TALENT_POINT_LEVELS, MAX_TALENT_POINTS } from "../character/talents";
import { ITEM_LOCK_SAVE_SCHEMA_VERSION } from "../items/locks";
import { pathsStateProblem, validOwnedShrine } from "../paths/validation";
import { elderProblem, validOwnedClocks, validElderIds } from "../elder/arms";
import { specialProblem } from "../crucible/rewards";
import { libraryProblem } from "../library/profile";
import { validOwnedResearch } from "../library/bonuses";
import { legendProblem } from "../adventure/legends";
import { bestiaryProblem } from "../bestiary/knowledge";
import { BESTIARY_SAVE_SCHEMA_VERSION, ANCIENT_SAVE_SCHEMA_VERSION, CHALLENGE_SAVE_SCHEMA_VERSION } from "../rules/version";
import { ancientProblem } from "../items/ancient";
import { ASCENSION_SAVE_SCHEMA_VERSION, FORGOTTEN_SAVE_SCHEMA_VERSION, RELIC_SAVE_SCHEMA_VERSION, TOWN_SAVE_SCHEMA_VERSION } from "../rules/version";
import { townProblem } from "../village/town";
import { firstDaysProblem } from "../progression/firstDays";
import { FIRST_DAYS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { relicProblem } from "../items/relics";
import { validSavedRelics, validWornRelics } from "../items/relicGear";
import { WORKSHOP_SAVE_SCHEMA_VERSION, PATHS_SAVE_SCHEMA_VERSION, LIBRARY_SAVE_SCHEMA_VERSION, SPECIAL_SAVE_SCHEMA_VERSION, ELDER_SAVE_SCHEMA_VERSION, ELDER_RESEARCH_SAVE_SCHEMA_VERSION, BURIED_SAVE_SCHEMA_VERSION, LEGEND_SAVE_SCHEMA_VERSION } from "../rules/version";
import { validTempering } from "../items/tempering";
import { findInstance } from "../items/inventory";
import { LOADOUT_SLOTS, loadoutKey, validLoadoutName } from "../items/loadouts";
import { MANA_SURGE } from "../combat/manaSurge";
import { validFieldState } from "../progression/fieldMissions";

/**
 * Versioned save envelope with a SHA-256 checksum of the payload.
 *
 * The payload encodes the inventory compactly: plain instances (no per-instance
 * data) are grouped by catalog item as id lists; instances carrying rolled
 * stats, modifiers, provenance, upgrades or seasonal state are stored in full.
 * Adding per-instance data later needs no ownership rewrite.
 */

export const SAVE_FORMAT = "emberbound-save";
/** Schema 1 is the default, schema 2 adds Forge, and schema 3 adds item locks. */
export const FORGE_SAVE_SCHEMA_VERSION = 2;

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schema: number;
  rulesVersion: string;
  contentVersion: string;
  savedAtWallMs: number;
  checksum: string;
  payload: string;
}

interface CompactInventory {
  nextInstanceId: number;
  /** baseId -> [ids, newIds] */
  groups: Record<string, [number[], number[]]>;
  full: ItemInstance[];
}

type EncodedProfile = Omit<Profile, "inventory"> & { inventory: CompactInventory };

function isPlain(instance: ItemInstance): boolean {
  return (
    instance.acquiredSeq === instance.id &&
    instance.boundClassId === undefined &&
    instance.tempering === undefined &&
    instance.awakened === undefined &&
    instance.runes === undefined &&
    instance.ancientOrder === undefined &&
    instance.rolls === undefined &&
    instance.modifiers === undefined &&
    instance.upgrade === undefined &&
    instance.seasonal === undefined
  );
}

/** Provenance is informational; the compact form keeps only non-plain instances in full. */
export function encodeProfile(profile: Profile): EncodedProfile {
  const groups: Record<string, [number[], number[]]> = {};
  const full: ItemInstance[] = [];
  for (const instance of profile.inventory.instances) {
    if (isPlain(instance)) {
      const group = (groups[instance.baseId] ??= [[], []]);
      group[0].push(instance.id);
      if (instance.isNew) group[1].push(instance.id);
    } else {
      full.push(instance);
    }
  }
  return { ...profile, inventory: { nextInstanceId: profile.inventory.nextInstanceId, groups, full } };
}

export function decodeProfile(encoded: EncodedProfile): Profile {
  const instances: ItemInstance[] = [...encoded.inventory.full];
  for (const [baseId, [ids, newIds]] of Object.entries(encoded.inventory.groups)) {
    const fresh = new Set(newIds);
    for (const id of ids) instances.push({ id, baseId, acquiredSeq: id, isNew: fresh.has(id) });
  }
  instances.sort((a, b) => a.id - b.id);
  return { ...encoded, inventory: { nextInstanceId: encoded.inventory.nextInstanceId, instances } };
}

export function serializeSave(profile: Profile, savedAtWallMs: number): string {
  // Drop provenance from plain instances to keep saves compact (informational only).
  const payload = canonicalJson(encodeProfile(stripPlainProvenance(profile)));
  const envelope: SaveEnvelope = {
    format: SAVE_FORMAT,
    schema: profile.schema >= TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION ? profile.schema
      : profile.longTerm ? LONG_TERM_SAVE_SCHEMA_VERSION
      : profile.ashenKing ? BOSS_SAVE_SCHEMA_VERSION
      : profile.itemLocks ? ITEM_LOCK_SAVE_SCHEMA_VERSION
      : profile.forge ? FORGE_SAVE_SCHEMA_VERSION : SAVE_SCHEMA_VERSION,
    rulesVersion: RULES_VERSION,
    contentVersion: profile.contentVersion,
    savedAtWallMs,
    checksum: sha256Hex(payload),
    payload,
  };
  return JSON.stringify(envelope);
}

function stripPlainProvenance(profile: Profile): Profile {
  return {
    ...profile,
    inventory: {
      nextInstanceId: profile.inventory.nextInstanceId,
      instances: profile.inventory.instances.map((i) => {
        if (i.provenance === undefined) return i;
        const { provenance: _drop, ...rest } = i;
        return rest;
      }),
    },
  };
}

export type ParseResult =
  | { ok: true; profile: Profile; envelope: SaveEnvelope }
  | { ok: false; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Check only the encoded structure read by decoding and existing validation.
 * Unknown profile/item fields remain intact; this is not a full Profile validator.
 */
function encodedProfileProblem(value: unknown): string | null {
  if (!isRecord(value)) return "profile";
  const inventory = value.inventory;
  if (!isRecord(inventory)) return "inventory";
  if (!Array.isArray(inventory.full)) return "inventory-full";
  for (const item of inventory.full) {
    if (
      !isRecord(item) ||
      !Number.isSafeInteger(item.id) ||
      typeof item.baseId !== "string" ||
      !Number.isSafeInteger(item.acquiredSeq) ||
      typeof item.isNew !== "boolean"
    ) return "inventory-item";
  }
  if (!isRecord(inventory.groups)) return "inventory-groups";
  for (const group of Object.values(inventory.groups)) {
    if (!Array.isArray(group) || group.length !== 2) return "inventory-group";
    const [ids, newIds] = group;
    if (!Array.isArray(ids) || !Array.isArray(newIds)) return "inventory-group";
    if (!ids.every(Number.isSafeInteger) || !newIds.every(Number.isSafeInteger)) return "inventory-group-ids";
  }
  return null;
}

type StateFieldKind = "integer" | "counter" | "positive" | "hp" | "string" | "boolean" | "strings";

function stateFieldsProblem(
  value: Record<string, unknown>,
  path: string,
  fields: ReadonlyArray<readonly [string, StateFieldKind | readonly string[]]>,
): string | null {
  for (const [key, kind] of fields) {
    const field = value[key];
    let valid: boolean;
    switch (kind) {
      case "integer": valid = Number.isSafeInteger(field); break;
      case "counter": valid = Number.isSafeInteger(field) && (field as number) >= 0; break;
      case "positive": valid = Number.isSafeInteger(field) && (field as number) > 0; break;
      case "hp": valid = field === null || Number.isSafeInteger(field) && (field as number) > 0; break;
      case "string": valid = typeof field === "string"; break;
      case "boolean": valid = typeof field === "boolean"; break;
      case "strings": valid = Array.isArray(field) && field.every(entry => typeof entry === "string"); break;
      default: valid = typeof field === "string" && kind.includes(field);
    }
    if (!valid) return `${path}.${key}`;
  }
  return null;
}

function totalsProblem(value: unknown, path: string): string | null {
  if (!isRecord(value)) return path;
  return stateFieldsProblem(value, path, [
    ["xp", "counter"], ["gold", "counter"], ["mastery", "counter"], ["items", "counter"],
  ]);
}

/** Structural gate for persisted character and runtime state, not full Profile or
 * content validation. Sparse zones and unknown extensions are left intact.
 * Diagnostic paths deliberately omit user-controlled zone keys/save contents.
 */
function profileStateProblem(value: unknown): string | null {
  if (!isRecord(value)) return "profile";
  const { character, clock, stats, adventure } = value;
  if (!isRecord(character)) return "character";
  const characterProblem = stateFieldsProblem(character, "character", [
    ["name", "string"], ["activeClassId", "string"], ["alternateClassId", "string"],
    ["xp", "counter"], ["level", "positive"],
  ]);
  if (characterProblem) return characterProblem;
  if (!isRecord(character.masteryXp) || Object.values(character.masteryXp).some(xp => !Number.isSafeInteger(xp) || (xp as number) < 0)) {
    return "character.masteryXp";
  }
  if (!isRecord(clock)) return "clock";
  if (!isRecord(stats)) return "stats";
  if (!isRecord(adventure)) return "adventure";
  let problem = stateFieldsProblem(clock, "clock", [
    ["lastSettledWallMs", "integer"], ["simulatedMs", "counter"],
  ]) ?? stateFieldsProblem(stats, "stats", [
    ["fights", "counter"], ["victories", "counter"], ["defeats", "counter"],
    ["runsStarted", "counter"], ["runsCompleted", "counter"],
    ["itemsFound", "counter"], ["offlineSettlements", "counter"],
  ]) ?? stateFieldsProblem(adventure, "adventure", [
    ["activity", ["push", "farm", "idle"]], ["zoneId", "string"], ["runCounter", "counter"],
  ]);
  if (problem) return problem;
  if (!isRecord(adventure.zones)) return "adventure.zones";
  for (const zone of Object.values(adventure.zones)) {
    const path = "adventure.zones.<key>";
    if (!isRecord(zone)) return path;
    problem = stateFieldsProblem(zone, path, [
      ["unlocked", "boolean"], ["cleared", "boolean"],
      ["bestStage", "counter"], ["completions", "counter"],
    ]);
    if (problem) return problem;
    // Additive extension. Absence means no recorded defeats on pre-Resolve saves.
    if(zone.resolve!==undefined){
      const r=zone.resolve;
      if(!isRecord(r) || r.version!==1 || zone.cleared || !zone.unlocked ||
          typeof r.stage!=="number" || ![5,10,15,20].includes(r.stage) || r.stage>Number(zone.bestStage) ||
          typeof r.defeats!=="number" || !Number.isInteger(r.defeats) || r.defeats<1 || r.defeats>15 || r.defeats>Number(stats.defeats) ||
          typeof r.practice!=="number" || !Number.isInteger(r.practice) || r.practice<0 || r.practice>RESOLVE_TRAINING) return path+".resolve";
    }
    if (zone.milestone !== undefined && (typeof zone.milestone !== "number" || ![0,5,10,15].includes(zone.milestone))) return `${path}.milestone`;
    if (zone.checkpoint !== null) {
      if (!isRecord(zone.checkpoint)) return `${path}.checkpoint`;
      problem = stateFieldsProblem(zone.checkpoint, `${path}.checkpoint`, [
        ["runIndex", "counter"], ["stageIndex", "counter"], ["hp100", "hp"],
      ]);
      if (problem) return problem;
    }
  }
  const run = adventure.run;
  if (run !== null) {
    if (!isRecord(run)) return "adventure.run";
    problem = stateFieldsProblem(run, "adventure.run", [
      ["zoneId", "string"], ["mode", ["push", "farm", "trail"]],
      ["runIndex", "counter"], ["stageIndex", "counter"],
      ["elapsedMs", "counter"], ["restMs", "counter"],
      ["runElapsedMs", "counter"], ["bestAtStart", "counter"],
      ["hp100", "hp"], ["phase", ["rest", "fight"]],
    ]) ?? totalsProblem(run.totals, "adventure.run.totals");
    if (problem) return problem;
  }
  const result = adventure.lastResult;
  if (result !== null) {
    if (!isRecord(result)) return "adventure.lastResult";
    problem = stateFieldsProblem(result, "adventure.lastResult", [
      ["kind", ["defeat", "timeout", "cleared"]], ["zoneId", "string"],
      ["mode", ["push", "farm", "trail"]], ["stage", "positive"], ["stagesTotal", "positive"],
      ["enemyHp100", "counter"], ["enemyMaxHp100", "counter"], ["enemiesAlive", "counter"],
      ["heroHp100", "counter"], ["runElapsedMs", "counter"],
      ["newBest", "boolean"], ["firstClear", "boolean"], ["unlockedZoneIds", "strings"],
    ]) ?? totalsProblem(result.totals, "adventure.lastResult.totals");
    if (problem) return problem;
  }
  return null;
}

export function parseSave(text: string): ParseResult {
  let rawEnvelope: unknown;
  try {
    rawEnvelope = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not-json" };
  }
  if (!isRecord(rawEnvelope) || rawEnvelope.format !== SAVE_FORMAT) return { ok: false, reason: "wrong-format" };
  if (!Number.isSafeInteger(rawEnvelope.schema)) return { ok: false, reason: "invalid:envelope-schema" };
  if (typeof rawEnvelope.rulesVersion !== "string" || typeof rawEnvelope.contentVersion !== "string") {
    return { ok: false, reason: "invalid:envelope-version" };
  }
  // Preserve finite timestamp semantics (including fractions/negative values).
  // Reject malformed candidates before they can influence recovery ordering.
  if (typeof rawEnvelope.savedAtWallMs !== "number" || !Number.isFinite(rawEnvelope.savedAtWallMs)) {
    return { ok: false, reason: "invalid:saved-at" };
  }
  const envelope = rawEnvelope as unknown as SaveEnvelope;
  if (typeof envelope.payload !== "string") return { ok: false, reason: "missing-payload" };
  if (sha256Hex(envelope.payload) !== envelope.checksum) return { ok: false, reason: "checksum-mismatch" };
  if (envelope.schema > FIRST_DAYS_SAVE_SCHEMA_VERSION) return { ok: false, reason: "newer-schema" };
  let encoded: unknown;
  try {
    encoded = JSON.parse(envelope.payload);
  } catch {
    return { ok: false, reason: "payload-not-json" };
  }
  // Android 0.5.0 wrote schema 6. Retire only its Hunt state; all character,
  // inventory, rewards and other progression domains remain unchanged.
  if (envelope.schema === 6) {
    if (!isRecord(encoded) || encoded.schema !== 6 || !isRecord(encoded.hunts)
      || encoded.hunts.version !== 1 || !Array.isArray(encoded.hunts.queue)) {
      return { ok: false, reason: "newer-schema" };
    }
    const retired = { ...encoded };
    delete retired.hunts;
    retired.schema = retired.longTerm !== undefined ? LONG_TERM_SAVE_SCHEMA_VERSION
      : retired.ashenKing !== undefined ? BOSS_SAVE_SCHEMA_VERSION
      : retired.itemLocks !== undefined ? ITEM_LOCK_SAVE_SCHEMA_VERSION
      : retired.forge !== undefined ? FORGE_SAVE_SCHEMA_VERSION : SAVE_SCHEMA_VERSION;
    const payload = JSON.stringify(retired);
    // Re-enter the ordinary parser so every surviving domain is still validated.
    return parseSave(JSON.stringify({ ...envelope, schema: retired.schema,
      payload, checksum: sha256Hex(payload) }));
  }
  const encodedProblem = encodedProfileProblem(encoded);
  if (encodedProblem) return { ok: false, reason: `invalid:${encodedProblem}` };
  const migrated = migrate(encoded as EncodedProfile, envelope.schema);
  if (!migrated) return { ok: false, reason: "unsupported-schema" };
  if (envelope.schema === FORGE_SAVE_SCHEMA_VERSION && migrated.forge === undefined
    || envelope.schema === SAVE_SCHEMA_VERSION && migrated.forge !== undefined) {
    return { ok: false, reason: "invalid:forge-schema" };
  }
  if (envelope.schema < BOSS_SAVE_SCHEMA_VERSION && ((envelope.schema === ITEM_LOCK_SAVE_SCHEMA_VERSION) !== (migrated.itemLocks !== undefined)
    || envelope.schema === ITEM_LOCK_SAVE_SCHEMA_VERSION && migrated.schema !== ITEM_LOCK_SAVE_SCHEMA_VERSION)) {
    return { ok: false, reason: "invalid:item-locks-schema" };
  }
  if ((envelope.schema >= TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION || migrated.schema >= TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION)
    && envelope.schema !== migrated.schema) {
    return { ok: false, reason: "invalid:talents-and-hunts-schema" };
  }
  if (envelope.schema <= LONG_TERM_SAVE_SCHEMA_VERSION && ((envelope.schema === LONG_TERM_SAVE_SCHEMA_VERSION) !== (migrated.longTerm !== undefined)
    || (envelope.schema === LONG_TERM_SAVE_SCHEMA_VERSION) !== (migrated.schema === LONG_TERM_SAVE_SCHEMA_VERSION))) {
    return { ok: false, reason: "invalid:long-term-schema" };
  }
  if (envelope.schema < LONG_TERM_SAVE_SCHEMA_VERSION && ((envelope.schema === BOSS_SAVE_SCHEMA_VERSION) !== (migrated.ashenKing !== undefined)
    || (envelope.schema === BOSS_SAVE_SCHEMA_VERSION) !== (migrated.schema === BOSS_SAVE_SCHEMA_VERSION))) {
    return { ok: false, reason: "invalid:solo-boss-schema" };
  }
  const stateProblem = profileStateProblem(migrated);
  if (stateProblem) return { ok: false, reason: `invalid:profile-state:${stateProblem}` };
  const profile = decodeProfile(migrated);
  const problem = validateProfile(profile);
  if (problem) return { ok: false, reason: `invalid:${problem}` };
  return { ok: true, profile, envelope };
}

/** Old formats are read without rewriting them. First use of a new domain upgrades the save. */
function migrate(encoded: EncodedProfile, schema: number): EncodedProfile | null {
  if (schema === SAVE_SCHEMA_VERSION || schema === FORGE_SAVE_SCHEMA_VERSION || schema === ITEM_LOCK_SAVE_SCHEMA_VERSION
    || schema === BOSS_SAVE_SCHEMA_VERSION || schema === LONG_TERM_SAVE_SCHEMA_VERSION || schema === TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION
    || schema === RIFT_SAVE_SCHEMA_VERSION || schema === UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION
    || schema === UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION || schema === GEAR_HISTORY_SAVE_SCHEMA_VERSION
    || schema === WORKSHOP_SAVE_SCHEMA_VERSION || schema === PATHS_SAVE_SCHEMA_VERSION || schema === LIBRARY_SAVE_SCHEMA_VERSION || schema === SPECIAL_SAVE_SCHEMA_VERSION || schema === ELDER_SAVE_SCHEMA_VERSION || schema === ELDER_RESEARCH_SAVE_SCHEMA_VERSION || schema === BURIED_SAVE_SCHEMA_VERSION || schema === LEGEND_SAVE_SCHEMA_VERSION
    || schema === BESTIARY_SAVE_SCHEMA_VERSION || schema === ANCIENT_SAVE_SCHEMA_VERSION || schema === CHALLENGE_SAVE_SCHEMA_VERSION
    || schema === RELIC_SAVE_SCHEMA_VERSION || schema === TOWN_SAVE_SCHEMA_VERSION
    || schema === FORGOTTEN_SAVE_SCHEMA_VERSION || schema === ASCENSION_SAVE_SCHEMA_VERSION
    || schema === FIRST_DAYS_SAVE_SCHEMA_VERSION) return encoded;
  return null;
}

function forgeProblem(profile: Profile): string | null {
  const forge: unknown = profile.forge;
  if (forge === undefined) return null;
  if (!isRecord(forge) || forge.version !== 1 || !Number.isSafeInteger(forge.nextTransactionId)
    || (forge.nextTransactionId as number) < 1) return "forge-counter";
  if (forge.devUnlocked !== undefined && typeof forge.devUnlocked !== "boolean") return "forge-dev";
  const positiveId = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0
    && (id as number) < profile.inventory.nextInstanceId;
  if (forge.devItemIds !== undefined && (!Array.isArray(forge.devItemIds)
    || forge.devItemIds.length > 10000 || !forge.devItemIds.every(positiveId)
    || new Set(forge.devItemIds).size !== forge.devItemIds.length)) return "forge-dev";
  const receipt = forge.lastReceipt;
  if (receipt === undefined) return forge.nextTransactionId === 1 ? null : "forge-receipt";
  if (!isRecord(receipt) || !Number.isSafeInteger(receipt.transactionId)
    || (receipt.transactionId as number) < 1
    || receipt.transactionId !== (forge.nextTransactionId as number) - 1
    || !positiveId(receipt.outputInstanceId) || !Array.isArray(receipt.consumedIds)
    || !receipt.consumedIds.every(positiveId)
    || receipt.consumedIds.length !== receipt.count || receipt.consumedIds.length < 1
    || receipt.consumedIds.some((id, i, ids) => id >= (receipt.outputInstanceId as number) || i > 0 && id <= ids[i - 1]!)
    || profile.inventory.instances.some(i => (receipt.consumedIds as number[]).includes(i.id))) return "forge-receipt";
  if (stateFieldsProblem(receipt, "forge-receipt", [
    ["inputKey", "string"], ["rulesVersion", "string"], ["configVersion", "string"],
    ["slot", SLOT_ORDER], ["rarity", "string"], ["count", "positive"], ["gold", "counter"],
    ["seed", "counter"], ["draws", "counter"], ["critical", "boolean"],
    ["outputRarity", "string"], ["outputBaseId", "string"], ["mode", ["configured", "normal", "critical"]],
  ])) return "forge-receipt";
  const inputKey = canonicalJson({ transactionId: receipt.transactionId, configVersion: receipt.configVersion,
    slot: receipt.slot, rarity: receipt.rarity, instanceIds: receipt.consumedIds, mode: receipt.mode });
  return receipt.inputKey === inputKey ? null : "forge-receipt";
}

function talentIdsValid(ids: unknown, classId: string, huntPoint: boolean): boolean {
  const cap = huntPoint ? MAX_TALENT_POINTS : TALENT_POINT_LEVELS.length;
  return Array.isArray(ids) && ids.length <= cap + 40 && ids.filter(id => typeof id === "string" && !id.includes("_stat_")).length <= cap && ids.every((id, index) =>
    typeof id === "string" && id.length <= 80 && /^[a-z0-9_]+$/.test(id) && id.startsWith(`${classId}_`)
    && (index === 0 || ids[index - 1] < id));
}

function huntTalentClassesValid(profile: Profile): boolean {
  const { activeClassId, alternateClassId, huntTalentClasses: classes } = profile.character;
  if (classes === undefined) return true;
  return profile.schema >= TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION
    && Array.isArray(classes) && classes.length >= 1 && classes.length <= 2
    && classes.every((id, index) => (id === activeClassId || id === alternateClassId) && (index === 0 || classes[index - 1]! < id));
}

function talentsValid(profile: Profile, value: unknown): boolean {
  if (value === undefined) return true;
  if (profile.schema < TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION || !isRecord(value)) return false;
  const { activeClassId, alternateClassId } = profile.character;
  return Object.entries(value).every(([id, ids]) =>
    (id === activeClassId || id === alternateClassId) && talentIdsValid(ids, id, profile.character.huntTalentClasses?.includes(id) ?? false));
}

function ownedRiftArt(profile: Profile, classId: string, selection: unknown): boolean {
  return isRecord(selection) && typeof selection.id === "string" && selection.id.startsWith(classId + "_rift_")
    && Number.isSafeInteger(selection.rank) && (selection.rank as number) >= 1
    && (selection.rank as number) <= (profile.rift?.ranks[selection.id] ?? 0);
}

function riftValid(profile: Profile): boolean {
  const rift = profile.rift;
  if (rift === undefined) return profile.schema !== RIFT_SAVE_SCHEMA_VERSION && profile.pending?.riftArts === undefined;
  if (profile.schema < RIFT_SAVE_SCHEMA_VERSION || !isRecord(rift) || !Number.isSafeInteger(rift.shards) || rift.shards < 0
    || !Number.isSafeInteger(rift.latestWindow) || rift.latestWindow < 0 || !isRecord(rift.ranks) || !isRecord(rift.equipped)) return false;
  const classes = [profile.character.activeClassId, profile.character.alternateClassId];
  if (!Object.entries(rift.ranks).every(([id, rank]) => /^[a-z]+_rift_[a-z0-9_]{1,60}$/.test(id)
    && classes.some(cls => id.startsWith(cls + "_rift_")) && Number.isSafeInteger(rank) && rank >= 1 && rank <= 3)) return false;
  return [rift.equipped, profile.pending?.riftArts].every(equipment => equipment === undefined || isRecord(equipment)
    && Object.entries(equipment).every(([cls, selection]) => classes.includes(cls) && (
      (equipment === profile.pending?.riftArts && selection === null) || ownedRiftArt(profile, cls, selection))));
}

function bossRecordProblem(record: unknown, bossId: string, tier: number, attemptIndex: number, profile: Profile): boolean {
  const season = bossId.startsWith("season_");
  if (!isRecord(record) || record.format !== "emberbound-boss-fight-record/1" || record.startHp100 !== null
    || typeof record.rulesVersion !== "string" || typeof record.contentVersion !== "string"
    || typeof record.contentHash !== "string" || !/^[0-9a-f]{64}$/.test(record.contentHash)
    || record.seed !== bossFightSeed(profile.masterSeed, bossId, tier, attemptIndex)
    || !Array.isArray(record.activeRuleIds) || record.activeRuleIds.length !== (season ? 1 : 0)
    || (season && typeof record.activeRuleIds[0] !== "string")
    || !isRecord(record.encounter) || record.encounter.bossId !== bossId || record.encounter.tier !== tier) return true;
  return fightBuildProblem(record, profile, bossId, tier);
}

function fightBuildProblem(record: Record<string, unknown>, profile: Profile, bossId = "", tier = 0): boolean {
  if (!isRecord(record.build) || !isRecord(record.build.equipment)
    || !Array.isArray(record.itemInstances) || record.itemInstances.length > SLOT_ORDER.length) return true;
  const { build } = record;
  if (build.elder!==undefined && (!validOwnedClocks(profile,build.elder) || !(build.elder as unknown[]).length)) return true;
  if (build.shrine !== undefined && !validOwnedShrine(profile,build.shrine)) return true;
  if (stateFieldsProblem(build, "build", [["characterLevel", "positive"], ["classId", "string"], ["masteryXp", "counter"]])) return true;
  if (build.research !== undefined && !validOwnedResearch(profile, build.research, {
    classId: build.classId as string, masteryXp: build.masteryXp as number,
  })) return true;
  if (build.promoted !== undefined && (build.promoted !== true || profile.schema < LONG_TERM_SAVE_SCHEMA_VERSION)) return true;
  const hasHuntPoint = build.huntTalentPoint === true;
  const classId = build.classId as string;
  if (build.riftArt !== undefined && !ownedRiftArt(profile, classId, build.riftArt)) return true;
  if (build.huntTalentPoint !== undefined && (!hasHuntPoint || build.talentIds === undefined
    || !profile.character.huntTalentClasses?.includes(classId))) return true;
  if (build.talentIds !== undefined && (profile.schema < TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION
    || !talentIdsValid(build.talentIds, classId, hasHuntPoint))) return true;
  if (bossId.startsWith("trial_") && (tier !== 1 || bossId !== `trial_${build.classId}` || (build.promoted !== undefined && profile.longTerm?.ladders[bossId]?.highestClearedTier !== 1))) return true;
  if (build.seasonRelicAttackBp !== undefined && (!bossId.startsWith("season_") || tier < 2 || !Number.isSafeInteger(build.seasonRelicAttackBp)
    || (build.seasonRelicAttackBp as number) <= 0 || (build.seasonRelicAttackBp as number) > 10_000)) return true;
  if (build.artifactId === null) {
    if (build.artifactAttackBp !== undefined) return true;
  } else if (build.artifactId !== "ashen_crown" || !Number.isSafeInteger(build.artifactAttackBp)
    || (build.artifactAttackBp as number) <= 0 || (build.artifactAttackBp as number) > 10_000) return true;

  const ids = new Set<number>();
  for (const item of record.itemInstances) {
    if (!isRecord(item) || stateFieldsProblem(item, "item", [
      ["id", "positive"], ["baseId", "string"], ["acquiredSeq", "positive"], ["isNew", "boolean"],
    ]) || ids.has(item.id as number)) return true;
    if (item.tempering !== undefined && (profile.schema < WORKSHOP_SAVE_SCHEMA_VERSION || !validTempering(item.tempering))) return true;
    if (item.awakened !== undefined || item.ancientOrder !== undefined || (item.baseId as string).startsWith("ancient_")) {
      const owner = findInstance(profile, item.id as number);
      if (!owner || owner.baseId !== item.baseId || owner.ancientOrder !== item.ancientOrder ||
        (item.awakened !== undefined && (item.awakened !== true || !owner.awakened))) return true;
    }
    ids.add(item.id as number);
  }
  for (const [slot, id] of Object.entries(record.build.equipment)) {
    if (!(SLOT_ORDER as readonly string[]).includes(slot) || !ids.delete(id as number)) return true;
  }
  return ids.size !== 0 || !validWornRelics(profile, build as unknown as BuildSnapshot, record.itemInstances as ItemInstance[]);
}

function ladderProblem(profile: Profile, value: unknown, bossId: string): string | null {
  if (!isRecord(value) || value.version !== 1 || stateFieldsProblem(value, "solo-boss", [
    ["highestClearedTier", "counter"], ["attemptCount", "positive"],
  ])) return "solo-boss-progress";
  const cleared = value.highestClearedTier as number;
  const attempts = value.attemptCount as number;
  const { active, lastResult } = value;
  const hunt = bossId.startsWith("hunt_");
  const farm = isRecord(active) && active.targetFarm !== undefined;
  if (farm && (typeof active.targetFarm !== "string" || !active.targetFarm.startsWith(bossId + "_")
    || !Number.isSafeInteger(active.startedAtMs) || Number(active.startedAtMs) < 0
    || !Number.isSafeInteger(active.closesAtMs) || Number(active.closesAtMs) <= Number(active.startedAtMs)
    || (hunt ? (value.huntCompletedDay ?? value.huntCompletedWeek) === undefined : cleared < 1))) return "target-farm";
  if (value.riftBests !== undefined && (!bossId.startsWith("hunt_rift_") || !profile.rift || !isRecord(value.riftBests)
    || !Object.entries(value.riftBests).every(([cls, best]) => [profile.character.activeClassId, profile.character.alternateClassId].includes(cls)
      && isRecord(best) && !stateFieldsProblem(best, "rift-best", [["level", "positive"], ["durationMs", "positive"]])
      && (best.level as number) <= profile.character.level))) return "rift-bests";
  const { huntWeek, huntCompletedWeek, huntDay, huntCompletedDay } = value;
  const period = huntDay ?? huntWeek;
  const paid = huntDay === undefined ? huntCompletedWeek : huntCompletedDay;
  const hasReward = huntCompletedWeek !== undefined || huntCompletedDay !== undefined;
  if (hunt) {
    if (profile.schema < TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION || cleared !== 0 || period === undefined) return "hunt-progress";
    for (const [entered, claimed] of [[huntWeek, huntCompletedWeek], [huntDay, huntCompletedDay]]) {
      if (entered !== undefined && (typeof entered !== "number" || !Number.isSafeInteger(entered) || entered < 0)) return "hunt-progress";
      if (claimed !== undefined && (typeof claimed !== "number" || !Number.isSafeInteger(claimed) || claimed < 0 || typeof entered !== "number" || claimed > entered)) return "hunt-progress";
    }
    if (active !== null && !farm && paid === period) return "hunt-progress";
    if (bossId.startsWith("hunt_rift_") && (!profile.rift || (typeof huntDay === "number" ? huntDay : Number(huntWeek) * 2) > profile.rift.latestWindow)) return "rift-progress";
  } else if (period !== undefined || hasReward) return "hunt-progress";
  if (cleared > attempts - (active === null ? 0 : 1) || (bossId.startsWith("trial_") && cleared > 1)) return "solo-boss-progress";
  if (active !== null && (!isRecord(active) || stateFieldsProblem(active, "active", [["elapsedMs", "counter"], ["autoPush", "boolean"]])
    || profile.adventure?.activity !== "idle" || profile.adventure.run !== null
    || (bossId !== ASHEN_KING_ID && active.autoPush !== false)
    || bossRecordProblem(active.record, bossId, farm ? Math.max(1, cleared) : cleared + 1, attempts, profile))) return "solo-boss-attempt";

  if (lastResult === null) return active !== null && attempts === 1 ? null : "solo-boss-result";
  if (!isRecord(lastResult) || stateFieldsProblem(lastResult, "result", [
    ["tier", "positive"], ["outcome", ["victory", "defeat", "timeout", "interrupted"]],
    ["enemyHp100", "counter"], ["enemyMaxHp100", "counter"],
  ]) || active !== null && attempts < 2) return "solo-boss-result";
  const hp = lastResult.enemyHp100 as number;
  const max = lastResult.enemyMaxHp100 as number;
  const rewardId = lastResult.huntRewardId;
  if (hunt && lastResult.outcome === "victory") {
    if (typeof rewardId !== "number" || !Number.isSafeInteger(rewardId) || rewardId < 1 || rewardId >= profile.inventory.nextInstanceId) {
      return "hunt-reward";
    }
  } else if (rewardId !== undefined) return "hunt-reward";
  if (lastResult.outcome === "victory") {
    return (hunt ? lastResult.tier === 1 && hasReward && (active !== null || paid === period)
      : lastResult.tier === cleared) && hp === 0 && max > 0 ? null : "solo-boss-result";
  }
  if (hunt && paid === period) return "hunt-progress";
  if (lastResult.tier !== cleared + 1) return "solo-boss-result";
  if (lastResult.outcome === "interrupted") return hp === 0 && max === 0 ? null : "solo-boss-result";
  return hp > 0 && hp <= max ? null : "solo-boss-result";
}

function bossProgressProblem(profile: Profile): string | null {
  const longTerm: unknown = profile.longTerm;
  if (profile.ashenKing === undefined ? profile.schema === BOSS_SAVE_SCHEMA_VERSION : profile.schema < BOSS_SAVE_SCHEMA_VERSION) {
    return "solo-boss-schema";
  }
  const permanentProblem = profile.ashenKing === undefined ? null : ladderProblem(profile, profile.ashenKing, ASHEN_KING_ID);
  if (permanentProblem) return permanentProblem;
  if (longTerm === undefined) return profile.schema === LONG_TERM_SAVE_SCHEMA_VERSION ? "long-term-schema" : null;
  if (profile.schema < LONG_TERM_SAVE_SCHEMA_VERSION || !isRecord(longTerm) || longTerm.version !== 1 || !isRecord(longTerm.ladders)) {
    return "long-term-schema";
  }
  const ladders = Object.entries(longTerm.ladders);
  if (!ladders.length) return "long-term-progress";
  let active = profile.ashenKing?.active ? 1 : 0;
  for (const [id, value] of ladders) {
    if (!/^(?:trial|season|hunt)_[a-z0-9_]+$/.test(id) || ladderProblem(profile, value, id)) return "long-term-progress";
    if (isRecord(value) && value.active !== null) active += 1;
  }
  return active <= 1 ? null : "multiple-active-challenges";
}

function uniqueEncounterProblem(profile: Profile): string | null {
  const state: unknown = profile.uniqueEncounters;
  if (state === undefined) return profile.schema === UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION ||
    profile.schema === UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION ? "unique-encounter-schema" : null;
  if (profile.schema < UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION || profile.schema > FIRST_DAYS_SAVE_SCHEMA_VERSION || !isRecord(state)
    || stateFieldsProblem(state, "unique", [["rollIndex", "counter"], ["eligibleMs", "counter"]])) return "unique-encounter-state";
  const { active, preparation, lastResult } = state;
  const run = profile.adventure.run;
  if (preparation !== undefined && (profile.schema < UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION || active !== null ||
    !isRecord(preparation) || stateFieldsProblem(preparation, "unique", [
      ["zoneId", "string"], ["uniqueId", "string"], ["contentVersion", "string"], ["remainingMs", "positive"], ["announced", "boolean"],
    ]) || preparation.zoneId !== run?.zoneId)) return "unique-encounter-preparation";
  const occurrence = preparation ?? active;
  if (occurrence !== null) {
    if (!isRecord(occurrence) || stateFieldsProblem(occurrence, "unique", [
      ["occurrenceId", "positive"], ["reservedInstanceId", "positive"], ["rewardBaseId", "string"],
    ]) || (occurrence.occurrenceId as number) > (state.rollIndex as number) || !run || run.phase !== "rest"
      || profile.adventure.activity === "idle" || run.zoneId !== profile.adventure.zoneId
      || (occurrence.reservedInstanceId as number) >= profile.inventory.nextInstanceId
      || findInstance(profile, occurrence.reservedInstanceId as number)) return "unique-encounter-attempt";
    const lock = occurrence.classReward;
    if (lock !== undefined && (!isRecord(lock) || lock.algorithm !== 1 || typeof lock.classId !== "string"
      || ![profile.character.activeClassId, profile.character.alternateClassId].includes(lock.classId)
      || typeof lock.contentVersion !== "string")) return "unique-encounter-class";
  }
  if (active !== null) {
    if (!isRecord(active) || !run || stateFieldsProblem(active, "unique", [["elapsedMs", "counter"]])) return "unique-encounter-attempt";
    const record = active.record;
    if (!isRecord(record) || stateFieldsProblem(record, "unique", [
      ["format", ["emberbound-fight-record/1", "emberbound-fight-record/2", "emberbound-fight-record/3"]],
      ["rulesVersion", "string"], ["contentVersion", "string"], ["activeRuleIds", "strings"],
    ]) || record.startHp100 !== null || typeof record.contentHash !== "string" || !/^[0-9a-f]{64}$/.test(record.contentHash)
      || record.seed !== uniqueEncounterSeed(profile.masterSeed, active.occurrenceId as number, "combat")
      || !isRecord(record.encounter) || record.encounter.zoneId !== run.zoneId
      || stateFieldsProblem(record.encounter, "unique", [["stageIndex", "counter"], ["uniqueId", "string"]])
      || fightBuildProblem(record, profile)) return "unique-encounter-record";
  }
  if (lastResult === null) return null;
  if (!isRecord(lastResult) || stateFieldsProblem(lastResult, "unique", [
    ["occurrenceId", "positive"], ["zoneId", "string"], ["uniqueId", "string"], ["outcome", ["victory", "defeat", "timeout", "left"]],
  ]) || (lastResult.occurrenceId as number) > (state.rollIndex as number)
    || (isRecord(occurrence) && (lastResult.occurrenceId as number) >= (occurrence.occurrenceId as number))) return "unique-encounter-result";
  const { reward } = lastResult;
  if (lastResult.outcome !== "victory") return reward === undefined ? null : "unique-encounter-reward";
  if (!isRecord(reward) || stateFieldsProblem(reward, "reward", [["baseId", "string"], ["instanceId", "positive"]])
    || (reward.instanceId as number) >= profile.inventory.nextInstanceId) return "unique-encounter-reward";
  // An owner may deliberately unlock and consume this copy after receiving it.
  const item = findInstance(profile, reward.instanceId as number);
  return item && item.baseId !== reward.baseId ? "unique-encounter-reward" : null;
}

export function validateProfile(profile: Profile): string | null {
  if (legendProblem(profile)) return "legends";
  if (bestiaryProblem(profile)) return "bestiary";
  if (ancientProblem(profile)) return "ancient";
  if (townProblem(profile)) return "town";
  if (relicProblem(profile)) return "relics";
  if (elderProblem(profile)) return "elder";
  if (specialProblem(profile)) return "special";
  if (libraryProblem(profile)) return "library";
  if (pathsStateProblem(profile, fightBuildProblem)) return "paths";
  const history = profile.gearHistory;
  if ((profile.schema >= GEAR_HISTORY_SAVE_SCHEMA_VERSION) !== (history !== undefined)) return "gear-history-schema";
  if (history !== undefined) {
    if (!Array.isArray(history) || history.length > 16384 || history.some((id, i) =>
      typeof id !== "string" || !/^[a-z0-9_]{1,128}$/.test(id) || (i > 0 && history[i - 1]! >= id))) return "gear-history";
    const found = new Set(history);
    if (profile.inventory.instances.some(copy => !found.has(copy.baseId))) return "gear-history-inventory";
  }
  if (profile.fieldMissions !== undefined && !validFieldState(profile.fieldMissions)) return "field-missions";
  if (!Number.isSafeInteger(profile.masterSeed)) return "seed";
  if (!isRecord(profile.character) || typeof profile.character.activeClassId !== "string") return "character";
  if (firstDaysProblem(profile)) return "first-days";
  if (!Number.isSafeInteger(profile.gold) || profile.gold < 0) return "gold";
  if (profile.lootRules !== undefined && (!isRecord(profile.lootRules) || Object.entries(profile.lootRules).some(([rarity, rule]) =>
    !["common", "uncommon", "rare", "epic", "legendary", "mythic"].includes(rarity) || !isRecord(rule) ||
    (rule.action !== "salvage" && rule.action !== "merge") || (rarity === "mythic" && rule.action === "merge") ||
    !Number.isSafeInteger(rule.firstId) || rule.firstId < 1 || rule.firstId > profile.inventory.nextInstanceId))) return "loot-rules";
  if (profile.forgeScrap !== undefined && (!Number.isSafeInteger(profile.forgeScrap) || profile.forgeScrap < 0)) return "forge-scrap";
  if (profile.discoveries !== undefined && (!isRecord(profile.discoveries) || Object.entries(profile.discoveries).some(([id, v]) => !/^[a-z0-9_]+$/.test(id) || !isRecord(v) || !Number.isSafeInteger(v.misses) || v.misses < 0 || !Number.isSafeInteger(v.copies) || v.copies < 0))) return "discoveries";
  if (profile.targets !== undefined && (!isRecord(profile.targets) || Object.entries(profile.targets).some(([key,id]) => !/^[a-z0-9_]+\/[a-z]+$/.test(key) || typeof id !== "string" || !id.startsWith(key.split("/")[0] + "_")))) return "targets";
  if (profile.savedLoadouts !== undefined) {
    if (!isRecord(profile.savedLoadouts)) return "saved-loadouts";
    const owned = new Set(profile.inventory.instances.map(i => i.id));
    const keys = [profile.character.activeClassId, profile.character.alternateClassId].flatMap(cls => LOADOUT_SLOTS.map(slot => loadoutKey(cls, slot)));
    for (const [key, outfit] of Object.entries(profile.savedLoadouts)) {
      if (!keys.includes(key) || !isRecord(outfit)) return "saved-loadouts";
      if (Object.entries(outfit).some(([slot,id]) => !SLOT_ORDER.some(s => s === slot) || !owned.has(id))) return "saved-loadouts";
    }
  }
  if (profile.loadoutBuilds !== undefined) {
    if (!isRecord(profile.loadoutBuilds)) return "loadout-builds";
    for (const [key, settings] of Object.entries(profile.loadoutBuilds)) {
      const cls = key.split("/")[0]!;
      if (!Object.hasOwn(profile.savedLoadouts ?? {}, key) || !isRecord(settings) || !validLoadoutName(settings.name)
        || !validSavedRelics(profile,profile.savedLoadouts![key]!,settings)
        || (settings.elder!==undefined && (!validElderIds(settings.elder) || settings.elder.some(id=>!profile.elder?.owned[id])))
        || !talentIdsValid(settings.talentIds, cls, profile.character.huntTalentClasses?.includes(cls) ?? false)
        || (settings.talentIds.length > 0 && profile.schema < TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION)
        || (settings.riftArt !== null && !ownedRiftArt(profile, cls, settings.riftArt))) return "loadout-builds";
    }
  }
  if (!riftValid(profile)) return "rift";
  if (!Number.isSafeInteger(profile.inventory.nextInstanceId) || profile.inventory.nextInstanceId < 1) return "inventory";
  if (!huntTalentClassesValid(profile) || !talentsValid(profile, profile.character.talents)
    || !talentsValid(profile, profile.pending?.talents)) return "talents";
  const queued = profile.pending?.tempering;
  if (profile.outfits !== undefined) {
    if (profile.schema < WORKSHOP_SAVE_SCHEMA_VERSION || !isRecord(profile.outfits)) return "outfits";
    for (const [cls, outfit] of Object.entries(profile.outfits)) {
      if (![profile.character.activeClassId,profile.character.alternateClassId].includes(cls) || !isRecord(outfit)
        || Object.entries(outfit).some(([slot,id]) => !SLOT_ORDER.some(s=>s===slot) || !history?.includes(id))) return "outfit";
    }
  }
  if (queued !== undefined && (profile.schema < WORKSHOP_SAVE_SCHEMA_VERSION || !isRecord(queued) ||
    Object.entries(queued).some(([id,value]) => !/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id)) ||
      !findInstance(profile,Number(id)) || (value !== null && !validTempering(value))))) return "queued-tempering";
  let last = 0;
  for (const i of profile.inventory.instances) {
    if (i.tempering !== undefined && (profile.schema < WORKSHOP_SAVE_SCHEMA_VERSION || !validTempering(i.tempering))) return "tempering";
    if (!Number.isSafeInteger(i.id) || i.id <= last) return "instance-order";
    if (i.id >= profile.inventory.nextInstanceId) return "instance-counter";
    if (i.boundClassId !== undefined && (typeof i.boundClassId !== "string" || !/^[a-z0-9_]+$/.test(i.boundClassId))) return "instance-class-binding";
    last = i.id;
  }
  if (profile.itemLocks !== undefined) {
    const locks: unknown = profile.itemLocks;
    if (profile.schema < ITEM_LOCK_SAVE_SCHEMA_VERSION || profile.schema > FIRST_DAYS_SAVE_SCHEMA_VERSION) return "item-locks-schema";
    if (!isRecord(locks) || locks.version !== 1 || !Array.isArray(locks.lockedInstanceIds)) return "item-locks";
    let previous = 0;
    const owned = new Set(profile.inventory.instances.map(i => i.id));
    for (const id of locks.lockedInstanceIds) {
      if (!Number.isSafeInteger(id) || id <= previous || !owned.has(id)) return "item-locks-ids";
      previous = id;
    }
  } else if (profile.schema === ITEM_LOCK_SAVE_SCHEMA_VERSION) return "item-locks-schema";
  const boss = bossProgressProblem(profile);
  if (boss) return boss;
  const unique = uniqueEncounterProblem(profile);
  if (unique) return unique;
  const forge = forgeProblem(profile);
  if (forge) return forge;
  const run = profile.adventure?.run;
  if (run) {
    if (run.surgeAtMs !== undefined && (run.phase !== "fight" || !Number.isSafeInteger(run.surgeAtMs)
      || run.surgeAtMs < MANA_SURGE.chargeMs || !Number.isSafeInteger(run.elapsedMs) || run.surgeAtMs > run.elapsedMs)) return "run-mana-surge";
    if (!Number.isSafeInteger(run.stageIndex) || run.stageIndex < 0) return "run-stage";
    if (run.hp100 !== null && (!Number.isSafeInteger(run.hp100) || run.hp100 <= 0)) return "run-hp";
  }
  return null;
}
