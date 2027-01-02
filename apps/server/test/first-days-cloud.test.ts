import { expect, it } from "vitest";
import {
  cloneProfile, elderOffers, parseSave, PATH_DAY, serializeSave, sha256Hex, type Command,
} from "@emberbound/game-core";
import { content } from "../../../packages/game-core/test/helpers";
import { claim, command, veteran } from "../../../packages/game-core/test/fixtures/firstDays";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

it("replays the one-time Seven Fires reward, including its first Elder purchase, and restores all 14 chapters", async () => {
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const p = veteran("ranger");
    const start = p.clock.lastSettledWallMs;
    let now = start;
    const cloud = new CloudSaves(content, store, () => now);
    const login = { username: "firstdays", salt: "b".repeat(32) };
    const owner = "login-" + sha256Hex(login.username);
    const save = () => serializeSave(p, now);
    const linked = await cloud.link({ ...login, save: save() }, "fixture");
    if (!linked.ok) throw Error(linked.error);
    const step = (input: Command, at: number) => {
      command(p, input, at);
      return { kind: "command", catalog: content.snapshot.contentVersion, at, command: input };
    };
    const query = (cursor: string, requestId: string, steps: ReturnType<typeof step>[]) => ({
      historyVersion: 1, workshopVersion: 1, pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1,
      elderVersion: 1, studyVersion: 1, labVersion: 1, delveVersion: 1, worldVersion: 2, ancientVersion: 1,
      challengeVersion: 1, relicVersion: 1, townVersion: 1, forgottenVersion: 1, ascensionVersion: 1,
      temperVersion: 1, firstDaysVersion: 1, cursor, requestId, steps, checksum: JSON.parse(save()).checksum,
    });
    const download = async () => {
      const result = await cloud.download(owner);
      if (!result.ok) throw Error(result.error);
      return result.save;
    };
    const first = step(claim(p, 1), now);
    const entry = query(linked.cursor, "first", [first]);
    expect((await cloud.sync(owner, { ...entry, firstDaysVersion: undefined })).ok).toBe(false);
    expect((await cloud.sync(owner, { ...entry, steps: [{ ...first, command: { ...first.command, amount: 10 } }] })).ok).toBe(false);
    expect((await cloud.sync(owner, { ...entry, steps: [first, first] })).ok).toBe(false);
    const paid = await cloud.sync(owner, entry);
    if (!paid.ok) throw Error(paid.error);
    expect(await cloud.sync(owner, entry)).toEqual(paid);

    // Bank missed UTC days. The client's normal 60-second allowance must
    // never allow the next chapter on the previous server date.
    const next = (Math.floor(start / PATH_DAY) + 1) * PATH_DAY;
    const second = step(claim(p, 2), next);
    now = next - 1;
    const dayTwo = query(paid.cursor, "second", [second]);
    expect((await cloud.sync(owner, dayTwo)).ok).toBe(false);
    expect((await cloud.link({ ...login, username:"earlybird", save: save() }, "early-fixture")).ok).toBe(false);
    now = start + 30 * PATH_DAY;
    const steps = [second];
    for (let day = 3; day <= 7; day++) steps.push(step(claim(p, day), now));
    expect(p.elderSparks).toBe(10);
    const event = query(paid.cursor, "seven-fires", steps);
    const before = await download();
    expect((await cloud.sync(owner, { ...event, steps: [...steps, steps.at(-1)!] })).ok).toBe(false);
    expect(await download()).toBe(before);
    const receipt = await cloud.sync(owner, event);
    if (!receipt.ok) throw Error(receipt.error);
    expect(await cloud.sync(owner, event)).toEqual(receipt);
    expect(await download()).toEqual(save());
    const unpaid = cloneProfile(p);
    unpaid.elderSparks! += 10;
    expect((await cloud.link({ ...login, username:"twice", save:serializeSave(unpaid, now) }, "double-fixture")).ok).toBe(false);
    const finish = [step({ type: "elder", input: { revision: 0, action: "unlock", id: elderOffers(p)[0]! } }, now)];
    for (let day = 8; day <= 14; day++) finish.push(step(claim(p, day), now));
    finish.push(step({ type: "firstDays", input: { revision:p.paths!.revision, action:"firstlight", enabled:false } }, now));
    const last = query(receipt.cursor, "finish", finish);
    expect((await cloud.sync(owner, { ...last, firstDaysVersion: undefined })).ok).toBe(false);
    const completed = await cloud.sync(owner, last);
    if (!completed.ok) throw Error(completed.error);
    expect(await cloud.sync(owner, last)).toEqual(completed);
    expect(await download()).toEqual(save());
    expect(parseSave(await download()).ok).toBe(true);
    expect(p.elderSparks).toBe(0);
    expect(p.firstDays?.days.length).toBe(14);
    expect((await cloud.link({ ...login, username:"complete", save: save() }, "complete-fixture")).ok).toBe(true);
  } finally { store.close(); }
});
