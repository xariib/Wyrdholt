import { expect, it } from "vitest";
import { startGearHistory, createInstance, parseSave, serializeSave, uniqueEncounterContentValid, cloneProfile,
  previewLootCleanup, applyCommand } from "../src/index";
import { applyLootCleanup } from "../src/items/lootRules";
import { parseSave as legacyParse } from "./fixtures/schema2-codec";
import { content, newProfile } from "./helpers";

it("allows only ordered, distinct design IDs and refuses unsupported profiles", () => {
  const p = newProfile(24);
  createInstance(p,"wayfarer_wraps",{isNew:true});
  const old = serializeSave(p,0);
  const loaded = parseSave(old);
  if (!loaded.ok) throw Error(loaded.reason);
  expect(serializeSave(loaded.profile,0)).toEqual(old);
  startGearHistory(p,content);
  const saved = serializeSave(p,0);
  expect(legacyParse(saved)).toMatchObject({ok:false,reason:"newer-schema"});
  expect(parseSave(saved)).toMatchObject({ok:true,profile:{schema:11,gearHistory:["wayfarer_wraps"]}});
  for (const gearHistory of [undefined, [], ["wayfarer_wraps","wayfarer_wraps"], ["wayfarer_wraps","abc"], ["!","wayfarer_wraps"]]) {
    expect(parseSave(serializeSave({...p,gearHistory},0)).ok).toBe(false);
  }
  expect(uniqueEncounterContentValid({...p,gearHistory:["unknown","wayfarer_wraps"]}, content)).toBe(false);
  expect(parseSave(serializeSave({...p,schema:1},0)).ok).toBe(false);
});

it("commits automatic fusion designs only after confirming the current cleanup", () => {
  const p = newProfile(1042);
  p.gold=500;
  p.adventure.zones.greenfields!.cleared = true;
  startGearHistory(p,content);
  for (let n=0;n<5;n++) createInstance(p,"wayfarer_wraps",{isNew:true});
  expect(applyCommand(p,content,{type:"setLootRule",rarity:"common",action:"merge"},{contentTimeMs:0}).ok).toBe(true);
  const before=cloneProfile(p);
  const quote=previewLootCleanup(p,content);
  expect(quote.merges).toBe(1);
  expect(applyLootCleanup(p,content,"stale").ok).toBe(false);
  expect(p).toEqual(before);
  expect(applyLootCleanup(p,content,quote.key).ok).toBe(true);
  const output=p.inventory.instances[0]!.baseId;
  expect(p.gearHistory).toEqual(["wayfarer_wraps",output].sort());
  const saved=serializeSave(p,0);
  expect(applyLootCleanup(p,content,quote.key).ok).toBe(false);
  expect(serializeSave(p,0)).toBe(saved);
});
