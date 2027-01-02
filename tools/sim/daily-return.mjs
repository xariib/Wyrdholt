// node --import tsx tools/sim/daily-return.mjs
// Two adjacent active windows isolate the five-minute and one-hour visits.
// No fabricated unlocks, gear, Gold, saves on disk, network or real player data.
import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, FightCache, TALENT_TIER_LEVELS, advanceGame, applyCommand, canUseItem,
  createProfile, parseSave, runBuildLab, serializeSave, settleOffline, validateProfile,
} from "@emberbound/game-core";

const content = new ContentIndex(CONTENT), zoneId = "greenfields";
const minute = 60_000, hour = 60*minute, worldRules = 2;

function check(cls) {
  let now = Date.UTC(2026,11,17,21), cache = new FightCache();
  let p = createProfile(content,{name:"Rowan",masterSeed:8261,activeClassId:cls,
    alternateClassId:cls==="mage" ? "monk" : "mage",nowWallMs:now});
  const send = command => {
    const result = applyCommand(p,content,command,{contentTimeMs:now});
    assert(result.ok,cls+" "+command.type+": "+result.error);
  };
  const study = (action,id) => {
    const command = {type:"research",input:{slot:0,revision:p.library?.revision??0,action,...(id && {id})}};
    send(command);
    return command;
  };
  const save = () => serializeSave(p,now);
  const restore = () => {
    assert.equal(validateProfile(p),null);
    const raw = save(), parsed = parseSave(raw);
    assert(parsed.ok,cls+" invalid save: "+parsed.reason);
    p = parsed.profile;
    cache = new FightCache();
    assert(save()===raw,cls+" save changed during round trip");
  };
  const active = (ms,step=ms) => {
    let fights=0;
    for (let left=ms;left>0;left-=step) {
      const dt=Math.min(left,step);
      now+=dt;
      advanceGame(p,content,dt,{worldRules,offline:false,contentTimeMs:now,cache,recordEvents:step!==ms,
        onEvent:e=>{if(e.type==="fightSettled") fights++;}});
      p.clock.lastSettledWallMs=now; // Same authority boundary as the live session.
    }
    return fights;
  };

  // Earn Farm and the first slot through normal commands. Train through level
  // eight so a defeat cannot silently substitute the safer trail for the test.
  for (let i=0;i<12;i++) {
    send({type:"startFarm",zoneId});
    active(2*hour);
    const level=p.character.level, tree=content.talentTrees.get(cls);
    const attack=tree.statTracks.find(track=>track.ranks[0].stats?.attack);
    const nodes=tree.branches[0].nodes.slice(0,TALENT_TIER_LEVELS.filter(n=>n<=level).length);
    send({type:"setTalents",classId:cls,talentIds:[...nodes,...attack.ranks.slice(0,level)].map(n=>n.id)});
    const picks = new Map();
    for (const item of p.inventory.instances) {
      const def=content.item(item.baseId), rank=content.rarity(def.rarity).order;
      if (!def.classVariants && canUseItem(def,cls,item) && rank>(picks.get(def.slot)?.rank??-1))
        picks.set(def.slot,{rank,id:item.id});
    }
    for (const [slot,item] of picks) send({type:"equip",slot,instanceId:item.id});
    if (p.adventure.zones[zoneId].cleared && level>=8) break;
    send({type:p.adventure.zones[zoneId].cleared ? "startFarm" : "startPush",zoneId});
    active(30*minute);
  }
  assert(p.adventure.zones[zoneId].cleared,cls+" preparation did not unlock Farm");
  assert(p.character.level>=8);
  send({type:"startFarm",zoneId});
  assert.equal(p.adventure.run.mode,"farm");
  study("unlock");
  study("start","weapon");
  study("queue","armor");
  restore();

  // The queued job is funded during absence. Only the first job was prepaid.
  const gold=p.gold, xp=p.character.xp, mastery=p.character.masteryXp[cls], items=p.inventory.instances.length;
  now+=8*hour;
  const night=settleOffline(p,content,now,now,{worldRules});
  assert(night.fights>0 && night.activityAtStart==="farm" && !night.capped);
  assert.deepEqual(night.segments,[{mode:"farm",zoneId,ms:8*hour}]);
  assert.equal(night.simulatedMs,8*hour);
  assert.equal(night.gold,p.gold-gold);
  assert.equal(night.xp,p.character.xp-xp);
  assert.equal(night.mastery,p.character.masteryXp[cls]-mastery);
  assert.equal(night.itemsFound,p.inventory.instances.length-items);
  assert.equal(night.research.completed,2);
  assert.equal(night.research.paidGold,p.library.history[0].gold);
  assert.deepEqual(p.library.history.map(row=>row.id),["armor","weapon"]);

  const reenter = () => {
    restore();
    // An empty settlement still increments the diagnostic counter.
    const normalized = () => serializeSave({...p,stats:{...p.stats,offlineSettlements:0}},now);
    const before=normalized(), again=settleOffline(p,content,now,now,{worldRules});
    assert(!again.fights && !again.gold && !again.itemsFound && !again.research);
    assert(before===normalized(),cls+" duplicate settlement");
  };
  reenter();
  const morningStart=p.clock.simulatedMs;
  study("start","vitality");
  const morning=active(5*minute,1000);
  assert.equal(p.clock.simulatedMs-morningStart,5*minute);
  assert(morning>0 && p.library.levels.vitality===1);
  restore();

  const eveningStart=p.clock.simulatedMs;
  let evening=active(30*minute,5000);
  const before=save();
  const options=["haste","precision"].map(id=>{
    const {snapshot,stats,owned}=runBuildLab(p,content,{mode:"hundred",atMs:now,seed:82517,
      zoneId,stageIndex:19,build:{research:{[id]:1}}});
    assert(!owned && stats.fights===100 && snapshot.build.research[id]===1);
    return {id,stats,seed:snapshot.seed};
  });
  assert.equal(options[0].seed,options[1].seed);
  assert(before===save(),cls+" Build Lab changed live state");
  const chosen=options.sort((a,b)=>b.stats.wins-a.stats.wins || b.stats.dps100-a.stats.dps100)[0].id;
  const funds=p.gold, order=study("start",chosen);
  const paid=funds-p.gold;
  assert(paid>0);
  restore();
  const after=save();
  assert(!applyCommand(p,content,order,{contentTimeMs:now}).ok);
  assert(save()===after,cls+" duplicate payment");
  evening+=active(30*minute,5000);
  assert.equal(p.clock.simulatedMs-eveningStart,hour);
  assert(evening>0 && p.adventure.run?.mode==="farm");
  reenter();
  assert.equal(p.library.slots.length,1);
  assert.deepEqual(p.library.history.map(row=>row.id),[chosen,"vitality","armor","weapon"]);
  assert.equal(p.library.history[0].gold,paid);
  assert.equal(p.library.levels[chosen],1);
  return {cls,overnight:night.fights,netGold:night.gold,items:night.itemsFound,morning,evening,chosen,paid};
}

console.table(["warrior","mage","ranger","monk"].map(check));
