import { describe, expect, it } from "vitest";
import {
  ArraySink, buildEncounter, combineRuleEffects, currentBuild, resolveHeroStats, simulateFight,
  advanceAdventure, createProfile, parseSave, prepareFight, replayFight, serializeSave,
  simulateOffline, startRun, targetsFor, upgradeClassGearIfSafe, villageVisit,
} from "@emberbound/game-core";
import { content, newProfile, run, setLevel, setMastery, withMythicTempoGear } from "./helpers";

const id = "frostveil_peaks";
const spire = "cinder_spire";
const old = content.forFightVersion("emberbound-content/0.28.0-class-identity");
const playback = {contentTimeMs:0,recordEvents:true};
function veteran(index = content) {
  const p = createProfile(index,{name:"Snow",activeClassId:"warrior",alternateClassId:"mage",masterSeed:4001,nowWallMs:0});
  setLevel(p,40);
  setMastery(p,"warrior",25);
  withMythicTempoGear(p);
  for (const [zone,progress] of Object.entries(p.adventure.zones)) {
    if (zone !== id) Object.assign(progress,{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
  }
  p.adventure.zoneId = spire;
  return p;
}

describe("Frostveil Peaks", () => {
  it("preserves the 117 catalog and opens the pass once at a safe boundary without entering or paying", () => {
    expect(old.hash).toBe("7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
    const p = veteran(old);
    expect(p.adventure.zones[id]).toBeUndefined();
    const active = startRun(p,old,spire,"farm",0);
    active.stageIndex = 19;
    active.phase = "fight";
    active.elapsedMs = 100;
    const before = prepareFight(p,old,active,playback);
    const parsed = parseSave(serializeSave(p,100));
    if (!parsed.ok) throw Error(parsed.reason);
    const q = parsed.profile;
    upgradeClassGearIfSafe(q,content);
    expect(q.contentVersion).toBe(old.snapshot.contentVersion);
    expect(prepareFight(q,content,q.adventure.run!,playback)).toEqual(before);
    simulateOffline(q,content,before.summary.durationMs-100,100);
    expect(q.adventure.zoneId).toBe(spire);
    expect(q.adventure.zones[id]).toMatchObject({unlocked:true,cleared:false,bestStage:0});
    const save = serializeSave(q,100);
    upgradeClassGearIfSafe(q,content);
    expect(serializeSave(q,100)).toEqual(save);
    const idle = veteran(old);
    const gold = idle.gold;
    upgradeClassGearIfSafe(idle,content);
    expect(idle.gold).toBe(gold);
    expect(run(idle,{type:"startFarm",zoneId:id}).ok).toBe(true);
    expect(idle.adventure.run?.mode).toBe("trail");
    expect(run(idle,{type:"startPush",zoneId:id}).ok).toBe(true);
    expect(run(newProfile(),{type:"startPush",zoneId:id}).ok).toBe(false);
  });

  it("retains Spire reward rates and gates Runa’s objective on a real discovery", () => {
    const peaks = content.zone(id);
    const prior = content.zone(spire);
    expect(peaks.stages).toHaveLength(20);
    expect(peaks.stages.filter(s=>s.role==="elite").map(s=>s.index+1)).toEqual([5,10,15]);
    expect(peaks.stages[19]!.role).toBe("boss");
    expect(peaks.cache).toEqual(prior.cache);
    expect(peaks.firstClearGold).toBe(7500);
    expect(peaks.cacheLootTableId).toBe(prior.cacheLootTableId);
    expect(peaks.bossLootTableId).toBe(prior.bossLootTableId);
    expect(peaks.lootTableId).toBe(prior.lootTableId);
    const p = veteran();
    Object.assign(p.adventure.zones[id]!,{unlocked:true,cleared:true,bestStage:20,completions:1});
    for (const [cls,items] of Object.entries(peaks.uniqueEncounter!.classLootPools!)) {
      expect(targetsFor(content,id,cls)).toHaveLength(2);
      expect(new Set(items).size).toBe(10);
      for (const key of items) {
        expect(content.item(key)).toMatchObject({classId:cls,uniqueEncounterId:"aurora_stag",rarity:"mythic"});
        p.discoveries = {[key]:{copies:0,misses:1}};
        expect(villageVisit(p,content,id).complete).toBe(false);
        p.discoveries[key]!.copies++;
        expect(villageVisit(p,content,id).complete).toBe(true);
      }
    }
  });

  it("hardens only after the threshold hit, covers the final tick, and cancels when defeated", () => {
    const effects = combineRuleEffects(content,[]);
    const {enemies} = buildEncounter(content,id,19,effects);
    const hero = resolveHeroStats(content,currentBuild(newProfile(1,"warrior")),new Map());
    function events(attack100:number) {
      const sink = new ArraySink();
      simulateFight({
        hero:{...hero,maxHp100:100000,attack100,critBp:0,attackRateMilli:1000,mechanics:[],mechanicSources:[]},
        enemies:enemies.map(e=>({...e,maxHp100:10000,armor:0,hitDamage100:1})),
        seed:1,effects,startHp100:null,config:{...content.snapshot.config,damageVarianceBp:0,heroFirstAttackMs:1000},
      },sink);
      return sink.events;
    }
    const normal = events(1000);
    expect(normal.find(e=>e.status==="frost_mantle")).toMatchObject({t:4000,until:7000});
    expect(normal.filter(e=>e.type==="hit" && e.src==="hero").slice(3,8).map(e=>e.amt)).toEqual([1000,806,806,806,1000]);
    const fast = events(6000);
    expect(fast.find(e=>e.type==="status_end" && e.status==="frost_mantle")).toMatchObject({reason:"boss_down"});
    expect(fast.some(e=>e.via==="frost_mantle")).toBe(false);
  });

  it("replays one three-second ward, preserves it on reload and credits cache and fire only on first victory", () => {
    function complete(repeat:boolean) {
      const p = veteran();
      Object.assign(p.adventure.zones[id]!,{unlocked:true,bestStage:19,milestone:15,cleared:repeat,completions:+repeat});
      const active = startRun(p,content,id,repeat ? "farm" : "push",0);
      active.phase = "fight";
      active.stageIndex = 19;
      const fight = prepareFight(p,content,active,playback);
      expect(fight.summary.outcome).toBe("victory");
      expect(replayFight(content,fight.record).events).toEqual(fight.events);
      const tells = fight.events!.filter(e=>e.type==="status" && e.status==="frost_mantle");
      expect(tells).toHaveLength(1);
      const t = tells[0]!.t;
      expect(tells[0]!.until).toBe(t+3000);
      expect(fight.events!.filter(e=>e.type==="hit" && e.via==="frost_mantle")).toMatchObject([{t:t+3000,dmg:"magic"}]);
      const at = t+500;
      advanceAdventure(p,content,at,{offline:false,contentTimeMs:0});
      const saved = parseSave(serializeSave(p,at));
      if (!saved.ok) throw Error(saved.reason);
      const q = saved.profile;
      const remaining = fight.summary.durationMs-at;
      simulateOffline(q,content,remaining,at);
      advanceAdventure(p,content,remaining,{offline:false,contentTimeMs:0});
      expect(q.gold).toBe(p.gold);
      expect(q.inventory).toEqual(p.inventory);
      expect(q.adventure).toEqual(p.adventure);
      expect(q.adventure.run).toMatchObject({zoneId:id,mode:"farm",stageIndex:0});
      expect(q.adventure.zones[id]!.completions).toBe(1+Number(repeat));
      return q.gold;
    }
    expect(complete(false)-complete(true)).toBe(7500 + 2000 * content.zone(id).order);
  });
});
