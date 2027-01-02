/**
 * Shared types for Emberbound.
 *
 * NUMBER CONVENTIONS (authoritative data):
 * - Every number in content, snapshots, saves and combat events is a safe integer.
 * - `...Bp` values are basis points: 10000 = 100%.
 * - `...100` values are hundredths (HP and damage are stored as HP x 100).
 * - `...Milli` values are thousandths (attack rate 1450 = 1.45 attacks per second).
 * - `...Ms` values are integer milliseconds on the simulation clock.
 *
 * See docs/technical/DETERMINISM.md.
 */

export type Id = string;

/** Basis points. 10000 = 100%. */
export type Bp = number;

export type SlotId = "weapon" | "head" | "chest" | "gloves" | "boots" | "ring";

export const SLOT_ORDER: readonly SlotId[] = ["weapon", "head", "chest", "gloves", "boots", "ring"];

export type DamageType = "physical" | "magic";

/** Optional availability window for time-limited content (seasons, events). `null` = open-ended. */
export interface TimeWindow {
  startMs: number | null;
  endMs: number | null;
}

// ---------------------------------------------------------------------------
// Rarity
// ---------------------------------------------------------------------------

export interface RarityDef {
  id: Id;
  name: string;
  /** Ascending order. Used for comparisons and loot fallback. */
  order: number;
  /** UI colour token (presentation hint only). */
  color: string;
  /** Surfaced in offline "notable finds". */
  notable: boolean;
}

// ---------------------------------------------------------------------------
// Stats and mechanics
// ---------------------------------------------------------------------------

export interface StatBlock {
  hp?: number;
  attack?: number;
  armor?: number;
  /** Additive attacks per second, x1000. */
  attackRateMilli?: number;
  critBp?: number;
}

export const FINISHER_IDS = [
  "finisher_crimson_harvest", "finisher_living_fortress", "finisher_anvil_heart", "finisher_earthshatter",
  "finisher_wildfire", "finisher_mirror_army", "finisher_tempest", "finisher_absolute_zero",
  "finisher_briar_volley", "finisher_venom_nova", "finisher_execution", "finisher_wild_hunt",
  "finisher_thousand_palms", "finisher_mountain_stance", "finisher_ascension", "finisher_final_resonance",
] as const;
export type FinisherId = typeof FINISHER_IDS[number];

/**
 * Data-driven combat mechanics. The engine interprets these kinds.
 * Class techniques and item effects both use this vocabulary.
 */
