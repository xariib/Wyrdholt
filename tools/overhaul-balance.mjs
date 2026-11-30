// Reproducible, disposable simulations. Run with node --import tsx tools/overhaul-balance.mjs.
import { CONTENT, FORGE_V1 } from '@emberbound/game-content';
import { ContentIndex, createProfile, createInstance, startRun, simulateOffline, prepareFight, createBossFightRecord, executeRecord, targetOdds, previewForgeBatch, forgeBatch } from '@emberbound/game-core';
import { SLOT_ORDER } from '@emberbound/shared-types';
const current = new ContentIndex(CONTENT), previous = new ContentIndex(CONTENT.previousCatalog);
const hour = 3600000;
function player(c, level, mastery, rarity, seed = 1) {
  const p = createProfile(c, { name:'Balance', activeClassId:'monk', alternateClassId:'mage', masterSeed:seed, nowWallMs:0 });
  p.character.xp = c.levelTotals[level-1]; p.character.level = level;
  p.character.masteryXp.monk = c.masteryTotals('mastery_monk')[mastery-1];
  for (const slot of SLOT_ORDER) {
    const item = c.snapshot.items.find(i => i.slot === slot && i.rarity === rarity && i.classId === 'monk' && !i.signature && !i.huntId);
    p.equipment[slot] = createInstance(p, item.id, {isNew:false}).id;
  }
  return p;
}
function sample(c, zone, level, mastery, rarity, hours, cleared) {
  const p = player(c, level, mastery, rarity);
  const zp = p.adventure.zones[zone];
  Object.assign(zp, {unlocked:true, cleared, completions:Number(cleared), bestStage:cleared ? c.zone(zone).stages.length : 0});
  if (cleared && c === current) zp.milestone = 15;
  startRun(p,c,zone,cleared ? 'farm' : 'push',0);
  const initialId = p.inventory.nextInstanceId;
  let eliteMs, firstClearMs, firstCache, repeatMs;
  const s = simulateOffline(p,c,hours*hour,0,{onEvent(e) {
    if (e.zoneId !== zone) return;
    if (e.type === 'fightSettled' && e.stageIndex === 4 && e.outcome === 'victory') eliteMs ??= p.clock.simulatedMs;
    if (e.type === 'zoneCleared') {
      if (firstClearMs === undefined) { firstClearMs = p.clock.simulatedMs; firstCache = {gold:p.gold, xp:p.character.xp-c.levelTotals[level-1], items:p.inventory.nextInstanceId-initialId}; }
      else repeatMs ??= p.clock.simulatedMs-firstClearMs;
    }
  }});
  const gear={};for(const item of p.inventory.instances.filter(i=>i.id>=initialId)){ const r=c.item(item.baseId).rarity;gear[r]=(gear[r]??0)+1; }
  return {version:c===current?'new':'old',zone,level,hours,cleared,eliteMs,firstClearMs,firstCache,repeatMs,gold:s.gold,xp:s.xp,mastery:s.mastery,gear,victories:s.victories,defeats:s.defeats};
}
const results = [];
for (const [zone,l,m,r] of [['greenfields',10,7,'rare'],['darkwood',20,15,'epic'],['ashen_mountains',30,20,'legendary'],['wisp_fen',35,23,'legendary'],['cinder_spire',40,25,'legendary']]) {
  for (const c of [previous,current]) {
    if (!c.zones.has(zone)) continue;
    results.push(sample(c,zone,l,m,r,1,false),sample(c,zone,l,m,r,1,true),sample(c,zone,l,m,r,8,true));
  }
}
const p=player(current,40,25,'legendary');
const activities=[];
for (const source of new Set(CONTENT.items.flatMap(i=>i.signature?[i.signature.source]:[]))) {
  const item=CONTENT.items.find(i=>i.signature?.source===source && !i.promotionBase && (i.classId==='monk' || source.startsWith('trial_')));
  const rule=item.signature;
  let survival=1, median=0,p90=0;
  for(let n=1;n<=rule.hardAt;n++){survival*=1-targetOdds(rule,n-1).chanceBp/10000;if(!median && survival<=0.5)median=n;if(!p90 && survival<=0.1)p90=n;}
  const zone=results.find(i=>i.zone===source && i.version==='new' && i.cleared);
  const fighter=structuredClone(p);
  if(source.startsWith('trial_') && item.classId!=='monk'){
    fighter.character.activeClassId=item.classId;fighter.character.alternateClassId=item.classId==='mage'?'monk':'mage';fighter.equipment={};
    fighter.character.masteryXp[item.classId]=current.masteryTotals(current.classDef(item.classId).masteryTrackId)[24];
    for(const slot of SLOT_ORDER){const i=CONTENT.items.find(i=>i.classId===item.classId && i.rarity==='legendary' && i.slot===slot && !i.huntId && !i.signature);fighter.equipment[slot]=createInstance(fighter,i.id,{isNew:false}).id;}
  }
  if(source.includes('rift_')) {
    const tree=current.talentTrees.get('monk');
    fighter.character.talents={monk:[...tree.branches[1].nodes.slice(0,6),...tree.statTracks[0].ranks,...tree.statTracks[1].ranks,...tree.statTracks[2].ranks.slice(0,12)].map(n=>n.id)};
  }
  const fight=zone ? undefined : executeRecord(current,createBossFightRecord(fighter,current,{bossId:source,tier:1,attemptIndex:1}),{recordEvents:false}).summary;
  activities.push({source,rule,median,p90,clearMs:zone ? (zone.repeatMs??0)/2 : fight.durationMs,outcome:fight?.outcome??'zone'});
}
const build=[];
for(const style of ['rend','sweep']){
 const piece=CONTENT.items.find(i=>i.id==='hunt_brambleback_'+style+'_monk');p.equipment.weapon=createInstance(p,piece.id,{isNew:false}).id;
 for(const [zone,stageIndex] of [['ashen_mountains',19],['wisp_fen',9],['cinder_spire',9],['wisp_fen',19]]) {
 const f=prepareFight(p,current,{zoneId:zone,stageIndex,runIndex:4,hp100:null},{recordEvents:false,contentTimeMs:0}).summary;
 build.push({style,zone,stage:stageIndex+1,ms:f.durationMs,outcome:f.outcome,health:f.hero.hp100});}
}
const eliteUpgrade=[];
for(let level=4;level<=12;level++){
 const f=player(current,level,5,'common');
 for(const stage of [9,19]){
 const test=()=>prepareFight(f,current,{zoneId:'greenfields',stageIndex:stage,runIndex:1,hp100:null},{recordEvents:false,contentTimeMs:0}).summary;
 const previous=f.equipment.weapon,before=test();
 const item=CONTENT.items.find(i=>i.classId==='monk' && i.slot==='weapon' && i.rarity==='uncommon');
 f.equipment.weapon=createInstance(f,item.id,{isNew:false}).id;const after=test();f.equipment.weapon=previous;
 eliteUpgrade.push({level,stage:stage+1,before:before.outcome,after:after.outcome,beforeMs:before.durationMs,afterMs:after.durationMs,beforeHP:before.hero.hp100,afterHP:after.hero.hp100});
 }}
