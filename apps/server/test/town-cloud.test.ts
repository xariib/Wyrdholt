import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand,ContentIndex,createProfile,startGearHistory,
  parseSave,serializeSave,sha256Hex,townView,type TownOrder } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("rejects stale market prices and repeated adoptions after restoring a Village purchase",async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try{
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{name:"Freya",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:now});
    p.adventure.zones.greenfields!.bestStage=20;
    startGearHistory(p,content);
    p.schema=13;
    p.createdAtWallMs-=40*86400000;
    p.gold=65000;
    p.paths={lastAt:now,revision:400,misses:0,waystones:200,wyrdsteel:0,shrine:{},
      progress:{path:{wins:200,dailies:35,tiers:3,best:0,paidDay:Math.floor(now/86400000),deeds:[]}}};
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("village");
    const link=await cloud.link({username:"village",salt:"a".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const trade=(input:TownOrder)=>{
      const command={type:"town",input} as const;
      const result=applyCommand(p,content,command,{contentTimeMs:now});
      if(!result.ok)throw Error(result.error);
      return {at:now,kind:"command",catalog:CONTENT.contentVersion,command};
    };
    const klass={classId:"warrior"};
    const steps=[
      trade({...klass,revision:400,action:"build",id:"marketplace"}),
      trade({...klass,revision:401,action:"buyPet",id:"tinyTreant"}),
      trade({...klass,revision:402,action:"equipPet",id:"tinyTreant"}),
    ];
    const req={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      studyVersion:1,labVersion:1,delveVersion:1,worldVersion:2,ancientVersion:1,challengeVersion:1,relicVersion:1,
      cursor:link.cursor,requestId:"start",steps,checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,req)).ok).toBe(false);
    const buy={...req,townVersion:1};
    const opened=await cloud.sync(account,buy);
    if(!opened.ok)throw Error(opened.error);
    expect(await cloud.sync(account,buy)).toEqual(opened);
    const {day,offers}=townView(p,content,now);
    const {price,index,itemId}=offers[0]!;
    const offer=trade({...klass,revision:403,action:"trade",day,index,price,itemId});
    const pay={...buy,cursor:opened.cursor,requestId:"stock",steps:[offer],checksum:JSON.parse(save()).checksum};
    const forged={...offer.command,input:{...offer.command.input,price:1}};
    expect((await cloud.sync(account,{...pay,steps:[{...offer,command:forged}]})).ok).toBe(false);
    const receipt=await cloud.sync(account,pay);
    if(!receipt.ok)throw Error(receipt.error);
    expect(await cloud.sync(account,pay)).toEqual(receipt);
    expect((await cloud.sync(account,{...pay,cursor:receipt.cursor,requestId:"again"})).ok).toBe(false);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const parsed=parseSave(restored.save);
    if(!parsed.ok)throw Error(parsed.reason);
    expect(parsed.profile).toMatchObject({gold:15000-price,paths:{waystones:125},
      town:{levels:{marketplace:1},active:"tinyTreant",companions:["tinyTreant"],market:{day,sold:1}}});
    expect(restored.save).toBe(save());
  }finally{store.close();}
});
