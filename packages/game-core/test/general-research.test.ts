import { describe, expect, it } from "vitest";
import type { ResearchRanks } from "@emberbound/shared-types";
import {
  advanceAdventure, advanceLibrary, applyBp, applyCommand, cloneProfile, createLibrary, currentBuild, GENERAL_BUILD_IDS,
  GENERAL_IDS, GENERAL_PROJECTS, GENERAL_RULES_VERSION, generalProject, parseSave, prepareFight, previewBulkSalvage,
  previewSalvage, replayFight, RESEARCH, RESEARCH_IDS, researchCommand, researchEffects, researchQuote,
  runBuildLab, serializeSave, settleLibrary, startRun, TOWN_SAVE_SCHEMA_VERSION, validLibrary, type ResearchCommand,
} from "../src";
import { ArraySink, simulateFight } from "../src/combat/engine";
import { combineRuleEffects } from "../src/rules/modifiers";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

const hour = 3600000;
const clock = {contentTimeMs:0,recordEvents:true,offline:false};
const max:ResearchRanks = Object.fromEntries(GENERAL_BUILD_IDS.map(id=>[id,5]));
function veteran(cls="warrior") {
  const p=withLegendaryLadderGear(newProfile(281,cls,cls==="mage"?"warrior":"mage"));
  setLevel(p,40);
  p.adventure.zones.greenfields!.bestStage=20;
  p.gold=2000000;
  return p;
}

