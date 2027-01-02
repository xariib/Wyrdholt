import {describe,it,expect} from "vitest";
import {advanceAdventure,cloneProfile,feasibleResolve,parseSave,prepareFight,replayFight,resolveRank,serializeSave,simulateOffline,startRun,validateProfile} from "../src";
import {creditPractice,recordSetback} from "../src/adventure/resolve";
import {content,newProfile,setLevel,withLegendaryLadderGear} from "./helpers";

const id="darkwood", previous="greenfields",opts={offline:false,contentTimeMs:0,recordEvents:true};
function stuck(){
  const p=newProfile(466,"warrior","mage");
  Object.assign(p.adventure.zones[previous]!,{unlocked:true,cleared:true,completions:1,bestStage:20});
  Object.assign(p.adventure.zones[id]!,{unlocked:true,bestStage:20,milestone:15});
  return p;
}

describe("Resolve",()=>{
  it("counts only settled losses, keeps the rank across reloads and removes it on victory",()=>{
    const p=stuck();
    for(let i=0;i<3;i++){
      const run=startRun(p,content,id,"push",0);
      run.stageIndex=19;
      const duration=prepareFight(p,content,run,opts).summary.durationMs;
      advanceAdventure(p,content,duration-1,opts);
      expect(p.adventure.zones[id]!.resolve?.defeats??0).toBe(i);
      advanceAdventure(p,content,1,opts);
    }
    const parsed=parseSave(serializeSave(p,0));
    if(!parsed.ok)throw Error(parsed.reason);
    const saved=parsed.profile;
    expect(resolveRank(saved.adventure.zones[id]!.resolve)).toBe(1);
    expect(feasibleResolve(saved,content)).toBe(true);
    withLegendaryLadderGear(saved);
    setLevel(saved,40);
    const run=startRun(saved,content,id,"push",0);
    run.stageIndex=19;
    const off=cloneProfile(saved),fresh=cloneProfile(saved);
    delete fresh.adventure.zones[id]!.resolve;
    const aided=prepareFight(saved,content,run,opts);
    const normal=prepareFight(fresh,content,run,opts);
    expect(aided.setup.enemies[0]!.maxHp100).toBeLessThan(normal.setup.enemies[0]!.maxHp100);
    expect(aided.record.encounter.resolveRank).toBe(1);
    expect(replayFight(content,aided.record).summary).toEqual(aided.summary);
    expect(()=>replayFight(content,{...aided.record,encounter:{...aided.record.encounter,resolveRank:6}})).toThrow();
    advanceAdventure(saved,content,aided.summary.durationMs,opts);
    simulateOffline(off,content,aided.summary.durationMs,0);
    expect(saved.adventure.zones[id]!.cleared).toBe(true);
    expect(saved.adventure.zones[id]!.resolve).toBeUndefined();
    expect(off.adventure).toEqual(saved.adventure);
  });
  it("caps practice and rejects impossible imports and malformed counters",()=>{
    const p=stuck(),z=p.adventure.zones[id]!;
    recordSetback(z,content.zone(id),20);
    p.stats.defeats++;
    for(let i=0;i<2000;i++)creditPractice(p,content.zone(previous));
    expect(resolveRank(z.resolve)).toBe(2);
    expect(z.resolve!.practice).toBe(1800);
    expect(feasibleResolve(p,content)).toBe(false);
    p.adventure.zones[previous]!.completions=1801;
    expect(feasibleResolve(p,content)).toBe(true);
    for(let i=0;i<40;i++){recordSetback(z,content.zone(id),20);p.stats.defeats++;}
    expect(resolveRank(z.resolve)).toBe(5);
    expect(validateProfile(p)).toBeNull();
    z.resolve!.practice=1801;
    const broken=parseSave(serializeSave(p,0));
    expect(!broken.ok && broken.reason).toContain("resolve");
  });
  it("credits the thirtieth Farm clear at settlement, including offline, only once",()=>{
    const p=stuck();
    p.adventure.zones[id]!.resolve={version:1,stage:20,defeats:1,practice:29};
    p.stats.defeats=1;
    p.adventure.zones[previous]!.completions=30;
    setLevel(p,40);
    withLegendaryLadderGear(p);
    const run=startRun(p,content,previous,"farm",0);
    run.stageIndex=19;
    const duration=prepareFight(p,content,run,opts).summary.durationMs;
    const off=cloneProfile(p);
    advanceAdventure(p,content,duration-1,opts);
    expect(resolveRank(p.adventure.zones[id]!.resolve)).toBe(0);
    advanceAdventure(p,content,1,opts);
    simulateOffline(off,content,duration,0);
    expect(off.adventure).toEqual(p.adventure);
    expect(p.adventure.zones[id]!.resolve!.practice).toBe(30);
    expect(resolveRank(p.adventure.zones[id]!.resolve)).toBe(1);
    expect(feasibleResolve(p,content)).toBe(true);
  });
  it("requires both training and rank five to lower an unlit target, then replays it exactly",()=>{
    const p=stuck();
    const name="hollow_realm", zone=p.adventure.zones[name]!;
    Object.assign(zone,{unlocked:true,bestStage:15,milestone:10});
    zone.resolve={version:1,stage:15,defeats:9,practice:1799};
    setLevel(p,35);
    const run=startRun(p,content,name,"push",0);
    run.stageIndex=14;
    const before=prepareFight(p,content,run,opts);
    zone.resolve.practice++;
    const trained=prepareFight(p,content,run,opts);
    expect(trained.record.encounter.resolveTraining).toBe(true);
    expect(trained.setup.enemies[0]!.maxHp100).toBeLessThan(before.setup.enemies[0]!.maxHp100);
    expect(replayFight(content,trained.record).summary).toEqual(trained.summary);
    expect(()=>replayFight(content,{...trained.record,encounter:{...trained.record.encounter,resolveRank:4}})).toThrow();
    zone.resolve.defeats=8;
    expect(prepareFight(p,content,run,opts).record.encounter.resolveTraining).toBeUndefined();
    zone.milestone=15;
    delete zone.resolve;
    expect(prepareFight(p,content,run,opts).record.encounter.watchfire).toBeUndefined();
  });
  it("does not backfill old defeat counts",()=>{
    const old=content.forFightVersion("emberbound-content/0.42.0-watchfires");
    const p=stuck();
    p.contentVersion=old.snapshot.contentVersion;
    const run=startRun(p,old,id,"push",0);
    run.stageIndex=19;
    const f=prepareFight(p,old,run,opts);
    advanceAdventure(p,old,1,opts);
    advanceAdventure(p,content,f.summary.durationMs-1,opts);
    expect(p.adventure.zones[id]!.resolve).toBeUndefined();
    expect(replayFight(content,f.record).hash).toBe(replayFight(old,f.record).hash);
  });
});
