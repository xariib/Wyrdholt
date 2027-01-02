// node --import tsx tools/sim/first-month.mjs [profiles per class] [workers] [active|light] [output label] [days]
// Model only. No app data, server, fabricated items or level grants.
import { strict as assert } from "node:assert";
import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { Worker, workerData, isMainThread } from "node:worker_threads";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, FightCache, activeBossAttempt, advanceGame, applyCommand, createProfile, settleOffline,
  canUnlockResearchSlot, libraryProgress, researchQuote, pathUnlocked, firstDaysReady, firstDaysWeapons,
  parseSave, serializeSave, validateProfile, SHRINE_PRICES, masteryRank
} from "@emberbound/game-core";
import { resumeAfterDefeat } from "../../apps/mobile/src/game/settlement.ts";
import { decide } from "./pace-player.mjs";

const hour=3600000, day=24*hour, start=Date.UTC(2027,0,2,7);
const classes=["warrior","mage","ranger","monk"];
const count=Number(process.argv[2]??25), workers=Number(process.argv[3]??4);
const mode=process.argv[4]??"active", label=process.argv[5]??"month";
assert(["active","light"].includes(mode) && /^[a-z0-9-]+$/.test(label));
assert(Number.isInteger(count) && count>0 && Number.isInteger(workers) && workers>0);
const horizon=Number(process.argv[6]??30);
assert(Number.isInteger(horizon) && horizon>0 && horizon<=60);
const content=new ContentIndex(CONTENT);
const model=createHash("sha256").update(content.hash).update(String(horizon)).update(readFileSync(new URL(import.meta.url)))
  .update(readFileSync(new URL("./pace-player.mjs",import.meta.url))).digest("hex").slice(0,12);
const out="artifacts/"+label+"/"+mode+"-"+model;
const zones=CONTENT.zones.filter(z=>z.implemented && !z.hidden);
const runFile=(cls,seed)=>out+"/"+cls+"-"+seed+".json";
const programs=["weapon","vitality","adventure","haste","armor","mastery","precision","healing"];
function plan(p,now,send,visit) {
  function research(step) {
    send({type:"research",input:{...step,revision:p.library?.revision??0}});
  }
  const slots=p.library?.slots.length??0;
  if (slots<2 && canUnlockResearchSlot(libraryProgress(p),slots) && (!slots || p.paths?.waystones>=25))
    research({action:"unlock",slot:slots});
  for (const [slot,row] of (p.library?.slots??[]).entries()) {
    if(row.job) continue;
    const ids=programs.filter(id=>!p.library.slots.some(r=>r.job?.id===id))
      .sort((a,b)=>(p.library.levels[a]??0)-(p.library.levels[b]??0));
    const id=ids.find(i=>(researchQuote(p.library,i)?.gold??Infinity)<=p.gold);
    if(id)research({action:"start",slot,id});
  }
  const path=step=>send({type:"paths",input:{...step,revision:p.paths?.revision??0}});
  // One short Normal route per type per UTC day. Stop Last Stand at the first checkpoint.
  const utc=Math.floor(now/day);
  if(!p.paths?.active){
    for(const id of ["path","stand","forge","vault"]){
      if(!pathUnlocked(p,id) || visit.has(id) || p.paths?.progress[id]?.paidDay===utc ||
        (id==="stand" && (p.paths?.progress?.stand?.best??0)>=5)) continue;
      visit.add(id);
      path({action:"start",id,room:id==="forge"?utc%3:0,difficulty:0,curses:[]});
      break;
    }
  }
  for(let i=0;i<8;i++){
    const r=p.paths?.active;
    if(!r)break;
    if(r.defeated || (r.id==="stand" && r.step>=5)) {path({action:"leave"});break;}
    if(r.fight) {
      if(now-r.fight.at<30000)break;
      const result=path({action:"finish"});
      if(!result.ok)break;
    } else path({action:"choose",choice:r.id==="stand" ? (r.hp*2<r.maxHp?"heal":"attack") :
      ["briar","oak","stream","moss","ford","hearth","boar"][r.step]});
  }
  if((p.library?.slots.length??0)>=2){
    const blessings=["scholar","edge","oak","roots"];
    const upgrade=blessings.sort((a,b)=>(p.paths.shrine[a]??0)-(p.paths.shrine[b]??0))[0];
    if(p.paths.waystones>=SHRINE_PRICES[p.paths.shrine[upgrade]??0])path({action:"invest",upgrade});
  }
  if(firstDaysReady(p,now)) {
    const n=(p.firstDays?.days.length??0)+1, cls=p.character.activeClassId;
    send({type:"firstDays",input:{action:"claim",day:n,classId:cls,revision:p.paths?.revision??0,
      ...(n===5 && {weapon:firstDaysWeapons(cls)[0]})}});
  }
}

