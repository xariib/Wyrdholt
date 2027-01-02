import { expect, it } from "vitest";
import {
  applyCommand, cloneProfile, firstDaysReady, firstDays, firstDaysWeapons, FIRST_FIELD_EVENT, isFirstDaysOrder, isItemLocked,
  COMPANION_IDS, fieldMissionBoard, mapQuest, parseSave, PATH_DAY, RELIC_IDS, serializeSave, simulateOffline,
  verifiedCompetition, type Profile,
} from "../src";
import { recordFieldWork } from "../src/progression/fieldMissions";
import { content, newProfile, run } from "./helpers";
import { claim, command, finishPath, veteran } from "./fixtures/firstDays";

function read(p: Profile) {
  const result = parseSave(serializeSave(p, p.paths?.lastAt ?? 0));
  if (!result.ok) throw Error(result.reason);
  return result.profile;
}

it("keeps an untouched legacy profile byte-identical and requires a real objective before starting", () => {
  const p = newProfile();
  const before = serializeSave(p, 0);
  expect(firstDays(p, 30 * PATH_DAY).every(d => !d.ready)).toBe(true);
  expect(() => command(p, claim(p, 1), 30 * PATH_DAY)).toThrow("not ready");
  expect(serializeSave(p, 0)).toEqual(before);
  p.stats.fights = p.stats.victories = 3;
  command(p, claim(p, 1), FIRST_FIELD_EVENT);
  expect(read(p).schema).toBe(27);
  expect(() => command(p, claim(p, 2), FIRST_FIELD_EVENT + PATH_DAY)).toThrow("not ready");
});

it.each(["warrior", "mage", "ranger", "monk"])("lets fresh %s characters start within two minutes at 100 different seeds", cls => {
  for (let seed = 1; seed <= 100; seed++) {
    const p = newProfile(seed, cls, cls === "mage" ? "monk" : "mage");
    expect(run(p, { type: "startFarm", zoneId: "greenfields" }).ok).toBe(true);
    simulateOffline(p, content, 120_000, 120_000);
    expect(firstDays(p, 120_000)[0]!.ready, "seed " + seed).toBe(true);
    command(p, claim(p, 1), 120_000);
    expect(read(p).firstDays?.gear).toEqual(["venom_grips_" + cls]);
    expect(p.equipment).toEqual({});
  }
});

it("preserves previously earned event and Daily Chest Sparks before, during and after Seven Fires", () => {
  const p = veteran();
  const start = FIRST_FIELD_EVENT + 14 * PATH_DAY + 16 * 3_600_000;
  for (let day = 1; day <= 14; day++) {
    const now = start + (day - 1) * PATH_DAY;
    for (const order of fieldMissionBoard(p, now).orders.filter(o => o.daily && !o.claimed)) {
      recordFieldWork(p, now, order.work, order.target);
      command(p, { type: "claimFieldMission", id: order.id, specials: 1 }, now);
    }
    command(p, { type: "openDailyChest", day: Math.floor(now / PATH_DAY) }, now);
    const paid = cloneProfile(p).special!;
    command(p, claim(p, day), now);
    expect(read(p).special).toEqual(paid);
    expect(p.elderSparks).toBe(paid.eventSparks + paid.chestSparks + (day >= 7 ? 10 : 0));
    expect(verifiedCompetition(p, content, now)).toBe(true);
  }
  expect(p.special?.eventSparks).toBe(24);
  expect(p.special?.opened).toBe(14);
});

it.each([false, true])("avoids duplicates on a veteran's collections (complete=%s)", complete => {
  const p = veteran();
  const t = p.paths!.lastAt += 250 * PATH_DAY;
  Object.assign(p.paths!, { revision: 3000, waystones: 2200 });
  Object.assign(p.paths!.progress.path!, { wins:230, dailies:229, paidDay:Math.floor(t / PATH_DAY) });
  const props = () => ({ revision:p.paths!.revision, classId:p.character.activeClassId });
  for (const id of COMPANION_IDS) if (complete || id === "moonfox")
    command(p, { type:"town", input:{ ...props(), action:"buyPet", id } }, t);
  for (const id of RELIC_IDS) if (complete || id === "moonstone")
    command(p, { type:"relic", input:{ ...props(), action:"buy", id } }, t);
  const before = read(p);
  for (let day = 1; day <= 10; day++) command(p, claim(p, day), t + day * PATH_DAY);
  expect(p.paths!.waystones).toBe(before.paths!.waystones);
  expect(read(p).gold - before.gold).toBe(2000 + (complete ? 5000 : 0));
  expect(p.firstDays?.companion).toBe(complete ? undefined : COMPANION_IDS[1]);
  expect(p.firstDays?.relic).toBe(complete ? undefined : RELIC_IDS[0]);
});

