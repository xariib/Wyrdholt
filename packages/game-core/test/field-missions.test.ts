import { describe, expect, it } from "vitest";
import {
  advanceAdventure, applyCommand, cloneProfile, createInstance, fieldMissionBoard, FIRST_FIELD_EVENT, MANA_SURGE,
  parseSave, prepareFight, previewSalvage, serializeSave, simulateOffline, stageReward, startRun, validateProfile, type Command, type Profile,
} from "@emberbound/game-core";
import { applyFieldReward } from "../src/progression/fieldMissions";
import { content, newProfile, withLegacyStarterGear } from "./helpers";

const start = FIRST_FIELD_EVENT, hour = 3_600_000, day = 24 * hour;
const submit = (profile: Profile, command: Command, at = start) => applyCommand(profile, content, command, { contentTimeMs: at });
function deliver(profile: Profile, at: number, daily: boolean) {
  const o = fieldMissionBoard(profile, at).orders.find(order => order.work === "supply" && order.daily === daily && order.progress < order.target)!;
  expect(submit(profile, { type: "supplyFieldCamp", id: o.id, progress: o.progress }, at).ok).toBe(true);
}
function channel(profile: Profile, at: number) {
  const run = startRun(profile, content, "greenfields", "push", 0);
  run.phase = "fight"; run.elapsedMs = MANA_SURGE.chargeMs;
  const command: Command = { type: "channelMana", runIndex: run.runIndex, stageIndex: run.stageIndex };
  expect(submit(profile, command, at).ok).toBe(true);
  expect(submit(profile, command, at).ok).toBe(false);
}
function recycle(profile: Profile, at: number) {
  const item = createInstance(profile, "wayfarer_wraps", { isNew: true });
  const quote = previewSalvage(profile, content, item.id);
  if (!quote.ok) throw Error(quote.error);
  const input = { instanceId: item.id, expectedGold: quote.salvage.gold, rulesVersion: quote.salvage.rulesVersion };
  expect(submit(profile, { type: "salvage", input }, at).ok).toBe(true);
  expect(submit(profile, { type: "salvage", input }, at).ok).toBe(false);
}
function claimReady(profile: Profile, at: number) {
  for (const o of fieldMissionBoard(profile, at).orders.filter(order => !order.claimed && order.progress === order.target)) {
    const command: Command = { type: "claimFieldMission", id: o.id };
    expect(submit(profile, command, at).ok).toBe(true);
    expect(submit(profile, command, at).ok).toBe(false);
  }
}

