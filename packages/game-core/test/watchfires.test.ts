import {expect, it} from "vitest";
import {advanceAdventure,cloneProfile,prepareFight,replayFight,simulateOffline,startRun} from "../src";
import {content,newProfile,setLevel,withLegendaryLadderGear} from "./helpers";

const old=content.forFightVersion("emberbound-content/0.41.0-wardens");
const options={offline:false,recordEvents:true,contentTimeMs:0};
it("replays watchfire variants, pays once and keeps Farm safe",()=>{
  for(const zone of content.zones.values()){
    if(!zone.watchfires)continue;
    expect(zone.watchfires.map(f=>f.stage)).toEqual([5,10,15,20]);
    const p=withLegendaryLadderGear(newProfile(69));
    const z=p.adventure.zones[zone.id]!;
    z.unlocked=true;
    setLevel(p,26);
    const run=startRun(p,content,zone.id,"push",0);
    for(const f of zone.watchfires){
      run.stageIndex=f.stage-1;
      const push=prepareFight(p,content,run,options);
      expect(push.record.encounter.watchfire).toBe(true);
      expect(replayFight(content,push.record).summary).toEqual(push.summary);
      const farm=cloneProfile(p);
      farm.adventure.zones[zone.id]!.cleared=true;
      const safe=prepareFight(farm,content,run,options);
      farm.contentVersion=old.snapshot.contentVersion;
      const before=prepareFight(farm,old,run,options);
      expect(safe.setup.enemies).toEqual(before.setup.enemies);
      expect(safe.record.encounter.watchfire).toBeUndefined();
      expect(()=>replayFight(content,{...before.record,encounter:{...before.record.encounter,watchfire:true}})).toThrow();
    }
  }
});
it("credits the first fire before stopping and never duplicates the reward on retry",()=>{
  const p=withLegendaryLadderGear(newProfile(102));
  const id="ashen_mountains";
  setLevel(p,40);
  p.adventure.zones[id]!.unlocked=true;
  const run=startRun(p,content,id,"push",0);
  run.stageIndex=4;
  const repeat=cloneProfile(p),off=cloneProfile(p);
  repeat.adventure.zones[id]!.milestone=5;
  const elapsed=prepareFight(p,content,run,options).summary.durationMs;
  advanceAdventure(p,content,elapsed,options);
  simulateOffline(off,content,elapsed,0);
  advanceAdventure(repeat,content,elapsed,options);
  expect(p.adventure.zones[id]!.milestone).toBe(5);
  expect(p.character).toEqual(off.character);
  expect(p.gold).toBe(off.gold);
  expect(p.gold-repeat.gold).toBeGreaterThanOrEqual(content.zone(id).watchfires![0]!.gold);
  expect(p.character.masteryXp.monk!-repeat.character.masteryXp.monk!).toBe(content.zone(id).watchfires![0]!.mastery);
});
