import { describe, expect, it } from "vitest";
import {
  applyCommand, cloneProfile, isPathCommand, parseSave, PATH_DAY, PATHS, PATH_IDS, PATH_CURSES, vaultPayout,
  advanceAdventure, prepareFight, replayPathBattle, serializeSave, type PathCommand, type PathId, type Profile,
} from "@emberbound/game-core";
import { content,newProfile,setLevel,withLegendaryLadderGear,withLegacyStarterGear } from "./helpers";

type Action<T> = T extends unknown ? Omit<T,"revision"> : never;
function player(seed=24,level=22) {
  const p=withLegacyStarterGear(newProfile(seed,"warrior","mage"));
  setLevel(p,level);
  p.adventure.zones.greenfields!.bestStage=20;
  return p;
}
function act(p:Profile,action:Action<PathCommand>,time?:number) {
  const at=time??p.paths?.lastAt??0;
  const input={revision:p.paths?.revision??0,...action};
  const result=applyCommand(p,content,{type:"paths",input},{contentTimeMs:at});
  if (!result.ok) throw Error(result.error);
  const loaded=parseSave(serializeSave(p,at));
  if (!loaded.ok) throw Error(loaded.reason);
  return input;
}
function start(id:PathId) {
  return {action:"start",id,difficulty:0,room:0,curses:[]} as const;
}
function finish(p:Profile) {
  const f=p.paths!.active!.fight!;
  const fight=replayPathBattle(content,f.record,f.input,false);
  return act(p,{action:"finish"},f.at+fight.summary.durationMs);
}

