import {it,expect} from "vitest";
import {CONTENT} from "@emberbound/game-content";
import {advanceGame,applyCommand,ContentIndex,createProfile,grantDelivery,prepareFight,serializeSave,settleOffline,sha256Hex,startRun,upgradeClassGearIfSafe,parseSave} from "@emberbound/game-core";
import { catalogChain } from "../../../packages/game-core/test/fixtures/catalog-chain";
import {CloudSaves} from "../src/authority/cloud";
import {SqliteAuthorityStore} from "../src/authority/sqlite";

const { prior, elder, next } = catalogChain(new ContentIndex(CONTENT));

it("replays old journal entries before installation and accepts a queued Vault reward exactly once",async()=>{
  const store=new SqliteAuthorityStore(":memory:");
  try{
    const content=elder;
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
    upgradeClassGearIfSafe(p,prior);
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
    const content = elder;
    const old = prior;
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

it.each([
  { history: "0.26 direct", old: prior, marker: { catalog26: true }, throughElder: false },
  { history: "0.26 then 0.27", old: prior, marker: { catalog26: true }, throughElder: true },
  { history: "0.27 direct", old: elder, marker: { catalog27: true }, throughElder: false },
])("resolves $history before the generic marker and refuses a rollback after settlement", async ({ old, marker, throughElder }) => {
  const store = new SqliteAuthorityStore(":memory:");
  try {
    let now = Date.UTC(2026, 11, 18);
    const cloud = new CloudSaves(next, store, () => now);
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
    const duration = prepareFight(p, old, run, { contentTimeMs: now, recordEvents: false }).summary.durationMs;
    const checksum = () => JSON.parse(serializeSave(p, now)).checksum;
    const catalog = next.snapshot.contentVersion;
    now += 5000;
    advanceGame(p, old, 5000, { contentTimeMs: now, offline: false });
    p.clock.lastSettledWallMs = now;
    const prefix = [{ at: now, kind: "live", ms: 5000, ...marker }];
    const prepare = { at: now, kind: "prepare", catalog };
    if (throughElder) upgradeClassGearIfSafe(p, elder);
    upgradeClassGearIfSafe(p, next);
    expect(p.contentVersion).toBe(old.snapshot.contentVersion);

    // Failing batches must leave the cursor available to retry the original input.
    for (const invalid of [{ catalog26: true, catalog27: true }, { catalog27: true, catalog }, { catalog: "unknown" },
      { catalog26: false }, { catalog99: true }, { catalog: null }]) {
      const steps = [...prefix, { at: now, kind: "prepare", ...invalid }];
      expect((await cloud.sync(account, { requestId: "invalid", cursor: link.cursor, steps, checksum: checksum() })).ok).toBe(false);
    }
    const stale = { at: now, kind: "prepare", catalog27: true };
    expect((await cloud.sync(account, { requestId: "downgrade", cursor: link.cursor, checksum: checksum(),
      steps: [...prefix, prepare, stale] })).ok).toBe(false);
    const steps = throughElder ? [...prefix, stale, prepare] : [...prefix, prepare];
    const batch = { requestId: "frames", cursor: link.cursor, checksum: checksum(), steps };
    const synced = await cloud.sync(account, batch);
    if (!synced.ok) throw Error(synced.error);
    expect(await cloud.sync(account, batch)).toEqual(synced);
    expect((await store.read(account))!.profile.contentVersion).toBe(old.snapshot.contentVersion);

    now += duration - 5000;
    const summary = settleOffline(p, next, now, now);
    expect(summary.push.status).toBe("cleared");
    expect(p.contentVersion).toBe(catalog);
    const result = await cloud.sync(account, { requestId: "settle", cursor: synced.cursor, checksum: checksum(),
      steps: [{ at: now, kind: "offline", catalog }] });
    if (!result.ok) throw Error(result.error);
    for (const tag of [{ catalog26: true }, { catalog27: true }, { catalog: elder.snapshot.contentVersion }]) {
      expect(await cloud.sync(account, { requestId: "stale", cursor: result.cursor, checksum: checksum(),
        steps: [{ at: now, kind: "prepare", ...tag }] })).toMatchObject({ ok: false, error: "Update the game first." });
    }
    expect((await store.read(account))!.profile).toEqual(p);
  } finally { store.close(); }
});
