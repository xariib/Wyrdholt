import { describe, expect, it } from "vitest";
import {
  advanceLibrary, applyCommand, challengeProject, CHALLENGE_IDS, CHALLENGE_PROJECTS, CHALLENGE_RULES_VERSION,
  cloneProfile, createLibrary, currentBuild, libraryProgress, parseSave, PATH_CURSES, PATH_IDS,
  replayPathBattle, researchCommand, researchUnlocked, runBuildLab, serializeSave, settleLibrary, validLibrary,
  type PathCommand, type ResearchCommand,
} from "../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

const hour = 3600000;
const request = { zoneId:"greenfields", seed:312, mode:"fight", atMs:0 } as const;

function veteran() {
  const p = withLegendaryLadderGear(newProfile(5,"warrior","mage"));
  setLevel(p,40);
  p.adventure.zones.greenfields!.bestStage = 20;
  p.gold = 1000000;
  return p;
}

describe("Challenge Research",()=>{
  it("checks progress and settles all 45 ranks identically across scheduling intervals",()=>{
    const p = veteran();
    const progress = { ...libraryProgress(p), challenges:PATH_IDS };
    const state = createLibrary(0);
    const wallet = { gold:1000000, waystones:0, dust:0 };
    type Action<T = ResearchCommand> = T extends ResearchCommand ? Omit<T,"revision"> : never;
    const play = (action:Action)=>researchCommand(state,wallet,progress,{...action,revision:state.revision},state.updatedAtMs);
    expect(CHALLENGE_IDS).toHaveLength(9);
    expect(play({action:"unlock",slot:0})).toBeUndefined();
    expect(play({action:"auto",slot:0,enabled:true})).toBeUndefined();
    for(const id of CHALLENGE_IDS) {
      expect(challengeProject(id)).toBe(CHALLENGE_PROJECTS[id].path);
      expect(researchUnlocked(libraryProgress(p),id)).toBe(false);
      expect(play({action:"start",slot:0,id})).toBeUndefined();
      const revision = state.revision;
      const live = structuredClone({state,wallet});
      const end = state.updatedAtMs+271*hour;
      expect(advanceLibrary(state,wallet,end)).toBeUndefined();
      for(let at=live.state.updatedAtMs;at<end;at+=7*hour) advanceLibrary(live.state,live.wallet,at);
      advanceLibrary(live.state,live.wallet,end);
      expect(live).toEqual({state,wallet});
      expect(state.levels[id]).toBe(5);
      expect(state.revision).toBe(revision+5);
    }
    expect(validLibrary(state,progress)).toBe(true);
    expect(validLibrary(state,libraryProgress(p))).toBe(false);
    expect(state.history).toHaveLength(45);
    expect(1000000-wallet.gold).toBe(31*CHALLENGE_IDS.reduce((sum,id)=>sum+CHALLENGE_PROJECTS[id].baseGold,0));
  });
  it("preserves the in-flight guardian and applies the new rank to future Forge battles only",()=>{
    const p=veteran();
    const start = {action:"start",id:"forge",difficulty:0,room:0,curses:[]} as const;
    const play = (input:PathCommand,contentTimeMs=0)=>applyCommand(p,content,{type:"paths",input},{contentTimeMs});
    expect(play({...start,curses:[],revision:0}).ok).toBe(true);
    expect(play({action:"finish",revision:1},hour).ok).toBe(true);
    const study = (input:ResearchCommand)=>applyCommand(p,content,{type:"research",input},{contentTimeMs:hour});
    expect(study({action:"unlock",slot:0,revision:0}).ok).toBe(true);
    expect(study({action:"start",slot:0,revision:1,id:"curseReading"}).ok).toBe(false);
    expect(study({action:"start",slot:0,revision:1,id:"guardianStudies"}).ok).toBe(true);
    expect(p.schema).toBe(22);
    expect(play({...start,curses:[],revision:2},hour).ok).toBe(true);
    const old = cloneProfile(p).paths!.active!.fight!;
    settleLibrary(p,2*hour);
    expect(p.library!.levels.guardianStudies).toBe(1);
    expect(p.paths!.active!.fight).toEqual(old);
    expect(currentBuild(p).research).toBeUndefined();
    expect(play({action:"finish",revision:3},2*hour).ok).toBe(true);
    expect(play({...start,curses:[],revision:4},2*hour).ok).toBe(true);
    const next = p.paths!.active!.fight!;
    expect(next.record.rulesVersion).toContain(CHALLENGE_RULES_VERSION);
    expect(next.record.build.research).toEqual({guardianStudies:1});
    expect(replayPathBattle(content,next.record,next.input).hero.attack100)
      .toBeGreaterThan(replayPathBattle(content,old.record,old.input).hero.attack100);
    expect(parseSave(serializeSave(p,2*hour)).ok).toBe(true);
    const tampered = cloneProfile(p);
    tampered.schema = 21;
    expect(parseSave(serializeSave(tampered,2*hour)).ok).toBe(false);
  });
  it("tries each future study in its own arena without altering live balances or seeds",()=>{
    const p = veteran();
    const before = serializeSave(p,0);
    for(const id of CHALLENGE_IDS) {
      const path = challengeProject(id)!;
      const challenge = {id:path,difficulty:2,hidden:true,curses:path==="vault"?PATH_CURSES:[]} as const;
      const f = runBuildLab(p,content,{...request,challenge});
      const next = runBuildLab(p,content,{...request,challenge,build:{research:{[id]:5}}});
      expect(next.snapshot.build.research).toEqual({[id]:5});
      expect(next.effects.at(-1)?.name).toBe(CHALLENGE_PROJECTS[id].name);
      expect(next.owned).toBe(false);
      expect(next.pathInput).toEqual(f.pathInput);
      expect(next.fight!.pathInput).toEqual(next.pathInput);
      expect(next.fight!.hero.display).not.toEqual(f.fight!.hero.display);
      expect(replayPathBattle(content,next.snapshot,next.pathInput!)).toEqual(next.fight);
    }
    expect(serializeSave(p,0)).toEqual(before);
  });
  it.each(PATH_IDS)("matches the first visible %s fight with a reproducible hundred, without trial rewards",id=>{
    const p = veteran();
    const challenge = {id,difficulty:4,hidden:true,curses:id==="vault"?PATH_CURSES:[]} as const;
    const first = runBuildLab(p,content,{...request,challenge});
    const batch = {...request,challenge,mode:"hundred"} as const;
    const result = runBuildLab(p,content,batch);
    expect(result.snapshot).toEqual(first.snapshot);
    expect(result.pathInput).toEqual(first.pathInput);
    expect(result.fight).toBeUndefined();
    expect(result.stats).toMatchObject({fights:100,xp:0,mastery:0,loot:0,gold:0});
    expect(result).toEqual(runBuildLab(p,content,batch));
  });
  it("rejects malformed or inapplicable Challenge targets",()=>{
    const p = veteran();
    const challenge = { id:"vault",difficulty:0,hidden:true,curses:PATH_CURSES.slice(0,3) } as const;
    expect(()=>runBuildLab(p,content,{...request,challenge})).toThrow("four");
    expect(()=>runBuildLab(p,content,{...request,challenge,mode:"offline"})).toThrow("single");
    expect(()=>runBuildLab(p,content,{...request,build:{research:{endurance:6}}})).toThrow("rank");
  });
});
