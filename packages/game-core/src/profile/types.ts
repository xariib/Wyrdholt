import type { BossFightRecord, EquippedRiftArt, FightOutcome, FightRecord, ItemInstance, ShrineRanks, SlotId } from "@emberbound/shared-types";

export type Activity = "push" | "farm" | "idle";
export type RunMode = "push" | "farm" | "trail";

export interface RewardTotals {
  xp: number;
  gold: number;
  mastery: number;
  items: number;
}

export interface ZoneProgress {
  resolve?: {version:1; stage:number; defeats:number; practice:number};
  milestone?: number;
  unlocked: boolean;
  cleared: boolean;
  /** Highest stage number (1-based) entered in Push/Farm. */
  bestStage: number;
  completions: number;
  /** Unfinished Push checkpoint, kept when the player switches activity. */
  checkpoint: { runIndex: number; stageIndex: number; hp100: number | null } | null;
}

export interface RunState {
  relicGear?: import("../items/relicGear").RelicGear;
  /** Captured before research advances during a fight. {} means none completed yet. */
  research?: import("@emberbound/shared-types").ResearchRanks;
  /** A mid-fight purchase pins prior ranks until settlement. {} means no prior upgrades. */
  shrine?: ShrineRanks;
  /** Before a simultaneous Last Stand reward. */
  masteryAtStart?: number;
  elder?: import("@emberbound/shared-types").ElderClock[];
  zoneId: string;
  mode: RunMode;
  /** Seed stream index (unique per run). */
  runIndex: number;
  stageIndex: number;
  /**
   * Checkpoint: HP at the START of the current stage (x100). null = full.
   * Leaving and returning replays the same stage from this HP with the same seed.
   */
  hp100: number | null;
  phase: "rest" | "fight";
  /** Progress into the current rest or fight (simulation ms). */
  elapsedMs: number;
  /** One optional input on the current fight's clock. Absent on legacy and untouched fights. */
  surgeAtMs?: number;
  restMs: number;
  runElapsedMs: number;
  /** Zone bestStage when this run began (for "new best" reporting). */
  bestAtStart: number;
  totals: RewardTotals;
}

export interface RunResult {
  kind: "defeat" | "timeout" | "cleared";
  zoneId: string;
  mode: RunMode;
  /** 1-based stage where the run ended (or the final stage when cleared). */
  stage: number;
  stagesTotal: number;
  enemyHp100: number;
  enemyMaxHp100: number;
  enemiesAlive: number;
  heroHp100: number;
  newBest: boolean;
  firstClear: boolean;
  unlockedZoneIds: string[];
  runElapsedMs: number;
  totals: RewardTotals;
}

export interface AdventureState {
  activity: Activity;
  /** Zone selected for the current activity. */
  zoneId: string;
  zones: Record<string, ZoneProgress>;
  run: RunState | null;
  /** Monotonic counter used to derive run seeds. */
  runCounter: number;
  lastResult: RunResult | null;
}

interface UniqueRewardReservation {
  /** The global, monotonically increasing spawn roll that opened this encounter. */
  occurrenceId: number;
  rewardBaseId: string;
  /** Reserved at entry. Inventory grows dynamically and this ID survives an intervening Forge. */
  reservedInstanceId: number;
  /** Present on class-pool occurrences. Older occurrences retain their shared draw. */
  classReward?: { classId: string; contentVersion: string; algorithm: 1 };
}

export interface UniqueEncounterAttempt extends UniqueRewardReservation {
  record: FightRecord;
  /** This cursor in the immutable replay determines HP, statuses and remaining time. */
  elapsedMs: number;
}

export interface UniqueEncounterPreparation extends UniqueRewardReservation {
  zoneId: string;
  uniqueId: string;
  contentVersion: string;
  remainingMs: number;
  /** Legacy save field. Older builds could leave a sighting unannounced. */
  announced: boolean;
}

export interface UniqueEncounterResult {
  occurrenceId: number;
  zoneId: string;
  uniqueId: string;
  outcome: FightOutcome | "left";
  reward?: { baseId: string; instanceId: number };
}

export interface UniqueEncounterState {
  rollIndex: number;
  /** Combat-time credit remaining after the last interval, shared across zone changes. */
  eligibleMs: number;
  active: UniqueEncounterAttempt | null;
  preparation?: UniqueEncounterPreparation;
  lastResult: UniqueEncounterResult | null;
}

export interface PendingBuild {
  tempering?: Record<number, ItemInstance["tempering"] | null>;
  riftArts?: Record<string, EquippedRiftArt | null>;
  activeClassId?: string;
  equipment?: Partial<Record<SlotId, number | null>>;
  talents?: Record<string, string[]>;
}

