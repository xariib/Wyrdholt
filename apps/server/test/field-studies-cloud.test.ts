import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { advanceGame,applyCommand,ContentIndex,createProfile,
  parseSave,serializeSave,sha256Hex,startRun } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("keeps legacy combat before a field study, rejects downgrades and restores the exact field journal",async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try{
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{name:"Freya",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:now});
    p.character.xp=content.levelTotals[29]!;
    p.character.level=30;
    p.gold=50000;
    Object.assign(p.adventure.zones.greenfields!,{bestStage:20,cleared:true,completions:1});
    p.stats.fights=20;
    startRun(p,content,"greenfields","farm",0);
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("fieldguide");
    const link=await cloud.link({username:"fieldguide",salt:"a".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const tick=(worldRules:1|2)=>{
      now+=30000;
      advanceGame(p,content,30000,{contentTimeMs:now,offline:false,worldRules});
      p.clock.lastSettledWallMs=now;
      return {kind:"live",at:now,ms:30000,catalog:CONTENT.contentVersion,worldRules};
    };
    const prior=tick(1);
    expect(p.bestiary).toBeUndefined();
    const current=tick(2);
    expect(p.bestiary!.surveyed).toContain("greenfields");
    const req={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      studyVersion:1,labVersion:1,delveVersion:1,cursor:link.cursor,requestId:"start",steps:[prior,current],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...req,worldVersion:1})).ok).toBe(false);
    const opened=await cloud.sync(account,{...req,worldVersion:2});
    if(!opened.ok)throw Error(opened.error);
    const actions=([{type:"research",input:{action:"unlock",slot:0,revision:0}},
      {type:"research",input:{action:"start",slot:0,revision:1,id:"rootAnatomy"}}] as const).map(command=>{
      const result=applyCommand(p,content,command,{contentTimeMs:now});
      if(!result.ok)throw Error(result.error);
      return {command,kind:"command",at:now,catalog:CONTENT.contentVersion};
    });
    const study={...req,worldVersion:2,requestId:"study",cursor:opened.cursor,steps:actions,checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...study,worldVersion:1})).ok).toBe(false);
    const receipt=await cloud.sync(account,study);
    if(!receipt.ok)throw Error(receipt.error);
    expect(await cloud.sync(account,study)).toEqual(receipt);
    expect((await cloud.sync(account,{...study,cursor:receipt.cursor,requestId:"old",steps:[{...prior,ms:0,at:now}]})).ok).toBe(false);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const parsed=parseSave(restored.save);
    if(!parsed.ok)throw Error(parsed.reason);
    expect(parsed.profile.bestiary).toEqual(p.bestiary);
    expect(restored.save).toBe(save());
    p.bestiary!.entries.unknown_actor={defeats:1};
    expect((await cloud.link({username:"unknown",salt:"a".repeat(32),save:save()},"invalid")).ok).toBe(false);
  }finally{store.close();}
});
