import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { advanceGame,applyCommand,ContentIndex,createProfile,creditLegend,legendArrival,legendView,
  parseSave,serializeSave,sha256Hex,startRun } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays combat time, restores waiting encounters and pays once across a lost response",async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try{
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{name:"Freya",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:now});
    p.clock.simulatedMs=legendArrival(p.masterSeed,0)-10;
    p.createdAtWallMs=now-p.clock.simulatedMs;
    creditLegend(p,content,p.clock.simulatedMs);
    startRun(p,content,"greenfields","push",0);
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("legends");
    const link=await cloud.link({username:"legends",salt:"a".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    now+=30000;
    advanceGame(p,content,30000,{contentTimeMs:now,offline:false,worldRules:1});
    p.clock.lastSettledWallMs=now;
    const step={kind:"live",at:now,ms:30000,catalog:CONTENT.contentVersion,worldRules:1};
    const req={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      studyVersion:1,labVersion:1,delveVersion:1,cursor:link.cursor,requestId:"start",steps:[step],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,req)).ok).toBe(false);
    expect((await cloud.sync(account,{...req,worldVersion:1,steps:[{...step,worldRules:undefined}]})).ok).toBe(false);
    const opened=await cloud.sync(account,{...req,worldVersion:1});
    if(!opened.ok)throw Error(opened.error);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const loaded=parseSave(restored.save);
    if(!loaded.ok)throw Error(loaded.reason);
    expect(legendView(loaded.profile).pending).toBe(1);
    const command={type:"legend",input:{choice:1,index:0}} as const;
    expect(applyCommand(p,content,command,{contentTimeMs:now}).ok).toBe(true);
    const action={kind:"command",command,at:now,catalog:CONTENT.contentVersion};
    const pay={...req,worldVersion:1,requestId:"finish",cursor:opened.cursor,steps:[action],checksum:JSON.parse(save()).checksum};
    const forged={...command,input:{...command.input,gold:100}};
    expect((await cloud.sync(account,{...pay,steps:[{...action,command:forged}]})).ok).toBe(false);
    const receipt=await cloud.sync(account,pay);
    if(!receipt.ok)throw Error(receipt.error);
    expect(await cloud.sync(account,pay)).toEqual(receipt);
    expect((await cloud.sync(account,{...pay,requestId:"again",cursor:receipt.cursor})).ok).toBe(false);
    expect(await cloud.download(account)).toMatchObject({save:save()});
  }finally{store.close();}
});
