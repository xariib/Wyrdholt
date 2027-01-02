import { expect,it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, createProfile, parseSave, serializeSave, sha256Hex,
  type PathCommand } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays Path outcomes, rejects forged or premature claims and repeats the receipt after a lost response", async()=>{
  const content=new ContentIndex(CONTENT);
  const store=new SqliteAuthorityStore(":memory:");
  try {
    let now=Date.UTC(2027,0,1);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{ activeClassId:"warrior",alternateClassId:"mage",masterSeed:24,name:"Fir",nowWallMs:now });
    p.adventure.zones.greenfields!.bestStage=20;
    p.character.xp=content.levelTotals[19]!;
    p.character.level=20;
    const save=()=>serializeSave(p,now);
    const account="login-"+sha256Hex("pathfinder");
    const link=await cloud.link({username:"pathfinder",salt:"a".repeat(32),save:save()},"fixture");
    if (!link.ok) throw Error(link.error);
    const submit=(input:PathCommand)=>{
      const command={type:"paths",input} as const;
      const result=applyCommand(p,content,command,{contentTimeMs:now});
      if(!result.ok)throw Error(result.error);
      return {at:now,kind:"command",catalog:CONTENT.contentVersion,command};
    };
    const base={historyVersion:1,workshopVersion:1,pathsVersion:1};
    const first=submit({action:"start",revision:0,id:"forge",difficulty:0,curses:[],room:2});
    const start={...base,cursor:link.cursor,requestId:"start",steps:[first],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...start,pathsVersion:undefined})).ok).toBe(false);
    const started=await cloud.sync(account,start);
    if(!started.ok)throw Error(started.error);
    const active=await cloud.download(account);
    if(!active.ok)throw Error(active.error);
    expect(active.save).toEqual(save());
    const early=now;
    now+=25_000;
    const last=submit({action:"finish",revision:1});
    expect(p.paths?.wyrdsteel).toBeGreaterThanOrEqual(1);
    const finish={...base,cursor:started.cursor,requestId:"settle",steps:[last],checksum:JSON.parse(save()).checksum};
    expect((await cloud.sync(account,{...finish,steps:[{...last,at:early}]})).ok).toBe(false);
    expect((await cloud.sync(account,{...finish,steps:[{...last,command:{...last.command,input:{...last.command.input,steel:99}}}]})).ok).toBe(false);
    expect((await cloud.sync(account,{...finish,checksum:"wrong"})).ok).toBe(false);
    const paid=await cloud.sync(account,finish);
    if(!paid.ok)throw Error(paid.error);
    expect(await cloud.sync(account,finish)).toEqual(paid);
    expect((await cloud.sync(account,{...finish,cursor:paid.cursor,requestId:"again"})).ok).toBe(false);
    const restored=await cloud.download(account);
    if(!restored.ok)throw Error(restored.error);
    const parsed=parseSave(restored.save);
    if(!parsed.ok)throw Error(parsed.reason);
    expect(parsed.profile.paths).toEqual(p.paths);
    expect(parsed.profile.inventory).toEqual(p.inventory);
  } finally {store.close();}
});
