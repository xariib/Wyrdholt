import { moonveil, ironroot } from "./mountainRoad";
import { FORGE_V1 } from "./forge";
import { worldtree } from "./worldtree";
import { withThornbound } from "./thornbound";
import { withAncientForge } from "./ancientForge";
import { hollowRealm } from "./hollowRealm";
import { sunkenKingdom } from "./sunkenKingdom";
import { frostveil } from "./frostveil";
import { GEAR_SETS, withGearSets } from "./gearSets";
import { withDailyChallenges } from "./dailyChallenges";
import { withWeaponForms } from "./weaponForms";
import type { ContentConfig, ContentSnapshot, RarityDef, RuleDef } from "@emberbound/shared-types";
import { extendProgression } from "./overhaul";
import { withClassWardrobes } from "./classWardrobes";
import { withUniqueEncounters } from "./uniqueEncounters";
import { withClassUniqueRewards } from "./uniqueClassGear";
import { PREVIOUS_SOLO_BOSSES, SOLO_BOSSES } from "./bosses";
import { CLASSES, mageTrack, monkTrack, rangerTrack, warriorTrack } from "./classes";
import { ENEMIES } from "./enemies";
import { ITEMS } from "./items";
import { HUNTS, HUNT_ITEMS, RIFT_HUNTS } from "./hunts";
import { RIFT_ARTS } from "./riftArts";
import { TALENT_TREES as MASTERY_TREES } from "./masteryTalents";
import { TALENT_TREES } from "./talents";
import { statTracksFor } from "./statTraining";
import { LONG_TERM } from "./longTerm";
import { SOCIAL } from "./social";
import { LEVEL_XP_STEPS } from "./progression";
import { LOOT_TABLES, PREVIOUS_ASHEN, PRE_RIFT_ZONES, ZONES } from "./zones";

export { DEV_SAMPLE_ITEMS } from "./items";
export { VILLAGE_CHAPTERS, type VillageChapter } from "./village";

/**
 * Emberbound content (data only).
 *
 * Values marked PROVISIONAL were not available from the supplied milestone reports
 * (the Godot content files were not accessible). Everything is data, so tuning
 * needs no game-core change.
 *
 * Sources:
 * - Mastery unlocks and parameters: MASTERY_AUDIT.md
 * - Run structure, recovery, caches: ADVENTURE_MILESTONE.md
 * - Loot rarity weights and item names: PROGRESSION_BALANCE.md
 * - Pacing (XP/mastery tables, budgets, drop chances): C1 design, docs/design/C1_ADVENTURE.md
 */

import { buildChoices, tunedSet } from "./buildChoices";
import { specialize } from "./specializations";
import { vaultEquipment } from "./social";
import { withBossPhases } from "./bossPhases";
import { withPathIdentity } from "./pathIdentity";
export const CONTENT_VERSION = "emberbound-content/0.43.0-resolve";

const config: ContentConfig = {
  recoveryBp: 1_800, // 18% of max HP after non-final victories (ADVENTURE_MILESTONE)
  restMs: 1_200, // ordinary intermission (ZONE_RUNS)
  completionRestMs: 2_000,
  defeatRestMs: 6_000,
  maxFightMs: 120_000,
  offlineCapMs: 24 * 60 * 60 * 1_000, // a full day away is simulated (C1 retune, 21 Sep 2026; was 8 h)
  critMultiplierBp: 15_000,
  damageVarianceBp: 700, // +/-7% (MASTERY_AUDIT survival protocol)
  minDamage100: 100,
  heroFirstAttackMs: 450,
  enemyStaggerMs: 180,
  minAttackIntervalMs: 120,
  levelXp: { steps: LEVEL_XP_STEPS },
  maxCharacterLevel: 30,
  masteryStageBase10: 20, // round(2 + 0.4 x stage level) (ADVENTURE_MILESTONE)
  masteryStagePerLevel10: 4,
  masteryBossMultiplier: 3,
  notableOfflineMax: 3,
  // C1: stage drops scale down for victories shorter than 10 s (T2/T3: no loot floods
  // from farming trivial content). At-level normal fights last ~8–12 s.
  lootFullChanceMs: 10_000,
};

const rarities: RarityDef[] = [
  { id: "common", name: "Common", order: 0, color: "#b9b3a6", notable: false },
  { id: "uncommon", name: "Uncommon", order: 1, color: "#6fbf5a", notable: false },
  { id: "rare", name: "Rare", order: 2, color: "#4f8fe6", notable: true },
  { id: "epic", name: "Epic", order: 3, color: "#a45ee5", notable: true },
  { id: "legendary", name: "Legendary", order: 4, color: "#e8a13a", notable: true },
];

