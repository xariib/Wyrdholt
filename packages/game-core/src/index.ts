/**
 * @emberbound/game-core — pure deterministic simulation.
 *
 * Allowed dependencies: ECMAScript built-ins and @emberbound/shared-types.
 * Forbidden: React, PixiJS, DOM/browser APIs, Node APIs, Capacitor, Math.random,
 * wall-clock reads. Enforced by tools/check-core-purity.mjs and by type-checking
 * this package with `lib: ["ES2022"]` and no ambient types.
 */

export * from "./adventure/legends";
export { activeRegalia, regaliaView, ancientQuote, ancientPiece, ancientWeapon, ancientRing, canAwaken, isAncientOrder, ancientContentValid,
  ANCIENT_PRICES, ANCIENT_SETS, type AncientOrder, type AncientSetId, type AncientState } from "./items/ancient";
export { awakenedItem, socketCapacity } from "./items/awakening";
export { RELIC_SAVE_SCHEMA_VERSION, RELIC_RULES_VERSION } from "./rules/version";
export { RELIC_IDS, RELICS, RUNE_IDS, RUNES, RUNEWORDS, runeword, type RelicId, type RuneId } from "./items/runestones";
export { availableRunes, isRelicOrder, mapQuest, mapTargets, relicQuote, relicContentValid, RELIC_PRICES,
  type RelicOrder, type RelicState, type TreasureMap } from "./items/relics";
export { ANCIENT_SAVE_SCHEMA_VERSION, ANCIENT_RULES_VERSION } from "./rules/version";
export { LEGEND_SAVE_SCHEMA_VERSION } from "./rules/version";
export * from "./lab/buildLab";
export { encounterVariant, knowledge, variantFor, variantChanceMilli, VARIANTS, bestiaryContentValid,
  type BestiaryState, type MonsterVariant } from "./bestiary/knowledge";
export { MONSTER_PROJECTS, MONSTER_IDS, monsterResearchId, monsterProject, monsterRank,
  type MonsterResearchId } from "./bestiary/research";
export { BESTIARY_SAVE_SCHEMA_VERSION, MONSTER_RESEARCH_RULES_VERSION } from "./rules/version";
export { isLabCommand, type LabCommand } from "./lab/loadout";
export * from "./elder/arms";
export * from "./elder/research";
export { ELDER_RESEARCH_SAVE_SCHEMA_VERSION, ELDER_RESEARCH_RULES_VERSION } from "./rules/version";
export * from "./elder/timeline";
export * from "./crucible";
export * from "./crucible/rewards";
export * from "./library/research";
export { TOWN_SAVE_SCHEMA_VERSION, GENERAL_RULES_VERSION } from "./rules/version";
export { FORGOTTEN_SAVE_SCHEMA_VERSION } from "./rules/version";
export { ASCENSION_SAVE_SCHEMA_VERSION, ASCENSION_RULES_VERSION } from "./rules/version";
export { FIRST_DAYS_SAVE_SCHEMA_VERSION } from "./rules/version";
export { firstDays, firstDaysReady, firstDaysWeapons, isFirstDaysOrder, FIRST_DAYS_COUNT, type FirstDaysOrder } from "./progression/firstDays";
export { TEMPERED_COSTS, ASCENSION_COSTS, ASCENSIONS, ascensionQuote } from "./elder/ascension";
export { DELVES, DELVE_IDS, delveTokens, forgottenProgress, type DelveId } from "./paths/forgotten";
export { GENERAL_PROJECTS, GENERAL_IDS, GENERAL_BUILD_IDS, generalProject, type GeneralResearchId, type GeneralBuildId } from "./library/general";
export { CLASS_PROJECTS, CLASS_PROJECT_IDS, CLASS_RESEARCH, classProject, meetsClassGate,
  type StudyClassId, type ClassResearchId } from "./library/classes";
