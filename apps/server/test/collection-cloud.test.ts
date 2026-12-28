import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, createInstance, createProfile, grantDelivery, parseSave, previewSalvage,
  serializeSave, sha256Hex, startGearHistory, cloneProfile } from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 28);
const hero = () => createProfile(content, { activeClassId:"warrior", alternateClassId:"mage", masterSeed:24, name:"Willow", nowWallMs:now });

it("preserves old pending work, seeds once before salvage and rejects stale or legacy writers", async () => {
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const cloud = new CloudSaves(content, store, () => now);
    const p = hero();
    const held = createInstance(p, "wayfarer_blade", { isNew: true });
    const [past, miss] = content.uniqueRewardPool("darkwood","warrior");
    p.discoveries = { [past!]:{ copies:1, misses:0 }, [miss!]:{ copies:0, misses:2 } };
    const account = "login-" + sha256Hex("willow");
    const save = () => serializeSave(p, now);
    const checksum = () => JSON.parse(save()).checksum;
    const link = await cloud.link({ username:"willow", salt:"1".repeat(32), save:save() }, "fixture");
    if (!link.ok) throw Error(link.error);
    const stamp = { at:now, catalog:CONTENT.contentVersion };
    const review = { type:"markReviewed" as const, instanceIds:[held.id] };
    expect(applyCommand(p,content,review,{contentTimeMs:now}).ok).toBe(true);
    const pending = { requestId:"review", cursor:link.cursor, steps:[{...stamp,kind:"command",command:review}],checksum:checksum() };
    const reviewed = await cloud.sync(account,pending);
    expect(reviewed.ok).toBe(true);
    expect(await cloud.sync(account,{...pending,historyVersion:1})).toEqual(reviewed);
    startGearHistory(p,content);
    const quote = previewSalvage(p,content,held.id);
    if (!quote.ok) throw Error(quote.error);
    const command = {type:"salvage" as const,input:{instanceId:held.id,expectedGold:quote.salvage.gold,rulesVersion:quote.salvage.rulesVersion}};
    expect(applyCommand(p,content,command,{contentTimeMs:now}).ok).toBe(true);
    const step = {...stamp,kind:"collection"};
    const update = {historyVersion:1,requestId:"upgraded",cursor:"review",steps:[step,{...stamp,kind:"command",command}],checksum:checksum()};
    expect((await cloud.sync(account,{...update,steps:[{...step,ids:[miss]}]})).ok).toBe(false);
    expect((await cloud.sync(account,{...update,checksum:"wrong"})).ok).toBe(false);
    const accepted=await cloud.sync(account,update);
    expect(accepted.ok).toBe(true);
    expect(await cloud.sync(account,update)).toEqual(accepted);
    expect((await cloud.sync(account,{...update,requestId:"stale"})).ok).toBe(false);
    expect((await cloud.sync(account,{requestId:"old",cursor:"upgraded",checksum:checksum(),steps:[]})).ok).toBe(false);
    const fresh=await cloud.download(account);
    if(!fresh.ok) throw Error(fresh.error);
    const restored=parseSave(fresh.save);
    if(!restored.ok) throw Error(restored.reason);
    expect(restored.profile.gearHistory).toEqual([past,held.baseId].sort());
    expect(restored.profile.inventory.instances).toHaveLength(0);
    expect(restored.profile.discoveries).toEqual(p.discoveries);
    expect(fresh.save).toEqual(save());
  } finally { store.close(); }
});

it("preflights every delivery component before unlocking a design", () => {
  const p=hero();
  startGearHistory(p,content);
  p.forgeScrap=Number.MAX_SAFE_INTEGER;
  const before=cloneProfile(p);
  expect(grantDelivery(p,content,{id:"overflow",itemId:"vault_warrior_ring",scrap:1})).toBe(false);
  expect(p).toEqual(before);
  expect(grantDelivery(p,content,{id:"accepted",itemId:"vault_warrior_ring"})).toBe(true);
  expect(p.gearHistory).toEqual(["vault_warrior_ring"]);
});
