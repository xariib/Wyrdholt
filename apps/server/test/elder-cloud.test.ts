import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, beginSpecials, ContentIndex, createProfile, FIRST_FIELD_EVENT, fieldMissionBoard, parseSave,
  serializeSave, sha256Hex } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays Elder purchases once through the journal and restores a paid offer without rerolling",async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try {
    const now=FIRST_FIELD_EVENT+14*86400000;
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{ activeClassId:"warrior",alternateClassId:"mage",masterSeed:40,name:"Fir",nowWallMs:now });
    p.createdAtWallMs=FIRST_FIELD_EVENT;
    p.gold=20_000;
    p.adventure.zones.greenfields!.bestStage=6;
    beginSpecials(p,content,now);
    p.special!.eventSparks=p.elderSparks=24;
    p.special!.priorEvents=[{event:0,points:750}];
    p.fieldMissions={...fieldMissionBoard(p,now).state,totalDailyClaims:75};
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("dewfall");
    const link=await cloud.link({username:"dewfall",salt:"a".repeat(32),save:save()},"fixture");
    if (!link.ok)throw Error(link.error);
    const command={type:"elder",input:{action:"unlock",id:"worldtree",revision:0}} as const;
    expect(applyCommand(p,content,command,{contentTimeMs:now}).ok).toBe(true);
    const step={at:now,kind:"command",catalog:CONTENT.contentVersion,command};
    const request={historyVersion:1,workshopVersion:1,pathsVersion:1,libraryVersion:1,crucibleVersion:1,elderVersion:1,
      cursor:link.cursor,requestId:"purchase",steps:[step],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...request,elderVersion:undefined})).ok).toBe(false);
    expect((await cloud.sync(account,{...request,steps:[step,step]})).ok).toBe(false);
    expect((await cloud.sync(account,{...request,steps:[{...step,command:{...command,input:{...command.input,cost:0}}}]})).ok).toBe(false);
    const paid=await cloud.sync(account,request);
    if(!paid.ok)throw Error(paid.error);
    expect(await cloud.sync(account,request)).toEqual(paid);
    expect((await cloud.sync(account,{...request,cursor:paid.cursor,requestId:"again"})).ok).toBe(false);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const parsed=parseSave(restored.save);
    if(!parsed.ok)throw Error(parsed.reason);
    expect(parsed.profile.elderSparks).toBe(14);
    expect(parsed.profile.elder).toEqual(p.elder);
    const open={type:"research",input:{action:"unlock",slot:0,revision:0}} as const;
    const project={type:"research",input:{action:"start",slot:0,revision:1,id:"ancientKnowledge"}} as const;
    const steps=[open,project].map(c=>{
      expect(applyCommand(p,content,c,{contentTimeMs:now}).ok).toBe(true);
      return {...step,command:c};
    });
    const study={...request,steps,cursor:paid.cursor,requestId:"start-study",checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,study)).ok).toBe(false);
    const funded={...study,studyVersion:1};
    const started=await cloud.sync(account,funded);
    if(!started.ok)throw Error(started.error);
    expect(await cloud.sync(account,funded)).toEqual(started);
    const job=await cloud.download(account);
    if(!job.ok)throw Error(job.error);
    expect(job.save).toEqual(save());
    expect(p.gold).toBe(11_000);
    expect(p.elder!.owned.worldtree!.cooldown).toBe(0);
  } finally {store.close();}
});
