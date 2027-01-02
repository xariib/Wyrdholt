import {expect, it} from "vitest";
import {temperedOffer, nextElderCost, advanceAdventure, applyCommand, beginSpecials, cloneProfile, economyAt, elderClock, elderClocks, elderCommand,
  elderOffers, elderPreview, elderSpending, ELDER_IDS, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave, prepareFight,
  replayFight, serializeSave, settleOffline, startRun, syncPreview, validClocks, type ElderStep, type Profile} from "../src";
import {content, newProfile, setLevel, withLegendaryLadderGear} from "./helpers";

const periods=240;
const now=FIRST_FIELD_EVENT+periods*14*86400000;
const opts={contentTimeMs:now,offline:false,recordEvents:true};
const trio=["worldtree","treasure","starfall"] as const;
const plan=(id:ElderStep["id"],n:number):ElderStep[]=>Array.from({length:n},()=>({id,branch:"cooldown"}));
function funded(seed=40){
  const p=newProfile(seed);
  p.clock.lastSettledWallMs=now;
  p.createdAtWallMs=FIRST_FIELD_EVENT;
  beginSpecials(p,content,now);
  p.elderSparks=p.special!.eventSparks=periods*24;
  p.special!.priorEvents=Array.from({length:periods},(_,event)=>({event,points:750}));
  p.fieldMissions={...fieldMissionBoard(p,now).state,totalDailyClaims:periods*75};
  return p;
}
function armed(count=3){
  const p=funded();
  for(let i=0;i<count;i++){
    expect(elderCommand(p,{action:"unlock",id:trio[i]??elderOffers(p)[0]!,revision:i})).toBeUndefined();
  }
  return p;
}
function reload(p:Profile){
  const saved=parseSave(serializeSave(p,now));
  if(!saved.ok)throw Error(saved.reason);
  return saved.profile;
}

it("offers each economy arm within five draws across 1000 seeds, with no duplicates, rerolls or extra sources",()=>{
  for(let seed=1;seed<=1000;seed++){
    const p=funded(seed);
    const seen=new Set<string>();
    for(let i=0;i<5;i++){
      const offers=elderOffers(p);
      expect(new Set(offers).size).toBe(3);
      for(const id of offers)seen.add(id);
      expect(elderCommand(p,{action:"unlock",id:offers[(seed+i)%3]!,revision:i})).toBeUndefined();
    }
    expect(trio.every(id=>seen.has(id))).toBe(true);
    if(seed<=5)expect(elderOffers(reload(p))).toEqual(elderOffers(p));
  }
  const p=armed(10);
  expect(elderSpending(p)).toBe(2750);
  expect(elderOffers(reload(p))).toEqual([]);
  p.elderSparks!++;
  expect(parseSave(serializeSave(p,now)).ok).toBe(false);
});

it("quotes 3 → 17 minutes, 15 minutes → 60 seconds and all six shared cooldown prices before payment",()=>{
  const p=armed();
  const original=cloneProfile(p);
  const old=elderPreview(p);
  expect(syncPreview(old.clocks)).toMatchObject({intervalMs:900000,firstMs:900000});
  expect(syncPreview(old.clocks.slice(0,2)).intervalMs).toBe(180000);
  const first=elderPreview(p,plan("worldtree",1));
  expect(syncPreview(first.clocks.slice(0,2)).intervalMs).toBe(1020000);
  expect(first.breaksSync).toBe(true);
  expect(elderCommand(p,{action:"plan",revision:3,steps:plan("worldtree",1),confirmBreak:false})).toBeTruthy();
  expect(p).toEqual(original);
  const steps=[...plan("worldtree",6),...plan("starfall",8)];
  const quote=elderPreview(p,steps);
  expect(quote.cost).toBe(440);
  expect(syncPreview(quote.clocks)).toMatchObject({firstMs:60000,intervalMs:60000,overlapMs:84000});
  expect(elderCommand(p,{action:"plan",revision:3,steps,confirmBreak:false})).toBeUndefined();
  expect(elderCommand(p,{action:"plan",revision:3,steps,confirmBreak:true})).toBeTruthy();
  const together=trio.flatMap(id=>plan(id,1));
  for (const cost of [240,315,405,525,675,855]){
    expect(elderPreview(p,together).cost).toBe(cost);
    expect(elderCommand(p,{action:"plan",revision:p.elder!.revision,steps:together,confirmBreak:false})).toBeUndefined();
  }
  expect(elderClocks(reload(p)).map(c=>c.periodMs)).toEqual([30000,30000,30000]);
  const before=cloneProfile(p);
  expect(elderCommand(p,{action:"plan",revision:p.elder!.revision,steps:together,confirmBreak:true})).toBeTruthy();
  expect(p).toEqual(before);
});

