import { describe, expect, it } from "vitest";
import {
  applyCommand, availableRunes, cloneProfile, createInstance, currentBuild, findInstance, isRelicOrder, mapQuest,
  mapTargets, parseSave, PATH_DAY, prepareFight, previewSalvage, RELIC_IDS, RELIC_RULES_VERSION, RELICS,
  relicContentValid, relicQuote, replayFight, replayPathBattle, RUNE_IDS, RUNEWORDS, runeword, runBuildLab,
  serializeSave, startGearHistory, startRun, type LabBuild, type PathCommand, type Profile, type RelicOrder, type RuneId,
} from "../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

type Action<T = RelicOrder> = T extends RelicOrder ? Omit<T,"revision"|"classId"> : never;
type PathAction<T = PathCommand> = T extends PathCommand ? Omit<T,"revision"> : never;
const opts = { contentTimeMs:200*PATH_DAY, recordEvents:true };
function funded(seed=17) {
  const p=withLegendaryLadderGear(newProfile(seed,"warrior","mage"));
  setLevel(p,40);
  startGearHistory(p,content);
  p.gold=2000000;
  p.adventure.zones.greenfields!.bestStage=3;
  p.schema=13;
  p.paths={ lastAt:opts.contentTimeMs, revision:1000, waystones:1900, wyrdsteel:150, misses:0, shrine:{},
    progress:{ path:{ wins:200,tiers:1,dailies:190,paidDay:189,best:0,deeds:["ford","wolf"] } } };
  return p;
}
function order(p:Profile,action:Action):RelicOrder {
  return {...action,classId:p.character.activeClassId,revision:p.paths?.revision??0};
}
function play(p:Profile,action:Action) {
  const input=order(p,action);
  const r=applyCommand(p,content,{type:"relic",input},{contentTimeMs:p.paths?.lastAt??0});
  if (!r.ok) throw Error(r.error);
  return input;
}
function restore(p:Profile) {
  const r=parseSave(serializeSave(p,p.paths!.lastAt));
  if (!r.ok) throw Error(r.reason);
  return r.profile;
}
function win(p:Profile) {
  const path=(action:PathAction,time=p.paths!.lastAt)=>{
    const r=applyCommand(p,content,{type:"paths",input:{revision:p.paths!.revision,...action}},{contentTimeMs:time});
    if (!r.ok) throw Error(r.error);
  };
  path({action:"start",id:"path",difficulty:0,room:0,curses:[]});
  for (const choice of ["stag","oak","stream","moss","ridge","hearth","wolf"]) {
    path({action:"choose",choice});
    const f=p.paths!.active?.fight;
    if (f) path({action:"finish"},f.at+replayPathBattle(content,f.record,f.input,false).summary.durationMs);
  }
  expect(p.paths!.active).toBeUndefined();
}
function stock(p:Profile,runes:readonly RuneId[]) {
  if (!p.relics?.compass) play(p,{action:"compass"});
  for(const target of runes) {
    play(p,{action:"map",target});
    win(p);
    play(p,{action:"claim"});
  }
}
function awaken(p:Profile,id:number) {
  const r=applyCommand(p,content,{type:"ancient",input:{action:"awaken",id,revision:p.paths!.revision,classId:p.character.activeClassId}},
    {contentTimeMs:p.paths!.lastAt});
  if (!r.ok) throw Error(r.error);
}

