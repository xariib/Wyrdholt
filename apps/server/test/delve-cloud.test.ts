import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex,createProfile,parseSave,replayDelve,replayPathBattle,serializeSave,sha256Hex,
  type PathCommand } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it.each([false,true])("restores an active delve and credits a single checkpoint on retry (Watch %s)",async(watch)=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try{
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{name:"Freya",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:now});
    p.character.xp=content.levelTotals[29]!;
    p.character.level=30;
    Object.assign(p.adventure.zones.greenfields!,{bestStage:20,cleared:true,completions:2});
    const step=(input:PathCommand)=>{
      const command={type:"paths",input,specials:1} as const;
      const result=applyCommand(p,content,command,{contentTimeMs:now});
      if(!result.ok)throw Error(result.error);
      return {at:now,kind:"command",catalog:CONTENT.contentVersion,command};
    };
    for(const room of [0,1,2] as const){
      step({action:"start",id:"forge",difficulty:0,curses:[],room,revision:p.paths?.revision??0});
      const {record,input}=p.paths!.active!.fight!;
      now+=replayPathBattle(content,record,input,false).summary.durationMs;
      step({action:"finish",revision:p.paths!.revision});
    }
    if(watch){
      p.schema=Math.max(18,p.schema);
      p.paths!.revision+=20;
      p.paths!.buried={cleared:[10,0]};
      p.adventure.zones.darkwood={unlocked:true,cleared:true,completions:2,bestStage:20,checkpoint:null};
      p.longTerm={version:1,ladders:{hunt_gloamweaver:{version:1,highestClearedTier:0,attemptCount:1,
        active:null,huntDay:0,huntCompletedDay:0,lastResult:{tier:1,outcome:"victory",enemyHp100:0,
          enemyMaxHp100:93000,huntRewardId:1}}}};
    }
    const save=()=>serializeSave(p,now);
    const candidate=parseSave(save());
    if(!candidate.ok)throw Error(candidate.reason);
    const account="login-"+sha256Hex("buried");
    const link=await cloud.link({username:"buried",salt:"a".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const start=step({action:"delve",...(watch&&{id:"forgotten_watch" as const}),route:1,revision:p.paths!.revision});
    const req={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      studyVersion:1,...(watch&&{labVersion:1,delveVersion:1,worldVersion:2,ancientVersion:1,challengeVersion:1,relicVersion:1,townVersion:1}),cursor:link.cursor,requestId:"start",steps:[start],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,req)).ok).toBe(false);
    const versions=watch?{forgottenVersion:1}:{delveVersion:1};
    const opened=await cloud.sync(account,{...req,...versions});
    if(!opened.ok)throw Error(opened.error);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const loaded=parseSave(restored.save);
    if(!loaded.ok)throw Error(loaded.reason);
    const f=loaded.profile.paths!.buried!.fight!;
    expect(f).toEqual(p.paths!.buried!.fight);
    const fight=replayDelve(content,f.record,f.route);
    expect(fight.summary.outcome).toBe("victory");
    now+=fight.summary.durationMs;
    const finish=step({action:"resolveDelve",revision:p.paths!.revision});
    const pay={...req,...versions,requestId:"finish",cursor:opened.cursor,steps:[finish],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...pay,steps:[{...finish,at:now-1}]})).ok).toBe(false);
    const receipt=await cloud.sync(account,pay);
    if(!receipt.ok)throw Error(receipt.error);
    expect(await cloud.sync(account,pay)).toEqual(receipt);
    expect(watch?p.paths!.buried!.forgotten?.forgotten_watch:p.paths!.buried!.cleared).toEqual([0,1]);
    expect((await cloud.sync(account,{...pay,requestId:"again",cursor:receipt.cursor})).ok).toBe(false);
    expect(await cloud.download(account)).toMatchObject({save:save()});
  }finally{store.close();}
});
