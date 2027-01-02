import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { REFINED_CLASSES, RIFT_GEAR_SOURCES, refinedGearFamilies, wardrobeFamilies } from "../src/art/refinedPixelSources";
import { gearSkin } from "../src/art/gearSkins";
import { THORNBOUND_ART } from "../src/art/thornbound";

beforeEach(() => vi.resetModules());
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
function fakeImages() {
  class FakeImage {
    static all: FakeImage[] = [];
    onload: (() => void) | null = null; onerror: (() => void) | null = null;
    src = ""; naturalWidth = 1; naturalHeight = 1;
    constructor() { FakeImage.all.push(this); }
  }
  vi.stubGlobal("Image", FakeImage); return FakeImage.all;
}
describe("refined pixel artwork", () => {
  it("assigns every named class item its own illustrated cell", () => {
    for (const cls of REFINED_CLASSES) {
      const families = [...refinedGearFamilies(cls), ...wardrobeFamilies(cls), ...Object.keys(RIFT_GEAR_SOURCES), THORNBOUND_ART];
      expect(new Set(families).size).toBe(92);
      for (const { family } of Object.values(RIFT_GEAR_SOURCES)) expect(refinedGearFamilies(cls)).toContain(family);
      const items = CONTENT.items.filter(i => i.classId === cls).map(i => gearSkin(i, cls).illustration);
      expect(families.sort()).toEqual([...new Set(items)].sort());
    }
  });
  it("shares concurrent requests and releases failed source images", async () => {
    const images = fakeImages(), art = await import("../src/art/refinedPixelAssets");
    const results = Promise.allSettled([art.loadRefinedHero("warrior"), art.loadRefinedHero("warrior"), art.loadRefinedHero("mage")]);
    // The optional Warrior kit is requested once with the five shared/base atlases.
    const sources = images.map(image => image.src.split("/").at(-1)).sort();
    expect(sources).toEqual(["mage-gear-v1.png", "mage-wardrobe.png", "poses-v1.png",
      "warrior-darkwood-kit.png", "warrior-gear-v1.png", "warrior-wardrobe.png"]);
    images.forEach(i => i.onerror?.());
    expect((await results).every(r => r.status === "rejected")).toBe(true);
    expect(art.refinedReady("warrior")).toBe(false); expect(art.refinedDecodedBytes()).toBe(0);
    expect(images.every(i => i.src === "")).toBe(true);
  });
  it("rejects malformed dimensions and permits a retry", async () => {
    const images = fakeImages(), art = await import("../src/art/refinedPixelAssets");
    const first = expect(art.loadRefinedHero("monk")).rejects.toThrow("Invalid refined pixel atlas");
    images.forEach(i => i.onload?.()); await first;
    const retry = expect(art.loadRefinedHero("monk")).rejects.toThrow("unavailable");
    expect(images).toHaveLength(6); images.slice(3).forEach(i => i.onerror?.()); await retry;
  });
  it("times out missing images so artwork cannot block play", async () => {
    vi.useFakeTimers(); fakeImages(); const art = await import("../src/art/refinedPixelAssets");
    const failure = expect(art.loadRefinedHero("ranger")).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(10000); await failure;
    expect(art.refinedReady("ranger")).toBe(false); expect(art.refinedDecodedBytes()).toBe(0);
  });
});