describe("Treasure Maps and Ancient Relics",()=>{
  it("binds the target to an available route and the next victory across saves and retries",()=>{
    let p=funded();
    expect(()=>play(p,{action:"map",target:"venom"})).toThrow("Compass");
    play(p,{action:"compass"});
    const map=play(p,{action:"map",target:"venom"});
    const gold=p.gold;
    p=restore(p);
    expect(mapQuest(p)).toMatchObject({id:"path",ready:false,target:"venom"});
    expect(p.paths!.waystones).toBe(1900-25-15);
    expect(gold).toBe(1950000);
    expect(applyCommand(p,content,{type:"relic",input:map},opts).ok).toBe(false);
    expect(()=>play(p,{action:"claim"})).toThrow("Complete");
    expect(()=>play(p,{action:"map"})).toThrow("Finish");
    expect(p.gold).toBe(gold);
    win(p);
    p=restore(p);
    expect(mapQuest(p)?.ready).toBe(true);
    play(p,{action:"claim"});
    expect(()=>play(p,{action:"claim"})).toThrow("Complete");
    expect(availableRunes(p,"venom")).toBe(1);
    expect(mapTargets(p)).not.toContain("venom");
    expect(relicContentValid(restore(p),content)).toBe(true);
    const bad=cloneProfile(p);
    bad.relics!.finds[0]="hunger";
    expect(parseSave(serializeSave(bad,0)).ok).toBe(false);
  });
  it("guarantees all eight stones per cycle across 100 seeds and caps purchases",()=>{
    const first=new Set<RuneId>();
    for(let seed=1;seed<=100;seed++) {
      const p=funded(seed);
      for(let i=0;i<24;i++) {
        play(p,{action:"map"});
        // Isolate map RNG and receipts from the combat cost of 2400 runs.
        p.paths!.progress.path!.wins++;
        play(p,{action:"claim"});
        if (i%8===7) expect(new Set(p.relics!.finds.slice(-8))).toEqual(new Set(RUNE_IDS));
      }
      first.add(p.relics!.finds[0]!);
      expect(()=>play(p,{action:"map"})).toThrow("every Runestone");
      expect(()=>play(p,{action:"compass"})).toThrow("future map");
      expect(p.gold).toBe(800000);
      expect(p.paths!.waystones).toBe(1540);
      expect(relicContentValid(restore(p),content)).toBe(true);
      expect(p.masterSeed).toBe(seed);
    }
    expect(first).toEqual(new Set(RUNE_IDS));
  });
  it("rejects malformed, unfunded, locked and over-credited orders",()=>{
    const p=funded();
    expect(isRelicOrder({...order(p,{action:"claim"}),gold:0})).toBe(false);
    expect(isRelicOrder({...order(p,{action:"map"}),target:"constructor"})).toBe(false);
    p.adventure.zones.greenfields!.bestStage=1;
    expect(()=>play(p,{action:"map"})).toThrow("Unlock");
    p.adventure.zones.greenfields!.bestStage=3;
    p.gold=49999;
    expect(()=>play(p,{action:"map"})).toThrow("Gold");
    expect(p.relics).toBeUndefined();
    p.paths!.waystones=149;
    expect(()=>play(p,{action:"buy",id:"stormglass"})).toThrow("Waystones");
    p.paths!.waystones=1900;
    play(p,{action:"buy",id:"stormglass"});
    p.paths!.waystones=1900;
    expect(parseSave(serializeSave(p,0)).ok).toBe(false);
  });
  it("owns all relics and changes them for free, independently per learned class",()=>{
    const p=funded();
    for(const id of RELIC_IDS) {
      expect(relicQuote(p,content,order(p,{action:"buy",id}))).toEqual({ok:true,gold:0,waystones:150});
      play(p,{action:"buy",id});
      expect(()=>play(p,{action:"buy",id})).toThrow("already own");
      play(p,{action:"equip",id});
      expect(currentBuild(p).relic).toBe(id);
      const lab=runBuildLab(p,content,{mode:"fight",zoneId:"greenfields",atMs:opts.contentTimeMs,seed:1});
      expect(lab.effects.map(e=>e.name)).toContain(RELICS[id].name);
      expect(lab.snapshot.rulesVersion).toBe(RELIC_RULES_VERSION);
      expect(replayFight(content,lab.snapshot).events).toEqual(lab.fight!.events);
    }
    [p.character.activeClassId,p.character.alternateClassId]=["mage","warrior"];
    p.equipment={};
    expect(currentBuild(p).relic).toBeUndefined();
    play(p,{action:"equip",id:"moonstone"});
    expect(restore(p).relics!.active).toEqual({warrior:"phoenixFeather",mage:"moonstone"});
    play(p,{action:"equip",id:null});
    expect(p.relics!.active).toEqual({warrior:"phoenixFeather"});
    expect(p.paths!.waystones).toBe(700);
  });
});