export type MechanicDef =
  | { kind: "path_finisher"; id: FinisherId; potencyBp: Bp }
  | {
      kind: "nth_hit_heal";
      id: Id;
      every: number;
      potencyBp: Bp;
      cooldownMs: number;
      /** Check the wearer's current HP after the basic hit. */
      requiresHpBelowBp?: Bp;
      perLivingEnemy?: true;
    }
  | {
      kind: "nth_hit_extra_damage";
      consecutive?: boolean;
      id: Id;
      every: number;
      potencyBp: Bp;
      damageType: DamageType;
      /** Only triggers while the hero has this status. */
      requiresStatus?: Id;
      /** Only triggers when the struck target is at or below this share of its max HP (C2). */
      requiresTargetHpBelowBp?: Bp;
      requiresTargetDot?: true;
      requiresOwnDotStacks?: number;
      requiresHeroHpAboveBp?: Bp;
      requiresWard?: true;
      spendWardBp?: Bp;
      spendMaxHpBp?: Bp;
      armorBonus?: { potencyBp: Bp; attackCapBp: Bp };
    }
  | {
      kind: "nth_hit_haste";
      id: Id;
      every: number;
      statusId: Id;
      hasteBp: Bp;
      durationMs: number;
    }
  | {
      kind: "on_hit_dot";
      criticalOnly?: true;
      cooldownMs?: number;
      id: Id;
      statusId: Id;
      chanceBp: Bp;
      maxStacks: number;
      tickMs: number;
      durationMs: number;
      /** Damage per stack per tick, as a share of attack. */
      potencyBp: Bp;
    }
  | {
      kind: "nth_attack_splash";
      packBp?: Bp;
      id: Id;
      every: number;
      potencyBp: Bp;
      damageType: DamageType;
    }
  | {
      kind: "on_hit_echo";
      id: Id;
      chanceBp: Bp;
      potencyBp: Bp;
      damageType: DamageType;
    }
  | {
      kind: "on_hit_chain";
      id: Id;
      chanceBp: Bp;
      potencyBp: Bp;
      damageType: DamageType;
    }
  | { kind: "critical_heal"; id: Id; potencyBp: Bp; cooldownMs: number }
  | { kind: "periodic_guard"; id: Id; reductionBp: Bp; cooldownMs: number }
  | { kind: "path_release"; id: Id; path: string; alternate?: boolean }
  | { kind: "new_target_haste"; healMaxHpBp?: Bp; cooldownMs?: number; id: Id; hasteBp: Bp; durationMs: number }
  | { kind: "weave_heal"; id: Id; every: number; potencyBp: Bp; cooldownMs: number }
  | { kind: "opening_strike"; id: Id; potencyBp: Bp; damageType: DamageType }
  | { kind: "wounded_haste"; id: Id; thresholdBp: Bp; hasteBp: Bp; durationMs: number; cooldownMs: number }
  | { kind: "overheal_ward"; id: Id; potencyBp: Bp; capBp: Bp }
  | { kind: "survive_strike"; id: Id; thresholdBp: Bp }
  | { kind: "nth_hit_delay"; id: Id; every: number; delayMs: number; cooldownMs: number }
  | { kind: "basic_finish"; id: Id; healBp?: Bp; haste?: { potencyBp: Bp; durationMs: number }; cooldownMs: number }
  | { kind: "purge_dot"; id: Id; every: number; cooldownMs: number }
  | { kind: "health_threshold"; id: Id; thresholdBp: Bp; wardBp?: Bp; healBp?: Bp }
  | { kind: "critical_delay"; id: Id; delayMs: number; cooldownMs: number }
  // --- C2 (Warrior, Ranger) ---------------------------------------------------
  | {
      /**
       * When an enemy's basic attack damages the hero, strike that enemy back.
       * Never triggered by its own damage, DoT ticks or other hero effects.
       */
      kind: "on_damaged_retaliate";
      id: Id;
      chanceBp: Bp;
      potencyBp: Bp;
      damageType: DamageType;
      /** Minimum time between two retaliations. */
      cooldownMs: number;
      /** 1 = the retaliation also applies the class's on-hit DoTs to the attacker. */
      appliesDots: number;
    }
  | {
      /** The hero's direct hits deal more damage to targets at or below a share of their max HP. */
      kind: "execute";
      id: Id;
      thresholdBp: Bp;
      bonusBp: Bp;
    }
  | {
      /**
       * Every Nth attack also hits up to `targets` other living enemies (never the main target).
       * With no other living enemy, nothing extra happens.
       */
      kind: "nth_attack_split";
      id: Id;
      every: number;
      targets: number;
      potencyBp: Bp;
      damageType: DamageType;
      /** 1 = split hits also apply the class's on-hit DoTs to their targets. */
      appliesDots: number;
    }
  | {
      /** The hero's direct hits ignore this share of the target's armor. */
      kind: "armor_pierce";
      id: Id;
      pierceBp: Bp;
    }
  | {
      /**
       * A hero hit on a target carrying at least `minStacks` of the hero's `statusId` DoT
       * consumes that DoT and deals `potencyBp` of its current per-tick damage at once
       * (no variance, crit or armor, like DoT ticks).
       */
      kind: "stack_burst";
      id: Id;
      statusId: Id;
      minStacks: number;
      potencyBp: Bp;
    }
  // --- C2 (Mage survivability) --------------------------------------------------
  | {
      /**
       * A damage-absorbing ward. The hero starts every fight with `startBp` of max HP as ward
       * (it does not carry over between fights); every `every`-th hero attack adds `potencyBp`
       * of attack to it. The ward never exceeds `capBp` of max HP. Enemy hits and DoT ticks on
       * the hero drain the ward (after armor) before HP. Several wards share one pool: starts
       * add up, the cap is the highest cap.
       */
      kind: "ward";
      id: Id;
      startBp: Bp;
      every: number;
      potencyBp: Bp;
      capBp: Bp;
      onlyWhenEmpty?: true;
    };

export type MechanicKind = MechanicDef["kind"];

/** Changes numeric parameters of an already-unlocked mechanic (e.g. Practiced Rhythm). */
export interface MechanicPatch {
  mechanicId: Id;
  set: Record<string, number>;
}

// ---------------------------------------------------------------------------
// Classes and Class Mastery
// ---------------------------------------------------------------------------

export interface TechniqueDef {
  id: Id;
  name: string;
  /** Mastery rank at which the technique unlocks (M1, M5, M10, M15, M20). */
  unlockRank: number;
  description: string;
  add?: MechanicDef[];
  patch?: MechanicPatch[];
}

export interface CurveDef {
  /** First step, in whole XP. */
  firstStep: number;
  /** Growth per step in basis points (12500 = +25% per step). */
  growthBp: Bp;
}

