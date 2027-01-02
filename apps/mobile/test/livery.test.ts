import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { gearSkin, HERO_CLASSES, type HeroClass } from "../src/art/gearSkins";
import { enamelInlay, livery } from "../src/art/livery";

function sample(cls: HeroClass, slot: "head" | "chest", style: string, rarity: string) {
  const item = CONTENT.items.find(i => i.classId === cls && i.slot === slot && i.rarity === rarity &&
    i.id.startsWith(style + "_"));
  return livery(gearSkin(item!, cls))!;
}

function render(cut: ReturnType<typeof sample>) {
  const data = new Uint8ClampedArray(64 * 64 * 4);
  // A brow slit crosses the inlay. All its original transparent pixels must remain empty.
  const [x, y] = cut.socket;
  for (let i = 3; i < data.length; i += 4) {
    if (Math.floor(i / 256) !== y) data[i] = 255;
  }
  enamelInlay({ width: 64, height: 64, data } as ImageData, cut);
  expect(data.subarray(y * 256, (y + 1) * 256).every(n => n === 0)).toBe(true);
  expect(data[(y + 1) * 256 + x * 4]).toBeGreaterThan(0);
  return data;
}

describe("fitted enamel and mantle details", () => {
  it.each(HERO_CLASSES)("matches the %s helmet and coat, retaining the sockets on promotion", cls => {
    for (const style of ["precision", "tempo", "bulwark"]) {
      for (const rarity of ["rare", "epic", "legendary", "mythic"]) {
        const helmet = sample(cls, "head", style, rarity);
        const coat = sample(cls, "chest", style, rarity);
        expect(helmet.name).toBe(style);
        expect(coat.name).toBe(style);
        expect(helmet.colors).toEqual(coat.colors);
        for (const cut of [helmet, coat]) {
          const image = render(cut);
          if (rarity !== "mythic") continue;
          const plain = sample(cls, cut === helmet ? "head" : "chest", style, "legendary");
          expect(cut.socket).toEqual(plain.socket);
          const base = render(plain);
          // The sunmetal surround is larger than the original 13px brooch.
          expect(image.some((n, i) => n !== base[i] && Math.abs((i >> 2) % 64 - cut.socket[0]) > 6)).toBe(true);
        }
      }
    }
    for (const slot of ["head", "chest"] as const) {
      const cut = sample(cls, slot, slot === "head" ? "cinder_crown" : "last_light_vest", "mythic");
      expect(cut.name).toBe("mythic");
      render(cut);
    }
  });

  it("preserves named dyes, regional marks and equipment outside the wardrobe", () => {
    for (const cls of HERO_CLASSES) {
      for (const item of CONTENT.items.filter(i => i.classId === cls)) {
        const skin = gearSkin(item, cls);
        if (skin.dyed || skin.quarryMark || skin.tier < 2 || !["head", "chest"].includes(skin.slot)) {
          expect(livery(skin), item.id).toBeUndefined();
        }
      }
    }
  });
});
