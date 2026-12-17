// node --import tsx tools/sim/builds.mjs
import {writeFileSync,mkdirSync} from "node:fs";
import {CONTENT} from "@emberbound/game-content";
import {SLOT_ORDER} from "@emberbound/shared-types";
import {ContentIndex,buildEncounter,combineRuleEffects,simulateFight,NULL_SINK,createInstance,createProfile,heroStatsFor,TALENT_TIER_LEVELS} from "@emberbound/game-core";
import {buildWaveEnemies} from "../../packages/game-core/src/encounter/budget.ts";
const content=new ContentIndex(CONTENT);
const old=content.forFightVersion(CONTENT.previousChallengeCatalog.contentVersion);
const effects=combineRuleEffects(content,[]);
const folder="tools/smoke/out/builds-review";
mkdirSync(folder,{recursive:true});
const forkStudy=process.argv.includes("--forks");
const sharedStudy=process.argv.includes("--shared");
const rows=[],kits={},trials={};
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
const median=a=>a.length?a.sort((x,y)=>x-y)[Math.floor(a.length/2)]:null;
const paired=(a,b)=>{
  const d=a.map((x,i)=>x-b[i]),avg=mean(d);
  return [avg,1.96*Math.sqrt(mean(d.map(n=>(n-avg)**2))/(d.length-1))].map(x=>+x.toFixed(3));
};
const classes={mage:["glassfire","seed","husk"],monk:["stillbell","clover","fallow"],warrior:["anvilwatch","bark","thorn"],ranger:["thornrunner","hay","vetch"]};
for(const [cls,[set,a,b]] of Object.entries(classes)) {
  const available=CONTENT.items.filter(i=>i.classId===cls&&!i.promotionBase);
  const piece=(set,slot,tier)=>available.find(i=>i.slot===slot&&i.gearSetId===set&&(!tier||i.rarity===tier));
  const six=SLOT_ORDER.map(s=>piece(set,s));
  const replace=(...items)=>six.map(i=>items.find(j=>j.slot===i.slot)??i);
  const independent=[a,b].map(id=>content.item("unique_greenfields_"+cls+"_"+id));
  const hybrid=replace(...independent);
  const vault=replace(...available.filter(i=>i.dungeonId));
  const hunt=replace(available.find(i=>i.huntId&&!i.signature));
  const dual=replace(...independent.map(i=>piece("bulwark",i.slot,six.find(j=>j.slot===i.slot).rarity)));
  const trio=SLOT_ORDER.map((s,i)=>piece(["precision","tempo","bulwark"][i>>1],s,six[i].rarity));
  const free=SLOT_ORDER.map((s,i)=>available.find(j=>!j.gearSetId&&!j.signature&&!j.huntId&&!j.uniqueZoneId&&!j.dungeonId&&j.slot===s&&j.rarity===six[i].rarity));
  const builds={six,hybrid,disabled:hybrid,dual,trio,vault,hunt,free,previous:six,previousHybrid:hybrid};
  for(let i=0;i<4;i++) {
    builds["path"+i]=six;
    builds["path"+i+"Hybrid"]=hybrid;
    if(forkStudy) {
      builds["path"+i+"Peal"]=six;
      builds["path"+i+"PealHybrid"]=hybrid;
    }
  }
  builds.split=replace(...independent,...six.filter(i=>!independent.some(j=>j.slot===i.slot)).slice(0,2).map(i=>piece("tempo",i.slot,i.rarity)));
  if(cls==="monk") builds.steady=replace(independent[1],piece("bulwark","boots","rare"));
  if(sharedStudy) for(const key of ["precision","tempo","bulwark"]) {
    const full=six.map(i=>piece(key,i.slot,i.rarity));
    builds[key]=full;
    builds[key+"Hybrid"]=full.map(i=>independent.find(j=>j.slot===i.slot)??i);
  }
  kits[cls]=Object.fromEntries(Object.entries(builds).map(([k,list])=>[k,list.map(i=>i.id)]));
  for (const [level,zone] of [[10,"greenfields"],[22,"darkwood"],[40,"ashen_mountains"],[40,"cinder_spire"]]) {
    const z=content.zone(zone), last=z.stages.at(-1), elite=z.stages.find(s=>s.role==="elite"),pack=z.stages.find(s=>s.enemies.length>=3&&s.role==="normal")??z.stages[3];
    for(const [name,list] of Object.entries(builds)) {
      if(sharedStudy && !/^(tempo|precision|bulwark)/.test(name)) continue;
      if(forkStudy && !name.startsWith("path")) continue;
      if (name.startsWith("path") && zone!=="ashen_mountains") continue;
      const defs=name.startsWith("previous")?old:content;
      const profile=createProfile(defs,{name:"Test",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:1,nowWallMs:0});
      profile.character.level=level;profile.character.xp=defs.levelTotals[level-1];
      profile.character.masteryXp[cls]=defs.masteryTotals(defs.classDef(cls).masteryTrackId)[Math.floor(level/2)-1];
      const tree=defs.talentTrees.get(cls);
      const branch=tree.branches[name.startsWith("path")?Number(name[4]):cls==="mage"||cls==="monk"?1:0];
      const count=defs===old?[2,8,16,30,32,36].filter(n=>n<=level).length:TALENT_TIER_LEVELS.filter(n=>n<=level).length;
      profile.character.talents={[cls]:[...branch.nodes.slice(0,name.startsWith("path")?14:count).map((n,i)=>name.includes("Peal")&&i===7?n.alternative:n),...(name.startsWith("path")?[branch.hunt[0]]:[]),...tree.statTracks[0].ranks.slice(0,level)].map(n=>n.id).sort()};
      if (name.startsWith("path")) profile.character.huntTalentClasses=[cls];
      for (const item of list) profile.equipment[item.slot]=createInstance(profile,item.id,{isNew:false}).id;
      const hero=heroStatsFor(profile,defs);
      if(name==="disabled"){
        const remove=independent.flatMap(i=>i.effect.mechanics.map(m=>m.id));
        hero.mechanicSources=hero.mechanicSources.filter((_,i)=>!remove.includes(hero.mechanics[i].id));
        hero.mechanics=hero.mechanics.filter(m=>!remove.includes(m.id));
      }
      for(const scenario of ["pack","elite","boss","unique","vault"]) {
        const results=[];
        for(let seed=4001;seed<=4300;seed++) {
          const stage=scenario==="pack"?pack:scenario==="elite"?elite:last;
          const unique=scenario==="unique", dungeon=scenario==="vault";
          const waves=dungeon?content.dungeons.get("briar_vault").waves.map(w=>buildWaveEnemies(content,w,effects)):
            [buildEncounter(content,zone,stage.index,effects,level,unique?z.uniqueEncounter.id:undefined,seed).enemies];
          const fights=[];
          for (const [i,enemies] of waves.entries()) {
            const result=simulateFight({hero,enemies,seed:seed+100*i,effects,startHp100:null,config:defs.snapshot.config,escapeAtMs:unique?90000:undefined},NULL_SINK);
            fights.push(result);
            if(result.outcome!=="victory") break;
          }
          results.push({win:Number(fights.at(-1).outcome==="victory"),ms:fights.reduce((s,f)=>s+f.durationMs,0),hp:fights.at(-1).hero.hp100/100,fights});
        }
        const wins=results.filter(r=>r.win);
        const counters=results.flatMap(r=>r.fights.map(f=>f.counters));
        const procs={};
        for(const c of counters) for(const [id,n] of Object.entries(c.procs)) procs[id]=(procs[id]??0)+n;
        const damage=Object.fromEntries(["Basic","Item","Class","Dot"].map(k=>[k,counters.reduce((n,c)=>n+c["damage"+k+"100"],0)/(100*results.length)]));
        const row={cls,level,zone,name,scenario,wins:wins.length,median:median(wins.map(r=>r.ms)),hp:+mean(results.map(r=>r.hp)).toFixed(2),perHour:Math.round(3600000*wins.length/results.length/mean(results.map(r=>r.ms))),procs,damage};
        rows.push(row);
        if(["six","hybrid","disabled"].includes(name)){
          const key=[cls,zone,scenario].join("-");
          const pair=trials[key]??={};
          pair[name]=results.map(r=>["pack","boss","unique"].includes(scenario)?(r.win?r.ms:scenario==="unique"?90000:120000):r.win);
          if(name==="disabled"){
            pair.difference=paired(pair.hybrid,pair.six);pair.talent=paired(pair.hybrid,pair.disabled);
            if(scenario==="pack"||scenario==="unique")console.log(key,row.wins,pair.difference,pair.talent);
          }
        }
      }
    }
  }
}
const output=folder+(sharedStudy?"/shared":forkStudy?"/forks":"/combat");
writeFileSync(output+".json",JSON.stringify({kits,rows,trials},null,2));
writeFileSync(output+".csv",["Class,Level,Zone,Build,Scenario,Wins,Median ms,Mean end HP,Combat clears per hour,Proc totals,Damage per attempt",...rows.map(r=>Object.values(r).map(v=>v && typeof v==="object"?Object.entries(v).map(([k,n])=>k+"="+n).join(" "):v).join(","))].join("\n"));