/**
 * XP needed per step (level L -> L+1, or rank R -> R+1).
 * - `curve`: geometric growth from a first step.
 * - `steps`: explicit table, one entry per step (length = max - 1). Used to shape
 *   pacing in hours directly (C1 content pacing).
 */
export type ProgressionDef = { curve: CurveDef; steps?: undefined } | { steps: number[]; curve?: undefined };

export interface MasteryTrackDef {
  id: Id;
  maxRank: number;
  milestones: number[];
  /** Small flat foundation: base attack bonus per rank above 1. */
  foundationAttackBpPerRank: Bp;
  xp: ProgressionDef;
  techniques: TechniqueDef[];
}

export type UnlockRequirement =
  | { kind: "characterLevel"; level: number }
  | { kind: "masteryRank"; classId: Id; rank: number }
  | { kind: "trialCleared"; trialId: Id };

export interface ClassDef {
  id: Id;
  name: string;
  /** null for base classes. Promotions point at their base class. */
  parentClassId: Id | null;
  /** 1 = base class, 2 = first promotion. */
  tier: number;
  unlockRequirements: UnlockRequirement[];
  masteryTrackId: Id;
  /** false = present in the class tree but not playable in this build. */
  implemented: boolean;
  damageType: DamageType;
  identity: string[];
  tagline: string;
  base: { hp: number; attack: number; armor: number; attackRateMilli: number; critBp: Bp };
  growth: { hp: number; attack: number; armor: number };
  /** Presentation hint for the renderer. */
  sprite: string;
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export interface ItemEffectDef {
  name: string;
  description: string;
  mechanics: MechanicDef[];
}

export interface GearSetDef {
  id: Id;
  name: string;
  four: ItemEffectDef;
  six: ItemEffectDef;
  complete: ItemEffectDef;
}

export type WeaponForm = "axe" | "greataxe" | "greatsword" | "mace" | "knuckles" | "quarterstaff" | "wand" | "ritualKnife" | "crossbow";
/** Catalog definition. Owned copies are ItemInstance records. */
export interface ItemDef {
  id: Id;
  name: string;
  slot: SlotId;
  /** Omitted for gear shared by all classes. */
  classId?: Id;
  /** Archived shared definition, retained for old fight snapshots and save migration only. */
  classVariants?: Record<Id, Id>;
  rarity: Id;
  stats: StatBlock;
  effect?: ItemEffectDef;
  /** Two equipped pieces awaken the individual traits on all matching pieces. */
  gearSetId?: Id;
  /** Minimum encounter level for an Adventure drop. */
  minEncounterLevel: number;
  /** Character level at which this item joins loot and Forge pools. Owned copies stay usable. */
  minFindLevel?: number;
  /** Descriptive build tags (FAST ATTACKS, CRIT, POISON...). */
  tags: string[];
  icon: string;
  /** Original catalog identity for a promoted variant. */
  promotionBase?: Id;
  artworkBase?: Id;
  weaponForm?: WeaponForm;
  /** Exclusive Four Paths reward. Never joins ordinary discovery or fusion pools. */
  pathId?: "stand";
  /** Separate campaign rewards, outside standard loot, market and fusion pools. */
  roadZoneId?: Id;
  /** Permanent purchase, excluded from all ordinary gear pools. */
  ancient?: true;
  signature?: { source: Id; minTier: number; baseBp: number; softAfter: number; riseBp: number; hardAt: number; repeatBaseBp?: number; repeatHardAt?: number };
  /** Awarded only by the named Hunt. */
  dungeonId?: Id;
  huntId?: Id;
  uniqueEncounterId?: Id;
  /** Source and design role of a class-exclusive Adventure encounter reward. */
  uniqueZoneId?: Id;
  buildRole?: string;
}

// ---------------------------------------------------------------------------
// Enemies, zones, loot, rules
// ---------------------------------------------------------------------------

export interface EnemyArchetypeDef {
  id: Id;
  name: string;
  /** While this support and its boss are alive, telegraph each scheduled heal. */
  rootHeal?: { bossId: Id; telegraphMs: number; pulseTimesMs: number[]; healBp: number };
  cocoon?: { hatchMs: number; tellMs: number; hpBp: number; thresholdBp: number };
  drakeEruption?: { thresholdBp: number; telegraphMs: number; hitBp: number };
  mirrorGuard?: { periodMs: number; reductionBp: Bp; first: DamageType;
    lastRoot?: { thresholdBp: Bp; telegraphMs: number; hitBp: Bp };
  };
  tidalSurge?: { thresholdBp: Bp; telegraphMs: number; hitBp: Bp };
  frostMantle?: { thresholdBp: Bp; telegraphMs: number; hitBp: Bp; armor: number };
  /** Share of the stage HP budget relative to other members. */
  hpWeight: number;
  /** Share of the stage damage budget relative to other members. */
  damageWeight: number;
  attackRateMilli: number;
  armor: number;
  damageType: DamageType;
  sprite: string;
}

export interface SoloBossTierDef {
  /** Total HP in whole HP. */
  hpBudget: number;
  /** Raw damage per second, x100. */
  dpsBudget100: number;
  levelPressure?: { level: number; damageBpPerLevel: number };
}

export interface SoloBossDef extends Omit<EnemyArchetypeDef, "hpWeight" | "damageWeight"> {
  kingForms?: { intervalBp: number; damageBp: number; exposedBp: number };
  unlockZoneId: Id;
  endless?: { hpStep: number; dpsStep: number; goldStep: number };
  /** Tier 1 is the first entry. */
  tiers: SoloBossTierDef[];
}

export interface HuntDef {
  /** Daily roster position within the Rift or regional Hunt rotation. */
  dailySlot?: number;
  boss: SoloBossDef;
  xp: number;
  mastery: number;
  gold: number;
  rewards: Record<Id, Id>;
  rift?: {
    half: 0 | 1;
    shards: number;
    /** Budgets between these character levels are interpolated at fight entry. */
    scaling: (SoloBossTierDef & { level: number })[];
  };
}

export interface RiftArtDef {
  id: Id;
  classId: Id;
  name: string;
  description: string;
  ranks: { cost: number; mechanic: MechanicDef }[];
}

export interface EquippedRiftArt { id: Id; rank: number }

export interface TechniqueStatBonus {
  mechanicId: Id;
  field: "potencyBp" | "durationMs" | "cooldownMs";
  amount: number;
}

export interface TalentDef {
  alternative?: TalentDef;
  id: Id;
  name: string;
  description: string;
  stats?: StatBlock;
  mechanic?: MechanicDef;
  techniqueBonus?: TechniqueStatBonus;
}

export interface StatTrackDef {
  name: string;
  group: "basic" | "class";
  ranks: TalentDef[];
}

export interface TalentTreeDef {
  classId: Id;
  branches: { name: string; description?: string; nodes: TalentDef[]; hunt?: TalentDef[]; legacy?: string[] }[];
  /** Classes with stat training commit to one combat path. Older trees allowed both. */
  statTracks?: StatTrackDef[];
}

export interface PromotionDef {
  classId: Id;
  name: string;
  boss: SoloBossDef;
  level: number;
  mastery: number;
  attackBp: Bp;
}

export interface SeasonDef {
  boss: SoloBossDef;
  name: string;
  startMs: number;
  endMs: number;
  tierIntervalMs: number;
  rule: RuleDef;
  relicName: string;
  relicAttackBp: Bp[];
  titles: string[];
}

export interface PartyWaveDef extends SoloBossTierDef {
  enemies: Id[];
  ruleIds?: Id[];
}

export interface DungeonDef {
  id: Id;
  name: string;
  unlockZoneId: Id;
  waves: PartyWaveDef[];
  rewardGold: number;
  guildMarks: number;
}

export interface RaidDef {
  id: Id;
  name: string;
  durationMs: number;
  phases: (PartyWaveDef & { damageGoal100: number; addGoal: number })[];
  rewardGold: number;
}

export type StageRole = "normal" | "elite" | "boss";

export interface StageDef {
  /** 0-based. */
  index: number;
  role: StageRole;
  /** Encounter level (drives rewards and loot eligibility). */
  level: number;
  /** Total HP of the whole group, in whole HP. */
  hpBudget: number;
  /** Total raw damage per second of the whole group, x100. */
  dpsBudget100: number;
  /** Extra damage per level below this encounter, up to two levels, in basis points. */
  underlevelDamageBpPerLevel?: Bp;
  /** Additional damage for each level below a telegraphed boss target. */
  levelPressure?: SoloBossTierDef["levelPressure"];
  /** Optional high tide formation, selected from the recorded fight seed. */
  floodEnemies?: Id[];
  /** 1–3 archetype ids. Members share the budgets. */
  enemies: Id[];
  ruleIds?: Id[];
}

export type UniqueEnemyBehavior =
  | { kind: "charge"; every: number; windupMs: number; hitBp: Bp }
  | { kind: "web"; every: number; delayMs: number }
  | { kind: "shell"; cycleMs: number; closedMs: number; reductionBp: Bp }
  | { kind: "rekindle"; thresholdBp: Bp; healBp: Bp }
  | { kind: "knell"; every: number; tickBp: Bp; ticks: number; tickMs: number };

export interface UniqueZoneEncounterDef {
  id: Id;
  name: string;
  sprite: string;
  description: string;
  behavior: UniqueEnemyBehavior;
  hpBp: Bp;
  damageBp: Bp;
  lootPool: Id[];
  /** Class-exclusive pools. Historical snapshots use the original shared lootPool. */
  classLootPools?: Record<Id, Id[]>;
}

export interface ZoneDef {
  /** Keep original milestone tiers when a crossing is inserted. */
  rewardOrder?: number;
  uniqueEncounter?: UniqueZoneEncounterDef;
  id: Id;
  name: string;
  description: string;
  order: number;
  /** false = exists as data (unlock target) but has no playable content in this build. */
  implemented: boolean;
  /** Test-only content; never listed in the player UI. */
  hidden?: boolean;
  availability?: TimeWindow;
  stages: StageDef[];
  /** Zone ids unlocked by the first full clear. Never entered automatically. */
  unlocks: Id[];
  /** Drop table for normal and elite stages. */
  lootTableId: Id;
  /** Drop table for the boss stage kill. */
  bossLootTableId: Id;
  /** Table for completion-cache rolls (defaults to bossLootTableId). */
  cacheLootTableId?: Id;
  /** Overrides config.recoveryBp when set. */
  recoveryBp?: Bp;
  stageRewards: StageRewardsDef;
  /** Early route, also snapshotted for in-flight encounters. */
  watchfires?: { stage: number; level: number; pressureBp: number; hpPressureBp?: number; gold: number; mastery: number }[];
  resolve?: true;
  bossGuardBp?: Record<string, Bp>;
  crossingRewards?: { clears: number; slot: SlotId }[];
  journeyXp?: { from: number; rates: Bp[]; classBp: Record<string, Bp> };
  road?: { eliteXp: number; bossXp: number; training?: { xpBase:number; cacheXp:number } };
  cache: {
    xp: number;
    gold: number;
    mastery: number;
    /** Item rolls on every completion (the first clear always gets them). */
    rolls: number;
    /** Chance that a REPEAT completion gets its rolls (default 100%). */
    repeatRollChanceBp?: Bp;
  };
  firstClearGold: number;
  /** Before the first clear, Farm repeats this stage only (the "trail"). */
  trailStageIndex: number;
  ruleIds?: Id[];
  background: string;
}

/** Per-stage rewards: base + perLevel x stage level, times the role multiplier. */
export interface StageRewardsDef {
  xpBase: number;
  xpPerLevel: number;
  goldBase: number;
  goldPerLevel: number;
  /** Mastery XP x10: round((base10 + perLevel10 x level) / 10). Defaults to config values. */
  masteryBase10?: number;
  masteryPerLevel10?: number;
  /** XP/gold/mastery multipliers for elite and boss stages (default 1; boss mastery uses config.masteryBossMultiplier). */
  eliteMultiplier?: number;
  bossMultiplier?: number;
}

export interface LootTableDef {
  id: Id;
  dropChanceBp: Bp;
  /** Rarity id -> weight, conditional on a drop. */
  weights: Record<Id, number>;
  /** Hard ceiling enforced in code, independent of weights. */
  maxRarity: Id;
}

export type RuleKind = "enemy_hp_bp" | "enemy_damage_bp" | "dot_damage_bp";

/**
 * Data-driven modifier ("Season Rule" style). Applied through content data,
 * never through special-case combat code.
 */
export interface RuleDef {
  id: Id;
  name: string;
  kind: RuleKind;
  valueBp: Bp;
  availability?: TimeWindow;
  testOnly?: boolean;
}

export interface ContentConfig {
  uniqueEncounters?: {
    intervalMs: number;
    chanceBp: Bp;
    durationMs: number;
    preparationMs?: number;
    strengthBp?: { min: Bp; max: Bp };
  };
  /** Inter-stage recovery after non-final victories. */
  recoveryBp: Bp;
  restMs: number;
  completionRestMs: number;
  defeatRestMs: number;
  maxFightMs: number;
  offlineCapMs: number;
  critMultiplierBp: Bp;
  damageVarianceBp: Bp;
  minDamage100: number;
  heroFirstAttackMs: number;
  enemyStaggerMs: number;
  minAttackIntervalMs: number;
  levelXp: ProgressionDef;
  maxCharacterLevel: number;
  /** Adventure stage and cache character XP from this level onward. */
  lateAdventureXp?: { fromLevel: number; rateBp: Bp };
  masteryStageBase10: number;
  masteryStagePerLevel10: number;
  masteryBossMultiplier: number;
  notableOfflineMax: number;
  /**
   * Stage drops roll at the table's full chance for victories at least this long, and
   * proportionally less for shorter ones, so farming trivial content does not flood the bag.
   * Completion caches are not scaled. 0 disables the scaling.
   */
  lootFullChanceMs: number;
}

/** Versions written as flags in released cloud journals. Later steps name their catalog directly. */
export const LEGACY_CATALOG_MARKERS = {
  catalog26: "emberbound-content/0.26.0-specializations",
  catalog27: "emberbound-content/0.27.0-elder-root",
} as const;

/** Encounter revisions share rotations. A regional expansion also pins the former campaign and items. */
export interface EnemyCatalog {
  hunts?: HuntDef[];
  contentVersion: string;
  gearSets?: GearSetDef[];
  zones?: ZoneDef[];
  items?: ItemDef[];
  lootTables?: ContentSnapshot["lootTables"];
  enemies: EnemyArchetypeDef[];
  /** Snapshot the prior definitions when a solo boss changes in this revision. */
  soloBosses?: SoloBossDef[];
  /** Resolve saved talent IDs against their original combat effects during replay. */
  talentTrees?: TalentTreeDef[];
  previousEnemyCatalog?: EnemyCatalog;
}

export interface ContentSnapshot {
  previousEnemyCatalog?: EnemyCatalog;
  gearSets?: GearSetDef[];
  /** Prior to set traits and daily challenge rotations, for pinned fights. */
  previousChallengeCatalog?: ContentSnapshot;
  forgeConfig?: import("./forge").ForgeConfig;
  previousLootCatalog?: { contentVersion: string; lootTables: LootTableDef[]; zones: ZoneDef[] };
  /** Previous catalog with the encounter expansion removed, for in-flight records. */
  previousEncounterVersion?: string;
  /** Catalog before class wardrobes, with wardrobe views for older reserved encounters. */
  previousEquipmentCatalog?: {
    contentVersion: string;
    itemCount: number;
    encounterVariants?: { contentVersion: string; encounterContentVersion: string }[];
  };
  previousUniquePools?: { contentVersion: string; pools: Record<Id, Id[]>; tuning: NonNullable<ContentConfig["uniqueEncounters"]> };
  /** Four-piece pools used by the first release with preparation. */
  previousPreparedUniquePools?: NonNullable<ContentSnapshot["previousUniquePools"]>;
  /** Six-piece pools from before encounter rarity followed the zone's loot ceiling. */
  previousOfflineUniquePools?: NonNullable<ContentSnapshot["previousUniquePools"]>;
  /** Entire previous catalog, including its shared encounter rewards and replay hashes. */
  previousSharedUniqueCatalog?: ContentSnapshot;
  previousPreparedClassUniques?: { contentVersion: string; tuning: NonNullable<ContentConfig["uniqueEncounters"]> };
  previousCatalog?: ContentSnapshot;
  contentVersion: string;
  config: ContentConfig;
  rarities: RarityDef[];
  classes: ClassDef[];
  masteryTracks: MasteryTrackDef[];
  items: ItemDef[];
  enemies: EnemyArchetypeDef[];
  zones: ZoneDef[];
  lootTables: LootTableDef[];
  rules: RuleDef[];
  starterItems: Id[];
  starterWeapons?: Record<Id, Id>;
  soloBosses?: SoloBossDef[];
  longTerm?: { promotions: PromotionDef[]; seasons: SeasonDef[] };
  hunts?: HuntDef[];
  riftArts?: RiftArtDef[];
  previousRiftCatalog?: { contentVersion: string; zones: ZoneDef[] };
  talentTrees?: TalentTreeDef[];
  previousSkillCatalog?: { contentVersion: string; trees: TalentTreeDef[] };
  /** Previous catalog for finishing fights pinned before the level-tree update. */
  masteryTalentCatalog?: { contentVersion: string; trees: TalentTreeDef[] };
  /** Released Adventure tuning used by in-flight fights and replays. */
  previousAdventureCatalog?: { contentVersion: string; config: ContentConfig; zone: ZoneDef };
  /** Catalog before staged Legendary discoveries and the upper Ashen King retune. */
  previousBuildCatalog?: { contentVersion: string; soloBosses: SoloBossDef[] };
  /** Optional conditions a player may select when rehearsing an Adventure stage. */
  sparringRules?: RuleDef[];
  social?: { dungeons: DungeonDef[]; raids: RaidDef[] };
}

// ---------------------------------------------------------------------------
// Item instances
// ---------------------------------------------------------------------------

/**
 * One owned copy of a catalog item.
 *
 * The optional fields are reserved so rolled stats, modifiers, provenance,
 * upgrades and seasonal state can be added without changing ownership.
 * None of them are used by gameplay in the spike.
 */
export type Tempering = "ember" | "oak" | "vitality" | "legend" | "legend_ember" | "legend_oak";
export type RelicId = "bloodfang" | "thornheart" | "stormglass" | "ashenHourglass" | "moonstone" | "ironSoul" | "executionersEye" | "phoenixFeather";
export type RuneId = "thorns" | "venom" | "embers" | "shelter" | "precision" | "hunger" | "echoes" | "unity";
export interface ItemInstance {
  runes?: RuneId[];
  /** Permanent Wyrdsteel purchases. These flags survive compact saves and snapshots. */
  ancientOrder?: "random" | "piece" | "weapon" | "ring";
  awakened?: true;
  tempering?: Tempering;
  /** Stable, unique, deterministically assigned (per-character sequence). */
  id: number;
  baseId: Id;
  /** Monotonic acquisition order (equals the id in the spike). */
  acquiredSeq: number;
  isNew: boolean;
  /** Permanent ownership-level restriction for formerly shared encounter equipment. */
  boundClassId?: Id;
  rolls?: Record<string, number>;
  modifiers?: Id[];
  provenance?: { source: string; zoneId?: Id; stageIndex?: number; runIndex?: number };
  upgrade?: { level: number };
  seasonal?: { seasonId: Id; state: Record<string, number> };
}

// ---------------------------------------------------------------------------
// Snapshots and replay
// ---------------------------------------------------------------------------

export type ShrineRanks = Partial<Record<"oak" | "edge" | "roots" | "scholar" | "wisdom" | "pathfinder", number>>;
export type MonsterResearchId = "rootAnatomy" | "broodPatterns" | "drakeScales" | "lanternLore" | "basaltHearts"
  | "iceTracks" | "tidalSigns" | "veilSight" | "firstBark";
export type ClassResearchId =
  | "bleedingEdge" | "shieldDiscipline" | "temperedStance" | "breakerRhythm" | "riposte" | "battleScars"
  | "emberMemory" | "mirrorFacets" | "chargedStaff" | "frostRunes" | "wardRenewal" | "twinCinders"
  | "venomReserves" | "forkedFlight" | "deadeyeFocus" | "trailSigns" | "nockSpeed" | "quarryMark"
  | "stoneBreathing" | "dawnReach" | "galeSteps" | "quietGuard" | "hollowResonance" | "rhythmOfRenewal";
export type ChallengeResearchId = "trailReading" | "altarLore" | "campcraft" | "thornGuard" | "endurance"
  | "guardianStudies" | "smelting" | "curseReading" | "hiddenChambers";
export type GeneralBuildId = "keenEdge" | "openingStrike" | "brokenGuard" | "finisherTiming" | "echoControl"
  | "wardWeaving" | "campRecovery" | "lastBreath" | "emberResistance" | "venomResistance" | "cacheAppraisal";
export type ResearchRanks = Partial<Record<ClassResearchId | MonsterResearchId | ChallengeResearchId | GeneralBuildId | "weapon" | "haste" | "precision" | "vitality" | "armor"
  | "healing" | "adventure" | "mastery" | "discovery", number>>;

export type ElderId = "worldtree"|"treasure"|"starfall"|"storm"|"eclipse"|"inferno"|"guardian"|"winter"|"blood"|"pack";
export interface ElderClock {
  /** Permanent, 1–5. Absent for unascended and legacy snapshots. */
  ascension?: number;
  /** Pin the Last Root response for post-tempering fights. */
  rootWard?: true;
  /** Snapshot of the three Library projects in weapon order. Omit at all zeroes. */
  study?: [number, number, number];
  id:ElderId;
  nextMs:number;
  periodMs:number;
  powerBp:number;
  durationMs:number;
  count:number;
  fresh?:true;
  shield100?:number;
}

export interface BuildSnapshot {
  relic?: RelicId;
  elder?:ElderClock[];
  /** Completed combat and stage reward research at the start of this fight. */
  research?: ResearchRanks;
  /** Permanent Waystone Shrine investments at fight start. Absent before the first purchase. */
  shrine?: ShrineRanks;
  characterLevel: number;
  classId: Id;
  /** Mastery XP of the class that fights. */
  masteryXp: number;
  /** Slot -> item instance id. */
  equipment: Partial<Record<SlotId, number>>;
  artifactId: Id | null;
  /** Resolved permanent Artifact bonus at fight start, in basis points. */
  artifactAttackBp?: Bp;
  /** Permanent trial completion for this base class. */
  promoted?: true;
  /** Relic Attack is locked to a seasonal attempt. */
  seasonRelicAttackBp?: Bp;
  talentIds?: Id[];
  /** The first Hunt victory earned a bonus skill point for this class. */
  huntTalentPoint?: true;
  riftArt?: EquippedRiftArt;
}

export interface EncounterRef {
  watchfire?: true;
  resolveRank?: number;
  resolveTraining?: true;
  zoneId: Id;
  stageIndex: number;
  /** Only valid on the source zone's normal boss stage. */
  uniqueId?: Id;
}

/** Everything needed to reproduce one fight exactly. */
export interface FightRecord {
  /** Version 2 adds a snapshotted Artifact bonus. */
  format: "emberbound-fight-record/1" | "emberbound-fight-record/2" | "emberbound-fight-record/3";
  rulesVersion: string;
  contentVersion: string;
  contentHash: string;
  seed: number;
  build: BuildSnapshot;
  /** Every item instance the fight can read (the equipped ones). */
  itemInstances: ItemInstance[];
  encounter: EncounterRef;
  /** Authoritative time of the player's optional Channel Mana input in Adventure. */
  surgeAtMs?: number;
  /** HP at fight start, x100. null = full HP. */
  startHp100: number | null;
  /** Active rule ids, resolved when the fight started. Part of the content snapshot. */
  activeRuleIds: Id[];
}

/** A single Solo Boss attempt, pinned to the boss content and the equipped build. */
export interface BossFightRecord extends Omit<FightRecord, "format" | "encounter" | "surgeAtMs"> {
  format: "emberbound-boss-fight-record/1";
  encounter: { bossId: Id; tier: number };
  startHp100: null;
}

export type CombatRecord = FightRecord | BossFightRecord;

export interface PartyMemberSnapshot {
  profileId: Id;
  revision: number;
  build: BuildSnapshot;
  itemInstances: ItemInstance[];
}

export interface PartyFightRecord {
  /** Guild raid training captured at entry. Earlier records have no guild bonus. */
  guildTraining?: number;
  format: "emberbound-party-fight-record/1";
  contentHash: string;
  seed: number;
  members: [PartyMemberSnapshot, PartyMemberSnapshot, PartyMemberSnapshot, ...PartyMemberSnapshot[]];
  encounter: { kind: "dungeon" | "raid"; id: Id; wave: number };
}

export interface AdventureStanding {
  title?: string;
  profileId: string;
  displayName: string;
  zoneId: string;
  stage: number;
  cleared: boolean;
  rank: number;
  clanName?: string;
}

/** Visible equipment and training only. No inventory or item instance IDs. */
export interface ClanBuild {
  classId: string;
  level: number;
  masteryRank: number;
  stats: { hp: number; attack: number; armor: number; attackRateMilli: number; critBp: number };
  equipment: Partial<Record<SlotId, string>>;
  talentIds: string[];
  riftArt?: EquippedRiftArt;
  promoted?: boolean;
  artifactAttackBp?: number;
}

export interface ClanMember {
  frame?: string;
  title?: string;
  buildKey?: string;
  name: string;
  level: number;
  classId: string;
  leader: boolean;
}

/** Only shared with the character, mutual friends and current clanmates. */
export interface SocialHero extends ClanMember {
  id: string;
  friend: boolean;
  clanName?: string;
  sharing: boolean;
  online: boolean;
  minutesAway: number | null;
}

export interface RaidLobbyView {
  round: number;
  players: { id: string; name: string; level: number; classId: string; ready: boolean }[];
  checkId?: string;
  canLead: boolean;
  last?: { damage100: number; adds: number; size: number; phase: number };
}

export type FightOutcome = "victory" | "defeat" | "timeout";

/** Authoritative combat event. All numbers are integers. */
export interface CombatEvent {
  t: number;
  /**
   * A lethal strike that consumed the Phoenix Feather carries `phoenix:1`.
   * "ward" (C2): the hero's ward changed by a gain (`amt`, `via` = mechanic id); `ward` = ward after it.
   * With a ward in the kit, "hit" and "tick" events on the hero also carry `abs` (absorbed by the ward)
   * and `ward` (ward left); `eff` stays the HP actually lost. Without a ward these fields are absent.
   */
  type: "spawn" | "attack" | "hit" | "heal" | "status" | "status_end" | "tick" | "death" | "end" | "ward";
  [key: string]: number | string;
}

export type { ForgeConfig, ForgeInput, ForgeReceipt, ForgeState, ForgeMode } from "./forge";
