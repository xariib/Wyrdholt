import { describe, expect, it } from "vitest";
import {
  ArraySink, buildEncounter, combineRuleEffects, currentBuild, resolveHeroStats, simulateFight,
  advanceAdventure, createProfile, parseSave, prepareFight, replayFight, serializeSave,
  simulateOffline, startRun, targetsFor, upgradeClassGearIfSafe, villageVisit,
} from "@emberbound/game-core";
import { content, newProfile, run, setLevel, setMastery, withMythicTempoGear } from "./helpers";

const id = "worldtree";
const kingdomExit = "hollow_realm";
const old = content.forFightVersion("emberbound-content/0.31.0-hollow-realm");
const playback = {contentTimeMs:0,recordEvents:true};
function veteran(index = content) {
  const p = createProfile(index,{name:"Snow",activeClassId:"warrior",alternateClassId:"mage",masterSeed:4001,nowWallMs:0});
  setLevel(p,40);
  setMastery(p,"warrior",25);
  withMythicTempoGear(p);
  for (const [zone,progress] of Object.entries(p.adventure.zones)) {
    if (zone !== id) Object.assign(progress,{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
  }
  p.adventure.zoneId = kingdomExit;
  return p;
}

describe("Worldtree", () => {
  it("preserves the 133 catalog and opens Worldtree once at a safe boundary without entering or paying", () => {
    expect(old.hash).toBe("676b865fcda571f21882ef60c1fd82771a2493c1582f7ef58443ab46484ca920");
    const p = veteran(old);
    expect(p.adventure.zones[id]).toBeUndefined();
    const active = startRun(p,old,kingdomExit,"farm",0);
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
    expect(q.adventure.zoneId).toBe(kingdomExit);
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

  it("retains Hollow Realm reward rates and gates Ylva’s objective on a real discovery", () => {
    const kingdom = content.zone(id);
    const prior = content.zone(kingdomExit);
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
        expect(content.item(key)).toMatchObject({classId:cls,uniqueEncounterId:"golden_hare",rarity:"mythic"});
        p.discoveries = {[key]:{copies:0,misses:1}};
        expect(villageVisit(p,content,id).complete).toBe(false);
        p.discoveries[key]!.copies++;
        expect(villageVisit(p,content,id).complete).toBe(true);
      }
    }
  });

  it("uses only the four authored guards and shares budgets with the pack", () => {
    const effects = combineRuleEffects(content,[]);
    const zone = content.zone(id);
    for (const stage of zone.stages) {
      const prior = content.zone(kingdomExit).stages[stage.index]!;
      expect(stage.floodEnemies).toBeUndefined();
      expect(stage.hpBudget * 100).toBeLessThanOrEqual(prior.hpBudget * 110);
      expect(stage.dpsBudget100 * 100).toBeLessThanOrEqual(prior.dpsBudget100 * 110);
      const {enemies} = buildEncounter(content,id,stage.index,effects);
      expect(enemies.filter(e=>e.mirrorGuard)).toHaveLength(stage.role==="normal"?0:1);
      expect(Math.abs(enemies.reduce((n,e)=>n+e.maxHp100,0)-stage.hpBudget*100)).toBeLessThanOrEqual(2);
    }
    const rare = buildEncounter(content,id,19,effects,40,"golden_hare").enemies;
    expect(rare[0]?.mirrorGuard).toBeUndefined();
    expect(rare[0]?.behavior?.kind).toBe("shell");
  });

  it.each([4,19])("changes before hits exactly on a boundary at index %i", index => {
    const effects = combineRuleEffects(content,[]);
    const {enemies} = buildEncounter(content,id,index,effects);
    const hero = resolveHeroStats(content,currentBuild(newProfile(1,"warrior")),new Map());
    function events(attack100:number, source = hero) {
      const sink = new ArraySink();
      simulateFight({
        hero:{...source,maxHp100:100000,attack100,critBp:0,attackRateMilli:1000,mechanics:[],mechanicSources:[]},
        enemies:enemies.map(e=>({...e,maxHp100:28000,armor:0,hitDamage100:1})),
        seed:1,effects,startHp100:null,config:{...content.snapshot.config,damageVarianceBp:0,heroFirstAttackMs:1000},
      },sink);
      return sink.events;
    }
    const normal = events(1000);
    const hits = normal.filter(e=>e.type==="hit" && e.src==="hero");
    expect(hits.filter(e=>[5000,6000,11000,12000].includes(e.t)).map(e=>e.amt)).toEqual(
      index===4 ? [850,1000,1000,850] : [1000,820,820,1000]);
    const mage = resolveHeroStats(content,currentBuild(newProfile(1,"mage","monk")),new Map());
    const spells = events(1000,mage).filter(e=>e.type==="hit" && e.src==="hero");
    expect(spells.filter(e=>[5000,6000,11000,12000].includes(e.t)).map(e=>e.amt)).toEqual(
      index===4 ? [1000,850,850,1000] : [820,1000,1000,820]);
    const fast = events(10000);
    if (index===19) {
      expect(fast.filter(e=>e.status==="last_root")).toMatchObject([
        {type:"status",t:2000,until:5000}, {type:"status_end",reason:"boss_down",t:3000},
      ]);
      expect(fast.some(e=>e.via==="last_root")).toBe(false);
      const unbound = normal.find(e=>e.reason==="unbound")!;
      expect(unbound.t).toBe(16000);
      expect(normal.filter(e=>e.via==="last_root")).toMatchObject([{t:19000,dmg:"magic"}]);
      expect(hits.filter(e=>e.t>unbound.t).every(e=>e.amt===1000)).toBe(true);
      expect(normal.some(e=>e.t>unbound.t && String(e.status).startsWith("mirror_"))).toBe(false);
    } else expect(normal.some(e=>e.status==="last_root")).toBe(false);
    expect(fast.filter(e=>String(e.status).startsWith("mirror_")).map(e=>e.type)).toEqual(["status","status_end"]);
    expect(normal.filter(e=>e.t===6000 && String(e.status).startsWith("mirror_")).map(e=>e.type))
      .toEqual(["status_end","status"]);
  });

  it("replays alternating protection, preserves it on reload and credits cache and fire only on first victory", () => {
    function complete(repeat:boolean) {
      const p = veteran();
      Object.assign(p.adventure.zones[id]!,{unlocked:true,bestStage:19,milestone:15,cleared:repeat,completions:+repeat});
      const active = startRun(p,content,id,repeat ? "farm" : "push",0);
      active.phase = "fight";
      active.stageIndex = 19;
      const fight = prepareFight(p,content,active,playback);
      expect(fight.summary.outcome).toBe("victory");
      expect(replayFight(content,fight.record).events).toEqual(fight.events);
      const tells = fight.events!.filter(e=>e.type==="status" && String(e.status).startsWith("mirror_"));
      expect(tells.slice(0,2)).toMatchObject([{status:"mirror_magic",t:0,until:6000},{status:"mirror_physical",t:6000,until:12000}]);
      const cast = fight.events!.find(e=>e.type==="status" && e.status==="last_root")!;
      expect(cast.until).toBe(cast.t+3000);
      expect(fight.events!.filter(e=>e.via==="last_root")).toMatchObject([{t:cast.until,dmg:"magic"}]);
      const at = cast.t+1500;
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
