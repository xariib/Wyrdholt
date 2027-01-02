import { describe, it, expect } from "vitest";
import { advanceAdventure, cloneProfile, journeyRate, prepareFight, simulateOffline, startRun } from "../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

const previous = content.forFightVersion("emberbound-content/0.38.0-first-days");
const opts = { contentTimeMs:0, offline:false, recordEvents:false };
describe("The Long Road",()=>{
  it("preserves old combat and fades the journey rate into ordinary XP",()=>{
    expect(previous.hash).toBe("8814305b7a7cee9ba11ca4f54a35fc83541e61741a364e864670533a5449380e");
    expect(journeyRate(previous.zone("darkwood"),25,"monk")).toBeUndefined();
    for(const cls of ["warrior","mage","monk","ranger"]){
      const z=content.zone("darkwood");
      expect(journeyRate(z,24,cls)).toBeUndefined();
      let rate=30000;
      for(let i=25;i<40;i++) {
        const next=journeyRate(z,i,cls)!;
        expect(next).toBeLessThan(rate);
        expect(next).toBeGreaterThan(5400);
        rate=next;
      }
      expect(journeyRate(z,40,cls)).toBeUndefined();
    }
  });
  it.each(["warrior","mage","ranger","monk"])("settles %s on its original XP table then switches between fights", cls=>{
    const p=withLegendaryLadderGear(newProfile(17,cls,cls==="mage"?"monk":"mage"));
    setLevel(p,25);
    Object.assign(p.adventure.zones.greenfields!,{cleared:true,completions:1,bestStage:20});
    p.adventure.zones.darkwood!.unlocked=true;
    p.contentVersion=previous.snapshot.contentVersion;
    const run=startRun(p,previous,"darkwood","push",0);
    run.stageIndex=19;
    const t=prepareFight(p,previous,run,opts).summary.durationMs;
    advanceAdventure(p,previous,1,opts);
    const old=cloneProfile(p),off=cloneProfile(p);
    advanceAdventure(p,content,t-1,opts);
    advanceAdventure(old,previous,t-1,opts);
    expect(p.character.xp).toEqual(old.character.xp);
    for(let i=0;i<60;i++) advanceAdventure(p,content,10000,{...opts,contentTimeMs:t+i*10000});
    simulateOffline(off,content,600000+t-1,0);
    advanceAdventure(old,previous,600000,opts);
    expect(p.character).toEqual(off.character);
    expect(p.character.xp).toBeGreaterThan(old.character.xp);
  });
});