export interface CharacterState {
  name: string;
  xp: number;
  level: number;
  activeClassId: string;
  alternateClassId: string;
  masteryXp: Record<string, number>;
  talents?: Record<string, string[]>;
  huntTalentClasses?: string[];
}

export interface ProfileStats {
  fights: number;
  victories: number;
  defeats: number;
  runsStarted: number;
  runsCompleted: number;
  itemsFound: number;
  offlineSettlements: number;
}

export interface BossAttempt {
  targetFarm?: string;
  closesAtMs?: number;
  startedAtMs?: number;
  record: BossFightRecord;
  elapsedMs: number;
  autoPush: boolean;
}

export interface BossResult {
  tier: number;
  outcome: FightOutcome | "interrupted";
  enemyHp100: number;
  enemyMaxHp100: number;
  huntRewardId?: number;
  signatureId?: number;
}

export interface BossProgress {
  /** Fastest rewarded Rift victory per class at its highest winning character level. */
  riftBests?: Record<string, { level: number; durationMs: number }>;
  version: 1;
  highestClearedTier: number;
  attemptCount: number;
  active: BossAttempt | null;
  lastResult: BossResult | null;
  /** Weekly entries remain readable for pre-daily saves and unfinished fights. */
  huntWeek?: number;
  huntCompletedWeek?: number;
  huntDay?: number;
  huntCompletedDay?: number;
}

/**
 * The whole player state. Only integers, strings, booleans, null, arrays and
 * plain objects (canonicalJson enforces this when saving and hashing).
 *
 * game-core functions MUTATE the profile passed to them; callers that need
 * the previous state must clone it first (cloneProfile or a save round-trip).
 */
export interface Profile {
  firstDays?: import("../progression/firstDays").FirstDaysState;
  ancient?: import("../items/ancient").AncientState;
  bestiary?: import("../bestiary/knowledge").BestiaryState;
  legends?: import("../adventure/legends").LegendLedger;
  elder?:import("../elder/arms").ElderState;
  crucible?: import("../crucible").CrucibleBest;
  elderSparks?:number;
  special?:import("../crucible/rewards").SpecialState;
  library?: import("../library/research").LibraryState;
  aetherDust?: number;
  paths?: import("../paths/paths").PathsState;
  town?: import("../village/town").TownState;
  relics?: import("../items/relics").RelicState;
  fieldMissions?: import("../progression/fieldMissions").FieldMissionState;
  uniqueEncounters?: UniqueEncounterState;
  savedLoadouts?: Record<string, Partial<Record<SlotId, number>>>;
  /** A missing entry denotes a legacy equipment-only loadout. */
  loadoutBuilds?: Record<string, import("../items/relicGear").RelicGear & {
    elder?:import("@emberbound/shared-types").ElderId[]; name: string; talentIds: string[]; riftArt: EquippedRiftArt | null
  }>;
  forgeScrap?: number;
  lootRules?: Record<string, { action: "salvage" | "merge"; firstId: number }>;
  discoveries?: Record<string, { misses: number; copies: number }>;
  gearHistory?: string[];
  outfits?: Record<string,Partial<Record<SlotId,string>>>;
  targets?: Record<string, string>;
  rift?: {
    shards: number;
    latestWindow: number;
    ranks: Record<string, number>;
    equipped: Record<string, EquippedRiftArt>;
  };
  /** Permanent Ashen King ladder. Present from the first attempt (schema 4). */
  ashenKing?: BossProgress;
  longTerm?: { version: 1; ladders: Record<string, BossProgress> };
  /** Per-copy player protection. Presence requires schema 3 or later. */
  itemLocks?: { version: 1; lockedInstanceIds: number[] };
  forge?: import("@emberbound/shared-types").ForgeState;
  schema: number;
  rulesVersion: string;
  contentVersion: string;
  /** Root of all seed streams. Issued by a server in the future. */
  masterSeed: number;
  createdAtWallMs: number;
  character: CharacterState;
  gold: number;
  inventory: {
    nextInstanceId: number;
    /** Sorted by id (ids are assigned in increasing order). */
    instances: ItemInstance[];
  };
  equipment: Partial<Record<SlotId, number>>;
  pending: PendingBuild | null;
  adventure: AdventureState;
  stats: ProfileStats;
  clock: {
    /** Wall-clock time up to which progress has been settled. */
    lastSettledWallMs: number;
    /** Total simulated adventure time (informational). */
    simulatedMs: number;
  };
}
