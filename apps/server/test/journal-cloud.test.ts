import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex,createProfile,parseSave,challengeJournal,replayPathBattle,serializeSave,sha256Hex,
  type PathCommand } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays Journal payments and the hidden Forge without granting a second claim on reconnect",async()=>{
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
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("journal");
    const link=await cloud.link({username:"journal",salt:"a".repeat(32),save:save()},"fixture");
    if(!link.ok)throw Error(link.error);
    const gold=p.gold;
    const earned=challengeJournal(p,"forge").filter(g=>g.earned).length;
    expect(earned).toBe(4);
    const claim=step({action:"claimJournal",id:"forge",revision:p.paths!.revision});
    expect(p.gold-gold).toBe(earned*500);
    const req={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      studyVersion:1,delveVersion:1,worldVersion:2,ancientVersion:1,cursor:link.cursor,requestId:"start",
      steps:[claim],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,req)).ok).toBe(false);
    const body={...req,challengeVersion:1};
    const opened=await cloud.sync(account,body);
    if(!opened.ok)throw Error(opened.error);
    expect(await cloud.sync(account,body)).toEqual(opened);
    expect((await cloud.sync(account,{...body,cursor:opened.cursor,requestId:"repeat"})).ok).toBe(false);
    const next=step({action:"start",id:"forge",difficulty:0,hidden:true,curses:[],room:0,revision:p.paths!.revision});
    const {record,input}=p.paths!.active!.fight!;
    now+=replayPathBattle(content,record,input,false).summary.durationMs;
    const win=step({action:"finish",revision:p.paths!.revision});
    expect(p.paths!.active!.hidden).toBe(true);
    expect(p.paths!.active!.fight!.input.role).toBe("ashbinder");
    const pay={...body,cursor:opened.cursor,requestId:"hidden",steps:[next,win],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...pay,steps:[next,{...win,at:now-1}]})).ok).toBe(false);
    const receipt=await cloud.sync(account,pay);
    if(!receipt.ok)throw Error(receipt.error);
    expect(await cloud.sync(account,pay)).toEqual(receipt);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const loaded=parseSave(restored.save);
    if(!loaded.ok)throw Error(loaded.reason);
    expect(loaded.profile.paths!.active).toEqual(p.paths!.active);
    expect(challengeJournal(loaded.profile,"forge").filter(g=>g.claimed)).toHaveLength(earned);
    expect(restored.save).toBe(save());
  }finally{store.close();}
});
