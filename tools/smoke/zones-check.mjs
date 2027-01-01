#!/usr/bin/env node
/**
 * C1 zone flow in the built app (Chromium, 390x844 touch):
 * - Stage progress, full-size actors and Adventure actions have separate space on compact and standard phones
 * - the Farm and Push actions name their targets, and new regions require manual entry
 * - Push in Darkwood and in Ashen Mountains renders the zone's scene and enemies
 * - a level-1 Push in Ashen fails and the result recommends safe Farm and keeps the same zone available to retry
 *
 *   npm run build:web:qa && (cd apps/mobile && npx vite preview --port 4173)
 *   node --import tsx tools/smoke/zones-check.mjs [baseUrl]
 * Exits non-zero when a check fails. Screenshots: tools/smoke/out/zones-*.png
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CONTENT } from "@emberbound/game-content";
import { seedUninterruptedFarm, startZoneFixture } from "./zone-fixture.mjs";

const base = process.argv[2] ?? "http://127.0.0.1:4173/";
const out = process.env.ZONES_REPORT_DIR ?? fileURLToPath(new URL("./out/", import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
const shot = (label) => page.screenshot({ path: `${out}/zones-${label}.png` });

const actions = page.getByRole("region", { name: "Adventure actions" });

async function checkAdventureLayout(width, height) {
  await page.setViewportSize({ width, height });
  const insets = width === 320 ? await page.addStyleTag({
    content: ":root { --safe-area-inset-top: 20px; --safe-area-inset-bottom: 24px; }",
  }) : null;
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await actions.evaluate((el) => {
    const screen = el.closest("main");
    const nav = document.querySelector(".nav");
    const progress = screen.querySelector(".world-zone").getBoundingClientRect();
    const arena = screen.querySelector(".combat-host").getBoundingClientRect();
    const canvas = screen.querySelector(".combat-canvas").getBoundingClientRect();
    if (progress.bottom > arena.top) throw new Error("Stage progress must sit above combat");
    const scene = window.__emberRenderer.presentationSnapshot();
    for (const actor of scene.actors) {
      const top = canvas.top + (actor.world[1] - actor.anchor[1] * actor.scale[1]) * scene.cssScale;
      const bottom = top + actor.frame[1] * actor.scale[1] * scene.cssScale;
      if (top < arena.top || bottom > arena.bottom) throw new Error(`${actor.name} must fit fully inside the arena`);
      if (actor.production && actor.scale[1] !== 1) throw new Error(`${actor.name} must retain its native scale`);
    }
    if (canvas.width !== scene.width * 2) throw new Error("Combat sprites must retain their native 2× scale");
    screen.scrollTop = Math.max(0, screen.scrollTop + el.getBoundingClientRect().bottom - nav.getBoundingClientRect().top + 8);
    for (const button of el.querySelectorAll("button")) {
      const bounds = button.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > nav.getBoundingClientRect().top || bounds.height < 48) {
        throw new Error(`${button.innerText} must fit above navigation at touch size`);
      }
    }
  });
  await insets?.evaluate((el) => el.remove());
}

await seedUninterruptedFarm(context);
await page.goto(base);
await page.getByText("Begin in Greenfields").tap({ timeout: 15_000 });
await page.locator(".combat-canvas").waitFor({ timeout: 15_000 });
await page.waitForFunction(() => window.__emberRenderer?.presentationSnapshot().actors.some((actor) => actor.id === "hero" && actor.production));
await checkAdventureLayout(320, 568);
await checkAdventureLayout(390, 844);
await actions.getByRole("button", { name: /^Farm\b/ }).tap();
await page.locator(".zone-context").getByText("Farming the trail", { exact: true }).waitFor();
await actions.getByRole("button", { name: /^Push\b/ }).tap();
await page.locator(".zone-context").getByText("Pushing", { exact: true }).waitFor();
await shot("01-farm-and-push");
const fresh = await actions.getByRole("button").allTextContents();

const pushZone = async (id) => {
  await startZoneFixture(page, id);
  await page.waitForTimeout(3_000);
};

await pushZone("darkwood");
await page.waitForFunction(() => window.__emberRenderer?.presentationSnapshot().actors.some((actor) => actor.name === "spider" && actor.production));
await checkAdventureLayout(320, 568);
await page.setViewportSize({ width: 390, height: 844 });
await shot("02-darkwood");
const darkwoodEnemies = await page.locator(".combat-names span[title]").getAttribute("title");
const combatFailed = await page.getByText("Combat view unavailable").count();

await pushZone("ashen_mountains");
await checkAdventureLayout(320, 568);
const ashenActors = await page.evaluate(() => window.__emberRenderer.presentationSnapshot().actors.filter(actor => actor.id !== "hero"));
assert(ashenActors.length && ashenActors.every(actor => actor.production && actor.scale[1] === 1), "Ashen enemies use their native artwork");
await page.setViewportSize({ width: 390, height: 844 });
await shot("03-ashen");
const ashenEnemies = await page.locator(".combat-names span[title]").getAttribute("title");

// A level-1 hero cannot survive Ashen: wait for the run result.
await page.getByText(/Defeated|Out of time/).first().waitFor({ timeout: 90_000 });
await shot("04-failed");
const modal = (await page.locator(".modal").innerText()).replace(/\s+/g, " ");
const result = page.locator(".modal");
const retry = result.getByRole("button", { name: "Retry Ashen Mountains", exact: true });
const hasRetry = await retry.isVisible() && await retry.isEnabled();
const noEmptyBuildReview = !modal.includes("Change build");
// Since the C1 hotfix the safe Farm is already running while the result is shown ("Keep farming …").
const farm = result.getByRole("button", { name: /^Keep farming (the Greenfields trail|Greenfields)$/ });
const hasFarm = await farm.isVisible() && await farm.isEnabled();
// Validate the level comparison and class context, not the obsolete sentence prefix.
await page.locator(".modal summary").tap();
const details = await result.locator("details").innerText();
const hasHint = /Lv 1 Monk · M1 vs\. \d+ enem.* · Lv \d+/.test(details);
const recommendsFarm = modal.includes("Farm is running.") && modal.includes("Kept")
  && details.includes("Farming XP and gear, even offline.");
await farm.tap();
await page.waitForTimeout(800);
const afterFarm = await page.locator(".zone-name").innerText();
const farming = await page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload).adventure.activity === "farm");
await shot("05-after-farm");

await actions.getByRole("button", { name: /^Push.*Retry.*Ashen Mountains/ }).waitFor();
const next = page.getByRole("region", { name: "Next attempt" });
assert.equal(await next.count(), 0);
// Return through a real browser save with no imported gear or reward grants.
await page.clock.setFixedTime(new Date(Date.now() + 2 * 3_600_000));
await page.reload();
const offline = page.getByRole("dialog", { name: "Offline rewards", exact: true });
await offline.getByRole("button", { name: "Continue", exact: true }).tap();
await page.getByRole("navigation").getByRole("button", { name: /^Gear/ }).tap();
await page.getByRole("button", { name: /^Inventory ·/ }).tap();
const inventory = page.getByRole("dialog", { name: "Gear inventory", exact: true });
await inventory.getByText(/^More filters/).tap();
await inventory.getByRole("checkbox", { name: "Only NEW" }).check();
const firstItem = inventory.locator(".inventory-item").first();
await firstItem.waitFor();
const baseId = await firstItem.getAttribute("data-base-id");
const rarity = CONTENT.items.find(item => item.id === baseId).rarity;
await shot("06-review-new");
assert(await inventory.getByRole("checkbox", { name: "Only NEW" }).isChecked());
await inventory.getByLabel("Rarity", { exact: true }).selectOption(rarity);
const gearCard = inventory.locator(`.inventory-item[data-base-id="${baseId}"]`);
await gearCard.getByRole("button", { name: /^Manage copies of / }).tap();
const chosen = inventory.locator(".gear-copy").first();
const chosenId = Number(await chosen.getAttribute("data-instance-id"));
await chosen.getByRole("button", { name: /^Select copy #/ }).tap();
await page.getByRole("dialog", { name: "Equipment", exact: true }).getByRole("button", { name: /^Equip / }).tap();
await inventory.getByLabel("Inventory item types", { exact: true }).waitFor();
assert.equal(await inventory.getByRole("region", { name: "Manage inventory copies" }).count(), 0);
assert(await inventory.getByRole("checkbox", { name: "Only NEW" }).isChecked());
assert.equal(await inventory.getByLabel("Rarity", { exact: true }).inputValue(), rarity);
await inventory.getByRole("button", { name: "Retry Ashen Mountains", exact: true }).tap();
await page.locator(".zone-name").filter({ hasText: /^Ashen Mountains$/ }).waitFor();
const retried = await page.locator(".zone-context").getByText("Pushing", { exact: true }).isVisible();
assert(retried, "Retry should start Ashen Mountains rather than the Greenfields farm");
const equipped = await page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload).equipment);
assert(Object.values(equipped).includes(chosenId), "Retry should use the exact equipped copy");

await browser.close();

const checks = {
  freshFarmAndPush: fresh.length === 2 && /Farm.*Greenfields trail/.test(fresh[0]) && /Push.*Greenfields/.test(fresh[1]),
  darkwoodEnemies: /Gloom Spider/.test(darkwoodEnemies),
  ashenEnemies: /Ash Hound|Cinder Imp/.test(ashenEnemies),
  combatViewWorks: combatFailed === 0,
  failureOffersRetry: hasRetry,
  failureRecommendsSafeFarmWithStarterGear: recommendsFarm && noEmptyBuildReview,
  failureOffersSafeFarm: hasFarm,
  failureExplainsLevels: hasHint,
  farmMovesToGreenfields: farming && afterFarm.includes("Greenfields"),
  newGearReviewAndSameZoneRetryAfterReload: retried,
  noConsoleErrors: errors.length === 0,
};
const report = { base, fresh, darkwoodEnemies, ashenEnemies, modal, checks, errors };
writeFileSync(`${out}/zones-report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
