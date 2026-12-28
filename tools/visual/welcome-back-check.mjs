// EMBERBOUND_QA_DIST=artifacts/welcome/dist node --import tsx tools/visual/welcome-back-check.mjs
// Pass --before with the old QA dist to capture the previous layout for comparison.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { start } from "../fixtures/veteran.mjs";
import { builds, stages } from "../sim/path-baseline/fixtures.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use a dedicated loopback preview");
const before = process.argv.includes("--before");
const catalog = new core.ContentIndex(CONTENT);
const hero = builds({ core, catalog }, "monk", 0, stages[0], { picks: ["main"] }).profiles.main;
assert(core.applyCommand(hero, catalog, { type: "startFarm", zoneId: "darkwood" }, { contentTimeMs: start }).ok);
const fixtures = [["long", (29 * 60 + 47) * 60_000], ["short", 65_000]].map(([name, elapsed]) => {
  const now = start + elapsed;
  const summary = core.simulateOffline(structuredClone(hero), catalog, elapsed, now);
  const drops = {};
  for (const result of summary.uniqueResults ?? []) {
    assert.equal(result.zoneId, "darkwood");
    if (result.reward) {
      const id = result.reward.baseId;
      drops[id] = (drops[id] ?? 0) + 1;
    }
  }
  assert(summary.victories > 0);
  if (name === "long") {
    assert(summary.capped && summary.simulatedMs === 24 * 3600_000);
    assert(Object.keys(drops).length >= 2 && Object.values(drops).some(n => n > 1));
  } else {
    assert(!summary.capped && !summary.itemsFound && !summary.uniqueResults?.length);
  }
  console.log(name, summary.victories, "wins,", summary.itemsFound, "items,", drops);
  return { name, now, summary, drops };
});

const out = resolve("tools/smoke/out/welcome-back");
await mkdir(out, { recursive: true });
const insets = { top: 24, bottom: 16 };
const dist = process.env.EMBERBOUND_QA_DIST ?? "apps/mobile/dist";
const root = existsSync(resolve(dist, "index.html")) ? resolve(dist) : resolve("apps/mobile", dist);
assert(existsSync(resolve(root, "index.html")), "Point EMBERBOUND_QA_DIST at a local QA build");
const site = await adventureTestSite(root);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
});
const errors = [];
const button = (root, name) => root.getByRole("button", { name, exact: true });
const dialog = (page, name) => page.getByRole("dialog", { name, exact: true });
const number = n => n.toLocaleString("en-US");

async function inspect(page, panel, control, label) {
  await expect(control).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(out, label + ".png"), animations: "disabled" });
  const overflow = await panel.evaluate(root => {
    const nodes = [document.documentElement, root, ...root.querySelectorAll(
      "button, li, [data-testid], .return-item, .return-body, .return-growth, .return-totals, .return-totals b")];
    return nodes.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map(el => [el.className || el.tagName, el.scrollWidth, el.clientWidth]);
  });
  const box = await control.evaluate((el, safe) => {
    const { top, bottom, left, right, width, height } = el.getBoundingClientRect();
    const clear = el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    const visible = clear && left >= 0 && right <= innerWidth && top >= safe.top && bottom <= innerHeight - safe.bottom;
    return { top: Math.round(top), bottom: Math.round(bottom), visible };
  }, insets);
  console.log(label, box, "overflow", overflow);
  if (!before) {
    assert.deepEqual(overflow, [], label + " horizontal overflow");
    assert(box.visible, label + " action sits outside the safe viewport or under another element");
    await expect(control).toBeInViewport({ ratio: 1 });
  }
}