const rules: RuleDef[] = [
  { id: "test_enemy_hp_150", name: "Test: Hardy Foes", kind: "enemy_hp_bp", valueBp: 15_000, testOnly: true },
  { id: "test_enemy_soft", name: "Test: Soft Hits", kind: "enemy_damage_bp", valueBp: 100, testOnly: true },
  { id: "test_enemy_tough", name: "Test: Iron Hide", kind: "enemy_hp_bp", valueBp: 400_000, testOnly: true },
  {
    id: "test_windowed_embers",
    name: "Test: Windowed Embers",
    kind: "dot_damage_bp",
    valueBp: 20_000,
    testOnly: true,
    availability: { startMs: 1_000_000, endMs: 2_000_000 },
  },
];

const prior: ContentSnapshot = {
  contentVersion: "emberbound-content/0.15.0-skill-paths",
  config: { ...config, lateAdventureXp: { fromLevel: 25, rateBp: 5_400 } },
  rarities,
  classes: CLASSES,
  masteryTracks: [monkTrack, mageTrack, warriorTrack, rangerTrack],
  items: [...ITEMS, ...HUNT_ITEMS],
  enemies: ENEMIES,
  zones: ZONES,
  lootTables: LOOT_TABLES,
  rules,
  // Every class earns its equipment through play. Keep the explicit class-gear
  // map for compatibility with older catalogs, but grant no starting items.
  starterItems: [],
  starterWeapons: {},
  soloBosses: SOLO_BOSSES,
  longTerm: LONG_TERM,
  social: SOCIAL,
  hunts: [...HUNTS, ...RIFT_HUNTS],
  riftArts: RIFT_ARTS,
  previousRiftCatalog: { contentVersion: "emberbound-content/0.13.0-build-progression", zones: PRE_RIFT_ZONES },
  talentTrees: TALENT_TREES.map(tree => ({ ...tree, statTracks: statTracksFor(tree.classId) })),
  previousSkillCatalog: { contentVersion: "emberbound-content/0.14.0-rift-hunts", trees: TALENT_TREES },
  masteryTalentCatalog: { contentVersion: "emberbound-content/0.10.0-hunts-and-talents", trees: MASTERY_TREES },
  previousAdventureCatalog: { contentVersion: "emberbound-content/0.11.0-level-skills", config, zone: PREVIOUS_ASHEN },
  previousBuildCatalog: { contentVersion: "emberbound-content/0.12.0-adventure-pacing", soloBosses: PREVIOUS_SOLO_BOSSES },
  sparringRules: [
    { id: "sparring_endurance", name: "Endurance · 8× enemy HP", kind: "enemy_hp_bp", valueBp: 80_000 },
    { id: "sparring_onslaught", name: "Onslaught · 3× enemy damage", kind: "enemy_damage_bp", valueBp: 30_000 },
  ],
};

const encounters = withUniqueEncounters(extendProgression(prior, "emberbound-content/0.16.0-progression"), "emberbound-content/0.20.0-zone-encounter-rarity");
const wardrobes = withClassWardrobes(encounters, "emberbound-content/0.21.0-encounters-and-wardrobes");
const sharedUniques: ContentSnapshot = {
  ...wardrobes,
  previousEquipmentCatalog: {
    ...wardrobes.previousEquipmentCatalog!,
    encounterVariants: [
      { contentVersion: "emberbound-content/0.19.0-class-wardrobes", encounterContentVersion: encounters.previousPreparedUniquePools!.contentVersion },
      { contentVersion: "emberbound-content/0.21.0-wardrobes-with-offline-pool", encounterContentVersion: encounters.previousOfflineUniquePools!.contentVersion },
    ],
  },
};
const preparedClassUniques = withClassUniqueRewards(sharedUniques, "emberbound-content/0.22.0-class-unique-encounters");
const { preparationMs: _preparation, ...uniqueTuning } = preparedClassUniques.config.uniqueEncounters!;
const priorChallenges: ContentSnapshot = {
  ...preparedClassUniques,
  contentVersion: "emberbound-content/0.24.0-loot-rules",
  forgeConfig: FORGE_V1,
  previousLootCatalog: { contentVersion: "emberbound-content/0.23.0-sudden-encounters",
    lootTables: preparedClassUniques.lootTables, zones: preparedClassUniques.zones },
  lootTables: preparedClassUniques.lootTables.map(table => table.id.endsWith("_cache") ? table :
    { ...table, dropChanceBp: Math.round(table.dropChanceBp * 4 / 5) }),
  zones: preparedClassUniques.zones.map(zone => zone.cache.repeatRollChanceBp === undefined ? zone :
    { ...zone, cache: { ...zone.cache, repeatRollChanceBp: Math.round(zone.cache.repeatRollChanceBp * 4 / 5) } }),
  config: { ...preparedClassUniques.config, uniqueEncounters: { ...uniqueTuning, strengthBp: { min: 15_000, max: 17_500 } } },
  previousPreparedClassUniques: {
    contentVersion: preparedClassUniques.contentVersion,
    tuning: preparedClassUniques.config.uniqueEncounters!,
  },
};

