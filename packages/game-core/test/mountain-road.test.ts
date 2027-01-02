import { expect, it } from "vitest";
import { advanceAdventure, applyCommand, cloneProfile, createProfile, dailyHuntsAt, milestoneGear,
  simulateOffline, stageReward, upgradeClassGearIfSafe } from "../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "./helpers";

const old = content.forFightVersion("emberbound-content/0.35.0-ashen-road");
it("keeps historical access, rewards and the former Hunt calendar",()=>{
  const p = createProfile(old,{name:"Snow",masterSeed:400,activeClassId:"mage",alternateClassId:"monk",nowWallMs:0});
  p.adventure.zones.darkwood!.cleared = true;
  p.adventure.zones.ashen_mountains!.unlocked = true;
  expect(old.zones.has("moonveil_marsh")).toBe(false);
  expect(dailyHuntsAt(old,0)).toHaveLength(4);
  upgradeClassGearIfSafe(p,content);
  expect(p.adventure.zones.ashen_mountains!.unlocked).toBe(true);
  expect(p.adventure.zones.moonveil_marsh).toMatchObject({unlocked:true,cleared:false,completions:0});
  for (const z of old.snapshot.zones.filter(z=>!z.hidden)) {
    const current=content.zone(z.id);
    expect(current.rewardOrder ?? current.order).toBe(z.order);
    expect(milestoneGear(content,current.order,5,"mage")?.id).toBe(milestoneGear(old,z.order,5,"mage")?.id);
  }
});
it.each(["moonveil_marsh","ironroot_pass"])("settles %s equally online and offline and keeps the next entry manual",id=>{
  const p=withLegendaryLadderGear(newProfile(922,"warrior","mage"));
  setLevel(p,24);
  const zone=content.zone(id);
  const next=zone.unlocks[0]!;
  p.adventure.zones[id]!.unlocked=true;
  expect(applyCommand(p,content,{type:"startPush",zoneId:id},{contentTimeMs:0}).ok).toBe(true);
  const copy=cloneProfile(p);
  simulateOffline(copy,content,600000,0);
  for(let i=0;i<60;i++) advanceAdventure(p,content,10000,{contentTimeMs:i*10000,offline:false});
  expect(p.adventure.zones[id]).toMatchObject({cleared:true,milestone:15});
  expect(p.adventure.zones[next]).toMatchObject({unlocked:true,cleared:false,bestStage:0});
  expect(p.adventure.run?.zoneId).toBe(id);
  const gear=p.inventory.instances.map(i=>content.item(i.baseId)).filter(i=>i.roadZoneId===id);
  expect(gear.map(i=>i.slot)).toEqual(expect.arrayContaining(["weapon","chest","ring","boots"]));
  expect(gear.every(i=>i.classId==="warrior")).toBe(true);
  expect(p.character).toEqual(copy.character);
  expect(p.inventory.instances.map(i=>i.baseId)).toEqual(copy.inventory.instances.map(i=>i.baseId));
  expect(p.gold).toBe(copy.gold);
});

it("keeps the previous Marsh payout through lock-in and retires training at 25",()=>{
  const old=content.forFightVersion("emberbound-content/0.36.0-moonveil");
  const z=old.zone("moonveil_marsh");
  const marsh=content.zone(z.id);
  const p=createProfile(old,{name:"Elk",masterSeed:1,activeClassId:"monk",alternateClassId:"ranger",nowWallMs:0});
  p.adventure.zones[z.id]!.cleared=true;
  p.adventure.zones.ashen_mountains!.unlocked=true;
  upgradeClassGearIfSafe(p,content);
  expect(p.adventure.zones.ironroot_pass).toMatchObject({unlocked:true,cleared:false});
  expect(p.adventure.zones.ashen_mountains!.unlocked).toBe(true);
  expect(old.zones.has("ironroot_pass")).toBe(false);
  for(const s of z.stages) {
    expect(stageReward(old,z,s,24)).toEqual(stageReward(content,marsh,s,24));
    expect(stageReward(old,z,s,25).xp).toBeGreaterThan(stageReward(content,marsh,s,25).xp);
  }
  const ash=content.zone("ashen_mountains");
  for(const s of ash.stages) {
    expect(stageReward(content,ash,s,25)).toEqual(stageReward(old,old.zone(ash.id),s,25));
    expect(stageReward(content,ash,s,24).xp).toBeGreaterThan(stageReward(content,ash,s,25).xp);
  }
});
