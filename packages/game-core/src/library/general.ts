import type { BuildSnapshot, GeneralBuildId, MechanicDef } from "@emberbound/shared-types";
export type { GeneralBuildId } from "@emberbound/shared-types";

function study(category:"Library"|"Combat"|"Survival"|"Economy", name:string, effect:string, baseGold:number) {
  return { category,name,effect,baseGold,maxLevel:5 };
}

export const GENERAL_PROJECTS = {
  marginalNotes: study("Library","Marginal Notes","+3% research speed for levels 1–5",400),
  twinLecterns: study("Library","Twin Lecterns","+1% research speed per unlocked slot after the first",1000),
  dustPreservation: study("Library","Dust Preservation","+3% duration for new Aether Dust boosts",900),
  keenEdge: study("Combat","Keen Edge","+2.5 percentage points to critical damage",700),
  openingStrike: study("Combat","Opening Strike","First hit on each new target adds 4% of attack as physical damage if it survives",500),
  brokenGuard: study("Combat","Broken Guard","Direct hits ignore 2 more percentage points of enemy armor",700),
  finisherTiming: study("Combat","Finisher Timing","+2% direct damage against foes at or below 20% HP",900),
  echoControl: study("Combat","Echo Control","Every sixth hit adds 4% of attack as magic damage",1000),
  wardWeaving: study("Survival","Ward Weaving","Start with 1% HP as ward. Every eighth attack adds 0.25% of attack",900),
  campRecovery: study("Survival","Camp Recovery","Recover 1% more maximum HP between Adventure stages",500),
  lastBreath: study("Survival","Last Breath","Once per fight, recover 1.5% HP on surviving a strike that takes you to 25% HP or lower",800),
  emberResistance: study("Survival","Ember Resistance","Take 2% less direct magic damage",600),
  venomResistance: study("Survival","Venom Resistance","Take 3% less enemy damage over time",600),
  salvageSorting: study("Economy","Salvage Sorting","+1 Forge Scrap from each salvaged Legendary or Mythic item",900),
  cacheAppraisal: study("Economy","Cache Appraisal","+4% Adventure cache Gold, excluding first-clear bonuses",800),
  expeditionStores: study("Economy","Expedition Stores","+2 Forge Scrap per Expedition Supplies route",1000),
  villageTrade: study("Economy","Village Trade","−2% Gold at the Black Market and Travelling Merchant",1500),
} as const;
export type GeneralResearchId = keyof typeof GENERAL_PROJECTS;
export const GENERAL_IDS = Object.keys(GENERAL_PROJECTS) as GeneralResearchId[];
export const GENERAL_BUILD_IDS = ["keenEdge","openingStrike","brokenGuard","finisherTiming","echoControl",
  "wardWeaving","campRecovery","lastBreath","emberResistance","venomResistance","cacheAppraisal"] as const satisfies readonly GeneralBuildId[];

export function generalProject(id:string): id is GeneralResearchId {
  return Object.hasOwn(GENERAL_PROJECTS,id);
}

export interface CombatStudy {
  critBonusBp:number;
  magicReductionBp:number;
  dotReductionBp:number;
}

/** Add techniques after class upgrades. These cannot grant another basic attack,
 * replay another cooldown, stack an extra action, or trigger themselves. */
export function applyGeneralStudies(build:BuildSnapshot, add:(name:string,m?:MechanicDef)=>void): CombatStudy|undefined {
  const ranks=build.research;
  if (!ranks || !GENERAL_BUILD_IDS.some(id=>ranks[id])) return;
  for (const key of GENERAL_BUILD_IDS) {
    const n=ranks[key];
    if (!n || key==="cacheAppraisal" || key==="campRecovery") continue;
    const id="study_"+key;
    let mechanic:MechanicDef|undefined;
    switch(key) {
      case "openingStrike": mechanic={kind:"opening_strike",id,potencyBp:400*n,damageType:"physical"}; break;
      case "brokenGuard": mechanic={kind:"armor_pierce",id,pierceBp:200*n}; break;
      case "finisherTiming": mechanic={kind:"execute",id,thresholdBp:2000,bonusBp:200*n}; break;
      case "echoControl": mechanic={kind:"nth_hit_extra_damage",id,every:6,potencyBp:400*n,damageType:"magic"}; break;
      case "wardWeaving": mechanic={kind:"ward",id,startBp:100*n,capBp:100*n,every:8,potencyBp:25*n}; break;
      case "lastBreath": mechanic={kind:"health_threshold",id,thresholdBp:2500,healBp:150*n}; break;
    }
    add(GENERAL_PROJECTS[key].name,mechanic);
  }
  if (ranks.keenEdge || ranks.emberResistance || ranks.venomResistance) return {
    critBonusBp:250*(ranks.keenEdge??0),
    magicReductionBp:200*(ranks.emberResistance??0),
    dotReductionBp:300*(ranks.venomResistance??0),
  };
}