export { FORGE_V1 } from "./forge";

const previousSeason: ContentSnapshot = withDailyChallenges({
  ...priorChallenges,
  contentVersion: "emberbound-content/0.25.0-sets-and-challenges",
  previousChallengeCatalog: priorChallenges,
  gearSets: GEAR_SETS,
  items: withWeaponForms(withGearSets(priorChallenges.items)),
});

const elderRoot: ContentSnapshot = {
  ...previousSeason, contentVersion: "emberbound-content/0.27.0-elder-root", previousChallengeCatalog: previousSeason,
  previousEnemyCatalog: { contentVersion: "emberbound-content/0.26.0-specializations", enemies: previousSeason.enemies },
  enemies: previousSeason.enemies.map(enemy => enemy.id === "sproutling" ? {
    ...enemy, rootHeal: { bossId: "elder_root", telegraphMs: 2000, pulseTimesMs: [6000, 12000, 18000], healBp: 100 },
  } : enemy),
  talentTrees: previousSeason.talentTrees!.map(specialize),
  gearSets: GEAR_SETS.map(tunedSet),
  items: [...previousSeason.items.map(buildChoices), ...vaultEquipment(previousSeason.items)],
};

// Talent IDs are persistent. Historical fights need the definition that was
// active at lock-in, including both Hunt options and the level 40 mechanic.
const identity: ContentSnapshot = {
  ...withPathIdentity(withBossPhases(elderRoot)),
  contentVersion: "emberbound-content/0.28.0-class-identity",
  previousEnemyCatalog: {
    contentVersion: elderRoot.contentVersion,
    enemies: elderRoot.enemies,
    soloBosses: elderRoot.soloBosses,
    talentTrees: elderRoot.talentTrees,
    previousEnemyCatalog: elderRoot.previousEnemyCatalog,
  },
};

const kingdom = sunkenKingdom(frostveil(identity, "emberbound-content/0.29.0-frostveil"), "emberbound-content/0.30.0-sunken-kingdom");
const hollow = hollowRealm(kingdom, "emberbound-content/0.31.0-hollow-realm");
const tree = worldtree(hollow, "emberbound-content/0.32.0-worldtree");
const paths = withThornbound(tree, "emberbound-content/0.33.0-four-paths");
const ancient = withAncientForge(paths, "emberbound-content/0.34.0-ancient-forge");

const road: ContentSnapshot = {
  ...ancient, contentVersion: "emberbound-content/0.35.0-ashen-road",
  previousEnemyCatalog: {
    contentVersion: ancient.contentVersion, zones: ancient.zones, enemies: ancient.enemies,
    previousEnemyCatalog: ancient.previousEnemyCatalog,
  },
  zones: ancient.zones.map(zone => {
    if (zone.id === "darkwood") return { ...zone, road: { eliteXp: 20000, bossXp: 120000 } };
    const fen = zone.id === "wisp_fen";
    if (!fen && zone.id !== "ashen_mountains") return zone;
    return {
      ...zone, ...(!fen && { road: { eliteXp: 100000, bossXp: 300000 } }),
      stages: zone.stages.map(stage => ({
        ...stage,
        hpBudget: fen ? Math.round(stage.hpBudget * 88 / 100) : stage.hpBudget,
        ...(stage.levelPressure && { levelPressure: { level: 25, damageBpPerLevel: 1500 } }),
      })),
    };
  }),
};

const pass = ironroot(moonveil(road, "emberbound-content/0.36.0-moonveil"), "emberbound-content/0.37.0-ironroot");

