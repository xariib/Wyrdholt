// Compare the same disposable veteran across builds at real phone widths.
import { chromium, expect } from "playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { playerFor, start } from "../fixtures/veteran.mjs";

const baseline = process.argv.includes("--baseline");
const release = process.argv.includes("--release");
const site = await adventureTestSite(resolve(process.env.EMBERBOUND_QA_DIST));
const out = resolve("tools/smoke/out/mobile-icons", baseline ? "before" : release ? "release" : "after");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, dpr] of [
    [390, 844, 1],
    [320, 568, 1],
    [360, 640, 2],
    [412, 915, 3],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      hasTouch: true,
      isMobile: true,
    });
    page.on("pageerror", (err) => errors.push(err.message));
    await page.route(/^https?:/, (route) =>
      new URL(route.request().url()).origin === site.base ? route.continue() : route.abort()
    );
    await page.addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.style.setProperty("--sab", "12px");
      })
    );
    const hero = playerFor(core, new core.ContentIndex(CONTENT), "warrior", 4001, {
      level: 40,
      rank: 25,
      rarity: "legendary",
    });
    const scenery = release && page.waitForResponse(r => r.url().endsWith("/greenfields-reference/meadow.png"));
    await openFixtureSave(page, site.base, hero, start);
    if (release) {
      await expect(page.getByRole("button", { name: "Developer tools" })).toHaveCount(0);
      await page.locator(".combat-canvas").waitFor();
      expect((await scenery).ok()).toBe(true);
      await page.waitForTimeout(500);
    }
    const nav = page.getByRole("navigation", { name: "Game navigation" });
    for (const name of ["Adventure", "Character", "Gear", "Challenges", "Menu"]) {
      const tab = nav.getByRole("button", { name, exact: true });
      await tab.tap();
      await expect(tab).toHaveAttribute("aria-current", "page");
      await page.evaluate(() => document.fonts.ready);
      const screen = page.locator("main:visible").first();
      console.log(width, name, (await screen.innerText()).trim().split(/\s+/).length, "tokens");
      await page.screenshot({ path: out + "/" + width + "-" + name + ".png", animations: "disabled", scale: "css" });
      if (!baseline) {
        expect(await screen.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        await expect(nav.getByRole("button")).toHaveCount(5);
        const icons = nav.locator(".nav-icon svg.game-symbol");
        await expect(icons).toHaveCount(5);
        await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
        // Every material must resolve in its own icon, even after switching tabs.
        expect(await icons.evaluateAll(list => list.every(svg => {
          const paint = svg.querySelector("defs [id]");
          return paint && document.getElementById(paint.id) === paint &&
            svg.querySelector(`[fill="url(#${paint.id})"]`);
        }))).toBe(true);
        const boxes = await icons.evaluateAll((list) => list.map((el) => el.getBoundingClientRect()));
        expect(new Set(boxes.map((box) => box.y)).size).toBe(1);
        expect(new Set(boxes.map((box) => box.width)).size).toBe(1);
        for (const target of await nav.getByRole("button").all()) {
          const b = await target.boundingBox(),
            icon = await target.locator(".nav-icon svg").boundingBox(),
            l = await target.locator(".nav-label").boundingBox();
          expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
          expect(icon.width).toBeLessThanOrEqual(24);
          expect(icon.y + icon.height).toBeLessThan(l.y);
          expect(l.x).toBeGreaterThanOrEqual(b.x - 1);
          expect(l.x + l.width).toBeLessThanOrEqual(b.x + b.width + 1);
          expect(l.y + l.height).toBeLessThanOrEqual(height - 12);
        }
        if (name === "Gear") {
          await expect(screen.locator(".armory-links button")).toHaveCount(3);
          await expect(screen.getByRole("button", { name: "Training Grounds" })).toHaveCount(0);
        }
      }
    }
    if (release) {
      await page.locator(".menu-screen").getByRole("button", { name: "Village", exact: true }).tap();
      await expect(page.locator(".village-map button")).toHaveCount(8);
      await page.locator(".village-map canvas").first().waitFor();
      await expect(nav.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-current", "page");
      await page.screenshot({path:out+"/"+width+"-Village.png",animations:"disabled",scale:"css"});
    }
    if (!baseline) {
      // Check the two notification badges together on the narrowest screens.
      const catalog = new core.ContentIndex(CONTENT);
      const novice = core.createProfile(catalog, {
        name: "Scout", activeClassId: "warrior", alternateClassId: "mage", masterSeed: 4002, nowWallMs: start,
      });
      novice.character.level = 2;
      novice.character.xp = catalog.levelTotals[1];
      core.createInstance(novice, "iron_vow", { isNew: true });
      await openFixtureSave(page, site.base, novice, start);
      await expect(nav.locator(".nav-badge")).toHaveCount(2);
      for (const name of ["Character", "Gear"]) {
        const tab = nav.getByRole("button", { name, exact: true });
        await expect(tab).toHaveAccessibleDescription(/.+/);
        const button = await tab.boundingBox();
        const icon = await tab.locator(".nav-icon").boundingBox();
        const badge = await tab.locator(".nav-badge").boundingBox();
        expect(badge.x).toBeGreaterThanOrEqual(icon.x + icon.width);
        expect(badge.x + badge.width).toBeLessThanOrEqual(button.x + button.width);
      }
      await nav.screenshot({ path: out + "/" + width + "-badges.png", animations: "disabled" });
    }
    await page.close();
  }
  expect(errors).toEqual([]);
} finally {
  await browser.close();
  await site.close();
}
