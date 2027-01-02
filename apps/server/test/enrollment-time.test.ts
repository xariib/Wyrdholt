import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import {
  applyCommand, cloneProfile, ContentIndex, createProfile, fieldMissionBoard, FIRST_FIELD_EVENT,
  parseSave, PATH_DAY, serializeSave, settleOffline, verifiedCompetition, type Profile,
} from "@emberbound/game-core";
import { recordFieldWork } from "../../../packages/game-core/src/progression/fieldMissions";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";

const content = new ContentIndex(CONTENT);
const wave = PATH_DAY / 3;
const fortnight = 14 * PATH_DAY;
const start = FIRST_FIELD_EVENT + 2 * fortnight;

function player(born: number, seed = 25) {
  return createProfile(content, {
    activeClassId: "mage", alternateClassId: "ranger", masterSeed: seed, name: "Runa", nowWallMs: born,
  });
}

function collect(p: Profile, at: number, legacy = 0) {
  p.clock.lastSettledWallMs = at;
  const orders = fieldMissionBoard(p, at).orders.filter(o => o.daily && !o.claimed);
  for (const [i, order] of orders.entries()) {
    recordFieldWork(p, at, order.work, order.target);
    const command = { type: "claimFieldMission", id: order.id, ...(i >= legacy && { specials: 1 as const }) } as const;
    expect(applyCommand(p, content, command, { contentTimeMs: at }).ok).toBe(true);
  }
  return orders.length;
}

async function link(p: Profile, now: number) {
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const cloud = new CloudSaves(content, store, () => now);
    const save = serializeSave(p, now);
    // Keep ordinary parsing compatible. Only the initial cloud link is stricter.
    expect(parseSave(save).ok).toBe(true);
    return (await cloud.link({ username: "importer", salt: "a".repeat(32), save }, "fixture")).ok;
  } finally { store.close(); }
}

describe("Initial cloud enrollment", () => {
  it("counts partial first waves and allows legacy daily claims before Special Events", async () => {
    const now = start + wave;
    for (const [birth, count] of [[start, 4], [now - 1, 4], [now, 2]] as const) {
      const p = player(birth);
      expect(collect(p, now, 2)).toBe(count);
      expect(await link(p, now)).toBe(true);
      p.fieldMissions!.totalDailyClaims++;
      expect(await link(p, now)).toBe(false);
    }
    const legacy = player(0);
    expect(collect(legacy, FIRST_FIELD_EVENT + 2 * wave, 6)).toBe(6);
    expect(collect(legacy, start + 2 * wave)).toBe(6);
    expect(legacy.fieldMissions?.totalDailyClaims).toBe(12);
    expect(await link(legacy, start + 2 * wave)).toBe(true);
  });

  it("bounds event earnings by the days and waves a character actually lived through", async () => {
    const now = start + 2 * wave;
    const p = player(start);
    expect(collect(p, now, 5)).toBe(6);
    expect(await link(p, now)).toBe(true);
    const counterfeit = cloneProfile(p);
    counterfeit.special!.priorEvents = [{ event: 1, points: 50 }];
    counterfeit.special!.eventSparks += 2;
    counterfeit.elderSparks! += 2;
    expect(await link(counterfeit, now)).toBe(false);
    counterfeit.createdAtWallMs = start - 1;
    expect(await link(counterfeit, now)).toBe(false);
    const across = player(start - 1);
    expect(collect(across, start - 1)).toBe(2);
    expect(collect(across, start)).toBe(2);
    expect(across.special!.priorEvents).toEqual([{ event: 1, points: 20 }]);
    expect(await link(across, start)).toBe(true);
  });

  it("recalculates pre-Library Dust from chest history without altering the local save", async () => {
    const now = start + wave;
    const amounts = new Set<number>();
    for (let seed = 1; seed <= 20 && amounts.size < 2; seed++) {
      const p = player(start, seed);
      collect(p, now);
      const cmd = { type: "openDailyChest", day: Math.floor(now / PATH_DAY) } as const;
      expect(applyCommand(p, content, cmd, { contentTimeMs: now }).ok).toBe(true);
      const dust = p.aetherDust ?? 0;
      if (amounts.has(dust)) continue;
      amounts.add(dust);
      expect(await link(p, now)).toBe(true);
      p.aetherDust = 4 - dust;
      expect(verifiedCompetition(p, content, now)).toBe(false);
      expect(await link(p, now)).toBe(false);
    }
    expect(amounts).toEqual(new Set([0, 4]));
  });

  it("allows offline Auto Research, rejects two same-slot completions at one instant", async () => {
    const p = player(start);
    p.gold = 50000;
    p.adventure.zones.greenfields!.bestStage = 6;
    for (const input of [
      { action: "unlock", slot: 0, revision: 0 }, { action: "start", slot: 0, id: "weapon", revision: 1 },
      { action: "auto", slot: 0, enabled: true, revision: 2 },
    ] as const) expect(applyCommand(p, content, { type: "research", input }, { contentTimeMs: start }).ok).toBe(true);
    const now = start + 7 * PATH_DAY;
    settleOffline(p, content, now);
    expect(p.library!.history.length).toBeGreaterThan(2);
    expect(await link(p, now)).toBe(true);
    p.library!.history[0]!.atMs = p.library!.history[1]!.atMs;
    expect(await link(p, now)).toBe(false);
  });
});