describe("Advanced general studies",()=>{
  it("adds seventeen five-rank studies. All now total 104 lines / 729 ranks",()=>{
    expect(RESEARCH_IDS).toHaveLength(104);
    expect(RESEARCH_IDS.reduce((n,id)=>n+RESEARCH[id].maxLevel,0)).toBe(729);
    expect(GENERAL_IDS).toHaveLength(17);
    expect(GENERAL_BUILD_IDS).toHaveLength(11);
    for(const category of ["Library","Combat","Survival","Economy"])
      expect(RESEARCH_IDS.filter(id=>RESEARCH[id].category===category)).toHaveLength(8);
    expect(generalProject("constructor")).toBe(false);
    const progress={greenfieldsStage:20,cleared:["greenfields","darkwood","ashen_mountains","wisp_fen"]};
    const state=createLibrary(0);
    const wallet={gold:1000000,waystones:875,dust:1000};
    type Action<T=ResearchCommand>=T extends ResearchCommand?Omit<T,"revision">:never;
    const play=(action:Action)=>researchCommand(state,wallet,progress,{...action,revision:state.revision},state.updatedAtMs);
    for (let slot=0;slot<5;slot++) {
      expect(play({action:"unlock",slot})).toBeUndefined();
      expect(play({action:"auto",slot,enabled:true})).toBeUndefined();
    }
    for (let i=0;i<GENERAL_IDS.length;i+=5) {
      for (const [slot,id] of GENERAL_IDS.slice(i,i+5).entries()) expect(play({action:"start",slot,id})).toBeUndefined();
      const live=structuredClone({state,wallet});
      const end=state.updatedAtMs+189*hour;
      const revision=state.revision;
      expect(advanceLibrary(state,wallet,end)).toBeUndefined();
      for(let t=live.state.updatedAtMs;t<end;t+=4*hour) advanceLibrary(live.state,live.wallet,t);
      advanceLibrary(live.state,live.wallet,end);
      expect(live).toEqual({state,wallet});
      expect(state.revision-revision).toBe(5*Math.min(5,GENERAL_IDS.length-i));
    }
    expect(validLibrary(state,progress)).toBe(true);
    expect(wallet.gold).toBe(1000000-31*GENERAL_IDS.reduce((n,id)=>n+GENERAL_PROJECTS[id].baseGold,0));
    expect(state.history).toHaveLength(85);
    for (const id of GENERAL_IDS) expect(state.levels[id]).toBe(5);
    expect(researchEffects(state)).toMatchObject({ speedBp:2000,boostDurationBp:1500 });
    expect(researchQuote(state,"weapon")!.durationMs).toBe(Math.ceil(300000/1.35));
    expect(play({action:"start",slot:0,id:"weapon"})).toBeUndefined();
    expect(play({action:"boost",slot:0,hours:1,factor:20})).toBeUndefined();
    expect(state.slots[0]!.boost?.remainingMs).toBe(4140000);
  });

  it("preserves pending combat and migrates only on the first new study",()=>{
    const p=veteran();
    const study=(input:ResearchCommand)=>applyCommand(p,content,{type:"research",input},clock);
    expect(study({action:"unlock",slot:0,revision:0}).ok).toBe(true);
    expect(p.schema).toBe(14);
    expect(study({action:"start",slot:0,revision:1,id:"wardWeaving"}).ok).toBe(true);
    expect(p.schema).toBe(TOWN_SAVE_SCHEMA_VERSION);
    const run=startRun(p,content,"greenfields","push",0);
    run.phase="fight";
    const first=prepareFight(p,content,run,clock);
    settleLibrary(p,hour);
    expect(prepareFight(p,content,run,clock)).toEqual(first);
    const later=prepareFight(p,content,{...run,research:undefined},clock);
    expect(later.record.rulesVersion).toBe(GENERAL_RULES_VERSION);
    expect(later.events!.some(e=>e.type==="ward" && e.t===0)).toBe(true);
    expect(parseSave(serializeSave(p,hour)).ok).toBe(true);
    const bad=cloneProfile(p);
    bad.schema=14;
    expect(parseSave(serializeSave(bad,hour)).ok).toBe(false);
  });

  it.each(["warrior","mage","ranger","monk"])("snapshots %s studies in a visible and a hundred identical Lab trials",cls=>{
    const p=veteran(cls);
    const before=cloneProfile(p);
    const args={zoneId:"worldtree",stageIndex:19,seed:456,atMs:0,build:{research:max}};
    const visible=runBuildLab(p,content,{...args,mode:"fight"});
    const batch=runBuildLab(p,content,{...args,mode:"hundred"});
    expect(visible.owned).toBe(false);
    expect(visible.snapshot.build.research).toEqual(max);
    expect(visible.snapshot).toEqual(batch.snapshot);
    expect(replayFight(content,visible.snapshot).events).toEqual(visible.fight!.events);
    expect(visible.fight!.hero.studyCombat).toEqual({critBonusBp:1250,magicReductionBp:1000,dotReductionBp:1500});
    expect(batch.stats.fights).toBe(100);
    expect(p).toEqual(before);
  });

  it("reduces hostile magic and recurring damage, and boosts critical hits without altering hit order",()=>{
    function measure(research:ResearchRanks) {
      const p=veteran();
      const f=runBuildLab(p,content,{mode:"fight",zoneId:"greenfields",seed:43,atMs:0,build:{research}}).fight!;
      const sink=new ArraySink();
      simulateFight({seed:43,hero:{...f.hero,mechanics:[],mechanicSources:[],critBp:10000},startHp100:null,
        enemies:[{...f.setup.enemies[0]!,maxHp100:100000000,hitDamage100:1000,damageType:"magic",attackRateMilli:1000,
          behavior:{kind:"knell",every:1,tickBp:5000,ticks:2,tickMs:400}}],
        config:{...content.snapshot.config,maxFightMs:7000},effects:combineRuleEffects(content,[])},sink);
      const hero=sink.events.find(e=>e.type==="hit" && e.src==="hero")!;
      const enemy=sink.events.find(e=>e.type==="hit" && e.tgt==="hero")!;
      const dot=sink.events.find(e=>e.type==="tick" && e.tgt==="hero")!;
      return {hero,enemy,dot};
    }
    const before=measure({});
    const after=measure({keenEdge:5,emberResistance:5,venomResistance:5});
    expect(after.hero.t).toBe(before.hero.t);
    expect(after.hero.amt).toBeGreaterThan(before.hero.amt as number);
    expect(after.enemy.amt).toBeLessThan(before.enemy.amt as number);
    expect(after.dot.amt).toBe(applyBp(before.dot.amt as number,8500));
  });

  it("credits only the regular cache, heals between stages and includes Salvage Sorting in bulk quotes",()=>{
    function measure(research:ResearchRanks,stage:number) {
      const p=veteran();
      p.library=createLibrary(0);
      p.library.levels=research;
      const run=startRun(p,content,"greenfields","push",0);
      run.phase="fight";
      run.stageIndex=stage;
      run.hp100=stage===19 ? null : 1000;
      const f=prepareFight(p,content,run,clock);
      advanceAdventure(p,content,f.summary.durationMs,clock);
      expect(f.summary.outcome).toBe("victory");
      return {gold:p.gold,hp:run.hp100!,max:f.hero.maxHp100};
    }
    const base=measure({},0);
    expect(measure({campRecovery:5},0).hp-base.hp).toBe(applyBp(base.max,500));
    const gold=content.zone("greenfields").cache.gold;
    expect(measure({cacheAppraisal:5},19).gold-measure({},19).gold).toBe(applyBp(gold,12000)-gold);
    const p=veteran();
    const id=p.equipment.head!;
    delete p.equipment.head;
    const q=previewSalvage(p,content,id);
    if (!q.ok) throw Error(q.error);
    p.library=createLibrary(0);
    p.library.levels.salvageSorting=5;
    expect(previewBulkSalvage(p,content,[id])).toMatchObject({ok:true,bulkSalvage:{scrap:q.salvage.scrap!+5}});
    expect(currentBuild(p).research).toBeUndefined();
  });
});
