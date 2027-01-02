import { expect, it, vi } from "vitest";
import { Container, Sprite, Texture } from "pixi.js";
import { WORLD_EVENTS } from "@emberbound/game-core";
import { ENEMY_DESIGNS } from "../src/art/refinedEnemies";
import { validateArt } from "../src/art/types";
import { crestSockets, trophyId, worldTrophies } from "../src/art/worldTrophies";
import { WorldTrophy } from "../src/render/worldTrophy";
import type { TextureBank } from "../src/render/textures";

it("keeps all six event strips distinct and within 72 KiB per encounter", () => {
  expect(validateArt(worldTrophies)).toEqual([]);
  expect(new Set(worldTrophies.map(sheet => sheet.file)).size).toBe(6);
  for (const event of WORLD_EVENTS) {
    const sheet = worldTrophies.find(t => t.id === trophyId(event.id))!;
    expect(sheet.atlasWidth * sheet.atlasHeight * 4).toBeLessThanOrEqual(72 * 1024);
    expect(sheet.frames).toHaveLength(8);
  }
});

it("leaves other variant finishes alone, including hidden guardians", () => {
  const root = new Container(), aura = new Sprite();
  root.addChild(aura);
  const optional = vi.fn();
  for (const material of [undefined, "ancient", "secret_path"] as const) {
    expect(WorldTrophy.mount("slime", material, { optional } as unknown as TextureBank, root, aura)).toBeUndefined();
  }
  expect(optional).not.toHaveBeenCalled();
  expect(root.children).toEqual([aura]);
  root.destroy({ children: true });
});

it("pins the rear ornament to every public creature and freezes its cloth in quiet mode", () => {
  const asset = worldTrophies[0]!;
  const frames = asset.frames.map(() => ({ normal: new Texture() }));
  const strip = { asset, frames, scale: .5, width: 48, height: 48, anchorX: 27, anchorY: 16 };
  for (const { name } of ENEMY_DESIGNS) {
    const root = new Container(), rear = new Sprite(), aura = new Sprite(), body = new Sprite();
    root.addChild(rear, aura, body);
    const optional = vi.fn().mockReturnValueOnce(undefined).mockReturnValue(strip);
    const prop = WorldTrophy.mount(name, "bloodMoon", { optional } as unknown as TextureBank, root, aura)!;
    const crest = root.children[1] as Sprite;
    expect(crest.visible).toBe(false);
    prop.sample("idle", 0, 270, false);
    expect(crest.texture).toBe(frames[2]!.normal);
    expect(crest.visible).toBe(true);
    expect([crest.x * 2, crest.y * 2]).toEqual(crestSockets[name]);
    prop.sample("attack", 1, 675, false);
    expect(crest.texture).toBe(frames[5]!.normal);
    expect(crest.x * 2).toBeLessThan(crestSockets[name][0]);
    prop.sample("idle", 0, 1079, true);
    expect(crest.texture).toBe(frames[0]!.normal);
    prop.sample("death", 3, 1200, false);
    expect(crest.visible).toBe(false);
    expect(optional).toHaveBeenCalledTimes(2);
    expect(root.children).toEqual([rear, crest, aura, body]);
    root.destroy({ children: true });
  }
  for (const frame of frames) frame.normal.destroy(false);
});
