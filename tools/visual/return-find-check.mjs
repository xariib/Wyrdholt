// Real catch-up and equipment on a dedicated browser site with disposable saves.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, applyCommand, createProfile, parseSave } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const out = resolve("tools/smoke/out/return-find");
await mkdir(out, { recursive: true });
const site = await adventureTestSite(process.argv[2]);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
const now = Date.UTC(2026, 11, 16, 19);
const content = new ContentIndex(CONTENT);
try {
  for (const [width, height, hours] of [[320, 568, 26], [360, 640, 12.5], [390, 844, 1], [412, 915, 0.02],
    [360, 640, 24], [320, 568, 48]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    page.on("pageerror", e => errors.push(e.message));
    const then = now - hours * 3600000;
    const p = createProfile(content, { activeClassId: "monk", alternateClassId: "mage", name: "Scout", masterSeed: 76, nowWallMs: then });
    assert(applyCommand(p, content, { type: "startPush", zoneId: "greenfields" }, { contentTimeMs: then }).ok);
    await openFixtureSave(page, site.base, p, now);
    const report = page.getByRole("dialog", { name: "Offline rewards" });
    await expect(report).toBeVisible({ timeout: 60000 });
    const button = name => page.getByRole("button", { name, exact: true });
    await expect(report.locator(".return-mastery-xp")).toContainText("Mastery XP");
    await expect(report.getByRole("button",{name:/^(Compare|Review) /})).toHaveCount(0);
    await expect(report).toContainText("Greenfields");
    if (hours > 24) await expect(report).toContainText("24h cap");
    await page.screenshot({ path: resolve(out, width + ([24,48].includes(hours) ? "-" + hours + "h" : "") + "-summary.png") });
    await expect(button("Continue")).toBeInViewport({ ratio: 1 });
    assert(await report.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await report.getByRole("button", { name: "All rewards" }).tap();
    const details = page.getByRole("dialog", { name: "All rewards" });
    await expect(details.getByTestId("offline-items")).toBeVisible();
    await expect(details.getByText(/\d+ defeats?$/)).toBeVisible();
    if (hours > 24) await expect(details).toContainText("24h 0m rewarded");
    await details.getByRole("button", { name: "Back" }).tap();
    await expect(details).toHaveCount(0);
    await expect(button("Continue")).toBeInViewport({ ratio: 1 });
    if (hours === 48) {
      await button("Push · Retry Greenfields").tap();
      await expect(report).toHaveCount(0);
      const parsed = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(parsed.ok && parsed.profile.adventure.activity === "push");
    } else if (hours === 24) {
      const gear = report.getByRole("button", { name: /^Gear · Compare / });
      await expect(gear).toBeInViewport({ ratio: 1 });
      const name = (await gear.getAttribute("aria-label")).split(" · ")[1].slice("Compare ".length);
      await gear.tap();
      await expect(button("Equip " + name)).toBeVisible();
    } else if (hours >= 1) {
      await button("All rewards").tap();
      await details.getByRole("button",{name:"Review new gear"}).tap();
      const inventory = page.getByRole("dialog",{name:"Gear inventory"});
      const compare = inventory.getByRole("button",{name:/^Compare /}).first();
      await expect(compare).toBeVisible();
      const name = (await compare.getAttribute("aria-label")).slice("Compare ".length);
      await compare.tap();
      await button("Equip " + name).tap();
      await button("Retry Greenfields").tap();
      await expect(page.locator(".adventure-screen")).toBeVisible();
      const parsed = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(parsed.ok);
      const hero = parsed.profile;
      assert.equal(hero.adventure.activity, "push");
      assert(hero.inventory.instances.some(i => hero.equipment[content.item(i.baseId).slot] === i.id && content.item(i.baseId).name === name));
    } else {
      await report.getByRole("button", { name: /Spend .*stat point/ }).tap();
      await expect(page.getByRole("dialog", { name: "Monk stat tree" })).toBeVisible();
    }
    console.log("PASS", width, hours, "hours, offline details and action");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
