import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand,ContentIndex,createProfile,startGearHistory,
  parseSave,serializeSave,sha256Hex,type AncientOrder } from "@emberbound/game-core";
import { withMythicTempoGear } from "../../../packages/game-core/test/helpers";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays permanent Wyrdsteel purchases without rerolling or double-spending when a response is lost",async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try{
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{name:"Freya",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:now});
    p.adventure.zones.greenfields!.bestStage=20;
    withMythicTempoGear(p);
    startGearHistory(p,content);
    p.schema=13;
    p.paths={lastAt:now,revision:400,misses:0,waystones:0,wyrdsteel:200,shrine:{},
      progress:{forge:{wins:200,dailies:0,tiers:3,best:0,paidDay:-1,deeds:[]}}};
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("steel");
    const link=await cloud.link({username:"steel",salt:"a".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const trade=(input:AncientOrder)=>{
      const command={type:"ancient",input} as const;
      const result=applyCommand(p,content,command,{contentTimeMs:now});
      if(!result.ok)throw Error(result.error);
      return {at:now,kind:"command",catalog:CONTENT.contentVersion,command};
    };
    const first=trade({classId:"warrior",revision:400,action:"random",set:"molten"});
    const req={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      studyVersion:1,labVersion:1,delveVersion:1,worldVersion:2,cursor:link.cursor,requestId:"start",steps:[first],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,req)).ok).toBe(false);
    const buy={...req,ancientVersion:1};
    const fake={...first.command,input:{...first.command.input,baseId:"ancient_molten_chest_warrior"}};
    expect((await cloud.sync(account,{...buy,steps:[{...first,command:fake}]})).ok).toBe(false);
    const opened=await cloud.sync(account,buy);
    if(!opened.ok)throw Error(opened.error);
    expect(await cloud.sync(account,buy)).toEqual(opened);
    expect((await cloud.sync(account,{...buy,cursor:opened.cursor,requestId:"repeat"})).ok).toBe(false);
    const id=p.ancient!.last!.id;
    const finish=trade({action:"awaken",revision:401,id,classId:"warrior"});
    const pay={...buy,cursor:opened.cursor,requestId:"finish",steps:[finish],checksum:JSON.parse(save()).checksum};
    const receipt=await cloud.sync(account,pay);
    if(!receipt.ok)throw Error(receipt.error);
    expect(await cloud.sync(account,pay)).toEqual(receipt);
    expect(p.paths.wyrdsteel).toBe(90);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const parsed=parseSave(restored.save);
    if(!parsed.ok)throw Error(parsed.reason);
    expect(parsed.profile.inventory.instances.find(copy=>copy.id===id)).toMatchObject({awakened:true,ancientOrder:"random"});
    expect(restored.save).toBe(save());
    const transformation=trade({action:"regalia",revision:402,classId:"warrior"});
    const costume={...pay,challengeVersion:1,relicVersion:1,townVersion:1,forgottenVersion:1,
      cursor:receipt.cursor,requestId:"suncrest",steps:[transformation],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,costume)).ok).toBe(false);
    const purchase={...costume,ascensionVersion:1};
    const owned=await cloud.sync(account,purchase);
    if(!owned.ok)throw Error(owned.error);
    expect(await cloud.sync(account,purchase)).toEqual(owned);
    expect(p.paths.wyrdsteel).toBe(50);
    expect(await cloud.download(account)).toMatchObject({save:save()});
  }finally{store.close();}
});
