import { describe, expect, it } from "vitest";
import { roadAttackStep } from "../src/render/characterMotion";

describe("solo road attack reach", () => {
  it.each([
    ["reed_toad", 31], ["fen_lancer", 31.5], ["mire_knight", 31.5], ["moon_heron", 30],
    ["slag_beetle", 30.5], ["coal_hound", 29], ["rivet_guard", 28.5], ["anvil_warden", 30],
    ["iron_colossus", 31.5], ["brass_ram", 29],
  ] as const)("gives %s a planted wind-up, contact and return", (sprite, edge) => {
    for (const timing of [[150,60,110,150],[60,60,60,60]] as const) {
      const wind = timing[0], hit = timing[1], end = timing.reduce<number>((a, b) => a + b, 0);
      for (const distance of [25,75,95,119]) {
        expect(roadAttackStep(sprite, -3, distance, wind * .35, timing)).toBe(-3);
        const reach = Math.max(0, distance - edge - 6);
        for (const elapsed of [wind, wind+hit/2, wind+hit]) {
          expect(roadAttackStep(sprite, 8, distance, elapsed, timing)).toBeCloseTo(reach);
        }
        expect(roadAttackStep(sprite, 0, distance, end, timing)).toBe(0);
      }
    }
  });
  it("leaves spellcasters and earlier routes unchanged", () => {
    for (const name of ["veil_moth", "mire_queen", "slime", "matron", "wolf"]) {
      expect(roadAttackStep(name, 5, 95, 160, [150,60,110,150])).toBe(5);
    }
  });
});
