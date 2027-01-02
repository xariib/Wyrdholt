import type { BossFightRecord, CombatEvent, CombatRecord, FightRecord, ItemInstance } from "@emberbound/shared-types";
import { validShrine } from "../paths/shrine";
import { validResearchRanks } from "../library/bonuses";
import { temperingOptions } from "../items/tempering";
import { validSocketBuild } from "../items/runestones";
import type { ContentIndex } from "../content";
import { resolveHeroStats, type HeroStats } from "../character/stats";
import { talentsForBuild } from "../character/talents";
import { validClocks } from "../elder/arms";
import { ArraySink, NULL_SINK, simulateFight, type FightSummary } from "../combat/engine";
import { buildBossEncounter, buildEncounter, type BossEncounterSetup, type EncounterSetup } from "../encounter/budget";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { combineRuleEffects } from "../rules/modifiers";
import { ASHEN_KING_ID } from "../boss/progress";
import { adventureRulesVersion, bossRulesVersion, buildRulesVersion } from "../rules/version";
import { MANA_SURGE } from "../combat/manaSurge";

export class ReplayMismatchError extends Error {}

export interface ExecutedFight<Setup = EncounterSetup> {
  hero: HeroStats;
  setup: Setup;
  summary: FightSummary;
  events: CombatEvent[] | null;
}

interface ExecuteOptions {
  recordEvents: boolean;
  hero?: HeroStats;
}

/**
 * Execute a fight from its record. This is the ONLY path that turns a
 * CombatRecord into a result — the live game, offline catch-up, the Node
 * replay tool and the in-app self-test all use it.
 */
export function executeRecord(content: ContentIndex, record: FightRecord, options: ExecuteOptions): ExecutedFight;
export function executeRecord(content: ContentIndex, record: BossFightRecord, options: ExecuteOptions): ExecutedFight<BossEncounterSetup>;
export function executeRecord(content: ContentIndex, record: CombatRecord, options: ExecuteOptions): ExecutedFight<EncounterSetup | BossEncounterSetup>;
export function executeRecord(
  content: ContentIndex,
  record: CombatRecord,
  options: ExecuteOptions,
): ExecutedFight<EncounterSetup | BossEncounterSetup> {
  content = content.forFightVersion(record.contentVersion);
  const instances = new Map<number, ItemInstance>();
  for (const i of record.itemInstances) instances.set(i.id, i);
  const hero = options.hero ?? resolveHeroStats(content, record.build, instances);
  const effects = combineRuleEffects(content, record.activeRuleIds);
  const setup = record.format === "emberbound-boss-fight-record/1"
    ? buildBossEncounter(content, record.encounter, effects, record.build.characterLevel)
    : buildEncounter(content, record.encounter.zoneId, record.encounter.stageIndex, effects, record.build.characterLevel, record.encounter.uniqueId, record.seed, record.build.classId, record.encounter.watchfire, record.encounter.resolveRank, record.encounter.resolveTraining);
  const sink = options.recordEvents ? new ArraySink() : NULL_SINK;
  const summary = simulateFight(
    {
      seed: record.seed,
      elder: record.build.elder,
      hero,
      startHp100: record.startHp100,
      enemies: setup.enemies,
      effects,
      surgeAtMs: record.format === "emberbound-boss-fight-record/1" || record.encounter.uniqueId ? undefined : record.surgeAtMs,
      escapeAtMs: record.format !== "emberbound-boss-fight-record/1" && record.encounter.uniqueId
        ? content.snapshot.config.uniqueEncounters!.durationMs : undefined,
      config: content.snapshot.config,
    },
    sink,
  );
  return { hero, setup, summary, events: sink instanceof ArraySink ? sink.events : null };
}

/** Hash of the complete authoritative fight: inputs, full event stream and final state. */
export function fightHash(record: CombatRecord, events: readonly CombatEvent[], summary: FightSummary): string {
  return sha256Hex(canonicalJson({ record, events, final: summary }));
}