function simulate(cls,seed,days=horizon) {
  const p=createProfile(content,{name:"Rowan",masterSeed:seed,nowWallMs:start,activeClassId:cls,
    alternateClassId:cls==="mage"?"warrior":"mage"});
  const cache=new FightCache(), bossCache=new WeakMap();
  const levels={1:0}, regions={}, daily=[], farm={}, claims=[];
  let now=start, review=true, origin=0, sim=0, offline=0, active=0, lost=0, lastLevel=1;
  const time=()=>origin+p.clock.simulatedMs-sim;
  const mark=()=>{
    while(lastLevel<p.character.level)levels[++lastLevel]=time();
  };
  const hooks={worldRules:2,onBossResult(){review=true;mark();},onEvent(e){
    if(e.type==="fightSettled"){
      mark();
      if(e.mode==="push"){
        const z=regions[e.zoneId]??={first:time(),stages:{},losses:{}};
        const stage=e.stageIndex+1;
        z.stages[stage]??=time();
        if(e.outcome!=="victory"){
          z.losses[stage]=(z.losses[stage]??0)+1;
          z.lastFail=time();
        }
      } else {
        const f=farm[e.zoneId]??={fights:0,losses:0};
        f.fights++;
        if(e.outcome!=="victory")f.losses++;
      }
    }
    if(e.type==="zoneCleared" && e.firstClear){
      const z=regions[e.zoneId];
      z.clear=time();z.level=p.character.level;review=true;
    }
    if(e.type==="runEnded" && e.result.mode==="push")review=true;
  }};
  const send=cmd=>{
    const r=applyCommand(p,content,cmd,{contentTimeMs:now});
    if(!r.ok && !(cmd.input?.action==="finish" && r.error==="Still fighting."))
      throw Error([cls,seed,(now-start)/day,JSON.stringify(cmd),r.error].join(" "));
    if(cmd.type==="firstDays")claims.push(now-start);
    return r;
  };
  function catchUp(t) {
    origin=now-start;sim=p.clock.simulatedMs;
    const report=settleOffline(p,content,t,t,hooks);
    offline+=report.simulatedMs;
    lost+=report.requestedMs-report.simulatedMs;
    now=t;mark();
  }
  send({type:"startPush",zoneId:"greenfields"});
  for(let d=0;d<days;d++){
    const visit=new Set();
    for(const [h,minutes] of mode==="active"?[[0,d===0?30:5],[12,30]]:[[0,d===0?30:5]]){
      const begin=start+d*day+h*hour, end=begin+minutes*60000;
      catchUp(begin);
      const attempted=new Set(),choices=new Set();
      while(now<end){
        if((now-begin)%300000===0){attempted.clear();review=true;}
        if(mode==="active")plan(p,now,send,visit);
        if(review) {
          decide(p,content,now,end-now,attempted,choices);
          review=false;
        }
        const dt=30000;
        origin=now-start;sim=p.clock.simulatedMs;
        advanceGame(p,content,dt,{...hooks,contentTimeMs:now+dt,offline:false,cache,bossCache,recordEvents:false});
        now+=dt;active+=dt;p.clock.lastSettledWallMs=now;mark();
        if(p.adventure.activity==="idle" && !activeBossAttempt(p)){
          resumeAfterDefeat(p,content,now);
          review=true;
        }
      }
    }
    catchUp(start+(d+1)*day);
    if((d+1)%7===0)writeFileSync(out+'/'+cls+'-'+seed+'.progress',JSON.stringify([d+1,p.character.level,p.adventure.zoneId]));
    if(seed<=8 && (d+1)%7===0)console.log('progress',cls,seed,d+1,p.character.level,p.adventure.zoneId,claims.length);
    const clear=zones.filter(z=>p.adventure.zones[z.id].cleared).length;
    const next=zones[clear]?.id;
    daily.push({day:d+1,level:p.character.level,xp:p.character.xp,mastery:masteryRank(content,cls,p.character.masteryXp[cls]??0),
      clear,next,stage:next?p.adventure.zones[next].bestStage:0,claims:claims.length,activity:p.adventure.zoneId,
      fights:p.stats.fights,gold:p.gold});
    assert.equal(active+offline+lost,(d+1)*day);
    assert.equal(p.character.activeClassId,cls);
    if([1,7,14,30,45,60].includes(d+1)){
      assert.equal(validateProfile(p),null,"invalid profile on day "+(d+1)+": "+validateProfile(p));
      const saved=serializeSave(p,now),loaded=parseSave(saved);
      assert(loaded.ok,loaded.reason);
      assert.equal(serializeSave(loaded.profile,now),saved);
    }
  }
  assert.equal(daily.at(-1).clear,Object.values(regions).filter(r=>r.clear).length);
  return {model,version:CONTENT.contentVersion,cls,seed,mode,days,levels,regions,daily,claims,farm,active,offline,lost,
    research:p.library?.levels,shrine:p.paths?.shrine};
}
if(isMainThread && workers>1){
  console.log(out);
  await Promise.all(Array.from({length:workers},(_,i)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)});
    worker.on("error",reject);
    worker.on("exit",code=>code===0?resolve():reject(Error("worker "+i+" failed")));
  })));
} else {
  mkdirSync(out,{recursive:true});
  for(let i=workerData??0;i<count*classes.length;i+=workers){
    const cls=classes[i%classes.length],seed=i+1,file=runFile(cls,seed);
    if(existsSync(file))continue;
    const tick=performance.now();
    const result=simulate(cls,seed);
    writeFileSync(file+".tmp",JSON.stringify(result));
    renameSync(file+".tmp",file);
    console.log(cls,seed,Math.round((performance.now()-tick)/1000),result.daily.at(-1).level,result.daily.at(-1).clear,result.claims.length);
  }
}
