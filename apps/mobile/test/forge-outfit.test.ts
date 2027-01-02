import { expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import {
  advanceAdventure, applyCommand, ContentIndex, createInstance, createProfile,
  prepareFight, serializeSave, startRun,
} from "@emberbound/game-core";
import { equippedAppearance, HERO_CLASSES, heroAttackName, type HeroAppearance } from "../src/art/gearSkins";
import { heroAttackKey } from "../src/art/heroAnimation";
import { refinedBodySocket, refinedReleasePoint } from "../src/art/refinedPixelArt";
import { clasp, mantle } from "../src/art/classMantles";
import { livery } from "../src/art/livery";

const content = new ContentIndex(CONTENT);
const options = { contentTimeMs: 0, recordEvents: true, offline: false };

// Check the two cloth layers on the native grid before the body and arms occlude them.
function checkCloth(look: HeroAppearance, style: "tempo" | "bulwark") {
  const coat = look.slots.chest!;
  const cut = livery(coat)!;
  const brow = livery(look.slots.head!)!;
  expect([brow.name, cut.name]).toEqual(["precision", style]);
  const swing = look.classId === "warrior" && !!look.slots.weapon;
  const hems = new Set<number>();
  // The Warrior has one cape cel per swing key. Other cuts have two torso poses.
  for (let frame = 0; frame < (swing ? 8 : 2); frame++) {
    const pixels = new Map<number, string>();
    const ctx = {
      fillStyle: "",
      fillRect(x: number, y: number, w: number, h: number) {
        if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || x + w > 128 || y + h > 128) {
          throw new Error("Cloth outside the native pixel grid");
        }
        for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) {
          pixels.set(128 * v + u, this.fillStyle);
        }
      },
    };
    const paint = ctx as CanvasRenderingContext2D;
    const strike = !swing && frame === 1;
    mantle(paint, coat, strike, false, swing ? frame : undefined);
    hems.add(Math.min(...Array.from(pixels.keys(), pos => pos % 128)));
    clasp(paint, coat, strike);
    const colors = new Set(pixels.values());
    expect(colors).toContain(cut.base);
    expect(colors).toContain(cut.colors[5]);
    expect(colors).not.toContain(brow.colors[5]);
  }
  expect(hems.size).toBeGreaterThan(1);
}

it.each(HERO_CLASSES)("keeps %s unarmed in mixed gear until the queued Forge weapon and coat both land", cls => {
  const p = createProfile(content, { name: "Rowan", activeClassId: cls,
    alternateClassId: cls === "mage" ? "monk" : "mage", masterSeed: 17, nowWallMs: 0 });
  const own = (id: string) => createInstance(p, id, { isNew: false }).id;
  const style = (slot: "head" | "chest", prefix: string) => own(CONTENT.items.find(i =>
    i.classId === cls && i.slot === slot && i.rarity === "legendary" && i.id.startsWith(prefix + "_"))!.id);
  p.equipment.head = style("head", "precision");
  p.equipment.chest = style("chest", "tempo");
  p.equipment.gloves = own("worn_grips_" + cls);
  const weapon = own(CONTENT.items.find(i => i.classId === cls && i.slot === "weapon" && i.ancient && !i.gearSetId)!.id);
  const chest = style("chest", "bulwark");
  const original = equippedAppearance(p, content);
  const run = startRun(p, content, "greenfields", "push", 0);
  advanceAdventure(p, content, 1, options);
  const { record, summary } = prepareFight(p, content, run, options);
  for (const [slot, instanceId] of [["weapon", weapon], ["chest", chest]] as const) {
    expect(applyCommand(p, content, { type: "equip", slot, instanceId }, options)).toMatchObject({ ok: true, queued: true });
  }
  advanceAdventure(p, content, summary.durationMs - run.elapsedMs - 1, options);
  expect(equippedAppearance(p, content)).toEqual(original);
  expect(prepareFight(p, content, run, options).record.build.equipment).toEqual(record.build.equipment);
  advanceAdventure(p, content, 1, options);

  const saved = serializeSave(p);
  const { build, itemInstances } = record;
  const replay = equippedAppearance(p, content, build.equipment, build.classId, itemInstances);
  const next = equippedAppearance(p, content);
  expect(replay).toEqual(original);
  expect(heroAttackName(replay)).toBe("unarmed");
  expect(replay.slots.gloves).toBeDefined();
  expect(next.slots.weapon?.classWeapon).toBe(true);
  expect(heroAttackName(next)).toBe(cls);
  expect(next.slots.gloves).toEqual(replay.slots.gloves);
  checkCloth(replay, "tempo");
  checkCloth(next, "bulwark");
  const wrist = cls === "mage" || cls === "ranger" ? "farWrist" : "nearWrist";
  for (let frame = 0; frame < 8; frame++) {
    expect(refinedReleasePoint(replay, frame)).toBeUndefined();
    expect(refinedBodySocket(next, "attack", frame, wrist).every(Number.isFinite)).toBe(true);
  }
  expect(refinedBodySocket(next, "attack", 2, wrist)).not.toEqual(refinedBodySocket(replay, "attack", 2, wrist));
  expect(heroAttackKey(next, 2)).not.toEqual(heroAttackKey(replay, 2));
  expect(heroAttackKey(next, 7)).toMatchObject({ strike: false, lean: 0, sink: 0 });
  expect(serializeSave(p)).toEqual(saved);
});
