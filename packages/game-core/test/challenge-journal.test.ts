import { describe, expect, it } from "vitest";
import {
  applyCommand, challengeJournal, cloneProfile, hiddenTrails, isPathCommand, JOURNAL_GOLD, parseSave,
  PATH_CURSES, PATH_IDS, pathChoices, pathsContentValid, replayPathBattle, serializeSave,
  type PathCommand, type PathId, type Profile,
} from "../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

type Action<T = PathCommand> = T extends PathCommand ? Omit<T,"revision"> : never;
function player() {
  const p = withLegendaryLadderGear(newProfile(9228,"warrior","mage"));
  setLevel(p,40);
  p.adventure.zones.greenfields!.bestStage = 20;
  return p;
}
function act(p:Profile, action:Action, time = p.paths?.lastAt ?? 0) {
  const input = { ...action, revision:p.paths?.revision ?? 0 };
  const result = applyCommand(p,content,{ type:"paths", input },{ contentTimeMs:time });
  if (!result.ok) throw Error(result.error);
  const loaded = parseSave(serializeSave(p,time));
  if (!loaded.ok) throw Error(loaded.reason);
  return input;
}
function route(id:PathId, hidden = false, room:0|1|2 = 0): Action {
  return { action:"start", id, room, difficulty:0, curses:id==="vault" ? [...PATH_CURSES] : [],
    ...(hidden && {hidden:true}) };
}
function complete(p:Profile, id:PathId, hidden = false, room:0|1|2 = 0) {
  act(p,route(id,hidden,room));
  let bosses = 0;
  while (p.paths?.active) {
    const run = p.paths.active;
    if (run.defeated) throw Error("Unexpected defeat on " + id);
    if (!run.fight) {
      if (id === "path") {
        const choice = ["briar","oak","stream","moss","ford","hearth",hidden ? "widow" : "boar"][run.step]!;
        if (hidden && run.step === 6) expect(pathChoices(run).map(o=>o.id)).toEqual(["widow"]);
        act(p, { action:"choose", choice });
      } else {
        act(p, { action:"choose", choice:run.hp*2 < run.maxHp ? "heal" : "attack" });
      }
    }
    const f = run.fight;
    if (!f) continue;
    const battle = replayPathBattle(content,f.record,f.input,false);
    if (battle.setup.enemies[0]!.name === hiddenTrails(p,id).boss) {
      bosses++;
      expect(pathsContentValid(p,content,f.at)).toBe(true);
      expect(battle.setup.enemies[0]!.behavior?.kind).toBe({path:"web",stand:"charge",forge:"shell",vault:"knell"}[id]);
    }
    act(p, { action:"finish" }, f.at+battle.summary.durationMs);
  }
  expect(bosses).toBe(hidden ? id==="stand" ? 5 : 1 : 0);
}

describe("Hidden trails and Challenge Journal",()=>{
  it("reports 48 unique goals and never accepts a caller-supplied payout",()=>{
    const p = player();
    const goals = PATH_IDS.flatMap(id=>challengeJournal(p,id));
    expect(new Set(goals.map(g=>g.id)).size).toBe(48);
    expect(goals.every(g=>!g.claimed && !g.earned && g.hint && g.target > 0 && g.current === 0)).toBe(true);
    expect(isPathCommand({action:"claimJournal",id:"forge",revision:0,gold:9999})).toBe(false);
    expect(isPathCommand({...route("path"),hidden:false,revision:0})).toBe(false);
    expect(isPathCommand({...route("vault",true),curses:PATH_CURSES.slice(0,3),revision:0})).toBe(false);
  });

  it.each(PATH_IDS)("keeps %s wins, pays a single Journal claim and unlocks a repeatable hidden run",id=>{
    const p = player();
    expect(hiddenTrails(p,id).unlocked).toBe(false);
    expect(()=>act(p,route(id,true))).toThrow("Discover");
    complete(p,id);
    if(id==="forge") { complete(p,id,false,1); complete(p,id,false,2); }
    expect(p.schema).toBe(13);
    const old = cloneProfile(p);
    expect(hiddenTrails(p,id)).toMatchObject({ unlocked:true,cleared:false });
    const goals = challengeJournal(p,id).filter(g=>g.earned);
    const claim = act(p,{action:"claimJournal",id});
    expect(p.schema).toBe(22);
    expect(p.gold).toBe(old.gold+JOURNAL_GOLD*goals.length);
    expect(challengeJournal(p,id).filter(g=>g.claimed)).toHaveLength(goals.length);
    expect(applyCommand(p,content,{type:"paths",input:claim},{contentTimeMs:p.paths!.lastAt}).ok).toBe(false);
    expect(()=>act(p,{action:"claimJournal",id})).toThrow("No Journal");
    const tampered = cloneProfile(p);
    tampered.paths!.progress[id]!.claimed = 4095;
    expect(parseSave(serializeSave(tampered,0)).ok).toBe(false);
    const gold = p.gold;
    complete(p,id,true);
    expect(hiddenTrails(p,id).cleared).toBe(true);
    expect(p.paths!.receipt).toMatchObject({ hidden:true, daily:false, gold:100, stones:5 });
    expect(p.paths!.progress[id]!.wins).toBe(old.paths!.progress[id]!.wins+1);
    expect(p.gold).toBe(gold+100);
    complete(p,id,true);
    expect(p.gold).toBe(gold+200);
    expect(p.paths!.receipt).toMatchObject({ hidden:true, daily:false, gold:100, stones:0 });
    expect(p.paths!.progress[id]!.dailies).toBe(1);
    expect(p.paths!.waystones).toBe(old.paths!.waystones+5);
  });
  it("keeps a legacy attempt byte-identical while claiming earlier victories",()=>{
    const p = player();
    complete(p,"forge");
    act(p,route("forge"));
    const before = cloneProfile(p).paths!.active!.fight!;
    expect(before.input.path).toBeUndefined();
    act(p,{ action:"claimJournal", id:"forge" });
    expect(p.paths!.active!.fight).toEqual(before);
    const f = replayPathBattle(content,before.record,before.input,false);
    act(p,{ action:"finish" },before.at+f.summary.durationMs);
    expect(p.paths!.progress.forge!.wins).toBe(2);
  });
});