export { libraryProgress, settleLibrary, DUST_AWARDS } from "./library/profile";
export * from "./paths/catalog";
export { CHALLENGE_SAVE_SCHEMA_VERSION, CHALLENGE_RULES_VERSION } from "./rules/version";
export { CHALLENGE_IDS, CHALLENGE_PROJECTS, challengeProject, type ChallengeResearchId } from "./paths/studies";
export { challengeJournal, hiddenTrails, JOURNAL_GOLD, type JournalGoal } from "./paths/journal";
export { challengeCrest, type PathDistinction } from "./paths/distinctions";
export { BURIED_SAVE_SCHEMA_VERSION } from "./rules/version";
export { FORGE_ROUTES, FORGE_DEPTH, HAMMER_BLOW, buriedProgress, forgottenBestiary, forgeLantern, replayDelve, type ForgeRoute, type BuriedAction, type BuriedState } from "./paths/forge";
export { pinResearch, validOwnedResearch, forgeGoldCost, normalDropBonusBp } from "./library/bonuses";
export * from "./paths/paths";
export * from "./paths/battle";
export { pathsContentValid } from "./paths/validation";
export { GEAR_HISTORY_SAVE_SCHEMA_VERSION } from "./rules/version";
export { startGearHistory } from "./items/gearHistory";
export { canWearDesign, type AppearanceInput } from "./items/appearance";
export { temperingOptions, plannedTempering, validTempering, type TemperInput } from "./items/tempering";
export { brambleRecipe, BRAMBLE_RECIPE, type BrambleInput } from "./items/bramble";
export { RULES_VERSION, LONG_TERM_RULES_VERSION, ELDER_ROOT_RULES_VERSION, CLASS_IDENTITY_RULES_VERSION, SAVE_SCHEMA_VERSION, BOSS_SAVE_SCHEMA_VERSION, LONG_TERM_SAVE_SCHEMA_VERSION, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION } from "./rules/version";
export { activeBossAttempt, bossProgress, currentSeason, promotionCleared, seasonTierOpenAt } from "./boss/progress";
export { MANA_SURGE } from "./combat/manaSurge";
export * from "./progression/stock";
export * from "./progression/clan";
export * from "./progression/worldEvents";
export { fieldMissionBoard, fieldEventAt, FIELD_CHESTS, FIELD_PRICES, SUPPLY_COST, FIRST_FIELD_EVENT, type FieldCommand, type FieldOrder } from "./progression/fieldMissions";
export { partySnapshot, replayPartyFight, runPartyDungeon } from "./replay/party";
export {
  replayBellwarden, runBellwarden, type BellwardenFight, type BellwardenPhase, type BellwardenRecord,
} from "./replay/bellwarden";
export { BP, HP_SCALE, mulDivRound, mulDivFloor, applyBp, geometricCurveTotals, stepTotals } from "./math/fixed";
export { Prng, deriveSeed, fnv1a32, splitmix32 } from "./math/prng";
export { sha256Hex, utf8Bytes } from "./hash/sha256";
export { canonicalJson } from "./hash/canonical";
export { ContentIndex } from "./content";
export { isWindowOpen, resolveActiveRuleIds, combineRuleEffects, type RuleEffects } from "./rules/modifiers";
export {
  levelFromTotals,
  curveProgress,
  characterLevelFromXp,
  masteryRank,
  masteryProgress,
  techniqueStatuses,
  nextMilestone,
  resolveClassMechanics,
  type CurveProgress,
  type TechniqueStatus,
} from "./character/progression";
export { resolveHeroStats, equippedSetCounts, type HeroStats } from "./character/stats";
export { LOADOUT_SLOTS, loadoutKey, validLoadoutName, validLoadoutSlot } from "./items/loadouts";
export {
  simulateFight,
  ArraySink,
  NULL_SINK,
  type EventSink,
  type FightInput,
  type FightSummary,
  type FightCounters,
  type ActorFinal,
} from "./combat/engine";
export { bossLevelDamageBonusBp, buildEncounter, stageFormation, type EnemyInit, type EncounterSetup, type BossEncounterSetup } from "./encounter/budget";
export { prepareSparringFight, sparringTargets, sparringTargetKey, type SparringTarget } from "./encounter/sparring";
export { createTraining, type TrainingBuild, type TrainingPlan, type TrainingResult } from "./encounter/training";
export { ASHEN_KING_ID, createBossFightRecord } from "./boss/attempt";
export { ASHEN_CROWN, ashenCrownAt } from "./boss/artifact";
export { prepareBossFight, type BossFightCache, type PreparedBossFight } from "./boss/ladder";
export { advanceGame, type AdvanceGameOptions } from "./game";
export { prepareUniqueEncounter, uniqueEncounterSeed, selectedUniqueGear } from "./adventure/unique";
export {
  canUseItem,
  findInstance,
  createInstance,
  reservedInstanceIds,
  currentBuild,
  equippedInstances,
  buildKey,
  itemBonuses,
} from "./items/inventory";
export { rollLoot } from "./loot/loot";
export {
  collectionSource, collectionRegions, collectionForge, collectionRolls, ordinaryDropChance, ordinarySources,
  type ItemChance, type StageChance,
} from "./loot/collection";
export { vaultRoll, grantDelivery, type WorldDelivery } from "./progression/deliveries";
export { journeyRate, roadRates, stageReward, grantRewards, grantPartyGold, type StageReward } from "./progression/rewards";
export {
  advanceAdventure,
  prepareFight,
  heroStatsFor,
  startRun,
  leaveCurrentRun,
  applyPendingBuild,
  isFightActive,
  upgradeClassGearIfSafe,
  zoneProgress,
  offlineFallback,
  fightSeed,
  lootSeed,
  lootChanceScaleBp,
  FightCache,
  type PreparedFight,
  type AdventureEvent,
  type AdvanceOptions,
} from "./adventure/run";
export { applyCommand, type Command, type CommandResult } from "./commands/commands";
export { simulateOffline, settleOffline, type OfflineSummary, type OfflineOptions } from "./offline/offline";
export { createProfile, validateNewCharacter, type NewCharacterInput } from "./profile/create";
export { cloneProfile } from "./profile/clone";
export { uniqueEncounterContentValid } from "./save/uniqueEncounter";
export type * from "./profile/types";
export {
  executeRecord,
  replayFight,
  fightHash,
  checkRecordCompatibility,
  ReplayMismatchError,
  type ReplayResult,
  type ExecutedFight,
} from "./replay/replay";
export {
  serializeSave,
  parseSave,
  encodeProfile,
  decodeProfile,
  validateProfile,
  SAVE_FORMAT,
  type SaveEnvelope,
  type ParseResult,
} from "./save/codec";
export {
  writeSaveSafely,
  loadSaveSafely,
  MemorySaveFs,
  DEFAULT_SAVE_PATHS,
  type SaveFileAdapter,
  type SavePaths,
  type LoadOutcome,
} from "./save/safeWrite";
export {
  SELF_TEST_CASES,
  runSelfTest,
  goldenMatches,
  type SelfTestCase,
  type SelfTestResult,
  type GoldenFile,
  type CaseOutput,
} from "./selftest/fixtures";
export { default as GOLDEN } from "./selftest/golden.json";

