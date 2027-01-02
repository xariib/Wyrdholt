import { expect,it } from "vitest";
import { createProfile,serializeSave,sha256Hex,startRun } from "@emberbound/game-core";
import { content } from "../../../packages/game-core/test/helpers";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("restores Resolve but rejects training that exceeds completed Farm runs on first link",async()=>{
  const store=new SqliteAuthorityStore(":memory:");
  try{
    const now=Date.UTC(2027,0,2);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(content,{name:"Freya",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:now});
    Object.assign(p.adventure.zones.greenfields!,{bestStage:20,cleared:true,completions:31});
    const target=p.adventure.zones.darkwood!;
    target.unlocked=true;
    target.bestStage=5;
    target.resolve={version:1,stage:5,defeats:3,practice:31};
    Object.assign(p.stats,{fights:635,defeats:3,victories:632,runsCompleted:31});
    startRun(p,content,"greenfields","farm",0);
    const link=(username:string)=>cloud.link({username,salt:"a".repeat(32),save:serializeSave(p,now)},username);
    expect((await link("overtrained")).ok).toBe(false);
    target.resolve.practice=30;
    const valid=await link("trained");
    if(!valid.ok)throw Error(valid.error);
    const restored=await cloud.download("login-"+sha256Hex("trained"));
    if(!restored.ok)throw Error(restored.error);
    expect(restored.save).toEqual(serializeSave(p,now));
  } finally {store.close();}
});