async function run(width, height, { name, now, summary, drops }) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  page.setDefaultTimeout(7500);
  page.on("pageerror", e => errors.push(e.message));
  const label = (before ? "before-" : "") + width + "-" + name;
  try {
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await page.addInitScript(safe => document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--safe-area-inset-top", safe.top + "px");
      document.documentElement.style.setProperty("--safe-area-inset-bottom", safe.bottom + "px");
    }), insets);
    const tracked = !before && width === 320 && Object.keys(drops).at(-1);
    if (tracked) await page.addInitScript(([key, id]) => localStorage.setItem(key, id),
      ["gear-track/" + hero.createdAtWallMs + "/monk", tracked]);
    await openFixtureSave(page, site.base, hero, now);
    const report = dialog(page, "Offline rewards");
    await expect(report).toBeVisible({ timeout: 60000 });
    const proceed = button(report, "Continue");
    await inspect(page, report, proceed, label);
    if (before) return;
    const scroll = await report.evaluate(root =>
      [root, root.querySelector(".return-body")].map(el => el.scrollHeight - el.clientHeight));
    assert(scroll.every(n => n <= 1), label + " summary needs vertical scrolling " + scroll);
    await expect(report.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(report).toContainText(summary.capped ? "29h 47m away · 24h cap" : "1m 5s away");
    await expect(report.locator(".return-totals")).toContainText("+" + number(summary.gold));
    await expect(report.locator(".return-totals")).toContainText("+" + number(summary.xp));
    await expect(report.locator(".return-growth")).toContainText(number(summary.victories));
    await expect(report.locator(".return-mastery-xp")).toHaveText("Mastery XP " + (summary.mastery > 0 ? "+" : "") + number(summary.mastery));
    await expect(report.locator(".return-mastery-xp .mastery-symbol")).toBeVisible();
    const amounts = await report.locator(".return-totals b").evaluateAll(nodes =>
      nodes.map(el => [el.offsetTop, el.offsetHeight, getComputedStyle(el).fontSize]));
    assert.equal(amounts.length, 3);
    assert.deepEqual(amounts, Array(3).fill(amounts[0]), "Earnings must share one row and type size");
    await expect(report.locator(".return-item")).toHaveCount(0);
    await expect(report.getByRole("button", { name: /^(Compare|Review) / })).toHaveCount(0);
    if (summary.itemsFound) await expect(report.locator(".return-preview > :first-child")).toBeVisible();
    const rewards = button(report, "All rewards");
    const awarded = Object.values(drops).reduce((n, count) => n + count, 0);
    await expect(rewards).toContainText(summary.itemsFound ?
      number(summary.itemsFound) + " items" + (awarded ? " · " + awarded + " exclusive" : "") : "No gear found");
    await expect(rewards).toBeInViewport({ ratio: 1 });
    await rewards.tap();
    const details = dialog(page, "All rewards");
    const back = button(details, "Back");
    await expect(details).toBeVisible();
    await inspect(page, details, back, label + "-details");
    const items = details.getByTestId("offline-items");
    await expect(items).toBeVisible();
    await expect(details).toContainText(number(summary.gold) + " Gold");
    await expect(details).toContainText(number(summary.xp) + " XP");
    await expect(details).toContainText(number(summary.mastery) + " Mastery XP");
    await expect(details).toContainText(number(summary.victories) + " wins");
    await expect(details).toContainText(summary.capped ? "29h 47m away · 24h 0m rewarded" : "1m 5s away · 1m 5s rewarded");
    await expect(button(details, "Review new gear")).toHaveCount(summary.itemsFound ? 1 : 0);
    for (const [id, n] of Object.entries(summary.gearByRarity ?? {})) {
      await expect(items).toContainText(catalog.rarity(id).name + " ×" + n);
    }
    if (!summary.itemsFound) await expect(items).toContainText("No gear found");
    const unique = details.getByTestId("unique-drops").locator("li");
    await expect(unique).toHaveCount(Object.keys(drops).length);
    const shown = await unique.evaluateAll(rows => Object.fromEntries(rows.map(row => [row.dataset.itemId, Number(row.dataset.copies)])));
    assert.deepEqual(shown, drops);
    if (summary.capped) {
      await expect(details).toContainText("Shuttlewidow defeated ×" + awarded);
      await expect(details).toContainText("Monk only · Locked on delivery");
      for (const [id, count] of Object.entries(drops)) {
        const row = unique.filter({ hasText: catalog.item(id).name });
        await expect(row).toContainText("×" + count);
      }
      await unique.last().scrollIntoViewIfNeeded();
      await inspect(page, details, unique.last(), label + "-drops");
    }
    if (width === 320 && summary.capped) await page.keyboard.press("Escape");
    else await back.tap();
    await expect(details).toBeHidden();
    await expect(proceed).toBeInViewport({ ratio: 1 });
    await proceed.tap();
    await expect(report).toBeHidden();
    await expect(page.locator(".adventure-screen")).toBeVisible();
    const saved = core.parseSave(await page.evaluate(() => window.__ember.exportSave()));
    assert(saved.ok, saved.reason);
    for (const { reward } of summary.uniqueResults ?? []) {
      if (!reward) continue;
      assert.equal(core.findInstance(saved.profile, reward.instanceId)?.baseId, reward.baseId);
      assert(core.isItemLocked(saved.profile, reward.instanceId));
    }
  } finally {
    await page.close();
  }
}

// Match the reported eight-day absence, then go straight from the receipt to the bag.
async function reviewAfterEightDays() {
  const page = await browser.newPage({ viewport: { width: 360, height: 804 }, hasTouch: true, isMobile: true });
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await openFixtureSave(page, site.base, hero, start + (192 * 60 + 3) * 60_000);
    const report = dialog(page, "Offline rewards");
    const proceed = button(report, "Continue");
    await expect(report).toBeVisible({ timeout: 60_000 });
    await page.addStyleTag({ content: ":root { --safe-area-inset-top: 40px; --safe-area-inset-bottom: 24px; }" });
    await inspect(page, report, proceed, (before ? "before-" : "") + "eight-days");
    if (before) return;
    await expect(report).toContainText("192h 3m away · 24h cap");
    await page.setViewportSize({ width: 720, height: 320 });
    await inspect(page, report, proceed, "landscape");
    const body = report.locator(".return-body");
    assert(await body.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "Landscape summary needs scrolling");
    await expect(button(report, "All rewards")).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 360, height: 804 });
    await button(report, "All rewards").tap();
    const details = dialog(page, "All rewards");
    await expect(details).toContainText("192h 3m away · 24h 0m rewarded");
    await button(details, "Review new gear").tap();
    await expect(report).toBeHidden();
    await expect(dialog(page, "Gear inventory").getByRole("heading", { name: "Review new gear" })).toBeVisible();
  } finally {
    await page.close();
  }
}

try {
  await reviewAfterEightDays();
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
    for (const fixture of fixtures) await run(width, height, fixture);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
