import {it,expect} from "vitest";
import {CONTENT} from "@emberbound/game-content";
import {advanceGame,applyCommand,ContentIndex,createProfile,grantDelivery,prepareFight,serializeSave,sha256Hex,startRun,upgradeClassGearIfSafe,parseSave} from "@emberbound/game-core";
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
    upgradeClassGearIfSafe(p,content.forFightVersion(CONTENT.previousEnemyCatalog!.contentVersion));
    upgradeClassGearIfSafe(p,content);
    const steps=[{at:now,kind:"command",command},{at:now,kind:"prepare",catalog26:true},
      {at:now,kind:"prepare",catalog27:true}];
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
      {kind:"delivery",catalog27:true,id:delivery.id,at:now},{kind:"command",catalog27:true,command:review,at:now}]};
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

it("replays queued Elder Root frames on 0.26 and refuses to downgrade an upgraded cloud save", async () => {
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const content = new ContentIndex(CONTENT);
    const old = content.forFightVersion(CONTENT.previousEnemyCatalog!.contentVersion);
    let now = Date.UTC(2026, 11, 18);
    const cloud = new CloudSaves(content, store, () => now);
    const p = createProfile(old, { name: "Oak", activeClassId: "monk", alternateClassId: "mage", masterSeed: 71, nowWallMs: now });
    p.character.level = 9;
    p.character.xp = old.levelTotals[8]!;
    const run = startRun(p, old, "greenfields", "push", 0);
    run.stageIndex = 19;
    p.adventure.zones.greenfields!.bestStage = 20;
    const username = "test_oak";
    const account = "login-" + sha256Hex(username);
    const link = await cloud.link({ username, salt: "2".repeat(32), save: serializeSave(p, now) }, "test");
    if (!link.ok) throw Error(link.error);
    const ms = prepareFight(p, old, run, { contentTimeMs: now, recordEvents: false }).summary.durationMs;
    now += ms;
    advanceGame(p, old, ms, { contentTimeMs: now, offline: false });
    p.clock.lastSettledWallMs = now;
    expect(p.adventure.zones.greenfields!.cleared).toBe(true);
    const checksum = () => JSON.parse(serializeSave(p, now)).checksum;
    const pending = { requestId: "prior", steps: [{ at: now, kind: "live", ms, catalog26: true }],
      cursor: link.cursor, checksum: checksum() };
    const first = await cloud.sync(account, pending);
    if (!first.ok) throw Error(first.error);
    expect((await store.read(account))!.profile.contentVersion).toBe(old.snapshot.contentVersion);
    expect(await cloud.sync(account, pending)).toEqual(first);
    upgradeClassGearIfSafe(p, content);
    const updated = await cloud.sync(account, { requestId: "update", steps: [{ at: now, kind: "prepare", catalog27: true }],
      cursor: first.cursor, checksum: checksum() });
    if (!updated.ok) throw Error(updated.error);
    expect(await cloud.sync(account, { requestId: "old", steps: [{ at: now, kind: "prepare", catalog26: true }],
      cursor: updated.cursor, checksum: checksum() })).toMatchObject({ ok: false, error: "Update the game first." });
    expect((await store.read(account))!.profile).toEqual(p);
  } finally { store.close(); }
});
