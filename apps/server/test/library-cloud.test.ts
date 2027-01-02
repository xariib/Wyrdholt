import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, createProfile, parseSave, serializeSave, settleOffline, sha256Hex,
  type ResearchCommand } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays the research queue, protects reserves and restores precise progress beyond the Farm cap", async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try {
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{ activeClassId:"mage",alternateClassId:"ranger",masterSeed:71,name:"Ash",nowWallMs:now });
    p.adventure.zones.greenfields!.bestStage=6;
    p.gold=65000;
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("library");
    const link=await cloud.link({username:"library",salt:"a".repeat(32),save:save()},"fixture");
    if (!link.ok) throw Error(link.error);
    const steps:unknown[]=[];
    const submit=(input:ResearchCommand)=>{
      const command={type:"research",input} as const;
      const result=applyCommand(p,content,command,{contentTimeMs:now});
      if(!result.ok)throw Error(result.error);
      steps.push({at:now,kind:"command",catalog:CONTENT.contentVersion,command});
    };
    submit({action:"unlock",revision:0,slot:0});
    submit({action:"reserve",revision:1,slot:0,gold:10000});
    submit({action:"start",revision:2,slot:0,id:"speed"});
    submit({action:"auto",revision:3,slot:0,enabled:true});
    const base={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1};
    const start={...base,cursor:link.cursor,requestId:"shelves",steps,checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...start,libraryVersion:undefined})).ok).toBe(false);
    const paid=await cloud.sync(account,start);
    if(!paid.ok)throw Error(paid.error);
    expect(await cloud.sync(account,start)).toEqual(paid);
    now+=7*86400000;
    const offline=settleOffline(p,content,now);
    expect(offline.research!.completed).toBeGreaterThan(1);
    expect(offline.research!.paidGold+40).toBe(65000-p.gold);
    expect(p.gold).toBeGreaterThanOrEqual(10000);
    const batch={...base,requestId:"return",cursor:paid.cursor,checksum:JSON.parse(save()).checksum,
      steps:[{at:now,kind:"offline",catalog:CONTENT.contentVersion}]};
    expect((await cloud.sync(account,{...batch,steps:[{...batch.steps[0],at:now+120_000}]})).ok).toBe(false);
    const synced=await cloud.sync(account,batch);
    if(!synced.ok)throw Error(synced.error);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const parsed=parseSave(restored.save);
    if(!parsed.ok)throw Error(parsed.reason);
    expect(parsed.profile.gold).toBe(p.gold);
    expect(parsed.profile.library).toEqual(p.library);
  } finally {store.close();}
});
