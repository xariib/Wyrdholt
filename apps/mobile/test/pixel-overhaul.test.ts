import { describe, expect, it, vi } from "vitest";
import { BattleMarks } from "../src/render/battleMarks";
import { characterOffset } from "../src/render/characterMotion";
import { ENEMY_DESIGNS } from "../src/art/refinedEnemies";
import { isTrail } from "../src/render/trailLight";
import { residents } from "../src/art/village/residents";
import type { Brush } from "../src/art/village/ink";
import { CONTENT } from "@emberbound/game-content";

vi.mock("pixi.js", () => ({
  Graphics: class {
    visible = false;
    clear = vi.fn().mockReturnThis();
    rect = vi.fn().mockReturnThis();
    fill = vi.fn().mockReturnThis();
  },
  Texture: class {},
  Sprite: class {},
}));

describe("mobile pixel presentation", () => {
  it("maps every active campaign background and ignores unknown scenes", () => {
    for (const z of CONTENT.zones.filter((z) => !z.hidden && z.implemented)) expect(isTrail(z.background)).toBe(true);
    expect(isTrail("toString")).toBe(false);
  });
  it.each(ENEMY_DESIGNS.map((d) => d.name))(
    "anchors %s, reuses marks and suppresses them on reduced motion",
    (name) => {
      const marks = new BattleMarks(name);
      marks.draw("attack", 1, 1000, 230, false);
      expect(marks.ink.visible).toBe(true);
      expect(marks.ink.rect).toHaveBeenCalled();
      marks.draw("attack", 1, 1001, 231, false);
      expect(marks.ink.clear).toHaveBeenCalledTimes(1);
      marks.draw("attack", 1, 1002, 232, true);
      expect(marks.ink.visible).toBe(false);
      marks.draw("death", 1, 1500, 300, false);
      expect(marks.ink.visible).toBe(false);
      expect(characterOffset(name, "attack", 3, 450)).toEqual([0, 0]);
      expect(characterOffset(name, "idle", 0, 250)).toEqual([0, 0]);
    }
  );
  it("lets a wolf reach further than a caster and holds a heavy stance through the strike", () => {
    expect(characterOffset("wolf", "attack", 1, 150)[0]).toBeGreaterThan(
      characterOffset("rime_light", "attack", 1, 150)[0]
    );
    expect(characterOffset("golem", "attack", 2, 220)[0]).toBeGreaterThan(
      characterOffset("golem", "attack", 1, 150)[0]
    );
  });
  it("keeps residents on screen and follows chapter progress without random state", () => {
    const draw = (level: number, tick: number) => {
      const brush = { box: vi.fn(), line: vi.fn(), oval: vi.fn(), glow: vi.fn() };
      residents(
        brush as unknown as Brush,
        { level, width: 160, height: 244, weather: "clear", night: false, clan: true },
        tick
      );
      return brush.oval.mock.calls;
    };
    expect(draw(6, 0)).toEqual(draw(6, 0));
    expect(draw(6, 54)).not.toEqual(draw(6, 0));
    expect(draw(6, 0).length).toBeGreaterThan(draw(0, 0).length);
    for (let i = 0; i < 200; i += 5)
      for (const [x, y] of draw(6, i)) {
        expect(x > 5 && y > 5 && x < 155 && y < 242).toBe(true);
      }
  });
});