// Pin the command boundary for older cloud journals. No encounter values change.
const firstDays: ContentSnapshot = {
  ...pass, contentVersion: "emberbound-content/0.38.0-first-days",
  previousEnemyCatalog: { contentVersion:pass.contentVersion, enemies:pass.enemies, zones:pass.zones,
    previousEnemyCatalog:pass.previousEnemyCatalog },
};

function revise(prior: ContentSnapshot, contentVersion: string, zones: ContentSnapshot["zones"]): ContentSnapshot {
  return { ...prior, contentVersion, zones, previousEnemyCatalog: {
    contentVersion: prior.contentVersion, enemies: prior.enemies, zones: prior.zones,
    previousEnemyCatalog: prior.previousEnemyCatalog,
  }};
}

// Levels 25–39. Return to the long-term rate at 40 without repricing earned levels.
const journeyXp = { from: 25, rates: [
  23000, 22800, 22600, 22400, 22200, 22000, 21500, 21000, 20000, 18500,
  16500, 14200, 11900, 9600, 7400,
], classBp: { warrior: 13000, mage: 11500, ranger: 10000, monk: 10000 } };

const journey = revise(firstDays, "emberbound-content/0.39.0-long-road",
  firstDays.zones.map(z => z.hidden || z.id === "greenfields" ? z : { ...z, journeyXp }));

const crossings = revise(journey, "emberbound-content/0.40.0-crossings", journey.zones.map(z=>{
  if(z.id==="darkwood") return { ...z, stages:z.stages.map(s=>s.role!=="boss" ? s :
    {...s,levelPressure:{level:15,damageBpPerLevel:3700}}) };
  const marsh=z.id==="moonveil_marsh";
  if(!marsh && z.id!=="ironroot_pass") return z;
  const target=marsh?19:24;
  return { ...z, crossingRewards:[{clears:3,slot:"gloves" as const},{clears:10,slot:"head" as const}],
    stages:z.stages.map(s=>{
      const boss=s.role==="boss";
      if(!boss && s.role!=="elite")return s;
      const level=boss?target:target-4+Math.floor(s.index/5);
      return {...s, hpBudget:Math.round(s.hpBudget*(boss?119:108)/100),
        levelPressure:{level,damageBpPerLevel:boss?(marsh?11000:18000):6000}};
    })};
}));

const wardens = revise(crossings, "emberbound-content/0.41.0-wardens", crossings.zones.map(z=>{
  if(!["frostveil_peaks","sunken_kingdom","hollow_realm","worldtree"].includes(z.id)) return z;
  const heavy=z.id==="frostveil_peaks" || z.id==="hollow_realm";
  return {...z, bossGuardBp:{ warrior:heavy?2400:2000, ranger:heavy?1600:1800, mage:500 }};
}));

// Each tier has three patrols before the last guardian. The old Farm remains safe.
const passes: Record<string,number[]> = {
  ashen_mountains:[21,22,23,24], wisp_fen:[24,25,26,27],
  cinder_spire:[27,28,29,30], frostveil_peaks:[29,30,31,32],
  sunken_kingdom:[32,33,34,35], hollow_realm:[35,36,37,38],
  worldtree:[37,38,39,40],
};
// Recalibrated against the complete four-class runs. Keep 0.39–0.41 for saved fights.
const journeyCurve = {...journeyXp,rates:[
  17500,17300,17100,16800,16500,16000,15500,14900,14200,13400,
  12300,11000,9500,8200,6900,
]};
const watchfires = revise(wardens, "emberbound-content/0.42.0-watchfires", wardens.zones.map(base=>{
  const z=base.journeyXp ? {...base,journeyXp:journeyCurve} : base;
  const levels=passes[z.id];
  if(!levels) return z;
  return {...z,watchfires:levels.map((level,i)=>({
    stage:5*(i+1),level,pressureBp:i===3?24000:15000,
    gold:z.order*(i+1)*500,mastery:z.order*(i+1)*100,
  }))};
}));

export const CONTENT = revise(watchfires, CONTENT_VERSION, watchfires.zones.map(z=>
  !z.hidden && z.stages.length===20 ? {
    ...z, resolve:true as const,
    ...(z.watchfires && ["cinder_spire","frostveil_peaks","sunken_kingdom","hollow_realm","worldtree"].includes(z.id) && {
      watchfires:z.watchfires.map(f=>f.stage===20 ? f : {...f,pressureBp:25000,hpPressureBp:10000}),
    }),
  } : z));
