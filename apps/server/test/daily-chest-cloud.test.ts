import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import {
  applyCommand, ContentIndex, createProfile, dailyChestPlan, FIRST_FIELD_EVENT, PATH_DAY,
  serializeSave, sha256Hex, type Command,
} from "@emberbound/game-core";
import { recordFieldWork } from "../../../packages/game-core/src/progression/fieldMissions";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays completed orders and the Daily Chest together after midnight, even with a lost reply", async () => {
  const content = new ContentIndex(CONTENT);
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const at = FIRST_FIELD_EVENT + PATH_DAY - 1;
    let now = at;
    const cloud = new CloudSaves(content, store, () => now);
    const p = createProfile(content, {
      name:"Runa", activeClassId:"mage", alternateClassId:"ranger", masterSeed:42, nowWallMs:FIRST_FIELD_EVENT,
    });
    p.clock.lastSettledWallMs = at;
    recordFieldWork(p, at, "supply");
    recordFieldWork(p, at, "channel", 2);
    const save = () => serializeSave(p, now);
    const account = "login-" + sha256Hex("coffer");
    const link = await cloud.link({ username:"coffer", salt:"b".repeat(32), save:save() }, "fixture");
    if (!link.ok) throw Error(link.error);
    const plan = dailyChestPlan(p, at);
    expect(plan.orderIds).toHaveLength(3);
    const commands: Command[] = plan.orderIds.map(id => ({type:"claimFieldMission", specials:1, id}));
    commands.push({type:"openDailyChest", day:plan.view.day});
    for (const command of commands) expect(applyCommand(p,content,command,{contentTimeMs:at}).ok).toBe(true);
    const steps = commands.map(command => ({ kind:"command", at, catalog:CONTENT.contentVersion, command }));
    const request = {
      historyVersion:1, workshopVersion:1, pathsVersion:1, libraryVersion:1, crucibleVersion:1,
      cursor:link.cursor, requestId:"midnight-chest", steps, checksum:JSON.parse(save()).checksum,
    };
    now += 60_000;
    expect((await cloud.sync(account,{...request,steps:steps.slice(1)})).ok).toBe(false);
    expect((await cloud.sync(account,{...request,steps:[...steps, steps.at(-1)]})).ok).toBe(false);
    const paid = await cloud.sync(account,request);
    if (!paid.ok) throw Error(paid.error);
    expect(await cloud.sync(account,request)).toEqual(paid);
    expect((await cloud.sync(account,{...request,requestId:"stale-chest",cursor:paid.cursor})).ok).toBe(false);
    const restored = await cloud.download(account);
    if (!restored.ok) throw Error(restored.error);
    expect(restored.save).toBe(save());
  } finally { store.close(); }
});
