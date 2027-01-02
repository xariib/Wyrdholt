import { describe, expect, it } from "vitest";
import { advanceAdventure, bossLevelDamageBonusBp, cloneProfile, prepareFight, roadRates, simulateOffline, startRun } from "../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

const old = content.forFightVersion("emberbound-content/0.34.0-ancient-forge");
const dark = content.zone("darkwood");
const live = {contentTimeMs:0,offline:false,recordEvents:false};
function climber(level=19) {
  const p = withLegendaryLadderGear(newProfile(184));
  setLevel(p,level);
  Object.assign(p.adventure.zones.greenfields!, {cleared:true,completions:1,bestStage:20});
  p.adventure.zones.darkwood!.unlocked = true;
  startRun(p,content,"darkwood","push",0);
  return p;
}

describe("The road to Ashen",()=>{
  it("uses the current route at 18 and retires its boosts at 25",()=>{
    expect(roadRates(dark,17)?.xp).toBe(15000);
    expect(roadRates(dark,18)).toEqual({xp:30000,mastery:15000});
    expect(roadRates(dark,25)).toBeUndefined();
    expect(roadRates(old.zone("darkwood"),19)).toBeUndefined();
    for (const id of ["ashen_mountains","wisp_fen"]) {
      expect(bossLevelDamageBonusBp(content.zone(id).stages[19]!,23)).toBe(3000);
      expect(bossLevelDamageBonusBp(old.zone(id).stages[19]!,23)).toBe(26000);
    }
  });
  it("pays only the first elite, preserves the old fight and pays new rates on the next",()=>{
    const first = climber();
    first.adventure.run!.stageIndex=4;
    const repeat = cloneProfile(first), prior = cloneProfile(first);
    repeat.adventure.zones.darkwood!.milestone=5;
    prior.contentVersion=old.snapshot.contentVersion;
    advanceAdventure(prior,old,1,live);
    expect(prior.adventure.run!.phase).toBe('fight');
    const duration=prepareFight(first,content,first.adventure.run!,live).summary.durationMs;
    const base=first.character.xp;
    for(const p of [first,repeat]) advanceAdventure(p,content,duration,live);
    advanceAdventure(prior,content,duration-1,live);
    expect(first.character.xp-repeat.character.xp).toBe(20000);
    expect(repeat.character.xp-base).toBe(3*(prior.character.xp-base));
    expect(prior.contentVersion).toBe(content.snapshot.contentVersion);
  });
  it("pays the same first-clear and Farm rewards offline and across live ticks",()=>{
    const p = climber(), off = cloneProfile(p);
    simulateOffline(off,content,600000,0);
    for(let i=0;i<60;i++) advanceAdventure(p,content,10000,{...live,contentTimeMs:i*10000});
    expect(p.adventure.zones.darkwood!.cleared).toBe(true);
    expect(p.character.xp-content.levelTotals[18]!).toBeGreaterThan(180000);
    expect(p.character).toEqual(off.character);
    expect(p.gold).toBe(off.gold);
    expect(p.adventure.zones.darkwood!.milestone).toBe(15);
  });
});