describe("field missions", () => {
  it("uses the same relic and tonic payout for an actual stage win online and offline", () => {
    const p = withLegacyStarterGear(newProfile()), zone = content.zone("greenfields");
    const run = startRun(p, content, zone.id, "push", 0);
    p.fieldMissions = { ...fieldMissionBoard(p, start).state, boostStages: 1, relics: [0] };
    const timed = prepareFight(p, content, run, { contentTimeMs: start, recordEvents: false });
    expect(timed.summary.outcome).toBe("victory");
    const away = cloneProfile(p);
    advanceAdventure(p, content, timed.summary.durationMs + 1, { offline: false, contentTimeMs: start });
    simulateOffline(away, content, timed.summary.durationMs + 1, start);
    const base = stageReward(content, zone, zone.stages[0]!);
    expect(p.character.xp).toBe(base.xp + Math.max(1, Math.floor(base.xp / 2)));
    expect(p.gold).toBe(base.gold + Math.max(1, Math.floor(base.gold / 10)));
    expect(away.gold).toBe(p.gold);
    expect(away.character).toEqual(p.character);
    expect(away.fieldMissions).toEqual(p.fieldMissions);
    expect(away.fieldMissions!.boostStages).toBe(0);
  });

  it("adds two orders every eight hours, releases event missions daily, and gives no retroactive or offline credit", () => {
    const p = newProfile();
    p.gold = 200;
    expect(fieldMissionBoard(p, start).orders).toHaveLength(4);
    deliver(p, start, true);
    const old = { type: "supplyFieldCamp", id: "d0_1", progress: 0 } as const;
    expect(submit(p, old).ok).toBe(false);
    expect(p.gold).toBe(180);
    expect(fieldMissionBoard(p, start + 8 * hour - 1).orders.filter(o => o.daily)).toHaveLength(2);
    expect(fieldMissionBoard(p, start + 8 * hour).orders.filter(o => o.daily)).toHaveLength(4);
    const tomorrow = fieldMissionBoard(p, start + day);
    expect(tomorrow.orders.filter(o => !o.daily)).toHaveLength(4);
    expect(tomorrow.orders.find(o => o.id === "d0_1")).toBeUndefined();
    expect(submit(p, { type: "claimFieldMission", id: "d0_1" }, start + day).ok).toBe(false);
    const before = JSON.stringify(p.fieldMissions);
    applyCommand(p, content, { type: "advance", ms: 30_000 }, { contentTimeMs: start + day, offline: true });
    expect(JSON.stringify(p.fieldMissions)).toBe(before);
    expect(fieldMissionBoard(p, start + 13 * day).orders.filter(o => !o.daily)).toHaveLength(16);
  });

  it("claims weekly boxes once, resets the week, and preserves lifetime clan credit", () => {
    const p = newProfile();
    p.gold = 100;
    deliver(p, start, true);
    channel(p, start); channel(p, start);
    claimReady(p, start);
    const later = start + 8 * hour;
    recycle(p, later);
    claimReady(p, later);
    expect(p.fieldMissions?.weekClaims).toBe(3);
    const chest = { type: "claimFieldChest", index: 0, week: 0 } as const;
    const gold = p.gold;
    expect(submit(p, chest, later).ok).toBe(true);
    expect(submit(p, chest, later).ok).toBe(false);
    expect(p.gold).toBe(gold + 80);
    expect(p.forgeScrap).toBe(5);
    const week = fieldMissionBoard(p, start + 7 * day);
    expect(week.state.weekClaims).toBe(0);
    expect(week.state.totalDailyClaims).toBe(3);
    expect(week.state.openedChests).toBe(0);
    expect(validateProfile(p)).toBeNull();
  });

  it("spends event-only currency once, applies relics and limited boosts, and keeps purchases across rollover and reload", () => {
    const p = newProfile();
    p.gold = 500;
    const tomorrow = start + day;
    for (let i = 0; i < 4; i++) channel(p, tomorrow);
    for (let i = 0; i < 3; i++) { deliver(p, tomorrow, false); recycle(p, tomorrow); }
    claimReady(p, tomorrow);
    expect(p.fieldMissions?.seals).toBe(48);
    const relic = { type: "buyFieldOffer", event: 0, purchases: 0, offer: "relic" } as const;
    expect(submit(p, relic, tomorrow).ok).toBe(true);
    expect(submit(p, relic, tomorrow).ok).toBe(false);
    const day3 = start + 2 * day;
    for (let i = 0; i < 3; i++) deliver(p, day3, false);
    claimReady(p, day3);
    const tonic = { type: "buyFieldOffer", event: 0, purchases: 1, offer: "booster" } as const;
    expect(submit(p, tonic, day3).ok).toBe(true);
    const parsed = parseSave(serializeSave(p, day3));
    if (!parsed.ok) throw Error(parsed.reason);
    for (let i = 0; i < 11; i++) {
      const reward = { gold: 100, xp: 100, mastery: 100 };
      applyFieldReward(parsed.profile, reward);
      expect(reward).toEqual({ gold: 110, xp: i < 10 ? 150 : 100, mastery: i < 10 ? 150 : 100 });
    }
    const next = start + 14 * day;
    const board = fieldMissionBoard(parsed.profile, next);
    expect(board.state.seals).toBe(0);
    expect(board.orders.filter(o => !o.daily)).toHaveLength(2);
    expect(board.theme.stat).toBe("xp");
    expect(board.state.relics).toEqual([0]);
    // Record a new-period action and then rewind the device. Yesterday's purchases and claims must stay closed.
    channel(parsed.profile, next);
    expect(submit(parsed.profile, tonic, day3).ok).toBe(false);
    expect(fieldMissionBoard(parsed.profile, start).event).toBe(1);
    expect(validateProfile(parsed.profile)).toBeNull();
    parsed.profile.fieldMissions!.orders.bad = 3;
    expect(validateProfile(parsed.profile)).toBe("field-missions");
  });
});
