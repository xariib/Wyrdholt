import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, createInstance, createProfile, parseSave, isItemLocked, setItemLock, brambleRecipe,
  serializeSave, sha256Hex, startGearHistory, cloneProfile, type Command, type Profile } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 28);
function hero(cls="warrior") {
  const p = createProfile(content,{ activeClassId:cls, alternateClassId:cls==="mage"?"monk":"mage", masterSeed:24, name:"Willow", nowWallMs:now });
  p.adventure.zones.greenfields!.cleared = true;
  p.gold = 200;
  p.forgeScrap = 7;
  startGearHistory(p,content);
  for (let i=0;i<2;i++) createInstance(p,content.hunts.get("hunt_brambleback")!.rewards[cls]!,{isNew:false});
  return p;
}
const command = (cls:string):Command => ({type:"craftBramble",input:{version:1,materialId:2,keepId:1,output:"tempo_ember_seal_"+cls}});
const run=(p: Profile,cmd:Command)=>applyCommand(p,content,cmd,{contentTimeMs:now});

it.each(["monk","mage","ranger","warrior"])("rechecks the exact material, fee and kept copy for %s",cls=>{
  const p=hero(cls);
  const original=cloneProfile(p);
  expect(brambleRecipe(p,content)?.options.map(i=>i.id)).toEqual([1,2]);
  expect(p).toEqual(original);
  const reject = (change:(q:Profile)=>void) => {
    const q=cloneProfile(p);
    change(q);
    const before=cloneProfile(q);
    expect(run(q,command(cls)).ok).toBe(false);
    expect(q).toEqual(before);
  };
  reject(q=>{q.gold=79;});
  reject(q=>{q.forgeScrap=2;});
  reject(q=>{q.adventure.zones.greenfields!.cleared=false;});
  reject(q=>{q.inventory.instances.shift();});
  reject(q=>{q.equipment.ring=2;});
  reject(q=>{q.pending={equipment:{ring:2}};});
  reject(q=>{q.savedLoadouts={[cls]:{ring:2}};});
  reject(q=>{setItemLock(q,2,true);});
  reject(q=>{q.inventory.instances[1]!.modifiers=["unknown"];});
  reject(q=>{q.inventory.nextInstanceId=Number.MAX_SAFE_INTEGER;});
  expect(run(p,command(cls))).toMatchObject({ok:true,crafted:3});
  const after=cloneProfile(p);
  expect(run(p,command(cls)).ok).toBe(false);
  expect(p).toEqual(after);
  expect(isItemLocked(p,3)).toBe(true);
  expect([p.gold,p.forgeScrap]).toEqual([120,4]);
  expect(p.gearHistory).toContain("tempo_ember_seal_"+cls);
});

it("restores an edited exact build and a consumed design on a second device without extra stats", async()=>{
  const store=new SqliteAuthorityStore(":memory:");
  try {
    let clock=now;
    const cloud=new CloudSaves(content,store,()=>clock);
    const p=hero();
    const chest = CONTENT.items.find(i=>i.classId==="warrior" && i.rarity==="legendary" && i.slot==="chest" && !i.dungeonId)!;
    const a=createInstance(p,chest.id,{isNew:false});
    const b=createInstance(p,chest.id,{isNew:false});
    p.equipment.chest=a.id;
    p.equipment.ring=1;
    const account="login-"+sha256Hex("dawn");
    const save=()=>serializeSave(p,clock);
    const link=await cloud.link({username:"dawn",salt:"1".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const steps:unknown[]=[];
    const submit=(command:Command)=>{
      const result=run(p,command);
      if(!result.ok)throw Error(result.error);
      steps.push({kind:"command",at:now,catalog:CONTENT.contentVersion,command});
    };
    submit({type:"loadout",action:"save",slot:1});
    submit({type:"equip",instanceId:b.id,slot:"chest"});
    submit({type:"temper",input:{id:a.id,baseId:a.baseId,from:null,to:"legend_oak"}});
    submit({type:"temper",input:{id:b.id,baseId:b.baseId,from:null,to:"ember"}});
    submit({type:"loadout",action:"equip",slot:1});
    expect(p.equipment.chest).toBe(a.id);
    submit(command("warrior"));
    const output=p.inventory.instances.at(-1)!;
    const {heroStatsFor,previewSalvage}=await import("@emberbound/game-core");
    submit({type:"setItemLock",instanceId:output.id,locked:false});
    const quote=previewSalvage(p,content,output.id);
    if(!quote.ok)throw Error(quote.error);
    submit({type:"salvage",input:{instanceId:output.id,expectedGold:quote.salvage.gold,rulesVersion:quote.salvage.rulesVersion}});
    const stats=heroStatsFor(p,content);
    submit({type:"appearance",input:{classId:"warrior",slot:"ring",from:null,to:output.baseId}});
    expect(heroStatsFor(p,content)).toEqual(stats);
    submit({type:"setActiveClass",classId:"mage"});
    submit({type:"setActiveClass",classId:"warrior"});
    submit({type:"loadout",action:"equip",slot:1});
    submit({type:"startFarm",zoneId:"greenfields"});
    const {settleOffline}=await import("@emberbound/game-core");
    clock += 45000;
    settleOffline(p,content,clock,clock);
    steps.push({kind:"offline",at:clock,catalog:CONTENT.contentVersion});
    const settled=heroStatsFor(p,content);
    const batch={cursor:link.cursor,requestId:"outfit",historyVersion:1,workshopVersion:1,steps,checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...batch,workshopVersion:undefined})).ok).toBe(false);
    const paid=await cloud.sync(account,batch);
    if(!paid.ok)throw Error(paid.error);
    expect(await cloud.sync(account,batch)).toEqual(paid);
    const second=await cloud.download(account);
    if(!second.ok)throw Error(second.error);
    const received=parseSave(second.save);
    if(!received.ok)throw Error(received.reason);
    expect(received.profile.outfits?.warrior?.ring).toBe(output.baseId);
    expect(received.profile.inventory.instances.some(i=>i.id===output.id)).toBe(false);
    expect(received.profile.equipment.chest).toBe(a.id);
    expect(received.profile.inventory.instances.find(i=>i.id===a.id)?.tempering).toBe("legend_oak");
    expect(heroStatsFor(received.profile,content)).toEqual(settled);
    expect(second.save).toEqual(save());
  } finally {store.close();}
});

it("replays craft after an interrupted request, refuses a stale second device and restores the exact locked copy", async()=>{
  const store=new SqliteAuthorityStore(":memory:");
  try {
    const cloud=new CloudSaves(content,store,()=>now);
    const p=hero();
    const account="login-"+sha256Hex("willow");
    const save=()=>serializeSave(p,now);
    const link=await cloud.link({username:"willow",salt:"1".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const cmd=command("warrior");
    expect(run(p,cmd).ok).toBe(true);
    const input={requestId:"craft",historyVersion:1,workshopVersion:1,cursor:link.cursor,checksum:JSON.parse(save()).checksum,
      steps:[{at:now,kind:"command",catalog:CONTENT.contentVersion,command:cmd}]};
    expect((await cloud.sync(account,{...input,checksum:"wrong"})).ok).toBe(false);
    const paid=await cloud.sync(account,input);
    expect(paid.ok).toBe(true);
    expect(await cloud.sync(account,input)).toEqual(paid);
    expect((await cloud.sync(account,{...input,requestId:"other"})).ok).toBe(false);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    expect(restored.save).toEqual(save());
    expect(parseSave(restored.save).ok).toBe(true);
  } finally {store.close();}
});
