import { describe, expect, it } from "vitest";
import {
  ArraySink, buildEncounter, combineRuleEffects, currentBuild, resolveHeroStats, simulateFight,
  advanceAdventure, createProfile, parseSave, prepareFight, replayFight, serializeSave,
  simulateOffline, startRun, targetsFor, upgradeClassGearIfSafe, villageVisit,
} from "@emberbound/game-core";
import { content, newProfile, run, setLevel, setMastery, withMythicTempoGear } from "./helpers";

const id = "sunken_kingdom";
const pass = "frostveil_peaks";
const old = content.forFightVersion("emberbound-content/0.29.0-frostveil");
const playback = {contentTimeMs:0,recordEvents:true};
function veteran(index = content) {
  const p = createProfile(index,{name:"Snow",activeClassId:"warrior",alternateClassId:"mage",masterSeed:4001,nowWallMs:0});
  setLevel(p,40);
  setMastery(p,"warrior",25);
  withMythicTempoGear(p);
  for (const [zone,progress] of Object.entries(p.adventure.zones)) {
    if (zone !== id) Object.assign(progress,{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
  }
  p.adventure.zoneId = pass;
  return p;
}

describe("Sunken Kingdom", () => {
  it("preserves the 126 catalog and opens the pass once at a safe boundary without entering or paying", () => {
    expect(old.hash).toBe("0c19d58d3b86b416f4491da8b15fd24052462c214f3124f9573adb214130b05e");
    const p = veteran(old);
    expect(p.adventure.zones[id]).toBeUndefined();
    const active = startRun(p,old,pass,"farm",0);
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
    expect(q.adventure.zoneId).toBe(pass);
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

  it("retains Frostveil reward rates and gates Tor’s objective on a real discovery", () => {
    const kingdom = content.zone(id);
    const prior = content.zone(pass);
    expect(kingdom.stages).toHaveLength(20);
    expect(kingdom.stages.filter(s=>s.role==="elite").map(s=>s.index+1)).toEqual([5,10,15]);
    expect(kingdom.stages[19]!.role).toBe("boss");
    expect(kingdom.cache).toEqual(prior.cache);
    expect(kingdom.firstClearGold).toBe(7500);
    expect(kingdom.cacheLootTableId).toBe(prior.cacheLootTableId);
    expect(kingdom.bossLootTableId).toBe(prior.bossLootTableId);
    expect(kingdom.lootTableId).toBe(prior.lootTableId);
    const p = veteran();
    Object.assign(p.adventure.zones[id]!,{unlocked:true,cleared:true,bestStage:20,completions:1});
    for (const [cls,items] of Object.entries(kingdom.uniqueEncounter!.classLootPools!)) {
      expect(targetsFor(content,id,cls)).toHaveLength(2);
      expect(new Set(items).size).toBe(10);
      for (const key of items) {
        expect(content.item(key)).toMatchObject({classId:cls,uniqueEncounterId:"pearl_nautilus",rarity:"mythic"});
        p.discoveries = {[key]:{copies:0,misses:1}};
        expect(villageVisit(p,content,id).complete).toBe(false);
        p.discoveries[key]!.copies++;
        expect(villageVisit(p,content,id).complete).toBe(true);
      }
    }
  });

  it("varies the tide by seed without changing the budget or replacing the boss or rare", () => {
    const effects = combineRuleEffects(content,[]);
    const zone = content.zone(id);
    for (const stage of zone.stages) {
      const prior = content.zone(pass).stages[stage.index]!;
      expect(stage.hpBudget * 100).toBeLessThanOrEqual(prior.hpBudget * 115);
      expect(stage.dpsBudget100 * 100).toBeLessThanOrEqual(prior.dpsBudget100 * 110);
      const groups = new Set<string>();
      for (let seed=0;seed<12;seed++) {
        const fight = () => buildEncounter(content,id,stage.index,effects,40,undefined,seed);
        const { enemies } = fight();
        expect(enemies).toEqual(fight().enemies);
        groups.add(enemies.map(e=>e.archetypeId).join("/"));
        expect(Math.abs(enemies.reduce((n,e)=>n+e.maxHp100,0)-stage.hpBudget*100)).toBeLessThanOrEqual(2);
      }
      expect(groups).toEqual(new Set([stage.enemies.join("/"),(stage.floodEnemies ?? stage.enemies).join("/")]));
      expect(groups.size).toBe(stage.index===19 ? 1 : 2);
    }
    const rare = buildEncounter(content,id,19,effects,40,"pearl_nautilus").enemies;
    expect(rare).toHaveLength(1);
    expect(rare[0]?.tidalSurge).toBeUndefined();
    expect(rare[0]?.behavior?.kind).toBe("shell");
  });

  it("warns at 55%, keeps armor unchanged and cancels if the queen falls", () => {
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
    expect(normal.find(e=>e.status==="tidal_surge")).toMatchObject({t:5000,until:8000});
    expect(normal.filter(e=>e.type==="hit" && e.src==="hero").slice(3,8).map(e=>e.amt)).toEqual([1000,1000,1000,1000,1000]);
    const fast = events(6000);
    expect(fast.find(e=>e.type==="status_end" && e.status==="tidal_surge")).toMatchObject({reason:"boss_down"});
    expect(fast.some(e=>e.via==="tidal_surge")).toBe(false);
  });

  it("replays one three-second surge, preserves it on reload and credits cache and fire only on first victory", () => {
    function complete(repeat:boolean) {
      const p = veteran();
      Object.assign(p.adventure.zones[id]!,{unlocked:true,bestStage:19,milestone:15,cleared:repeat,completions:+repeat});
      const active = startRun(p,content,id,repeat ? "farm" : "push",0);
      active.phase = "fight";
      active.stageIndex = 19;
      const fight = prepareFight(p,content,active,playback);
      expect(fight.summary.outcome).toBe("victory");
      expect(replayFight(content,fight.record).events).toEqual(fight.events);
      const tells = fight.events!.filter(e=>e.type==="status" && e.status==="tidal_surge");
      expect(tells).toHaveLength(1);
      const t = tells[0]!.t;
      expect(tells[0]!.until).toBe(t+3000);
      expect(fight.events!.filter(e=>e.type==="hit" && e.via==="tidal_surge")).toMatchObject([{t:t+3000,dmg:"magic"}]);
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
