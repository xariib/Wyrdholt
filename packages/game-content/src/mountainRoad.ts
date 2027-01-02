import type { ContentSnapshot, EnemyArchetypeDef, ZoneDef } from "@emberbound/shared-types";
import { makeItem } from "./uniqueClassGear";
import { classUniqueRecipes } from "./uniqueClassRecipes";
import { withMoonveilRegalia } from "./roadGear";

type Crossing = {
  id:string; after:string; name:string; description:string;
  enemies: EnemyArchetypeDef[]; packs:string[]; hp:number; damage:number; level:number;
  eliteXp:number; bossXp:number; baseXp:number; encounter: Omit<NonNullable<ZoneDef["uniqueEncounter"]>,"lootPool"|"classLootPools">;
  school:string; relics:string[]; hunt:{hp:number; damage:number; xp:number; mastery:number; gold:number};
  dress:(prior:ContentSnapshot)=>ContentSnapshot;
};

function foe(id:string,name:string,hpWeight:number,damageWeight:number,armor:number,attackRateMilli:number,
  damageType:EnemyArchetypeDef["damageType"]="physical"): EnemyArchetypeDef {
  return { id,name,sprite:id,hpWeight,damageWeight,armor,attackRateMilli,damageType };
}

function crossing(prior:ContentSnapshot, contentVersion:string, spec:Crossing):ContentSnapshot {
  const {id,encounter,level,after,hunt} = spec;
  const previous = prior.zones.find(z=>z.id===after)!;
  const model = prior.zones.find(z=>z.id==="darkwood")!;
  const dressed = spec.dress(prior);
  const items = dressed.items.slice();
  const classLootPools: Record<string,string[]> = {};
  const recipes = classUniqueRecipes(spec.school)!;
  const rewards: Record<string,string> = {};
  const helms: Record<string,string> = {};
  const knight = spec.enemies[3]!;
  const huntId = "hunt_"+encounter.id;
  for (const cls of Object.keys(recipes) as (keyof typeof recipes)[]) {
    classLootPools[cls] = recipes[cls].map(([key,,trait,role,stats,rule],i) => {
      const item = makeItem(id,encounter.id,cls,"epic",level,i,
        [key,spec.relics[i]+" of the "+({warrior:"Guard",mage:"Seer",monk:"Pilgrim",ranger:"Scout"})[cls],spec.name.split(" ")[0]+" · "+trait,role,stats,rule]);
      items.push(item);
      return item.id;
    });
    const gloves = items.find(i=>i.roadZoneId===id && i.classId===cls && i.slot==="gloves")!;
    gloves.huntId=huntId;
    rewards[cls]=gloves.id;
    const helm = items.find(i=>i.roadZoneId===id && i.classId===cls && i.slot==="head")!;
    helm.huntId="hunt_"+knight.id;
    helms[cls]=helm.id;
  }
  const zone:ZoneDef = {
    ...model,id,name:spec.name,background:id,description:spec.description,order:previous.order+1,rewardOrder:3,unlocks:previous.unlocks,
    road:{eliteXp:spec.eliteXp,bossXp:spec.bossXp},
    stageRewards:{...model.stageRewards,xpBase:spec.baseXp},
    cache:{...model.cache,xp:spec.baseXp*10,mastery:level*2},firstClearGold:level*30,
    lootTableId:id+"_farm",bossLootTableId:id+"_boss",cacheLootTableId:id+"_cache",
    stages:model.stages.map((s,index)=>({
      ...s,level:level-5+Math.floor(index/4)+(index===19?1:0),
      enemies:Array.from(spec.packs[index]!,letter=>spec.enemies["abcde".indexOf(letter)]!.id),
      hpBudget:Math.round(s.hpBudget*spec.hp/100),dpsBudget100:Math.round(s.dpsBudget100*spec.damage/100),
      ...(s.role==="boss" && {levelPressure:{level,damageBpPerLevel:1500}}),
    })),
    uniqueEncounter:{...encounter,lootPool:[],classLootPools},
  };
  return {...dressed,contentVersion,items,
    previousEnemyCatalog:{contentVersion:prior.contentVersion,zones:prior.zones,items:prior.items,gearSets:prior.gearSets,
      enemies:prior.enemies,hunts:prior.hunts,lootTables:prior.lootTables,previousEnemyCatalog:prior.previousEnemyCatalog},
    zones:prior.zones.flatMap(z=>z===previous?[{...z,unlocks:[id]},zone]:
      z.order>previous.order && !z.hidden?[{...z,order:z.order+1,rewardOrder:z.rewardOrder??z.order}]:[z]),
    enemies:[...prior.enemies,...spec.enemies],
    lootTables:[...prior.lootTables,...prior.lootTables.filter(t=>t.id.startsWith("darkwood_")).map(t=>({...t,id:t.id.replace("darkwood",id)}))],
    hunts:[...prior.hunts!,{boss:{id:huntId,name:encounter.name,sprite:encounter.sprite,unlockZoneId:id,
      attackRateMilli:spec.enemies[4]!.attackRateMilli,armor:level-10,damageType:spec.enemies[4]!.damageType,
      tiers:[{hpBudget:hunt.hp,dpsBudget100:hunt.damage}]},dailySlot:0,rewards,xp:hunt.xp,mastery:hunt.mastery,gold:hunt.gold},
      {boss:{id:"hunt_"+knight.id,name:knight.name,sprite:knight.sprite,unlockZoneId:id,attackRateMilli:knight.attackRateMilli,
        armor:knight.armor,damageType:knight.damageType,tiers:[{hpBudget:hunt.hp,dpsBudget100:hunt.damage}]},
        dailySlot:1,rewards:helms,xp:hunt.xp,mastery:hunt.mastery,gold:hunt.gold}],
  };
}

export function moonveil(prior:ContentSnapshot,version:string) {
  return crossing(prior,version,{
    id:"moonveil_marsh",after:"darkwood",name:"Moonveil Marsh",dress:withMoonveilRegalia,
    description:"Cross the moonlit causeway. The Mire Queen strikes with magic behind a pair of moths. Bring a sweeping attack.",
    enemies:[foe("reed_toad","Reed Toad",11,9,6,890),foe("veil_moth","Veil Moth",5,11,1,1320,"magic"),
      foe("fen_lancer","Fen Lancer",14,12,8,1050),foe("mire_knight","Mire Knight",22,13,13,740),
      foe("mire_queen","The Mire Queen",35,24,7,960,"magic")],
    packs:["a","bb","ba","ca","d", "ac","abb","cc","bac","db", "cb","caa","bcc","bab","dab", "cca","bbb","acb","ccb","ebb"],
    hp:145,damage:116,level:20,eliteXp:35000,bossXp:180000,baseXp:65,
    encounter:{id:"moon_heron",name:"Moon Heron",sprite:"moon_heron",hpBp:12900,damageBp:9500,
      description:"It drinks its reflection once at half health, restoring 12% of its life.",
      behavior:{kind:"rekindle",thresholdBp:5000,healBp:1200}},
    school:"darkwood",relics:["Reed Fang","Tidecaller","Moon Crown","Silt Coat","Mist Mantle","Hook","Plumes","Waders","Dewdrop","Silver Loop"],
    hunt:{hp:6700,damage:2100,xp:5600,mastery:610,gold:320},
  });
}
