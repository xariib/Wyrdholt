import { expect,it } from "vitest";
import { advanceGame,applyCommand,cloneProfile,creditLegend,legendAt,legendArrival,legendCount,legendView,
  parseSave,serializeSave,settleOffline,startRun,type Profile } from "../src";
import {content,newProfile,setLevel,withLegendaryLadderGear} from "./helpers";

const hour=3600000;
function active(){
  const p=withLegendaryLadderGear(newProfile(23));
  setLevel(p,30);
  Object.assign(p.adventure.zones.greenfields!,{unlocked:true,cleared:true,completions:2,bestStage:20});
  startRun(p,content,"greenfields","farm",0);
  return p;
}
function reload(p:Profile){
  const read=parseSave(serializeSave(p,p.clock.lastSettledWallMs));
  if(!read.ok)throw Error(read.reason);
  return read.profile;
}
it("bounds intervals over 100 seeds and five years and guarantees every tale in each cycle",()=>{
  for(let seed=1;seed<=100;seed++){
    let last=0;
    for(let i=0;i<64;i++){
      const arrival=legendArrival(seed,i);
      expect(arrival-last).toBeGreaterThanOrEqual(8*hour);
      expect(arrival-last).toBeLessThanOrEqual(16*hour);
      expect(legendCount(seed,arrival-1)).toBe(i);
      expect(legendCount(seed,arrival)).toBe(i+1);
      last=arrival;
    }
    for(const n of [0,8,16])expect(new Set(Array.from({length:8},(_,i)=>legendAt(seed,n+i))).size).toBe(8);
    for(const days of [1,7,30,90,180,365,730,1825]){
      const n=legendCount(seed,days*24*hour);
      expect(Math.abs(n-days*2)).toBeLessThanOrEqual(1);
    }
  }
});
it("credits completed adventure battles once, skips rest, holds discoveries through offline cap and retains old journal parity",()=>{
  const base=active(),old=cloneProfile(base), sliced=cloneProfile(base);
  const simulate=(p:Profile,duration:number,worldRules?:1)=>{
    const at=p.clock.lastSettledWallMs+duration;
    advanceGame(p,content,duration,{contentTimeMs:at,offline:false,...(worldRules&&{worldRules})});
    p.clock.lastSettledWallMs=at;
  };
  simulate(old,900000);
  simulate(base,900000,1);
  for(let t=0;t<900000;t+=11931)simulate(sliced,Math.min(11931,900000-t),1);
  expect(base).toEqual(sliced);
  expect(base.legends!.combatMs).toBeGreaterThan(0);
  expect(base.legends!.combatMs).toBeLessThan(base.clock.simulatedMs);
  expect(base.inventory).toEqual(old.inventory);
  expect(base.character).toEqual(old.character);
  expect(old.legends).toBeUndefined();
  const off=reload(base);
  const before=off.legends!.combatMs;
  const report=settleOffline(off,content,7*24*hour,7*24*hour,{worldRules:1});
  expect(report.capped).toBe(true);
  expect(off.legends!.combatMs-before).toBeLessThanOrEqual(report.simulatedMs+900000);
  for(let day=8;day<=11;day++)settleOffline(off,content,day*24*hour,day*24*hour,{worldRules:1});
  expect(legendView(reload(off)).pending).toBeGreaterThan(1);
  expect(off.legends!.choices).toBe("");
},30000);
it("preserves the FIFO through a save, pays the choice once and never grants Sparks",()=>{
  let p=newProfile(19);
  p.clock.simulatedMs=legendArrival(p.masterSeed,15);
  creditLegend(p,content,p.clock.simulatedMs);
  for(let index=0;index<16;index++){
    const {pending,story}=legendView(p);
    expect(pending).toBe(16-index);
    const choice=index<8?0:1;
    const command={type:"legend",input:{index,choice}} as const;
    const reward=story!.choices[choice];
    const gold=p.gold,scrap=p.forgeScrap??0;
    expect(applyCommand(p,content,command,{contentTimeMs:0}).ok).toBe(true);
    p=reload(p);
    const current=cloneProfile(p);
    expect(applyCommand(p,content,command,{contentTimeMs:0}).ok).toBe(false);
    expect(p).toEqual(current);
    expect(p.gold).toBe(gold+reward.gold);
    expect(p.forgeScrap??0).toBe(scrap+reward.scrap);
    expect(p.elderSparks).toBeUndefined();
  }
  expect(legendView(p).pending).toBe(0);
  p.legends!.choices+="1";
  expect(parseSave(serializeSave(p,0)).ok).toBe(false);
});
