import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile, serializeSave, targetsFor } from "@emberbound/game-core";
import { gearIndex, gearRecords } from "../src/ui/collection/gearBookModel";

const content = new ContentIndex(CONTENT);
const player = () => createProfile(content, {
  activeClassId: "monk", alternateClassId: "mage", name: "Scout", masterSeed: 98, nowWallMs: 0,
});

it("indexes each class's distinct live designs and regional drops at this level", () => {
  const designs = new Set<string>();
  for (const id of ["warrior", "monk", "mage", "ranger"]) {
    const rows = gearIndex(content, id, 40);
    expect(rows).toHaveLength(363);
    const forged=rows.filter(row=>row.kind==="ancient");
    expect(forged).toHaveLength(26);
    expect(forged.every(row=>row.regions.length===0&&row.search.includes("ancient forge"))).toBe(true);
    for (const { item, regions, search } of rows) {
      expect(item.classId).toBe(id);
      expect(search).toContain(item.name.toLowerCase());
      if (item.uniqueZoneId) expect(regions).toEqual([item.uniqueZoneId]);
      if (item.promotionBase && item.rarity !== "mythic") expect(regions).toEqual([]);
      designs.add(item.id);
    }
  }
  expect(designs.size).toBe(1452);
});

it("keeps historical rewards separate from misses, copies and promotions without touching the save", () => {
  const p = player();
  const [past, pending] = targetsFor(content, "wisp_fen", "monk");
  const index = gearIndex(content, "monk", 1);
  const piece = index.find(r => r.item.rarity === "uncommon")!.item;
  p.discoveries = { [past!.id]: { copies: 1, misses: 0 }, [pending!.id]: { copies: 0, misses: 7 } };
  for (let i=0; i<2; i++) createInstance(p, piece.id, { isNew: false });
  const before = serializeSave(p, 0);
  const entries = gearRecords(index, p);
  expect(entries.filter(entry => entry.found)).toHaveLength(2);
  expect(entries.find(e => e.item === past)).toMatchObject({ found:true, owned:0 });
  expect(entries.find(e => e.item === pending)).toMatchObject({ found:false, owned:0 });
  expect(entries.find(e => e.item === piece)).toMatchObject({ found:true, owned:2 });
  expect(entries.filter(e => e.item.promotionBase === past!.id).some(e => e.found)).toBe(false);
  expect(gearRecords(gearIndex(content, "mage", 1), p).every(e => !e.found)).toBe(true);
  expect(serializeSave(p, 0)).toEqual(before);
});
