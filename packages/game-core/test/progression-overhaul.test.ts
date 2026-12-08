import { describe, expect, it } from "vitest";
import { FORGE_V1 } from "@emberbound/game-content";
import { activeBossAttempt, applyCommand, cloneProfile, createInstance, currentBuild, equippedInstances, forgeBatch, parseSave, prepareBossFight, prepareFight, previewForgeBatch, previewBulkSalvage, salvageItems, resolveHeroStats, selectedTarget, serializeSave, setItemLock, simulateOffline, startRun, targetOdds, targetsFor } from "../src";
import { content, newProfile, run, setLevel, setMastery } from "./helpers";

function veteran() {
  const p = newProfile(41);
  setLevel(p, 40); setMastery(p, "monk", 25);
  for (const slot of ["weapon","head","chest","gloves","boots","ring"] as const) {
    const item = content.snapshot.items.find(i => i.slot === slot && i.rarity === "legendary" && i.classId === "monk" && !i.signature && !i.huntId)!;
    p.equipment[slot] = createInstance(p, item.id, {isNew:false}).id;
  }
  for (const id of ["greenfields","darkwood","ashen_mountains"]) Object.assign(p.adventure.zones[id]!, {unlocked:true,cleared:true,bestStage:20,completions:1,milestone:15});
  return p;
}
function reload(p: ReturnType<typeof newProfile>) {
  const parsed = parseSave(serializeSave(p, 0));
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.profile;
}
const add = (p: ReturnType<typeof newProfile>, base: string, n: number) => Array.from({length:n}, () => createInstance(p, base, {isNew:true}).id);
const quote = (p: ReturnType<typeof newProfile>, tier: string, mode: "step" | "target" = "target") => previewForgeBatch(p,content,FORGE_V1,{mode,tier});
describe("progression overhaul", () => {
  it("makes two Uncommon weapons, leaves two ingredients and rejects a repeated quote after restart", () => {
    const p=veteran(); p.gold=200; add(p,"wayfarer_wraps",12);
    const q=quote(p,"common","step");
    expect(q.steps.map(s=>[s.slot,s.outputRarity])).toEqual([["weapon","uncommon"],["weapon","uncommon"]]);
    expect(q.gold).toBe(200);expect(q.leftovers["common weapon"]).toBe(2);
    expect(q.shortage).toEqual({kind:"copies",slot:"weapon",rarity:"common",available:2,required:5});
    expect(forgeBatch(p,content,FORGE_V1,q.selection,q.key).ok).toBe(true);
    const saved=reload(p),before=cloneProfile(saved);
    expect(forgeBatch(saved,content,FORGE_V1,q.selection,q.key).ok).toBe(false);expect(saved).toEqual(before);
  });
  it("restores a saved outfit after a restart and prevents consuming its unequipped copies", () => {
    const p=veteran(), savedWeapon=p.equipment.weapon!;
    expect(run(p,{type:"loadout",action:"save"}).ok).toBe(true);
    const base=p.inventory.instances.find(i=>i.id===savedWeapon)!.baseId;
    p.equipment.weapon=add(p,"wayfarer_wraps",1)[0]!;
    add(p,base,3);p.gold=50000;
    expect(quote(p,"legendary","step").steps).toHaveLength(0);
    const restored=reload(p);
    expect(run(restored,{type:"loadout",action:"equip"}).ok).toBe(true);
    expect(restored.equipment.weapon).toBe(savedWeapon);
  });
  it("cascades all slots with protected materials excluded", () => {
    const p=veteran();p.gold=10000;
    const ids=add(p,"wayfarer_wraps",27);setItemLock(p,ids[0]!,true);p.pending={equipment:{weapon:ids[1]!}};
    const head=content.snapshot.items.find(i=>i.classId==="monk" && i.slot==="head" && i.rarity==="common")!;
    add(p,head.id,12);
    const q=quote(p,"rare");
    expect(q.steps.filter(s=>s.outputRarity==="rare")).toHaveLength(1);
    expect(q.steps.filter(s=>s.slot==="head")).toHaveLength(2);expect(q.gold).toBe(1000);
    expect(q.steps.flatMap(s=>s.consumedIds)).not.toContain(ids[0]);expect(q.steps.flatMap(s=>s.consumedIds)).not.toContain(ids[1]);
  });
  it("reserves 50,000 Gold and promotes a signature without erasing its effect", () => {
    const p=veteran();p.gold=50000;
    const item=content.item("hunt_brambleback_rend_monk_legendary");
    add(p,item.id,1);add(p,"wayfarer_wraps",25);
    const material=p.inventory.instances.find(i=>i.id===p.equipment.weapon)!;add(p,material.baseId,3);
    const q=quote(p,"mythic");expect(q.steps).toHaveLength(1);expect(q.gold).toBe(50000);
    const output=content.item(q.steps[0]!.outputBaseId);expect(output.rarity).toBe("mythic");expect(output.effect).toEqual(item.effect);expect(output.stats.attack).toBeGreaterThan(item.stats.attack!);
    expect(forgeBatch(p,content,FORGE_V1,q.selection,q.key).ok).toBe(true);expect(reload(p).gold).toBe(0);
  });
  it("makes every fusion a net sink even when all earned Scrap is exchanged", () => {
    const gold = [5,15,50,100,200,500];
    FORGE_V1.rarities.slice(0,-1).forEach((tier,index) => {
      const recipe = FORGE_V1.recipes[tier]!;
      const materialsValue = recipe.count * (gold[index]! + index + 1);
      const outputValue = gold[index+1]! + index + 2;
      expect(outputValue).toBeLessThan(materialsValue + recipe.gold);
    });
  });
  it("tracks the example exactly and pauses each variant independently", () => {
    const p=veteran(), source="hunt_brambleback";
    const [a,b]=targetsFor(content,source,"monk");
    const rule={...a!.signature!,baseBp:200,softAfter:20,riseBp:100,hardAt:40};
    expect(targetOdds(rule,19)).toEqual({chanceBp:200,remaining:21});
    expect(targetOdds(rule,20)).toEqual({chanceBp:300,remaining:20});
    expect(targetOdds(rule,39)).toEqual({chanceBp:10000,remaining:1});
    p.discoveries={[a!.id]:{misses:12,copies:0}};
    expect(run(p,{type:"selectTarget",source,itemId:b!.id}).ok).toBe(true);
    const saved=reload(p);expect(selectedTarget(saved,content,source,"monk")!.id).toBe(b!.id);expect(saved.discoveries).toEqual(p.discoveries);
  });
  it("settles the final Hunt pity clear identically online and offline in a crowded inventory", () => {
    const p=veteran(),source="hunt_brambleback",item=selectedTarget(p,content,source,"monk")!;
    add(p,"wayfarer_wraps",1000);p.discoveries={[item.id]:{misses:item.signature!.hardAt-1,copies:0}};
    expect(run(p,{type:"startBoss",bossId:source,tier:1,autoPush:false}).ok).toBe(true);
    const online=reload(p),offline=reload(p),f=prepareBossFight(content,activeBossAttempt(p)!,false)!;
    expect(f.summary.outcome).toBe("victory");
    run(online,{type:"advance",ms:f.summary.durationMs});const summary=simulateOffline(offline,content,f.summary.durationMs,0);
    expect(summary.itemsFound).toBe(2);expect(reload(online).inventory).toEqual(reload(offline).inventory);
    expect(online.discoveries?.[item.id]).toEqual({misses:0,copies:1});
    const farm=applyCommand(offline,content,{type:"startBoss",bossId:source,tier:1,autoPush:false,targetFarm:item.id},{contentTimeMs:0});
    expect(farm.ok).toBe(true);const resumed=reload(offline);const oldCount=resumed.inventory.instances.filter(i=>i.baseId===item.id).length;
    simulateOffline(resumed,content,600000,0);expect(resumed.inventory.instances.filter(i=>i.baseId===item.id)).toHaveLength(oldCount+1);
    expect(resumed.discoveries?.[item.id]?.copies).toBe(2);
    const ids=resumed.inventory.instances.filter(i=>i.baseId===item.id).map(i=>i.id);
    const q=previewBulkSalvage(resumed,content,ids);
    if(!q.ok) throw new Error(q.error);
    expect(salvageItems(resumed,content,{expectedGold:q.bulkSalvage.gold,copies:q.bulkSalvage.copies,rulesVersion:q.bulkSalvage.rulesVersion}).ok).toBe(true);
    expect(reload(resumed).discoveries?.[item.id]?.copies).toBe(2);
  });
  it("saves all three overnight milestones once and deduplicates pity with the first boss cache", () => {
    const p=veteran();p.adventure.zones.wisp_fen!.unlocked=true;startRun(p,content,"wisp_fen","push",0);
    simulateOffline(p,content,8*3600000,0);
    expect(p.adventure.zones.wisp_fen!.milestone).toBe(15);
    expect(p.inventory.instances.filter(i=>i.provenance?.source==="milestone" && i.provenance.zoneId==="wisp_fen")).toHaveLength(3);
    const saved=reload(p), inventory=cloneProfile(saved).inventory;simulateOffline(saved,content,0,0);expect(saved.inventory).toEqual(inventory);
    const boss=veteran();boss.adventure.zones.wisp_fen!.unlocked=true;
    const state=startRun(boss,content,"wisp_fen","push",0);state.stageIndex=19;boss.adventure.zones.wisp_fen!.milestone=15;
    const target=selectedTarget(boss,content,"wisp_fen","monk")!;
    boss.discoveries={[target.id]:{misses:target.signature!.hardAt-1,copies:0}};
    const f=prepareFight(boss,content,state,{recordEvents:false,contentTimeMs:0});expect(f.summary.outcome).toBe("victory");
    simulateOffline(boss,content,f.summary.durationMs,0);
    expect(boss.inventory.instances.filter(i=>i.baseId===target.id)).toHaveLength(1);
    expect(reload(boss).discoveries?.[target.id]).toEqual({misses:0,copies:1});expect(boss.gold).toBeGreaterThan(content.zone("wisp_fen").firstClearGold);
  });
  it("retains two equal-stat weapons and their distinct live mechanics after loading", () => {
    const p=veteran(),[rend,sweep]=targetsFor(content,"hunt_brambleback","monk");
    expect(rend!.stats).toEqual(sweep!.stats);
    for(const i of [rend!,sweep!]){
      p.equipment.weapon=add(p,i.id,1)[0]!;const saved=reload(p),build=currentBuild(saved);
      expect(resolveHeroStats(content,build,equippedInstances(saved,build)).mechanics).toContainEqual(i.effect!.mechanics[0]);
    }
  });
});
