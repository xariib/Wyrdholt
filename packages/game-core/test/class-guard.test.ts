import {it,expect} from "vitest";
import {prepareFight, replayFight, startRun, simulateOffline, advanceAdventure,cloneProfile} from "../src";
import {content,newProfile,setLevel,withLegendaryLadderGear} from "./helpers";

it.each(["warrior","mage","ranger","monk"])("locks %s guard to campaign boss records and preserves earlier encounters",cls=>{
  const prior=content.forFightVersion("emberbound-content/0.40.0-crossings");
  const rules={contentTimeMs:0,recordEvents:true};
  for(const id of ["frostveil_peaks","sunken_kingdom","hollow_realm","worldtree"]){
    const p=withLegendaryLadderGear(newProfile(193,cls,cls==="mage"?"monk":"mage"));
    setLevel(p,40);
    p.adventure.zones[id]!.unlocked=true;
    const run=startRun(p,content,id,"push",0);
    run.stageIndex=19;
    const old=cloneProfile(p);
    old.contentVersion=prior.snapshot.contentVersion;
    const then=prepareFight(old,prior,run,rules),now=prepareFight(p,content,run,rules);
    const hit=now.setup.enemies[0]!.hitDamage100;
    const original=then.setup.enemies[0]!.hitDamage100;
    if(cls==="monk")expect(hit).toBe(original);
    else expect(hit).toBeLessThan(original);
    expect(replayFight(content,then.record).hash).toBe(replayFight(prior,then.record).hash);
    expect(replayFight(content,now.record).summary).toEqual(now.summary);
    const off=cloneProfile(p);
    advanceAdventure(p,content,5000,{...rules,offline:false});
    simulateOffline(off,content,5000,0);
    expect(off.adventure.run).toEqual(p.adventure.run);
  }
});
