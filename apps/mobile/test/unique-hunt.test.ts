import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile, serializeSave } from "@emberbound/game-core";
import { creditUniqueEncounterTime } from "../../../packages/game-core/src/adventure/unique";
import { uniqueHunt } from "../src/ui/collection/uniqueHunt";
import { returnFind } from "../src/ui/returnFind";

const content = new ContentIndex(CONTENT);
const hero = () => createProfile(content, { activeClassId: "monk", alternateClassId: "mage",
  name: "Scout", masterSeed: 76, nowWallMs: 0 });
const pool = content.uniqueRewardPool("darkwood", "monk");
const target = content.item(pool[0]!);

it("features a newly delivered tracked copy, never an old, future or wrong-class copy", () => {
  const p = hero();
  const add = (id: string) => createInstance(p, id, { isNew: true }).id;
  const old = add(target.id);
  const fallback = add(pool[1]!);
  const otherClass = content.uniqueRewardPool("darkwood", "mage")[0]!;
  add(otherClass);
  const copy = add(target.id);
  const end = p.inventory.nextInstanceId;
  const find = (trackedId: string, last = end, delivered: number[] = []) =>
    returnFind(p, content, fallback, last, new Set(delivered), trackedId);
  expect(find(target.id, copy)).toMatchObject({ instanceId: fallback, tracked: false });
  expect(find(otherClass)).toMatchObject({ instanceId: fallback, tracked: false });
  expect(find(target.id)).toMatchObject({ instanceId: copy, tracked: true, duplicate: false });
  expect(find(target.id, copy, [old])).toMatchObject({ instanceId: old, tracked: true });
  p.equipment[target.slot] = old;
  expect(find(target.id)).toMatchObject({ instanceId: copy, tracked: true, duplicate: true, hint: "Spare copy" });
});

it("distinguishes region and class finds from repeated copies, misses and current ownership", () => {
  const p = hero();
  p.discoveries = {
    [pool[1]!]: { copies: 4, misses: 0 },
    [pool[2]!]: { copies: 0, misses: 1 },
    [content.uniqueRewardPool("darkwood", "mage")[0]!]: { copies: 1, misses: 0 },
    [content.uniqueRewardPool("greenfields", "monk")[0]!]: { copies: 1, misses: 0 },
  };
  for (const id of [pool[1]!, pool[3]!, pool[3]!]) createInstance(p, id, { isNew: false });
  const save = serializeSave(p, 0);
  expect(uniqueHunt(p, content, target)).toMatchObject({ count: 10, found: 2, remaining: 60 });
  expect(serializeSave(p, 0)).toEqual(save);
  expect(uniqueHunt(p, content, content.snapshot.items.find(i => !i.uniqueEncounterId)!)).toBeNull();
});

it("uses global credit after victories and rounds up until the next roll, with no promise of a sighting", () => {
  const p = hero();
  const credit = (zone: string, ms: number) => creditUniqueEncounterTime(p, content, zone, ms,
    { offline: true, contentTimeMs: 0 }, "monk");
  credit("greenfields", 37555);
  expect(uniqueHunt(p, content, target)).toMatchObject({ credit: 37555, remaining: 23 });
  credit("darkwood", 22444);
  expect(uniqueHunt(p, content, target)?.remaining).toBe(1);
  credit("darkwood", 1);
  expect(p.uniqueEncounters?.rollIndex).toBe(1);
  expect(uniqueHunt(p, content, target)).toMatchObject({ credit: 0, remaining: 60 });
});