it("only multiplies active ordinary rewards during the six-second mark, with half-open boundaries",()=>{
  const clocks=elderClocks(armed());
  expect(economyAt(clocks,899999)).toEqual({xp:10000,loot:10000});
  expect(economyAt(clocks,900000)).toEqual({xp:16250,loot:16250});
  expect(economyAt(clocks,906000)).toEqual({xp:15000,loot:15000});
  expect(economyAt(clocks,908000)).toEqual({xp:15000,loot:10000});
  expect(economyAt(clocks,910000)).toEqual({xp:10000,loot:10000});
  const shifted=clocks.map(c=>({...c}));
  shifted[0]!.nextMs--;
  expect(syncPreview(shifted).firstMs).toBeNull();
  expect(validClocks(ELDER_IDS.map(id=>elderClock(id,{})))).toBe(true);
  expect(validClocks([{...clocks[2],periodMs:0}])).toBe(false);
});

it("restores loadout switches with a full period and keeps the original build in a saved, running fight",()=>{
  const p=armed(10);
  p.clock.simulatedMs=99500;
  expect(applyCommand(p,content,{type:"loadout",action:"save"},opts).ok).toBe(true);
  const run=startRun(p,content,"greenfields","push",0);
  advanceAdventure(p,content,1,opts);
  const fight=prepareFight(p,content,run,opts);
  expect(fight.summary.elderDamage100).toBeGreaterThan(0);
  expect(elderCommand(p,{action:"toggle",id:"starfall",enabled:false,revision:10})).toBeUndefined();
  const copy=reload(p);
  const resumed=prepareFight(copy,content,copy.adventure.run!,opts);
  expect(resumed).toEqual(fight);
  expect(replayFight(content,resumed.record)).toMatchObject({events:fight.events,summary:fight.summary});
  expect(applyCommand(copy,content,{type:"loadout",action:"equip"},opts).ok).toBe(true);
  expect(elderClocks(copy).find(c=>c.id==="starfall")).toMatchObject({nextMs:100000,fresh:true});
  expect(elderClocks(copy).find(c=>c.id==="treasure")!.nextMs).toBe(20499);
  expect(reload(copy).elder).toEqual(copy.elder);
});

it("matches one offline pass to many live slices across repeated Farm runs and all ten clocks",()=>{
  const p=armed(10);
  setLevel(p,30);
  withLegendaryLadderGear(p);
  Object.assign(p.adventure.zones.greenfields!,{cleared:true,bestStage:20,completions:1});
  startRun(p,content,"greenfields","farm",0);
  const live=cloneProfile(p);
  advanceAdventure(p,content,900000,{...opts,recordEvents:false,offline:true});
  for(let t=0;t<900000;t+=1373)advanceAdventure(live,content,Math.min(1373,900000-t),opts);
  expect(p.stats.fights).toBeGreaterThan(20);
  expect(live).toEqual(p);
  expect(reload(p).elderSparks).toBe(periods*24-2750);
});

it("keeps a single cooldown origin over the offline cap without paying for time after the cap",()=>{
  const p=armed();
  setLevel(p,30);
  withLegendaryLadderGear(p);
  Object.assign(p.adventure.zones.greenfields!,{cleared:true,bestStage:20,completions:1});
  startRun(p,content,"greenfields","farm",0);
  const summary=settleOffline(p,content,now+7*86400000);
  expect(summary.capped).toBe(true);
  expect(p.clock.simulatedMs).toBe(summary.simulatedMs);
  expect(elderClocks(p).map(c=>c.nextMs)).toEqual([90000,60000,100000].map(t=>t-summary.simulatedMs%t));
  const balance=p.elderSparks;
  const before=elderClocks(p);
  for(const action of ["save","equip","equip"] as const){
    expect(applyCommand(p,content,{type:"loadout",action},opts).ok).toBe(true);
  }
  expect(elderClocks(p)).toEqual(before);
  expect(balance).toBe(periods*24-100);
});

it("reprices once and keeps the earned balance, cooldowns and acquisition order",()=>{
  const p=armed(10);
  const old=cloneProfile(p);
  expect(temperedOffer(p).elderSparks).toBe(5760-1080);
  expect(elderCommand(p,{action:"unlock",id:"pack",revision:10,temper:true})).toBeTruthy();
  expect(p).toEqual(old);
  const cmd={action:"goal",amount:440,revision:10,temper:true} as const;
  expect(elderCommand(p,cmd)).toBeUndefined();
  expect(elderCommand(p,cmd)).toBeTruthy();
  expect(elderClocks(p)).toEqual(elderClocks(old));
  expect(reload(p).elderSparks).toBe(5760-1080);
  expect(elderPreview(p,[...plan("worldtree",6),...plan("starfall",8)]).cost).toBe(440);
  const steps:ElderStep[]=[];
  for(const id of ELDER_IDS)for(const branch of ["power","secondary","cooldown"] as const){
    const l={...p.elder!.owned[id]!};
    while(nextElderCost(id,branch,{[id]:l},true)!==null){steps.push({id,branch});l[branch]++;}
  }
  expect(elderCommand(p,{action:"plan",revision:11,steps,confirmBreak:true,temper:true})).toBeUndefined();
  for(const id of ELDER_IDS)for(let rank=0;rank<5;rank++)
    expect(elderCommand(p,{action:"ascend",id,revision:p.elder!.revision,temper:true})).toBeUndefined();
  expect(elderSpending(reload(p))).toBe(5027);
  expect(p.elderSparks).toBe(733);
});
