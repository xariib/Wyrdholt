import {it,expect} from "vitest";
import {CONTENT} from "@emberbound/game-content";
import {applyCommand,ContentIndex,createProfile,grantDelivery,serializeSave,sha256Hex,upgradeClassGearIfSafe,parseSave} from "@emberbound/game-core";
import {CloudSaves} from "../src/authority/cloud";
import {SqliteAuthorityStore} from "../src/authority/sqlite";

it("replays old journal entries before installation and accepts a queued Vault reward exactly once",async()=>{
  const store=new SqliteAuthorityStore(":memory:");
  try{
    const content=new ContentIndex(CONTENT);
    const old=content.forFightVersion(CONTENT.previousChallengeCatalog!.contentVersion);
    const now=Date.UTC(2026,11,18);
    const cloud=new CloudSaves(content,store,()=>now);
    const p=createProfile(old,{name:"Birch",activeClassId:"mage",alternateClassId:"monk",masterSeed:22,nowWallMs:now});
    p.character.level=40;
    p.character.xp=old.levelTotals[39]!;
    const save=()=>serializeSave(p,now);
    const username="test_birch";
    const account="login-"+sha256Hex(username);
    const link=await cloud.link({username,salt:"1".repeat(32),save:save()},"test");
    if(!link.ok)throw Error(link.error);
    const command={type:"setTalents" as const,classId:"mage",talentIds:old.talentTrees.get("mage")!.branches[0]!.nodes.slice(0,5).map(n=>n.id)};
    expect(applyCommand(p,old,command,{contentTimeMs:now}).ok).toBe(true);
    upgradeClassGearIfSafe(p,content);
    const steps=[{at:now,kind:"command",command},{at:now,kind:"prepare",catalog26:true}];
    const checksum=()=>JSON.parse(save()).checksum;
    const round=await cloud.sync(account,{requestId:"setup",steps,cursor:link.cursor,checksum:checksum()});
    if(!round.ok)throw Error(round.error);
    const state=(await store.read(account))!;
    const delivery={id:"test_reward",itemId:"vault_mage_ring"};
    state.cloud!.deliveries=[delivery];
    expect(await store.commit(state.revision,{...state,revision:state.revision+1})).toBe(true);
    expect(grantDelivery(p,content,delivery)).toBe(true);
    const review={type:"markReviewed" as const,instanceIds:[p.inventory.instances.at(-1)!.id]};
    applyCommand(p,content,review,{contentTimeMs:now});
    const input={requestId:"deliver",cursor:round.cursor,checksum:checksum(),steps:[
      {kind:"delivery",catalog26:true,id:delivery.id,at:now},{kind:"command",catalog26:true,command:review,at:now}]};
    const results=await Promise.all([cloud.sync(account,input),cloud.sync(account,input)]);
    expect(results[0]).toMatchObject({ok:true,deliveries:[]});
    expect(results[0]).toEqual(results[1]);
    expect((await cloud.sync(account,{...input,requestId:"retry",cursor:"deliver"})).ok).toBe(false);
    const downloaded=await cloud.download(account);
    if(!downloaded.ok)throw Error(downloaded.error);
    const restored=parseSave(downloaded.save);
    if(!restored.ok)throw Error(restored.reason);
    expect(restored.profile.inventory.instances.filter(i=>i.baseId===delivery.itemId)).toMatchObject([{isNew:false}]);
    expect(restored.profile.character.talents).toEqual(p.character.talents);
  }finally{store.close();}
});
