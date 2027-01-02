import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile } from "@emberbound/game-core";
import {
  bestiaryIndex, bestiaryMatches, encounterHint, habitatProgress, rareProgress, stageRanges, stageSources,
} from "../src/ui/collection/bestiaryModel";
import { bossGuide } from "../src/ui/components/BossTell";

const content = new ContentIndex(CONTENT);
const { regions, creatures } = bestiaryIndex(content);
const player = () => createProfile(content, {
  activeClassId: "monk", alternateClassId: "mage", name: "Scout", masterSeed: 98, nowWallMs: 0,
});
const find = (name: string, region = "") => bestiaryMatches(creatures, region, name)[0]!;

it("lists every playable archetype once and keeps all eleven unique encounters", () => {
  expect(regions).toHaveLength(11);
  expect(creatures).toHaveLength(58);
  expect(new Set(creatures.map(c => c.id)).size).toBe(creatures.length);
  expect(bestiaryMatches(creatures, "", "unique encounter")).toHaveLength(11);
  expect(bestiaryMatches(creatures, "test_grounds", "")).toEqual([]);
  for (const zone of regions) {
    const matches = bestiaryMatches(creatures, zone.id, "");
    const expected = new Set(zone.stages.flatMap(stage => stage.floodEnemies ?? stage.enemies));
    expected.add(zone.uniqueEncounter!.id);
    expect(new Set(matches.map(row => row.creature.id))).toEqual(expected);
    for (const { creature, habitat } of matches) {
      expect(habitat.stages).toEqual(zone.stages.filter(stage => stage.enemies.includes(creature.id) || stage.floodEnemies?.includes(creature.id)));
      if (creature.enemy) expect(encounterHint(creature.enemy, habitat)).toBeTruthy();
    }
  }
});

it("links the final guard and the single magic strike to the same chapter", () => {
  const { creature, habitat } = find("Aldren","worldtree");
  expect(habitat.stages.map(s => s.index)).toEqual([19]);
  expect(encounterHint(creature.enemy!,habitat)).toContain("50% HP");
  expect(bossGuide(content,"worldtree",19)).toMatchObject({
    icon:"last_root", effect:expect.stringContaining("18%"), counter:expect.stringContaining("70%"),
  });
  expect(bossGuide(content,"worldtree",14)).toBeUndefined();
});

it("includes flood-only appearances and keeps the boss warning in reach", () => {
  const { creature, habitat } = find("Shoal Ray");
  expect(habitat.stages.map(s => s.index)).toEqual(Array.from({length:19},(_,i)=>i));
  expect(encounterHint(creature.enemy!,habitat)).toContain("high tide");
  expect(bossGuide(content,"sunken_kingdom",19)).toMatchObject({icon:"tidal_surge"});
});

it("distinguishes an elite from the common wolf accompanying it and a boss from its support", () => {
  const { habitat } = find(" Field Wolf ");
  expect(habitat.kind).toBe("Common");
  expect(stageRanges(habitat.stages)).toBe("4, 6–7, 9–11, 14, 16, 18–19");
  expect(find("thornback boar").habitat.kind).toBe("Elite");
  expect(find("Matron's Brood").habitat.kind).toBe("Boss ally");
  expect(find("Elder Root").habitat.kind).toBe("Boss");
  expect(find("Harvest Hart").habitat.kind).toBe("Rare");
});

it("changes the habitat and tactics for shared species without carrying special attacks into other zones", () => {
  expect(find("Basalt Golem", "ashen_mountains").habitat.kind).toBe("Common");
  expect(find("Basalt Golem", "cinder_spire").habitat.kind).toBe("Elite");
  for (const [boss, home, other] of [["Hollow Matron", "darkwood", "wisp_fen"], ["Caldera Drake", "ashen_mountains", "cinder_spire"]] as const) {
    const fight = (region: string) => find(boss, region).habitat.stages[0]!.index;
    expect(bossGuide(content, home, fight(home))).toBeDefined();
    expect(bossGuide(content, other, fight(other))).toBeUndefined();
  }
});

it("searches live class drops, behavior, damage type, title and region", () => {
  const zone = content.zone("greenfields");
  for (const pool of Object.values(zone.uniqueEncounter!.classLootPools!)) {
    for (const item of pool) expect(find(content.item(item).name).creature.id).toBe("harvest_hart");
  }
  expect(find("gather speed").creature.name).toBe("Harvest Hart");
  expect(bestiaryMatches(creatures, "darkwood", "physical").every(e => e.creature.enemy?.damageType === "physical")).toBe(true);
  expect(find("  WISP FEN ").habitat.zone.id).toBe("wisp_fen");
  expect(bestiaryMatches(creatures, "wisp_fen", "harvest hart")).toEqual([]);
});

it("reports reached stages separately from first clears and never writes an encounter history", () => {
  const p = player();
  const root = find("Elder Root").habitat;
  expect(habitatProgress(p, find("gloom spider").habitat).unlocked).toBe(false);
  expect(habitatProgress(p, find("meadow slime").habitat)).toMatchObject({ unlocked: true, reached: 0, canFarm: true });
  expect(habitatProgress(p, find("Harvest Hart").habitat).canFarm).toBe(true);
  p.adventure.zones.greenfields!.bestStage = 20;
  const before = JSON.stringify(p);
  expect(habitatProgress(p, root)).toMatchObject({ reached: 20, canFarm: false, cleared: false });
  expect(JSON.stringify(p)).toBe(before);
  p.adventure.zones.greenfields!.cleared = true;
  expect(habitatProgress(p, root)).toMatchObject({ cleared: true, canFarm: true });
});

it("uses discovered pieces rather than copies or possessions, and never reports another enemy's result", () => {
  const p = player(), zone = content.zone("darkwood");
  const [a, b] = content.uniqueRewardPool(zone.id, "monk");
  p.discoveries = { [a!]: { copies: 4, misses: 0 }, [b!]: { copies: 0, misses: 3 } };
  p.uniqueEncounters = { rollIndex: 2, eligibleMs: 0, active: null, lastResult: {
    occurrenceId: 2, zoneId: zone.id, uniqueId: zone.uniqueEncounter!.id, outcome: "timeout",
  } };
  expect(rareProgress(p, content, zone)).toEqual({ found: 1, total: 10, last: "timeout" });
  expect(rareProgress(p, content, content.zone("greenfields"))).toEqual({ found: 0, total: 10, last: undefined });
  p.character.activeClassId = "mage";
  expect(rareProgress(p, content, zone).found).toBe(0);
});

it("separates the normal, elite and boss loot tables including short-fight scaling", () => {
  const [normal, elite] = stageSources(find("Field Wolf").habitat, content);
  expect(normal!.table.id).toBe("greenfields_farm");
  expect(normal!.fullChanceMs).toBe(CONTENT.config.lootFullChanceMs);
  expect(elite!.table.id).toBe("greenfields_elite");
  expect(elite!.ranges).toBe("10");
  expect(elite!.fullChanceMs).toBe(0);
  expect(stageSources(find("Elder Root").habitat, content)[0]!.table.id).toBe("greenfields_boss");
  expect(stageSources(find("Harvest Hart").habitat, content)).toEqual([]);
});
