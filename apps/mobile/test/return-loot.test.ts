import type { OfflineSummary } from "@emberbound/game-core";
import { describe, expect, it } from "vitest";
import { returnLoot } from "../src/ui/returnLoot";

type Result = NonNullable<OfflineSummary["uniqueResults"]>[number];
function encounter(occurrenceId: number, outcome: Result["outcome"], baseId?: string, zoneId = "darkwood"): Result {
  return {
    occurrenceId, zoneId, outcome, uniqueId: zoneId + "-unique",
    reward: baseId ? { baseId, instanceId: occurrenceId } : undefined,
  };
}

describe("offline reward stacks", () => {
  it("counts delivered copies once even if they are also notable or featured", () => {
    const loot = returnLoot([encounter(1, "victory", "wraps"), encounter(2, "victory", "vest"),
      encounter(3, "victory", "wraps")], [{ baseId: "wraps" }, { baseId: "boots" }], "vest");
    expect(loot.exclusive).toBe(3);
    expect(loot.encounters).toHaveLength(1);
    expect(loot.encounters[0]?.wins).toBe(3);
    expect([...loot.encounters[0]!.drops]).toEqual([["wraps", 2], ["vest", 1]]);
    expect(loot.preview).toEqual(["vest", "wraps", "boots"]);
    expect(loot.other).toEqual([{ baseId: "boots" }]);
  });

  it("separates sources, retains every escape reason and bounds the preview", () => {
    const loot = returnLoot([encounter(1, "timeout"), encounter(2, "left"), encounter(3, "defeat"),
      encounter(4, "defeat"), encounter(5, "victory", "ring", "greenfields")],
    [{ baseId: "cloak" }, { baseId: "shoes" }, { baseId: "band" }]);
    expect(loot.encounters[0]).toMatchObject({ zoneId: "darkwood", wins: 0, escapes: { timeout: 1, left: 1, defeat: 2 } });
    expect(loot.encounters[1]).toMatchObject({ zoneId: "greenfields", wins: 1 });
    expect(loot.preview).toEqual(["ring", "cloak", "shoes"]);
    expect(loot.other).toHaveLength(3);
    expect(loot.exclusive).toBe(1);
  });

  it("has no fabricated items or encounters on a quiet return", () => {
    expect(returnLoot(undefined, [])).toEqual({ exclusive: 0, encounters: [], other: [], preview: [] });
  });
});