describe("Four Paths",()=>{
  it.each(PATH_IDS)("opens %s after the specified victory and preserves legacy saves until entry",id=>{
    const p=player();
    p.adventure.zones.greenfields!.bestStage=PATHS[id].stage;
    const before=cloneProfile(p);
    expect(()=>act(p,{...start(id),curses:[]})).toThrow("unavailable");
    expect(p).toEqual(before);
    p.adventure.zones.greenfields!.bestStage++;
    act(p,{...start(id),curses:[]});
    expect(p.schema).toBe(13);
    expect(p.paths?.active?.id).toBe(id);
  });
  it("rejects malformed, stale, premature and inconsistent battle records without payment",()=>{
    const p=player();
    for (const bad of [{revision:0,...start("vault"),curses:["fury","fury"]},{revision:0,...start("forge"),reward:1},
      {action:"invest",revision:0,upgrade:"constructor"},{action:"finish",revision:0.1}]) expect(isPathCommand(bad)).toBe(false);
    const original=act(p,{...start("forge"),curses:[]});
    const before=cloneProfile(p);
    expect(()=>act(p,{action:"finish"})).toThrow("Still fighting");
    expect(applyCommand(p,content,{type:"paths",input:original},{contentTimeMs:0}).ok).toBe(false);
    expect(p).toEqual(before);
    before.paths!.active!.fight!.input.role="boss";
    expect(parseSave(serializeSave(before,0)).ok).toBe(false);
    const paid=finish(p);
    expect(applyCommand(p,content,{type:"paths",input:paid},{contentTimeMs:p.paths!.lastAt}).ok).toBe(false);
    expect(p.paths?.progress.forge?.wins).toBe(1);
  });
  it("pays one Forge daily across routes, guarantees an eligible drop in 20 victories and resets at UTC midnight",()=>{
    const p=player();
    for(let i=0;i<20;i++) {
      act(p,{...start("forge"),room:i%3 as 0|1|2,curses:[]});
      finish(p);
      expect(p.paths?.receipt?.daily).toBe(i===0);
    }
    expect(p.paths!.wyrdsteel).toBeGreaterThanOrEqual(2);
    expect(p.paths!.progress.forge!.dailies).toBe(1);
    expect(p.paths!.progress.forge!.deeds).toEqual(["room0","warrior","room1","room2"]);
    act(p,{...start("forge"),difficulty:1,room:2,curses:[]},PATH_DAY);
    finish(p);
    expect(p.paths!.receipt).toMatchObject({daily:true,first:true});
    expect(content.item(p.paths!.receipt!.item!).slot).toBe("ring");
    expect(()=>act(p,{...start("forge"),curses:[]},1)).toThrow("device clock");
  });
  it("allows a three-fight hidden route while keeping Farm intact",()=>{
    const p=player();
    p.adventure.zones.greenfields!.cleared=true;
    applyCommand(p,content,{type:"startFarm",zoneId:"greenfields"},{contentTimeMs:0});
    const before=cloneProfile(p);
    act(p,{...start("path"),curses:[]});
    expect(()=>act(p,{action:"choose",choice:"wolf"})).toThrow("connected");
    for (const choice of ["briar","oak","stream","moss","ford","hearth","boar"]) {
      act(p,{action:"choose",choice});
      if (p.paths?.active?.fight) finish(p);
    }
    expect(p.adventure).toEqual(before.adventure);
    expect(p.paths!.progress.path!.deeds).toEqual(["boar","ford"]);
    expect(p.paths!.waystones).toBeGreaterThanOrEqual(10);
    expect(p.paths!.waystones).toBeLessThanOrEqual(15);
  });
  it("quotes the Vault across tiers and curse counts without advancing the loot stream",()=>{
    const p=player(20,40);
    const before=cloneProfile(p);
    for(const tier of [0,1,2,3,4] as const) {
      for(let n=0;n<=6;n++) {
        const curses=PATH_CURSES.slice(0,n);
        const quote=vaultPayout(p,0,tier,curses,false);
        expect(quote).toEqual({daily:true,stones:Math.min(10,5+n)+(tier===0?5:0),steel:[2,5,10,15,25][tier]!+n});
      }
    }
    expect(p).toEqual(before);
    for(const day of [0,0,1]){
      const curses=[PATH_CURSES[0]];
      const quote=vaultPayout(p,day,0,curses,false);
      act(p,{...start("vault"),curses},Math.max(day*PATH_DAY,p.paths?.lastAt??0));
      finish(p);
      expect(p.paths?.receipt).toMatchObject({daily:quote.daily,stones:quote.stones});
    }
    for(let i=0;i<100 && p.paths!.misses<19;i++){
      act(p,{...start("vault"),curses:[]});
      finish(p);
    }
    expect(p.paths!.misses).toBe(19);
    expect(vaultPayout(p,1,0,PATH_CURSES,true)).toEqual({daily:false,stones:5,steel:100});
    act(p,{...start("vault"),curses:[]});
    finish(p);
    expect(p.paths?.receipt).toMatchObject({daily:false,stones:0,steel:1});
  });
  it("pays only after the second room with three or more curses",()=>{
    const p=player(20,40);
    act(p,{...start("vault"),curses:[...PATH_CURSES]});
    finish(p);
    expect(p.paths?.active?.fight?.input.stage).toBe(14);
    expect(p.paths?.waystones).toBe(0);
    finish(p);
    expect(p.paths?.receipt?.stones).toBe(15);
  });
  it("persists 50 waves, checkpoints, skill choices and one Mastery payout",()=>{
    const p=withLegendaryLadderGear(player(120,50));
    act(p,{...start("stand"),curses:[]});
    for (let wave=1;wave<=50;wave++) {
      if (wave>1 && wave%3===1) act(p,{action:"choose",choice:p.paths!.active!.hp*2 < p.paths!.active!.maxHp?"heal":"attack"});
      const run=p.paths!.active!;
      expect(run.fight!.input.role).toBe(wave%10===0?"boss":wave%5===0?"elite":"normal");
      finish(p);
      if (wave%5===0 && wave<50) expect(run.checkpoint!.step).toBe(wave);
    }
    expect(p.character.masteryXp.warrior).toBe(50);
    expect(p.paths?.receipt?.item).toBe("thornbound_ring_warrior");
    expect(p.paths?.active).toBeUndefined();
  });
  it("keeps Farm start Mastery across a simultaneous checkpoint reward and reload",()=>{
    const p=player();
    p.adventure.zones.greenfields!.cleared=true;
    applyCommand(p,content,{type:"startFarm",zoneId:"greenfields"},{contentTimeMs:0});
    advanceAdventure(p,content,p.adventure.run!.restMs+1,{contentTimeMs:0,offline:false,recordEvents:true});
    expect(p.adventure.run!.phase).toBe("fight");
    const read=(profile:Profile)=>prepareFight(profile,content,profile.adventure.run!,{contentTimeMs:0,recordEvents:true});
    const pinned=read(p);
    act(p,{...start("stand"),curses:[]});
    for(let i=0;i<5;i++){
      if(i===3)act(p,{action:"choose",choice:"attack"});
      finish(p);
    }
    const saved=parseSave(serializeSave(p,p.paths!.lastAt));
    if(!saved.ok)throw Error(saved.reason);
    expect(saved.profile.character.masteryXp.warrior).toBe(50);
    const after=read(saved.profile);
    expect(after.record.build).toEqual(pinned.record.build);
    expect(after.events).toEqual(pinned.events);
    expect(after.summary).toEqual(pinned.summary);
  });
  it("retries a failed wave from its checkpoint without another daily",()=>{
    const p=player(11,1);
    p.equipment={};
    act(p,{...start("stand"),curses:[]});
    for (let i=0;i<50 && p.paths?.active && !p.paths.active.defeated;i++) {
      if (!p.paths.active.fight) act(p,{action:"choose",choice:"armor"});
      finish(p);
    }
    const before=cloneProfile(p);
    expect(p.paths?.active?.defeated).toBe(true);
    act(p,{action:"retry"});
    expect(p.paths?.active?.step).toBe(before.paths!.active!.checkpoint!.step);
    expect(p.character).toEqual(before.character);
    expect(p.paths!.progress).toEqual(before.paths!.progress);
  });
});