export interface ReplayResult<RecordType extends CombatRecord = FightRecord> {
  record: RecordType;
  summary: FightSummary;
  events: CombatEvent[];
  hash: string;
}

export function checkRecordCompatibility(content: ContentIndex, record: CombatRecord): void {
  content = content.forFightVersion(record.contentVersion);
  const format = record.format;
  if (format !== "emberbound-fight-record/1" && format !== "emberbound-fight-record/2" && format !== "emberbound-fight-record/3" && format !== "emberbound-boss-fight-record/1") {
    throw new ReplayMismatchError(`Unsupported record format ${String(format)}`);
  }
  const attackBp = record.build?.artifactAttackBp;
  if (format === "emberbound-fight-record/1" && attackBp !== undefined
    || format === "emberbound-fight-record/2" && attackBp === undefined
    || attackBp !== undefined && (!Number.isSafeInteger(attackBp) || attackBp <= 0 || attackBp > 10_000)) {
    throw new ReplayMismatchError("Invalid Artifact bonus for this fight record");
  }
  const boss = record.format === "emberbound-boss-fight-record/1";
  const bossId = boss ? record.encounter.bossId : undefined;
  if(!boss && record.encounter.resolveTraining!==undefined && (record.encounter.resolveTraining!==true ||
    !record.encounter.watchfire || record.encounter.resolveRank!==5)) throw new ReplayMismatchError("Invalid Resolve training");
  if(!boss && record.encounter.resolveRank!==undefined){
    const ref=record.encounter, zone=content.zone(ref.zoneId);
    const rank=record.encounter.resolveRank;
    if(!Number.isInteger(rank) || rank<1 || rank>5 || !zone.resolve || ref.uniqueId!==undefined ||
      !["elite","boss"].includes(zone.stages[ref.stageIndex]?.role??"")) throw new ReplayMismatchError("Invalid Resolve rank");
  }
  if (!boss && record.encounter.watchfire !== undefined && (record.encounter.watchfire !== true ||
      record.encounter.uniqueId !== undefined || !content.zone(record.encounter.zoneId).watchfires?.some(w=>w.stage===record.encounter.stageIndex+1))) {
    throw new ReplayMismatchError("Invalid watchfire");
  }
  if (!boss && record.encounter.uniqueId !== undefined) {
    const zone = content.zones.get(record.encounter.zoneId);
    if (zone?.uniqueEncounter?.id !== record.encounter.uniqueId || zone?.stages[record.encounter.stageIndex]?.role !== "boss")
      throw new ReplayMismatchError("Unknown unique encounter for this zone or stage");
  }
  const season = bossId ? content.seasons.get(bossId) : undefined;
  const promoted = record.build.promoted;
  if ((promoted !== undefined && (promoted !== true || !content.promotions.has(record.build.classId)))
    || (!boss && (format === "emberbound-fight-record/3") !== (promoted === true))) {
    throw new ReplayMismatchError("Invalid promotion for this fight record");
  }
  const { talentIds, huntTalentPoint, classId } = record.build;
  if (record.build.elder!==undefined && (!validClocks(record.build.elder) || !record.build.elder.length)) throw new ReplayMismatchError("Invalid Elder Arms");
  if (record.build.research !== undefined && (!validResearchRanks(record.build.research, record.build) || !Object.keys(record.build.research).length)) {
    throw new ReplayMismatchError("Invalid Library research ranks");
  }
  if (record.build.shrine !== undefined && (!validShrine(record.build.shrine) || !Object.keys(record.build.shrine).length)) {
    throw new ReplayMismatchError("Invalid Waystone Shrine ranks");
  }
  if (record.build.riftArt !== undefined) {
    const equipped = record.build.riftArt;
    const art = equipped && content.riftArts.get(equipped.id);
    if (!art || art.classId !== classId || !Number.isSafeInteger(equipped.rank) || !art.ranks[equipped.rank - 1]) {
      throw new ReplayMismatchError("Invalid Rift Art for this fight record");
    }
  }
  const tree = content.talentTrees.get(classId);
  if (huntTalentPoint !== undefined && (huntTalentPoint !== true || talentIds === undefined)
    || talentIds !== undefined && (!Array.isArray(talentIds) || talentIds.length === 0 || !tree
      || talentsForBuild(content, record.build).length !== talentIds.length)) {
    throw new ReplayMismatchError("Invalid talent selection for this fight record");
  }
  if (season && boss) {
    const tier = record.encounter.tier;
    if (record.activeRuleIds.length !== 1 || record.activeRuleIds[0] !== season.rule.id
      || record.build.seasonRelicAttackBp !== season.relicAttackBp[tier - 2]) {
      throw new ReplayMismatchError("Invalid seasonal rule or Relic");
    }
  } else if (record.build.seasonRelicAttackBp !== undefined || (boss && record.activeRuleIds.length !== 0)) {
    throw new ReplayMismatchError("Unexpected seasonal rule or Relic");
  }
  const longTerm = promoted === true || (boss && bossId !== ASHEN_KING_ID);
  const hasSurge = "surgeAtMs" in record;
  if (hasSurge && (boss || record.encounter.uniqueId !== undefined || !Number.isSafeInteger(record.surgeAtMs)
    || record.surgeAtMs! < MANA_SURGE.chargeMs || record.surgeAtMs! >= content.snapshot.config.maxFightMs)) {
    throw new ReplayMismatchError("Invalid Channel Mana input for this fight");
  }
  if (!validSocketBuild(content, record.build, record.itemInstances)) throw new ReplayMismatchError("Invalid Ancient Relic or Runestones");
  for (const i of record.itemInstances) {
    if (i.awakened !== undefined && (i.awakened !== true || !content.gearSets.has("wayfarer") ||
      !["legendary", "mythic"].includes(content.item(i.baseId).rarity))) {
      throw new ReplayMismatchError("Invalid Awakened copy");
    }
    if (i.tempering !== undefined && !temperingOptions(content.item(i.baseId)).includes(i.tempering))
      throw new ReplayMismatchError("Invalid equipment effect");
  }
  const rulesVersion = buildRulesVersion(record.build, record.itemInstances) ??
    (boss ? bossRulesVersion(content, record.encounter, record.build, longTerm)
    : adventureRulesVersion(content, record.encounter, hasSurge, record.build));
  if (record.rulesVersion !== rulesVersion) {
    throw new ReplayMismatchError(`Rules version mismatch: record ${record.rulesVersion}, core ${rulesVersion}`);
  }
  if (boss && (!Number.isSafeInteger(record.encounter.tier) || record.encounter.tier < 1 || !(content.soloBosses.get(record.encounter.bossId)?.tiers[record.encounter.tier - 1] || content.soloBosses.get(record.encounter.bossId)?.endless))) {
    throw new ReplayMismatchError("Unknown boss or tier");
  }
  const contentHash = (bossId ? content.seasonHashes.get(bossId) : undefined)
    ?? (longTerm ? content.promotionHash : boss ? content.bossHash : content.hash);
  if (record.contentVersion !== content.snapshot.contentVersion || record.contentHash !== contentHash) {
    throw new ReplayMismatchError(
      `Content mismatch: record ${record.contentVersion}/${record.contentHash.slice(0, 12)}, ` +
        `loaded ${content.snapshot.contentVersion}/${contentHash.slice(0, 12)}`,
    );
  }
}

/** Replay a fight exactly and return its full event stream and hash. */
export function replayFight<RecordType extends CombatRecord>(content: ContentIndex, record: RecordType): ReplayResult<RecordType> {
  checkRecordCompatibility(content, record);
  const executed = executeRecord(content, record, { recordEvents: true });
  const events = executed.events ?? [];
  return { record, summary: executed.summary, events, hash: fightHash(record, events, executed.summary) };
}
