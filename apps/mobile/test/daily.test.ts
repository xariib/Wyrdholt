import { afterEach, expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import {
  applyCommand, ContentIndex, createProfile, fieldMissionBoard, FIRST_FIELD_EVENT, prepareSparringFight, sparringTargetKey,
} from "@emberbound/game-core";
import { dailyDuel, dailyOrders, deviceKey, personalGoals, readLocal, updateGoalPins, writeLocal } from "../src/ui/dailyModel";

const content = new ContentIndex(CONTENT);
const wave = 8 * 3600000;
const day = 3 * wave;
const at = FIRST_FIELD_EVENT + 22 * day;
const hero = () => createProfile(content, { masterSeed: 11, activeClassId: "monk",
  alternateClassId: "mage", name: "Scout", nowWallMs: at - day });
afterEach(() => vi.unstubAllGlobals());

it("preserves a pinned achievement past offline gains and derives earned milestones from the save", () => {
  const p = hero();
  p.stats.victories = 1210;
  p.gearHistory = content.snapshot.items.slice(0, 17).map(i => i.id);
  const before = JSON.stringify(p);
  const goals = personalGoals(p, content, "wins/100");
  expect(goals.find(g => g.pinned)).toMatchObject({ target: 100, next: 10000, earned: 3, value: 1210 });
  expect(goals.find(g => g.id === "gear")).toMatchObject({ earned: 2, next: 30 });
  expect(personalGoals(p, content, "wins/-1").some(g => g.pinned)).toBe(false);
  expect(JSON.stringify(p)).toEqual(before);
});

it("keeps a legacy pin first, skips invalid and repeated tracks, and caps the selection at three", () => {
  const p = hero();
  const legacy = personalGoals(p, content, "gear/5");
  expect(legacy[0]).toMatchObject({ id: "gear", pinned: true, target: 5 });
  expect(updateGoalPins(legacy, "orders", 1)).toBe("gear/5|orders/1");
  const goals = personalGoals(p, content, "|unknown/3|gear/05|gear/5|gear/15|orders/1|orders/1|wins/10/x|zones/1|mastery/2");
  expect(goals.map(g => g.id)).toEqual(["gear", "orders", "zones", "wins", "mastery"]);
  expect(goals.filter(g => g.pinned).map(g => g.target)).toEqual([5, 1, 1]);
  expect(updateGoalPins(goals, "mastery", 2)).toBe("gear/5|orders/1|zones/1");
  expect(updateGoalPins(goals, "gear", 6)).toBe("gear/5|orders/1|zones/1");
  expect(updateGoalPins(legacy, "missing", 5)).toBe("gear/5");
});

it("advances one pinned milestone in place and promotes the next pin when the primary is removed", () => {
  const p = hero();
  p.stats.victories = 110;
  const read = (pin: string | null) => personalGoals(p, content, pin);
  const goals = read("orders/1|wins/10|gear/5");
  expect(goals[1]).toMatchObject({ id: "wins", pinned: true, target: 10, next: 1000 });
  const advanced = updateGoalPins(goals, "wins", goals[1]!.next!);
  expect(advanced).toBe("orders/1|wins/1000|gear/5");
  expect(goals[1]!.target).toBe(10);
  const removed = updateGoalPins(read(advanced), "orders", null);
  expect(removed).toBe("wins/1000|gear/5");
  expect(read(removed)[0]).toMatchObject({ id: "wins", pinned: true, target: 1000 });
  expect(updateGoalPins(read(removed), "mastery", 2)).toBe("wins/1000|gear/5|mastery/2");
  expect(updateGoalPins(read("gear/5"), "gear", null)).toBeNull();
  expect(read(null).map(g => g.id)).toEqual(["wins", "zones", "mastery", "gear", "orders"]);
});

it("offers chapter VI after Spire and keeps a claimed chapter V goal pinned", () => {
  const p = hero();
  for (const [id,zone] of Object.entries(p.adventure.zones)) {
    zone.unlocked = true;
    zone.cleared = id !== "ironroot_pass" && id !== "moonveil_marsh" && id !== "frostveil_peaks" && id !== "sunken_kingdom" && id !== "hollow_realm" && id !== "worldtree";
  }
  const track = (pin: string) => personalGoals(p,content,pin).find(g=>g.id==="zones");
  expect(track("zones/5")).toMatchObject({value:5,target:5,pinned:true,next:6});
  expect(track("zones/6")).toMatchObject({value:5,target:6,pinned:true,earned:5});
  p.adventure.zones.frostveil_peaks!.cleared = true;
  expect(track("zones/6")).toMatchObject({value:6,target:6,pinned:true,earned:6,next:7});
  expect(track("zones/7")).toMatchObject({value:6,target:7,pinned:true});
  p.adventure.zones.sunken_kingdom!.cleared = true;
  expect(track("zones/7")).toMatchObject({value:7,target:7,pinned:true,earned:7,next:8});
  expect(track("zones/8")).toMatchObject({value:7,target:8,pinned:true});
  p.adventure.zones.hollow_realm!.cleared = true;
  expect(track("zones/8")).toMatchObject({value:8,target:8,pinned:true,earned:8,next:9});
  expect(track("zones/9")).toMatchObject({value:8,target:9,pinned:true});
  p.adventure.zones.worldtree!.cleared = true;
  expect(track("zones/9")).toMatchObject({value:9,target:9,pinned:true,earned:9,next:10});
});

it("handles the last milestone without suggesting another one", () => {
  const p = hero();
  p.stats.victories = 1000001;
  expect(personalGoals(p, content, "wins/1000000")[0]).toMatchObject({ pinned: true, target: 1000000, next: undefined });
});

it("isolates device preferences by character, class and purpose and tolerates blocked storage", () => {
  const p = hero();
  const key = deviceKey(p, "goal");
  expect(deviceKey(p, "duel")).not.toBe(key);
  expect(deviceKey({ ...p, masterSeed: 99 }, "goal")).not.toBe(key);
  p.character.activeClassId = "mage";
  expect(deviceKey(p, "goal")).not.toBe(key);
  vi.stubGlobal("localStorage", { getItem() { throw Error(); }, setItem() { throw Error(); } });
  expect(readLocal(key)).toBeNull();
  expect(writeLocal(key, "wins/100")).toBe(false);
});

it("rotates the practice condition at UTC midnight, holds today's target, and never changes the adventure", () => {
  const p = hero();
  const first = dailyDuel(p, content, at, null)!;
  const local = first.key + "|12500|48000";
  Object.assign(p.adventure.zones.greenfields!, { bestStage: 20, cleared: true, completions: 1 });
  const held = dailyDuel(p, content, at + day - 1, local)!;
  expect(held).toMatchObject({ key: first.key, best: 12500, challengeBest: 48000 });
  expect(dailyDuel(p, content, at + day, local)!.best).toBeUndefined();
  expect(dailyDuel(p, content, at, first.key + "|-100")!.best).toBeUndefined();
  expect(dailyDuel(p, content, at, "unreached|123")!.best).toBeUndefined();
  const before = JSON.stringify(p);
  const rules = new Set();
  for (let i = 0; i < 6; i++) {
    const duel = dailyDuel(p, content, at + day * i, null)!;
    const run = () => prepareSparringFight(p, content, duel.target, duel.rule?.id);
    const fight = run();
    expect(fight.key).toContain(sparringTargetKey(duel.target));
    expect(fight.summary).toEqual(run().summary);
    rules.add(duel.rule?.id);
  }
  expect(rules.size).toBe(2);
  expect(JSON.stringify(p)).toEqual(before);
});

it("shows both rewards for one delivery in expiry order and rejects stale or repeat claims", () => {
  const p = hero();
  p.gold = 20;
  const orders = () => dailyOrders(fieldMissionBoard(p, at));
  expect(orders().rows.map(r => r.count)).toEqual([2, 2, 2]);
  const supply = () => orders().rows.find(r => r.order.work === "supply")!;
  const id = supply().order.id;
  const pay = { type: "supplyFieldCamp", id, progress: 0 } as const;
  expect(applyCommand(p, content, pay, { contentTimeMs: at }).ok).toBe(true);
  expect(applyCommand(p, content, pay, { contentTimeMs: at }).ok).toBe(false);
  expect(orders().available).toBe(2);
  const claim = { type: "claimFieldMission", id } as const;
  expect(applyCommand(p, content, claim, { contentTimeMs: at }).ok).toBe(true);
  expect(applyCommand(p, content, claim, { contentTimeMs: at }).ok).toBe(false);
  expect(supply().order.id).not.toBe(id);
  expect(orders().available).toBe(1);
  expect(p.gold).toBe(30);
  expect(dailyOrders(fieldMissionBoard(p, at + day)).available).toBe(0);
});

it("refreshes both orders at a wave boundary and resets weekly chests without losing lifetime progress", () => {
  const p = hero();
  const monday = at - day;
  const board = fieldMissionBoard(p, monday);
  expect(dailyOrders(board).rows).toHaveLength(2);
  expect(dailyOrders(fieldMissionBoard(p, monday + wave)).rows).toHaveLength(3);
  p.fieldMissions = { ...board.state, weekClaims: 3, totalDailyClaims: 10 };
  expect(dailyOrders(fieldMissionBoard(p, at)).canOpen).toBe(true);
  const next = fieldMissionBoard(p, board.weekEnd);
  expect(dailyOrders(next).canOpen).toBe(false);
  expect(next.state).toMatchObject({ weekClaims: 0, totalDailyClaims: 10 });
  p.fieldMissions.openedChests = 4;
  expect(dailyOrders(fieldMissionBoard(p, at)).chest).toBeUndefined();
});
