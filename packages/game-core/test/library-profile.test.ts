import { expect,it } from "vitest";
import {
  advanceGame,applyCommand,cloneProfile,parseSave,prepareFight,serializeSave,settleOffline,
  type Profile,type ResearchCommand,
} from "@emberbound/game-core";
import { content,newProfile,setLevel,withLegacyStarterGear } from "./helpers";

type Action<T> = T extends unknown ? Omit<T,"revision"> : never;
function player() {
  const p=withLegacyStarterGear(newProfile(31,"warrior","mage"));
  setLevel(p,12);
  p.adventure.zones.greenfields!.bestStage=20;
  p.adventure.zones.greenfields!.cleared=true;
  p.gold=10000;
  return p;
}
function act(p:Profile,action:Action<ResearchCommand>,now=0) {
  const command={type:"research" as const,input:{...action,revision:p.library?.revision??0}};
  const result=applyCommand(p,content,command,{contentTimeMs:now});
  if(!result.ok)throw Error(result.error);
  return command;
}
function reload(p:Profile) {
  const saved=parseSave(serializeSave(p,p.clock.lastSettledWallMs));
  if(!saved.ok)throw Error(saved.reason);
  return saved.profile;
}
function open() {
  const p=player();
  act(p,{action:"unlock",slot:0});
  act(p,{action:"start",slot:0,id:"weapon"});
  return p;
}
it("migrates only after a successful unlock, preserves the queue and rejects duplicate debits",()=>{
  const p=player();
  Object.assign(p.adventure.zones.greenfields!,{cleared:false,bestStage:5});
  const before=cloneProfile(p);
  expect(()=>act(p,{action:"unlock",slot:0})).toThrow("locked");
  expect(p).toEqual(before);
  p.adventure.zones.greenfields!.bestStage++;
  act(p,{action:"unlock",slot:0});
  expect(p.schema).toBe(14);
  const start=act(p,{action:"start",slot:0,id:"armor"});
  const paid=cloneProfile(p);
  expect(applyCommand(p,content,start,{contentTimeMs:1}).ok).toBe(false);
  expect(p).toEqual(paid);
  act(p,{action:"queue",slot:0,id:"mastery"});
  expect(reload(p).library).toEqual(p.library);
  const invalid=cloneProfile(p);
  invalid.library!.slots[0]!.job!.work=99_000;
  expect(parseSave(serializeSave(invalid,0)).ok).toBe(false);
});
it("researches through idle time and beyond the Farm cap without charging paused slots",()=>{
  const p=open();
  act(p,{action:"auto",slot:0,enabled:true});
  act(p,{action:"pause",slot:0},120_000);
  const job=cloneProfile(p).library!.slots[0]!.job!;
  const week=604800000;
  settleOffline(p,content,week);
  expect(p.library!.slots[0]!.job).toEqual(job);
  act(p,{action:"resume",slot:0},week);
  p.gold=1_000_000;
  const summary=settleOffline(p,content,week*2);
  expect(summary.capped).toBe(true);
  expect(p.library!.updatedAtMs).toBe(2*week);
  expect(p.library!.history[0]!.atMs).toBeGreaterThan(week+summary.simulatedMs);
  expect(reload(p).library).toEqual(p.library);
});
it("preserves exact start stats during research, and matches Farm gold, masteries, drops and queue across intervals",()=>{
  const p=open();
  act(p,{action:"auto",slot:0,enabled:true});
  p.gold=0;
  expect(applyCommand(p,content,{type:"startFarm",zoneId:"greenfields"},{contentTimeMs:0}).ok).toBe(true);
  const whole=cloneProfile(p);
  const total=1_000_000;
  settleOffline(whole,content,total);
  let t=0;
  for(let i=0;t<total;i++) {
    const ms=Math.min(total-t,(i*6137)%13001+1);
    t+=ms;
    advanceGame(p,content,ms,{offline:false,contentTimeMs:t});
    p.clock.lastSettledWallMs=t;
  }
  expect(p.library!.history.length).toBeGreaterThanOrEqual(2);
  expect(p.library).toEqual(whole.library);
  expect(p.gold).toBe(whole.gold);
  expect(p.inventory).toEqual(whole.inventory);
  expect(p.character).toEqual(whole.character);
  expect(p.adventure.run).toEqual(whole.adventure.run);
  expect(reload(p).library).toEqual(p.library);
});
it("keeps a fight already in progress unchanged when an idle research job completes",()=>{
  const p=open();
  settleOffline(p,content,298_790);
  applyCommand(p,content,{type:"startFarm",zoneId:"greenfields"},{contentTimeMs:298_790});
  const opts={offline:false,contentTimeMs:299_991,recordEvents:true};
  advanceGame(p,content,1201,opts);
  expect(p.adventure.run?.phase).toBe("fight");
  const read=(profile:Profile)=>prepareFight(profile,content,profile.adventure.run!,opts);
  const pinned=read(p);
  advanceGame(p,content,100,{...opts,contentTimeMs:300_091});
  expect(p.library!.levels.weapon).toBe(1);
  expect(read(reload(p)).events).toEqual(pinned.events);
});
it("awards Dust on daily challenge wins once and spends it on active-time boosts",()=>{
  const p=open();
  let time=0;
  for(let n=0;n<2;n++){
    const revision=p.paths!.revision;
    const start=applyCommand(p,content,{type:"paths",input:{revision,action:"start",id:"forge",difficulty:0,room:1,curses:[]}},{contentTimeMs:time});
    expect(start.ok).toBe(true);
    time+=30_000;
    expect(applyCommand(p,content,{type:"paths",input:{revision:revision+1,action:"finish"}},{contentTimeMs:time}).ok).toBe(true);
    expect(p.aetherDust).toBe(2);
  }
  act(p,{action:"boost",slot:0,factor:15,hours:1},time);
  expect(p.aetherDust).toBe(0);
  expect(reload(p).library!.slots[0]!.boost?.remainingMs).toBe(3600000);
});
