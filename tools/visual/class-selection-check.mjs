// node --import tsx tools/visual/class-selection-check.mjs after a QA build
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { parseSave } from "@emberbound/game-core";

const out = resolve("tools/smoke/out/class-selection");
await mkdir(out, { recursive: true });
const site = await preview({
  root: resolve("apps/mobile"), configFile: false, build: { outDir: process.env.EMBERBOUND_QA_DIST ?? "dist" },
  preview: { host: "127.0.0.1", port: 0 },
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, active, alternate] of [
    [320, 568, "Monk", "Ranger"], [360, 640, "Mage", "Warrior"],
    [390, 844, "Warrior", "Monk"], [412, 915, "Ranger", "Warrior"],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    page.on("pageerror", e => errors.push(e.message));
    const shot = name => page.screenshot({ path: resolve(out, width + "-" + name + ".png") });
    const button = name => page.getByRole("button", { name, exact: true });
    const portrait = name => page.locator(".class-option").filter({ hasText: name });
    const slots = async (first, second) => {
      await expect(button("Edit Active class")).toHaveAccessibleDescription(first);
      await expect(button("Edit Alternate class")).toHaveAccessibleDescription(second);
    };
    const begin = button("Begin in Greenfields");
    await page.goto("http://127.0.0.1:" + site.httpServer.address().port);
    await slots("Monk", "Mage");
    await expect(button("Edit Active class")).toHaveAttribute("aria-pressed", "true");
    // The hosted Android upgrade flow selects the Ranger using this accessible name.
    await expect(page.getByRole("button", { name: /^ranger Ranger/ })).toHaveCount(1);
    await page.waitForFunction(() => {
      const art = [...document.querySelectorAll(".class-art .portrait-window img")];
      return art.length === 4 && art.every(img => img.naturalWidth && img.getAnimations()[0]?.playState === "running");
    });
    await page.evaluate(() => document.fonts.ready);
    await shot("start");
    await portrait(active).tap();
    const other = active === "Mage" ? "Monk" : "Mage";
    await slots(active, other);
    await expect(portrait(active)).toHaveAttribute("aria-pressed", "true");
    const sparks = () => page.locator(".class-option[aria-pressed=true] .class-art")
      .evaluate(el => getComputedStyle(el, "::after").animationName);
    assert.equal(await sparks(), "class-sparks");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(sparks).toBe("none");
    await page.waitForFunction(() => [...document.querySelectorAll(".class-art .portrait-window img")]
      .every(img => img.getAnimations()[0]?.currentTime === 0 && img.getAnimations()[0].playState === "paused"));
    await button("Edit Alternate class").tap();
    await expect(portrait(other)).toHaveAttribute("aria-pressed", "true");
    await portrait(alternate).tap();
    await slots(active, alternate);
    await shot("alternate");
    await portrait(active).tap();
    await slots(alternate, active);
    await button("Edit Active class").tap();
    await portrait(active).tap();
    await slots(active, alternate);
    const name = "Ariadne Evermore";
    await page.getByLabel("Character name", { exact: true }).fill(name);
    await page.locator("#hero-name").blur();
    await page.addStyleTag({ content: ":root { --sat:24px; --sab:16px }" });
    await shot("choices");
    await expect(begin).toBeInViewport({ ratio: 1 });
    assert(await page.locator(".create").evaluate(el => el.scrollWidth <= el.clientWidth));
    assert(await page.locator(".class-art").evaluateAll(cards => cards.every(card => {
      const frame = card.querySelector(".portrait-window");
      return frame.offsetHeight <= card.clientHeight && frame.offsetWidth <= card.clientWidth;
    })), "A portrait frame is clipped");
    await begin.tap();
    for (const phase of ["created", "reloaded"]) {
      if (phase === "reloaded") await page.reload();
      await page.locator(".combat-host canvas").first().waitFor();
      const save = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(save.ok, save.reason);
      const { character } = save.profile;
      assert.equal(character.name, name);
      assert.equal(character.activeClassId, active.toLowerCase());
      assert.equal(character.alternateClassId, alternate.toLowerCase());
    }
    console.log("PASS", width, active, alternate, "selection, swaps, motion, insets, save and reload");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