export { fuse, forgeCeiling, eligibleForgeIds, FORGE_RULES_VERSION } from "./items/forge";
export { isItemLocked, setItemLock, ITEM_LOCK_SAVE_SCHEMA_VERSION } from "./items/locks";
export type { ForgeResult } from "./items/forge";
export { previewSalvage, salvageItem, salvageGoldForRarity, SALVAGE_RULES_VERSION } from "./items/salvage";
export type { SalvageInput, SalvageReceipt, SalvageResult } from "./items/salvage";

export { previewBulkSalvage, salvageItems, BULK_SALVAGE_RULES_VERSION } from "./items/bulkSalvage";
export type { BulkSalvageInput, BulkSalvageReceipt, BulkSalvageResult } from "./items/bulkSalvage";
export { TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, MAX_TALENT_POINTS, chosenTalentPath, plannedTalentIds, selectedTalents, talentPoints } from "./character/talents";
export { dailyHuntsAt, huntResetAt, huntWeekAt, riftUnlocked, riftWindowAt } from "./boss/progress";

export { previewForgeBatch, forgeBatch, autoForgeReady, type ForgeBatch, type ForgeSelection } from "./items/bulkForge";

export { targetsFor, selectedTarget, targetOdds, firstZoneSignature, milestoneGear, zoneMilestoneGold } from "./loot/targets";

export { previewLootCleanup, type LootAction } from "./items/lootRules";
export * from "./village/town";
export { villageLevel, villageVisit } from "./village";

export { roadGearFor } from "./loot/roadGear";
export { RESOLVE_TRAINING, resolveRank, feasibleResolve } from "./adventure/resolve";
