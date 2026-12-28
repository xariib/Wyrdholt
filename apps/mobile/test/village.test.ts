import { afterEach, expect, it, vi } from "vitest";
import { createProfile, ContentIndex } from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { lightAndWeather } from "../src/render/sky";
import { readNotes, saveNotes, type PracticeNote } from "../src/ui/village/practiceNotes";

afterEach(() => vi.unstubAllGlobals());

it("keeps local comparison labels per character and class without serializing items", () => {
  const values = new Map<string,string>();
  vi.stubGlobal("localStorage", {
    setItem: (key:string, value:string) => values.set(key, value),
    getItem: (key:string) => values.get(key),
    removeItem: (key:string) => values.delete(key),
  });
  const p = createProfile(new ContentIndex(CONTENT), { masterSeed: 11, activeClassId: "monk",
    alternateClassId: "mage", name: "Scout", nowWallMs: 0 });
  const before = JSON.stringify(p);
  const note: PracticeNote = { trials: 100, opponent: "Drake", target: "zone", sides: [
    { key: "loadout:1", label: "Iron", wins: 75, durationMs: 5200 },
    { key: "current", label: "Now", wins: 76, durationMs: 4900 },
  ] };
  expect(saveNotes(p, [note])).toBe(true);
  expect(readNotes(p)).toEqual([note]);
  expect(readNotes({ ...p, masterSeed: 12 })).toEqual([]);
  expect(readNotes({ ...p, character: { ...p.character, activeClassId: "mage" } })).toEqual([]);
  expect(saveNotes(p, [note, note, note, note])).toBe(false);
  expect(saveNotes(p, [{ ...note, trials: 1 }])).toBe(false);
  expect(readNotes(p)).toEqual([note]);
  expect(JSON.stringify(p)).toBe(before);
  const key = [...values.keys()][0]!;
  for (const raw of ["{", "[null]", '[{"sides":[null]}]', "false"]) {
    values.set(key, raw);
    expect(readNotes(p)).toEqual([]);
  }
  expect(saveNotes(p, [])).toBe(true);
  expect(values.size).toBe(0);
  vi.stubGlobal("localStorage", null);
  expect(readNotes(p)).toEqual([]);
  expect(saveNotes(p, [note])).toBe(false);
});

it("respects region, local daylight and winter without depending on combat time", () => {
  for (const hour of [0,5,6,12,18,19,23]) {
    const local = new Date(2026,11,16,hour,0);
    expect(lightAndWeather("wisp_fen", local)).toMatchObject({ cover:"fog", night:hour < 6 || hour >= 19 });
    for (const id of ["ashen","cinder_spire"]) expect(lightAndWeather(id,local).cover).toBe("clear");
  }
  for (const [month,cover] of [[11,"snow"],[6,"rain"]] as const) {
    const hour = Array.from({length:4}, (_,i) => new Date(2026, month, 16, 11, i*15));
    expect(hour.map(t => lightAndWeather("greenfields", t).cover)).toContain(cover);
    expect(hour.map(t => lightAndWeather("darkwood", t).cover)).toContain("rain");
  }
});