it.each(["warrior", "mage", "ranger", "monk"])("takes %s through every chapter, including long breaks, reload and a class weapon choice", cls => {
  let p = veteran(cls);
  const start = p.clock.lastSettledWallMs;
  const midnight = (Math.floor(start / PATH_DAY) + 1) * PATH_DAY;
  const before = cloneProfile(p);
  const choice = ["warrior", "mage", "ranger", "monk"].indexOf(cls);
  for (let day = 1; day <= 14; day++) {
    const at = day === 1 ? start : day === 2 ? midnight : start + 40 * PATH_DAY;
    expect(firstDaysReady(p,at)).toBe(firstDays(p,at).some(row=>row.ready));
    if (day === 2) {
      expect(firstDaysReady(p,at-1)).toBe(false);
      expect(firstDays(p, at - 1)[1]!.ready).toBe(false);
      expect(() => command(p, claim(p, day), at - 1)).toThrow("not ready");
    }
    if (day === 5) {
      expect(() => command(p, { type: "firstDays", input: { action: "claim", day, classId: cls,
        revision: p.paths!.revision, weapon: "kingsfall" } }, at)).toThrow();
      expect(firstDaysWeapons(cls).map(id => content.item(id).rarity)).toEqual(Array(4).fill("epic"));
    }
    const request = claim(p, day, choice);
    command(p, request, at);
    const committed = serializeSave(p, at);
    expect(() => command(p, request, at)).toThrow();
    expect(() => command(p, claim(p, day), at)).toThrow();
    expect(serializeSave(p, at)).toBe(committed);
    p = read(p);
    expect(p.firstDays?.days.length).toBe(day);
  }
  expect(p.firstDays?.companion).toBe("moonfox");
  expect(p.firstDays?.relic).toBe("moonstone");
  expect(p.firstDays?.firstlight).toBe(true);
  expect(p.town?.companions).toContain("moonfox");
  expect(p.relics?.owned).toContain("moonstone");
  expect(mapQuest(p)?.ready).toBe(false);
  expect(p.gold - before.gold).toBe(3800);
  expect(p.forgeScrap).toBe(50);
  expect(p.aetherDust! - before.aetherDust!).toBe(28);
  expect(p.elderSparks).toBe(10);
  expect(p.special?.eventSparks).toBe(0);
  expect(p.paths?.waystones).toBe(before.paths?.waystones);
  expect(p.paths?.wyrdsteel).toBe(before.paths?.wyrdsteel);
  expect(p.equipment).toEqual(before.equipment);
  expect(p.inventory.instances.slice(-3).map(copy => {
    expect(isItemLocked(p, copy.id)).toBe(true);
    const def = content.item(copy.baseId);
    expect(def.classId).toBe(cls);
    return def.rarity;
  })).toEqual(["epic", "epic", "legendary"]);
  expect(p.firstDays?.gear[1]).toBe(firstDaysWeapons(cls)[choice]);
  const toggle = { type: "firstDays", input: { action: "firstlight", enabled: false, revision: p.paths!.revision } } as const;
  command(p, toggle, p.paths!.lastAt);
  expect(read(p).firstDays?.firstlight).toBe(false);
  expect(firstDays(p, p.paths!.lastAt).every(row => row.collected && !row.ready)).toBe(true);
});

it("queues a gift after a paid map, preserving its old victory baseline and requiring a new victory", () => {
  const p = veteran();
  const start = p.clock.lastSettledWallMs;
  const map = (action: "map" | "claim", time: number) => command(p, { type: "relic", input: {
    revision: p.paths!.revision, classId: p.character.activeClassId, action,
  } }, time);
  map("map", start);
  const ticket = structuredClone(p.relics!.map!);
  const wallet = p.paths!.waystones;
  for (let day = 1; day <= 4; day++) command(p, claim(p, day), start + day * PATH_DAY);
  expect(read(p).relics?.map).toEqual(ticket);
  expect(p.paths!.waystones).toBe(wallet);
  const time = finishPath(p, ticket.id, start + 5 * PATH_DAY);
  map("claim", time);
  expect(read(p).relics?.history).toEqual([ticket]);
  expect(mapQuest(p)?.ready).toBe(false);
  expect(() => map("claim", time)).toThrow();
  const end = finishPath(p, p.relics!.map!.id, time);
  map("claim", end);
  expect(read(p).relics?.finds).toHaveLength(2);
  expect(p.relics?.map).toBeUndefined();
});

it("rejects forged identities, counters, skipped goals, early days and wallet overflow without payment", () => {
  const p = veteran();
  const now = p.clock.lastSettledWallMs;
  const order = { action: "claim", day: 1, revision: p.paths!.revision, classId: "warrior" };
  for (const forged of [{ ...order, amount: 10 }, { ...order, day: 5 }, { ...order, weapon: "iron_vow" },
    { ...order, day: 0 }, { ...order, day: 15 }, { ...order, day: 5, weapon: "gale_bow" }]) expect(isFirstDaysOrder(forged)).toBe(false);
  expect(() => command(p, claim(p, 2), now)).toThrow();
  command(p, claim(p, 1), now);
  p.gold = Number.MAX_SAFE_INTEGER;
  const before = cloneProfile(p);
  expect(applyCommand(p, content, claim(p, 2), { contentTimeMs: now + PATH_DAY }).ok).toBe(false);
  expect(p).toEqual(before);
  p.gold = 0;
  for (let day = 2; day <= 7; day++) command(p, claim(p, day), now + 10 * PATH_DAY);
  for (const alter of [
    (x: Profile) => { x.firstDays!.days[6] = x.firstDays!.days[0]!; },
    (x: Profile) => { x.elderSparks!++; },
    (x: Profile) => { x.firstDays!.gear[1] = "kingsfall"; },
    (x: Profile) => { x.firstDays!.firstlight = true; },
    (x: Profile) => { x.town!.companions = []; },
    (x: Profile) => { x.firstDays!.mapIndex = 23; },
    (x: Profile) => { delete x.firstDays; },
    (x: Profile) => { x.schema = 26; },
  ]) {
    const bad = cloneProfile(p);
    alter(bad);
    expect(() => read(bad)).toThrow();
  }
});
