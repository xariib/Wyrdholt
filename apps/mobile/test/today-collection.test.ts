import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile } from "@emberbound/game-core";
import { SLOT_ORDER, type SlotId } from "@emberbound/shared-types";
import { totalNew } from "../src/ui/gearModel";
import { inventoryGroups, inventorySets, setCoverage } from "../src/ui/inventoryModel";
import { todayCollection } from "../src/ui/todayCollection";

const content = new ContentIndex(CONTENT);
function fixture(activeClassId = "monk") {
  const p = createProfile(content, {
    name: "Oak", activeClassId, alternateClassId: activeClassId === "mage" ? "monk" : "mage",
    masterSeed: 52, nowWallMs: 0,
  });
  const sets = inventorySets(content, activeClassId);
  const piece = (setId: string, slot: SlotId, tier = 0) =>
    sets.find(set => set.id === setId)!.pieces.filter(item => item.slot === slot)[tier]!.id;
  const add = (id: string, isNew = true) => createInstance(p, id, { isNew });
  return { p, piece, add };
}

describe("Today collection", () => {
  it.each(["warrior", "mage", "ranger", "monk"])("matches Inventory for %s without reviewing gear", classId => {
    const { p, piece, add } = fixture(classId);
    p.equipment.weapon = add(piece("tempo", "weapon"), false).id;
    p.pending = { equipment: { weapon: add(piece("tempo", "weapon", 1)).id } };
    add(piece("tempo", "weapon", 1));
    add(piece("tempo", "chest"));
    const other = inventorySets(content, p.character.alternateClassId).find(set => set.id === "tempo")!;
    add(other.pieces.find(item => item.slot === "ring")!.id);
    const before = structuredClone(p);
    const result = todayCollection(p, content);
    expect(result).toEqual({ newCount: 3, closest: {
      id: "tempo", name: "Tempo", owned: 2, total: 6, missing: ["Head", "Gloves", "Boots", "Ring"],
    } });
    expect(result.newCount).toBe(totalNew(p, content));
    expect(result.closest?.owned).toBe(setCoverage(inventoryGroups(p, content), "tempo").filter(row => row.owned).length);
    expect(p).toEqual(before);
  });

  it("uses catalog order for ties and skips completed and unstarted sets", () => {
    const { p, piece, add } = fixture();
    expect(todayCollection(p, content)).toEqual({ newCount: 0 });
    add(piece("tempo", "head"), false);
    add(piece("precision", "head"), false);
    expect(todayCollection(p, content).closest?.id).toBe("precision");
    const remaining = SLOT_ORDER.filter(slot => slot !== "head" && slot !== "ring");
    for (const slot of remaining) add(piece("tempo", slot), false);
    expect(todayCollection(p, content).closest?.id).toBe("tempo");
    add(piece("tempo", "ring"), false);
    expect(todayCollection(p, content).closest?.id).toBe("precision");
    for (const slot of remaining) add(piece("precision", slot), false);
    expect(todayCollection(p, content).closest?.missing).toEqual(["Ring"]);
    add(piece("precision", "ring"));
    expect(todayCollection(p, content)).toEqual({ newCount: 1 });
  });

  it("counts standalone gear, ignores history, inactive bindings and non-playable catalog entries", () => {
    const { p, piece, add } = fixture();
    const removed = add(piece("tempo", "weapon"));
    p.inventory.instances = p.inventory.instances.filter(copy => copy.id !== removed.id);
    add("fallowstep_boots").boundClassId = "mage";
    add("fallowstep_boots").boundClassId = "monk";
    add("linen_hood");
    add("unknown_item");
    expect(todayCollection(p, content)).toEqual({ newCount: 1 });
  });
});
