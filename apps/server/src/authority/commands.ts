import { FORGE_V1 } from "@emberbound/game-content";
import { applyCommand, canonicalJson, cloneProfile, deriveSeed, FIRST_FIELD_EVENT, FORGE_RULES_VERSION, MAX_TALENT_POINTS, settleOffline, sha256Hex, upgradeClassGearIfSafe, validLoadoutName, validLoadoutSlot, type Command, type CommandResult, type ContentIndex, type Profile } from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { isFirstDaysOrder } from "@emberbound/game-core";
import { validTempering, validSubmission, isTownOrder, isRelicOrder, isAncientOrder, isLegendChoice, isElderCommand, isResearchCommand, isPathCommand, isLabCommand } from "@emberbound/game-core";

export type PlayerCommand = Exclude<Command, { type: `dev${string}` | "advance" }>;

type Data = Record<string, unknown>;
const record = (value: unknown): value is Data => Boolean(value && typeof value === "object" && !Array.isArray(value));
const id = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9_-]{1,80}$/i.test(value);
const count = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const positive = (value: unknown): value is number => count(value) && value > 0;
const slot = (value: unknown) => (SLOT_ORDER as readonly unknown[]).includes(value);
const ids = (value: unknown) => Array.isArray(value) && value.length <= 500 && value.every(positive);

export function isPlayerCommand(value: unknown, cloud = false): value is PlayerCommand {
  if (!record(value)) return false;
  const input = value.input;
  switch (value.type) {
    case "lab": return isLabCommand(value);
    case "submitCrucible": return Object.keys(value).length===2 && validSubmission(input);
    case "openDailyChest": return Object.keys(value).length===2 && count(value.day);
    case "town": return Object.keys(value).length===2 && isTownOrder(input);
    case "firstDays": return Object.keys(value).length===2 && isFirstDaysOrder(input);
    case "relic": return Object.keys(value).length===2 && isRelicOrder(input);
    case "ancient": return Object.keys(value).length===2 && isAncientOrder(input);
    case "legend": return Object.keys(value).length===2 && isLegendChoice(input);
    case "elder": return Object.keys(value).length===2 && isElderCommand(input);
    case "research": return Object.keys(value).length===2 && isResearchCommand(input);
    case "paths": return (value.specials===1?Object.keys(value).length===3:Object.keys(value).length===2) && isPathCommand(input);
    case "appearance": return record(input) && id(input.classId) && slot(input.slot) && Object.keys(input).length===4 &&
      (input.from===null || id(input.from)) && (input.to===null || id(input.to));
    case "temper": return record(input) && positive(input.id) && id(input.baseId) && Object.keys(input).length===4 &&
      (input.from===null || validTempering(input.from)) && (input.to===null || validTempering(input.to));
    case "craftBramble": return record(input) && input.version === 1 && positive(input.materialId) &&
      positive(input.keepId) && id(input.output) && Object.keys(input).length === 4;
    case "setLootRule": return id(value.rarity) && typeof value.action === "string" && ["keep", "merge", "salvage"].includes(value.action);
    case "applyLootCleanup": return id(value.key);
    case "claimFieldMission": return (value.specials===undefined || value.specials===1) && id(value.id) && (value.tier === undefined || (positive(value.tier) && value.tier <= 3));
    case "claimFieldRewards": return count(value.event) && count(value.earned);
    case "supplyFieldCamp": return id(value.id) && count(value.progress);
    case "claimFieldChest": return count(value.week) && count(value.index);
    case "wearStyle": return id(value.id) && typeof value.equip==="boolean";
    case "buyFieldOffer": return count(value.event) && count(value.purchases) && id(value.offer)
      && (value.quantity === undefined || value.quantity===1) && (value.price === undefined || positive(value.price));
    case "channelMana": return positive(value.runIndex) && count(value.stageIndex);
    case "leaveUniqueEncounter": return positive(value.occurrenceId);
    case "startPush":
    case "startFarm": return id(value.zoneId);
    case "startBoss": return positive(value.tier) && typeof value.autoPush === "boolean" && (value.bossId === undefined || id(value.bossId))
      && (value.targetFarm === undefined || id(value.targetFarm));
    case "exchangeScrap": return positive(value.amount);
    case "loadout": return (value.action === "save" || value.action === "equip" || value.action === "forget")
      && (value.slot === undefined || validLoadoutSlot(value.slot)) && (value.name === undefined || validLoadoutName(value.name));
    case "selectTarget": return id(value.source) && id(value.itemId);
    case "equip": return slot(value.slot) && positive(value.instanceId);
    case "setActiveClass": return id(value.classId);
    case "attuneRiftArt": return id(value.artId) && positive(value.rank) && value.rank <= 3;
    case "setTalents": return (value.resetPath===undefined || value.resetPath===true) && id(value.classId) && Array.isArray(value.talentIds) && value.talentIds.length <= MAX_TALENT_POINTS + 100 && value.talentIds.every(id);
    case "cancelPending": return true;
    case "markReviewed": return cloud ? Array.isArray(value.instanceIds) && value.instanceIds.every(positive) : ids(value.instanceIds);
    case "setItemLock": return positive(value.instanceId) && typeof value.locked === "boolean";
    case "forge": return record(input) && positive(input.transactionId) && typeof input.configVersion === "string"
      && slot(input.slot) && id(input.rarity) && ids(input.instanceIds) && (input.mode === undefined || input.mode === "configured")
      && (input.consumeLastEffects === undefined || typeof input.consumeLastEffects === "boolean");
    case "salvage": return record(input) && positive(input.instanceId) && typeof input.rulesVersion === "string" && count(input.expectedGold);
    case "bulkSalvage": return record(input) && count(input.expectedGold) && typeof input.rulesVersion === "string"
      && Array.isArray(input.copies) && (cloud || input.copies.length <= 500) && input.copies.every(copy => record(copy)
        && positive(copy.instanceId) && id(copy.baseId) && typeof copy.rulesVersion === "string" && count(copy.gold));
    default: return false;
  }
}