const endless=[6,25,100,100000].map(tier=>{const f=executeRecord(current,createBossFightRecord(p,current,{bossId:'ashen_king',tier,attemptIndex:1}),{recordEvents:false}).summary;return {tier,outcome:f.outcome,duration:f.durationMs,enemyHp100:f.enemies.reduce((s,e)=>s+e.maxHp100,0),heroHp100:f.hero.hp100};});
const mythicPlayer=player(current,40,25,'legendary',41);
for (const z of current.snapshot.zones.filter(z=>!z.hidden))Object.assign(mythicPlayer.adventure.zones[z.id],{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
startRun(mythicPlayer,current,'cinder_spire','farm',0);
const mythics=[];let totalSpent=0,last=0;
for(let h=1;h<=160 && mythics.length<2;h++){
 simulateOffline(mythicPlayer,current,hour,0);
 const sel={mode:'target',tier:'mythic'},q=previewForgeBatch(mythicPlayer,current,FORGE_V1,sel);
 if(q.steps.length){forgeBatch(mythicPlayer,current,FORGE_V1,sel,q.key);totalSpent+=q.gold;}
 const owned=mythicPlayer.inventory.instances.filter(i=>current.item(i.baseId).rarity==='mythic').length;
 for(let k=last;k<owned;k++)mythics.push({hour:h,totalSpent,balance:mythicPlayer.gold});
 last=owned;
}
console.log(JSON.stringify({results,activities,build,endless,mythics,eliteUpgrade,levelXp:current.levelTotals,masteryXp:current.masteryTotals('mastery_monk')},null,2));
