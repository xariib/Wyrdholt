import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import {
  applyCommand, beginSpecials, cloneProfile, ContentIndex, createProfile, creditSpecial,
  elderOffers, elderSpending, ELDER_IDS, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave,
  serializeSave, sha256Hex,
} from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays Ascension costs once, rolls back a failed batch and restores both paid ranks", async () => {
  const content = new ContentIndex(CONTENT);
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const day = 86400000;
    const now = FIRST_FIELD_EVENT + 125 * 14 * day;
    const cloud = new CloudSaves(content, store, () => now);
    const p = createProfile(content, {
      name: "Runa", activeClassId: "warrior", alternateClassId: "mage", masterSeed: 40, nowWallMs: FIRST_FIELD_EVENT,
    });
    // Exactly 3,000 Sparks. Credit real event thresholds for 75 orders per
    // fortnight. No test-only balance override or duplicate claim receipts.
    beginSpecials(p, content, FIRST_FIELD_EVENT);
    for (let event = 0; event < 125; event++) for (let i = 0; i < 75; i++) {
      const at = FIRST_FIELD_EVENT + (event * 14 + Math.floor(i / 6)) * day + Math.floor(i % 6 / 2) * day / 3;
      creditSpecial(p, content, at, "order");
    }
    p.clock.lastSettledWallMs = now;
    p.fieldMissions = { ...fieldMissionBoard(p, now).state, totalDailyClaims: 125 * 75 };
    for (let revision = 0; revision < ELDER_IDS.length; revision++) {
      const input = { action: "unlock", id: elderOffers(p)[0]!, revision } as const;
      expect(applyCommand(p, content, { type: "elder", input }, { contentTimeMs: now }).ok).toBe(true);
    }
    expect(p.elderSparks).toBe(250);
    const save = () => serializeSave(p, now);
    const account = "login-" + sha256Hex("ascender");
    const login = { username: "ascender", salt: "a".repeat(32) };
    const link = await cloud.link({ ...login, save: save() }, "fixture");
    if (!link.ok) throw Error(link.error);
    const step = (revision: number) => ({
      kind: "command", at: now, catalog: CONTENT.contentVersion,
      command: { type: "elder", input: { action: "ascend", id: "storm", revision } },
    } as const);
    const first = step(10), second = step(11);
    expect(applyCommand(p, content, first.command, { contentTimeMs: now }).ok).toBe(true);
    const request = {
      historyVersion: 1, workshopVersion: 1, pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1,
      elderVersion: 1, studyVersion: 1, labVersion: 1, delveVersion: 1, worldVersion: 2, ancientVersion: 1,
      challengeVersion: 1, relicVersion: 1, townVersion: 1, forgottenVersion: 1, ascensionVersion: 1,
      cursor: link.cursor, requestId: "first-rank", steps: [first], checksum: JSON.parse(save()).checksum,
    };
    const forged = { ...first.command, input: { ...first.command.input, cost: 0 } };
    expect((await cloud.sync(account, { ...request, ascensionVersion: undefined })).ok).toBe(false);
    expect((await cloud.sync(account, { ...request, steps: [{ ...first, command: forged }] })).ok).toBe(false);
    expect((await cloud.sync(account, { ...request, steps: [first, first] })).ok).toBe(false);
    const paid = await cloud.sync(account, request);
    if (!paid.ok) throw Error(paid.error);
    // Lost reply and identical retry. A changed body under that receipt ID must fail.
    expect(await cloud.sync(account, request)).toEqual(paid);
    expect((await cloud.sync(account, { ...request, steps: [second] })).ok).toBe(false);
    expect((await cloud.sync(account, { ...request, cursor: paid.cursor, requestId: "stale" })).ok).toBe(false);
    const unpaid = cloneProfile(p);
    unpaid.elderSparks! += 100;
    const badLink = { ...login, username: "unpaid", save: serializeSave(unpaid, now) };
    expect((await cloud.link(badLink, "fixture")).ok).toBe(false);
    const previous = save();
    expect(applyCommand(p, content, second.command, { contentTimeMs: now }).ok).toBe(true);
    const next = {
      ...request, requestId: "second-rank", cursor: paid.cursor, steps: [second], checksum: JSON.parse(save()).checksum,
    };
    expect((await cloud.sync(account, { ...next, steps: [second, step(12)] })).ok).toBe(false);
    const rollback = await cloud.download(account);
    if (!rollback.ok) throw Error(rollback.error);
    expect(rollback.save).toBe(previous);
    const receipt = await cloud.sync(account, next);
    if (!receipt.ok) throw Error(receipt.error);
    expect(await cloud.sync(account, next)).toEqual(receipt);
    const restored = await cloud.download(account);
    if (!restored.ok) throw Error(restored.error);
    expect(restored.save).toBe(save());
    const parsed = parseSave(restored.save);
    if (!parsed.ok) throw Error(parsed.reason);
    expect(parsed.profile.elderSparks).toBe(0);
    expect(parsed.profile.elder!.owned.storm!.ascension).toBe(2);
    expect(elderSpending(parsed.profile)).toBe(3000);
    expect((await cloud.link({ ...login, username: "offline", save: restored.save }, "offline-key")).ok).toBe(true);
    const third = step(12);
    const command = { ...third.command, input: { ...third.command.input, temper:true as const } };
    expect(applyCommand(p,content,command,{contentTimeMs:now}).ok).toBe(true);
    const temper = { ...request, requestId:"temper", cursor:receipt.cursor, steps:[{...third,command}], checksum:JSON.parse(save()).checksum };
    expect((await cloud.sync(account,temper)).ok).toBe(false);
    const migrated = {...temper,temperVersion:1};
    const ok = await cloud.sync(account,migrated);
    if (!ok.ok) throw Error(ok.error);
    expect(await cloud.sync(account,migrated)).toEqual(ok);
    expect(elderSpending(p)).toBe(1080+10+15+20);
    expect(p.elderSparks).toBe(1875);
    expect(await cloud.download(account)).toMatchObject({ok:true,save:save()});
    expect((await cloud.sync(account,{...request,cursor:ok.cursor,requestId:"old",steps:[]})).ok).toBe(false);
  } finally { store.close(); }
});