export interface CommandEnvelope {
  format: "wyrdholt-command/1";
  requestId: string;
  revision: number;
  command: PlayerCommand | null;
}

export function parseCommandEnvelope(value: unknown): CommandEnvelope | null {
  if (!record(value) || value.format !== "wyrdholt-command/1" || !id(value.requestId) || !count(value.revision)
    || (value.command !== null && !isPlayerCommand(value.command))) return null;
  try {
    const serialized = canonicalJson({ format: value.format, requestId: value.requestId, revision: value.revision, command: value.command });
    return serialized.length <= 65_536 ? JSON.parse(serialized) as CommandEnvelope : null;
  } catch {
    return null;
  }
}

export interface CommandJournalEntry {
  request: CommandEnvelope;
  atMs: number;
  contentHash: string;
  beforeHash: string;
  afterHash: string;
  /** Server entropy for new Forge actions. Older journal entries derive the seed in game-core. */
  forgeSeed?: number;
  /** Unmarked historical entries used one payout per event order. */
  fieldMissionRules?: 2;
  result: Extract<CommandResult, { ok: true }>;
}

export function executeAuthorityCommand(content: ContentIndex, before: Profile, request: CommandEnvelope, atMs: number, forgeSeed?: number, fieldMissionRules: 1 | 2 = 2) {
  if (!Number.isSafeInteger(atMs) || atMs < before.clock.lastSettledWallMs) throw new Error("Authority time moved backwards");
  const profile = cloneProfile(before);
  if (atMs > profile.clock.lastSettledWallMs) settleOffline(profile, content, atMs);
  else upgradeClassGearIfSafe(profile, content);
  let draw = forgeSeed;
  if (request.command?.type === "forge" && draw === undefined) {
    // Historical authority journals predate recorded server entropy.
    const input = request.command.input;
    const ids = [...input.instanceIds].sort((a, b) => a - b);
    draw = deriveSeed(profile.masterSeed, `${FORGE_RULES_VERSION}|${FORGE_V1.version}|${input.transactionId}|${input.slot}|${input.rarity}|${ids.join(",")}`);
  }
  const result: CommandResult = request.command === null ? { ok: true, queued: false }
    : applyCommand(profile, content, request.command, { contentTimeMs: atMs, forgeConfig: FORGE_V1, authorityForgeSeed: draw, fieldMissionRules });
  if (!result.ok) return result;
  const entry: CommandJournalEntry = {
    request, atMs, contentHash: content.longTermHash,
    beforeHash: sha256Hex(canonicalJson(before)), afterHash: sha256Hex(canonicalJson(profile)), result,
    ...(forgeSeed === undefined ? {} : { forgeSeed }),
    ...(atMs >= FIRST_FIELD_EVENT && content.snapshot.previousChallengeCatalog && fieldMissionRules === 2 ? { fieldMissionRules: 2 } : {}),
  };
  return { ok: true as const, profile, entry };
}

/** Recompute the result and state from a trusted prior profile and the journal. */
export function verifyAuthorityReplay(content: ContentIndex, before: Profile, entry: CommandJournalEntry): Profile | null {
  const request = parseCommandEnvelope(entry.request);
  // Authority entries pin the server catalog by its full hash, including scheduled rotations.
  // The command can upgrade its input, but must never downgrade a settled profile.
  if (entry.contentHash !== content.longTermHash) {
    for (const version of content.encounterVersions) {
      const candidate = content.forFightVersion(version);
      if (candidate.longTermHash === entry.contentHash) { content = candidate; break; }
      if (version === before.contentVersion) return null;
    }
  }
  if (!request || entry.contentHash !== content.longTermHash || !Number.isSafeInteger(entry.atMs)
    || entry.atMs < before.clock.lastSettledWallMs || entry.beforeHash !== sha256Hex(canonicalJson(before))) return null;
  const { forgeSeed } = entry;
  if (forgeSeed !== undefined && (request.command?.type !== "forge" || !Number.isInteger(forgeSeed)
    || forgeSeed < 0 || forgeSeed > 0xffffffff)) return null;
  if (entry.fieldMissionRules !== undefined && entry.fieldMissionRules !== 2) return null;
  const replayed = executeAuthorityCommand(content, before, request, entry.atMs, forgeSeed, entry.fieldMissionRules ?? 1);
  return replayed.ok && canonicalJson(replayed.entry) === canonicalJson(entry) ? replayed.profile : null;
}
