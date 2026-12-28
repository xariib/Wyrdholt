import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile, createTraining } from "@emberbound/game-core";
import { effectNames, sameTrainingChoice, trainingSetup } from "../src/ui/trainingModel";

const content = new ContentIndex(CONTENT);
const player = () => createProfile(content, {
  name: "Scout", activeClassId: "monk", alternateClassId: "mage", masterSeed: 15, nowWallMs: 0,
});

it("keeps the queued build, choices and opponent stable while the live character plays", () => {
  const p = player();
  const copy = createInstance(p, "apprentice_staff", { isNew: true });
  p.adventure.zones.greenfields!.bestStage = 5;
  p.pending = { activeClassId: "mage", equipment: { weapon: copy.id } };
  const setup = trainingSetup(p, content);
  expect(setup.latest?.key).toBe("zone/greenfields/4");
  expect(setup.snapshot.character.activeClassId).toBe("mage");
  expect(setup.snapshot.equipment.weapon).toBe(copy.id);
  expect(p.character.activeClassId).toBe("monk");
  expect(p.pending?.activeClassId).toBe("mage");
  p.adventure.zones.greenfields!.bestStage = 6;
  expect(setup.snapshot.adventure.zones.greenfields!.bestStage).toBe(5);
  expect(setup.choices.map(c => c.key)).not.toContain("item:" + copy.id);
});

it("groups spare copies and rejects a different copy, a replaced build or a changed owner", () => {
  const p = player();
  const item = createInstance(p, "reedweave_wraps", { isNew: true });
  const spare = createInstance(p, item.baseId, { isNew: false });
  p.savedLoadouts = { monk: { weapon: item.id } };
  const setup = trainingSetup(p, content);
  const items = setup.choices.filter(c => c.build.kind === "item");
  const swap = items.find(c => c.key === "item:" + item.id)!.build;
  expect(items.some(c => c.key === "item:" + spare.id)).toBe(false);
  const saved = setup.choices.find(c => c.key === "loadout:1")!.build;
  expect(sameTrainingChoice(setup.snapshot, p, saved)).toBe(true);
  p.savedLoadouts.monk!.weapon = spare.id;
  expect(sameTrainingChoice(setup.snapshot, p, saved)).toBe(false);
  expect(sameTrainingChoice(setup.snapshot, p, swap)).toBe(true);
  p.masterSeed++;
  expect(sameTrainingChoice(setup.snapshot, p, swap)).toBe(false);
  p.masterSeed--;
  p.inventory.instances = p.inventory.instances.filter(copy => copy.id !== item.id);
  expect(sameTrainingChoice(setup.snapshot, p, swap)).toBe(false);
});

it("uses the display names for equipped class mechanics and item effects", () => {
  const p = player();
  const weapon = CONTENT.items.find(item => item.classId === "monk" && item.slot === "weapon" && item.effect?.mechanics.length)!;
  p.equipment.weapon = createInstance(p, weapon.id, { isNew: false }).id;
  const job = createTraining(p, content, { target: { zoneId: "greenfields", stageIndex: 0 }, builds: [{ kind: "current" }], trials: 1 });
  job.step();
  const names = effectNames(content, job.result().sides[0]!.fight.record);
  expect(names.get(weapon.effect!.mechanics[0]!.id)).toBe(weapon.effect!.name);
  const tech = content.track(content.classDef("monk").masteryTrackId).techniques.find(t => t.add?.length)!;
  expect(names.get(tech.add![0]!.id)).toBe(tech.name);
});
