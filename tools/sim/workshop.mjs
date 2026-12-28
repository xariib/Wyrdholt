// node --import tsx tools/sim/workshop.mjs
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import {CONTENT} from "@emberbound/game-content";
import {builds,classes,stages,unique} from "./path-baseline/fixtures.mjs";
import {start} from "../fixtures/veteran.mjs";
import {creditUniqueEncounterTime} from "../../packages/game-core/src/adventure/unique.ts";
const catalog=new core.ContentIndex(CONTENT);
const context={core:{...core,creditUniqueEncounterTime},catalog};
const opts={contentTimeMs:start,recordEvents:true,offline:false};
function restore(p) {
  const saved=core.serializeSave(p,start);
  const loaded=core.parseSave(saved);
  assert(loaded.ok,loaded.reason);
  assert(core.uniqueEncounterContentValid(loaded.profile,catalog));
  assert.equal(core.serializeSave(loaded.profile,start),saved);
  return loaded.profile;
}
function command(p,cmd,queued=false){
  const r=core.applyCommand(p,catalog,cmd,opts);
  assert(r.ok,r.error);
  assert.equal(r.queued,queued);
}
function change(p,id,to,queued=false){
  const i=core.findInstance(p,id);
  const cmd={type:"temper",input:{id,baseId:i.baseId,from:core.plannedTempering(p,i),to}};
  command(p,cmd,queued);
  const save=core.serializeSave(p,start);
  assert(!core.applyCommand(p,catalog,cmd,opts).ok);
  assert.equal(core.serializeSave(p,start),save);
}
function identity(p) {
  const cls=p.character.activeClassId;
  const a=p.equipment.chest;
  const b=core.createInstance(p,core.findInstance(p,a).baseId,{isNew:false}).id;
  change(p,a,"ember");
  change(p,b,"oak");
  assert(!core.previewSalvage(p,catalog,b).ok);
  assert(!core.eligibleForgeIds(p,catalog).includes(b));
  const sweep=core.cloneProfile(p);
  const plain=core.createInstance(sweep,core.findInstance(sweep,b).baseId,{isNew:false}).id;
  assert(!core.previewBulkSalvage(sweep,catalog,[plain,b]).ok);
  command(sweep,{type:"setLootRule",rarity:"legendary",action:"salvage"});
  const quote=core.previewLootCleanup(sweep,catalog);
  assert.equal(quote.salvaged,1);
  change(sweep,plain,"ember");
  assert(!core.applyCommand(sweep,catalog,{type:"applyLootCleanup",key:quote.key},opts).ok);
  change(sweep,plain,null);
  command(sweep,{type:"applyLootCleanup",key:quote.key});
  assert(!core.findInstance(sweep,plain));
  assert.equal(core.findInstance(sweep,b).tempering,"oak");
  const bad=core.cloneProfile(sweep);
  bad.schema=11;
  assert(!core.parseSave(core.serializeSave(bad,start)).ok);
  bad.schema=12;
  core.findInstance(bad,b).tempering="vitality";
  assert(!core.uniqueEncounterContentValid(bad,catalog));
  core.findInstance(bad,b).tempering="unknown";
  assert(!core.parseSave(core.serializeSave(bad,start)).ok);
  const save=slot=>command(p,{type:"loadout",action:"save",slot});
  const use=slot=>command(p,{type:"loadout",action:"equip",slot});
  save(1);
  command(p,{type:"equip",slot:"chest",instanceId:b});
  save(2);
  const oak=core.heroStatsFor(p,catalog);
  use(1);
  const attack=core.heroStatsFor(p,catalog);
  assert(attack.attack100>oak.attack100 && attack.maxHp100<oak.maxHp100);
  const saved=core.serializeSave(p,start);
  const training=core.createTraining(p,catalog,{target:{zoneId:"cinder_spire",stageIndex:9},
    builds:[1,2].map(slot=>({kind:"loadout",slot})),trials:1});
  training.step();
  const sides=training.result().sides.map(side=>side.fight.record);
  assert.equal(sides[0].seed,sides[1].seed);
  assert.deepEqual(sides.map(r=>r.itemInstances.find(i=>i.id===r.build.equipment.chest).tempering),["ember","oak"]);
  assert.equal(core.serializeSave(p,start),saved);
  const cache=new core.FightCache();
  core.startRun(p,catalog,"cinder_spire","farm",0);
  core.advanceGame(p,catalog,1,{...opts,cache});
  const prepare=(q,extra={})=>core.prepareFight(q,catalog,q.adventure.run,{...opts,...extra});
  const live=prepare(p,{cache});
  const replay=core.replayFight(catalog,live.record);
  change(p,a,"oak",true);
  p=restore(p);
  assert.deepEqual(prepare(p,{cache}).events,live.events);
  assert.deepEqual(prepare(p).events,live.events);
  const offline=core.cloneProfile(p);
  const duration=live.summary.durationMs-1;
  core.advanceGame(p,catalog,duration,{...opts,cache});
  core.simulateOffline(offline,catalog,duration,start+duration);
  for(const q of [p,offline]){
    assert.equal(core.findInstance(q,a).tempering,"oak");
    assert.equal(q.savedLoadouts[cls].chest,a);
    assert.equal(q.savedLoadouts[cls+"/2"].chest,b);
    assert.deepEqual(core.heroStatsFor(q,catalog,cache),core.heroStatsFor(q,catalog));
  }
  assert.equal(core.replayFight(catalog,live.record).hash,replay.hash);
}
const comparisons=new Map();
const seeds=Array.from({length:16},(_,i)=>4001+i);
function compare(p,cls,variant) {
  const q=core.cloneProfile(p);
  function equip(item) {
    const copy=core.createInstance(q,item.id,{isNew:false});
    command(q,{type:"equip",slot:item.slot,instanceId:copy.id});
  }
  if(variant==="unique") {
    equip(CONTENT.items.find(i=>i.classId===cls&&i.uniqueZoneId&&i.slot==="ring"&&!i.promotionBase));
  } else {
    for (const slot of variant==="full"?Object.keys(p.equipment):["weapon","chest","head"]) {
      equip(catalog.item("tempo_"+core.findInstance(p,p.equipment[slot]).baseId));
    }
  }
  const base=core.heroStatsFor(q,catalog);
  const measure=(profile,seed)=>{
    const fight=core.createBossFightRecord({...profile,masterSeed:seed},catalog,{bossId:"hunt_rift_ironroot",tier:1,attemptIndex:1});
    if(seed===seeds[0]){
      const replay=core.replayFight(catalog,fight);
      assert.equal(core.replayFight(catalog,structuredClone(fight)).hash,replay.hash);
    }
    return core.executeRecord(catalog,fight,{recordEvents:false}).summary.outcome==="victory";
  };
  const clean=core.cloneProfile(q);
  change(q,q.equipment.chest,"legend_ember");
  change(q,q.equipment.weapon,"vitality");
  const edited=restore(q);
  const after=core.heroStatsFor(edited,catalog);
  assert.equal(after.maxHp100,base.maxHp100+1500);
  assert.equal(after.attack100,Math.round((base.attack100-200)*1.02));
  const oak=core.cloneProfile(edited);
  change(oak,oak.equipment.chest,"legend_oak");
  const power=core.cloneProfile(clean);
  change(power,power.equipment.chest,"legend");
  for (const seed of seeds) {
    const baseline=measure(clean,seed);
    for(const [name,profile] of Object.entries({power,ember:edited,oak})){
      const key=[cls,variant,name].join("/");
      const bucket=comparisons.get(key)??{n:0,base:0,gained:0,lost:0};
      const win=measure(profile,seed);
      bucket.n++;
      bucket.base+=+baseline;
      bucket.gained+= +(!baseline && win);
      bucket.lost+= +(baseline && !win);
      comparisons.set(key,bucket);
    }
  }
}
function trained(p,cls) {
  const q=core.cloneProfile(p);
  const earned=catalog.talentTrees.get(cls).statTracks.filter(t=>t.group==="class").flatMap(t=>t.ranks.map(r=>r.id));
  const ids=q.character.talents[cls].filter(id=>!id.includes("_stat_armor_"));
  command(q,{type:"setTalents",classId:cls,talentIds:[...ids,...earned]});
  change(q,q.equipment.chest,"legend");
  const {mechanics}=core.heroStatsFor(restore(q),catalog);
  if(cls==="mage")assert.equal(mechanics.find(m=>m.id==="arcane_ward").potencyBp,2150);
  if(cls==="monk"){
    const heal=mechanics.find(m=>m.id==="restoring_rhythm");
    assert.equal(heal.potencyBp,4500);
    assert.equal(heal.cooldownMs,1000);
  }
}
for (const cls of classes) {
  let total=0;
  for(let branch=0;branch<4;branch++){
    const p=builds(context,cls,branch,stages[1],{picks:["main"]}).profiles.main;
    core.startGearHistory(p,catalog);
    identity(core.cloneProfile(p));
    trained(p,cls);
    for(const key of ["full","mixed","unique"])compare(p,cls,key);
    const q=core.cloneProfile(p);
    const chest=q.equipment.chest,weapon=q.equipment.weapon;
    change(q,chest,"legend_ember");
    change(q,weapon,"vitality");
    const trial=restore(q);
    const stats=core.heroStatsFor(trial,catalog);
    assert(stats.activeEffects.some(e=>e.name==="Quickened technique"));
    const base=core.heroStatsFor(p,catalog);
    assert.equal(stats.maxHp100-base.maxHp100,1500);
    for(const seed of [4001,4002,4003,4004]){
      const boss=core.createBossFightRecord({...trial,masterSeed:seed},catalog,{bossId:"hunt_rift_ironroot",tier:1,attemptIndex:1});
      const {copy,attempt}=unique(context,trial,"cinder_spire",seed);
      for(const record of [boss,attempt.record]){
        const replay=core.replayFight(catalog,record);
        assert.equal(core.replayFight(catalog,structuredClone(record)).hash,replay.hash);
        total++;
      }
      change(copy,chest,"oak",true);
      const old=restore(copy);
      assert.equal(core.replayFight(catalog,old.uniqueEncounters.active.record).hash,core.replayFight(catalog,attempt.record).hash);
      old.uniqueEncounters.active.record.itemInstances[0].tempering="unknown";
      assert(!core.parseSave(core.serializeSave(old,start)).ok);
    }
    change(q,chest,null);
    change(q,weapon,null);
    assert.deepEqual(core.heroStatsFor(q,catalog),base);
  }
  console.log("PASS",cls,total,"boss and unique replays, paired training, four paths, live and offline transitions");
}
for(const [key,totals] of comparisons)console.log(key,JSON.stringify(totals));