describe("Runestones, Runewords and loadouts",()=>{
  it("uses only one, two or three sockets, allows free movement and protects modified copies",()=>{
    const p=funded();
    stock(p,["thorns","venom","shelter"]);
    const id=p.equipment.head!;
    const mythic=createInstance(p,"tempo_kingsfall_mythic",{isNew:false});
    play(p,{action:"socket",copyId:id,rune:"thorns"});
    expect(availableRunes(p,"thorns")).toBe(0);
    expect(()=>play(p,{action:"socket",copyId:id,rune:"venom"})).toThrow("empty socket");
    expect(()=>play(p,{action:"socket",copyId:mythic.id,rune:"thorns"})).toThrow("free stone");
    const wallet=p.paths!.waystones;
    play(p,{action:"unsocket",copyId:id,rune:"thorns"});
    play(p,{action:"socket",copyId:mythic.id,rune:"thorns"});
    play(p,{action:"socket",copyId:mythic.id,rune:"venom"});
    expect(()=>play(p,{action:"socket",copyId:mythic.id,rune:"shelter"})).toThrow("empty socket");
    expect(previewSalvage(p,content,mythic.id)).toMatchObject({ok:false});
    expect(relicContentValid(restore(p),content)).toBe(true);
    awaken(p,mythic.id);
    play(p,{action:"socket",copyId:mythic.id,rune:"shelter"});
    expect(restore(p).relics!.words).toEqual(["brierCrown"]);
    play(p,{action:"unsocket",copyId:mythic.id,rune:"venom"});
    expect(restore(p).relics!.words).toEqual(["brierCrown"]);
    expect(availableRunes(p,"venom")).toBe(1);
    expect(p.paths!.waystones).toBe(wallet);
    const bad=cloneProfile(p);
    findInstance(bad,id)!.runes=["hunger"];
    expect(parseSave(serializeSave(bad,0)).ok).toBe(false);
    const invalid=cloneProfile(p);
    findInstance(invalid,id)!.runes=["venom","venom"];
    expect(parseSave(serializeSave(invalid,0)).ok).toBe(false);
  });
  it("pins the active Adventure before mid-fight changes and preserves the replay on reload",()=>{
    const p=funded();
    stock(p,["shelter"]);
    play(p,{action:"buy",id:"ironSoul"});
    const id=p.equipment.head!;
    const run=startRun(p,content,"greenfields","push",0);
    run.stageIndex=19;
    run.phase="fight";
    const original=prepareFight(p,content,run,opts);
    play(p,{action:"equip",id:"ironSoul"});
    play(p,{action:"socket",copyId:id,rune:"shelter"});
    const loaded=restore(p);
    expect(prepareFight(loaded,content,loaded.adventure.run!,opts)).toEqual(original);
    const next=prepareFight(loaded,content,{...loaded.adventure.run!,relicGear:undefined},opts);
    expect(next.hero.armor).toBeGreaterThan(original.hero.armor);
    expect(next.record.rulesVersion).toBe(RELIC_RULES_VERSION);
    expect(replayFight(content,next.record).events).toEqual(next.events);
    const bad=structuredClone(next.record);
    bad.itemInstances.find(i=>i.id===id)!.runes=["thorns","venom"];
    expect(()=>replayFight(content,bad)).toThrow("Runestones");
    const later=restore(p);
    delete later.adventure.run!.relicGear;
    play(later,{action:"unsocket",copyId:id,rune:"shelter"});
    play(later,{action:"equip",id:null});
    expect(prepareFight(later,content,later.adventure.run!,opts)).toEqual(next);
    expect(prepareFight(later,content,{...later.adventure.run!,relicGear:undefined},opts)).toEqual(original);
  });
  it("tests every unordered recipe, prevents duplicate word triggers, and isolates hypothetical builds",()=>{
    const p=funded();
    const before=serializeSave(p,0);
    const request={mode:"fight",zoneId:"worldtree",stageIndex:19,seed:42,atMs:opts.contentTimeMs} as const;
    expect(new Set(RUNEWORDS.map(w=>[...w.runes].sort().join("/"))).size).toBe(12);
    for(const word of RUNEWORDS) {
      expect(word.hint.length).toBeGreaterThan(15);
      expect(runeword([...word.runes].reverse())).toBe(word);
      const build:LabBuild={awakened:{head:true,chest:true},runes:{head:[...word.runes],chest:[...word.runes].reverse()}};
      const trial=runBuildLab(p,content,{...request,build});
      expect(trial.effects.filter(e=>e.name===word.name)).toHaveLength(1);
      expect(trial.fight!.hero.mechanics.filter(m=>m.id==="word_"+word.id)).toHaveLength(1);
      expect(replayFight(content,trial.snapshot).events).toEqual(trial.fight!.events);
      expect(trial.owned).toBe(false);
      expect(trial.selection).toBeUndefined();
      expect(()=>runBuildLab(p,content,{...request,build:{...build,awakened:{head:false,chest:true}}})).toThrow("sockets");
    }
    const empty=newProfile();
    const future=runBuildLab(withLegendaryLadderGear(empty),content,{...request,build:{runes:{head:["unity"]}}});
    expect(future.owned).toBe(false);
    expect(serializeSave(p,0)).toEqual(before);
  });
  it("saves an owned configuration without applying it, then applies the exact same setup",()=>{
    const p=funded();
    stock(p,["shelter","precision","unity"]);
    play(p,{action:"buy",id:"moonstone"});
    const head=p.equipment.head!;
    awaken(p,head);
    const word:RuneId[]=["shelter","precision","unity"];
    const trial=runBuildLab(p,content,{mode:"fight",zoneId:"greenfields",seed:15,atMs:p.paths!.lastAt,
      build:{relic:"moonstone",runes:{head:word}}});
    expect(trial.owned).toBe(true);
    expect(trial.selection).toMatchObject({relic:"moonstone",runes:{head:word}});
    expect(applyCommand(p,content,{type:"lab",action:"save",slot:2,build:trial.selection!},opts).ok).toBe(true);
    expect(currentBuild(p).relic).toBeUndefined();
    expect(findInstance(p,head)?.runes).toBeUndefined();
    expect(restore(p).loadoutBuilds!["warrior/2"]).toMatchObject({relic:"moonstone",runes:{head:word}});
    expect(applyCommand(p,content,{type:"lab",action:"apply",build:trial.selection!},opts).ok).toBe(true);
    expect(currentBuild(p).relic).toBe("moonstone");
    expect(findInstance(p,head)!.runes).toEqual(word);
    expect(restore(p).relics!.words).toEqual(["winterKeep"]);
    expect(relicContentValid(p,content)).toBe(true);
    play(p,{action:"unsocket",copyId:head,rune:"precision"});
    const other=createInstance(p,"cinder_crown_warrior",{isNew:false});
    play(p,{action:"socket",copyId:other.id,rune:"precision"});
    const before=cloneProfile(p);
    expect(applyCommand(p,content,{type:"lab",action:"apply",build:trial.selection!},opts).ok).toBe(false);
    expect(p).toEqual(before);
  });
  it("marks the actual surviving Phoenix Feather hit once per fight",()=>{
    const p=newProfile();
    const trial=runBuildLab(p,content,{mode:"fight",zoneId:"worldtree",stageIndex:19,seed:32,atMs:0,build:{relic:"phoenixFeather"}});
    expect(trial.fight!.events!.filter(e=>e.phoenix===1)).toHaveLength(1);
    expect(trial.stats.procs.relic_phoenixFeather).toBe(1);
    expect(trial.owned).toBe(false);
  });
});
