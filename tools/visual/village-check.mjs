// Point EMBERBOUND_QA_DIST to an isolated local QA build.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, parseSave } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use a loopback preview");
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("tools/smoke/out/village");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, level] of [[320,568,0],[390,844,5]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: width === 320 ? "reduce" : "no-preference" });
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--sat", "24px");
      document.documentElement.style.setProperty("--sab", "16px");
    }));
    const profile = createProfile(content, { activeClassId: "monk", alternateClassId: "mage", masterSeed: 88,
      name: "Winterlight", nowWallMs: now });
    for (const zone of CONTENT.zones.filter(z => !z.hidden && z.implemented).slice(0,level))
      Object.assign(profile.adventure.zones[zone.id], { cleared:true, unlocked:true, bestStage:20, completions:3 });
    await openFixtureSave(page, site.base, profile, now);
    const button = name => page.getByRole("button", { name, exact:true });
    const map = page.locator(".village-map");
    const back = async () => assert.equal(await page.evaluate(() => window.__ember.back()), true);
    const shot = async label => {
      await page.screenshot({path:resolve(out,width+"-"+label+".png"), animations:"disabled"});
      assert(await page.evaluate(() => [...document.querySelectorAll("main.screen:not([hidden]),.trophy-mount,.village-title")]
        .every(el => el.scrollWidth <= el.clientWidth + 1)), "horizontal overflow in " + label);
    };
    const enter = async id => {
      await expect(map).toHaveAttribute("data-level", ""+level);
      await map.locator('[data-place="'+id+'"]').tap();
    };
    await expect(button("Visit village")).toBeVisible();
    await page.waitForFunction(() => window.__emberRenderer?.lastFrame);
    await shot("entry");
    await button("Visit village").tap();
    await expect(map.locator("button")).toHaveCount(8);
    await expect(map.locator("canvas").first()).toHaveAttribute("data-light","day");
    await shot("map");
    await enter("clan");
    await expect(page.locator(".online-screen")).toBeVisible();
    await back();
    await expect(map).toBeVisible();
    await enter("training");
    await expect(page.locator(".training-screen")).toBeVisible();
    await back();
    await enter("smith");
    await expect(page.locator(".forge-sheet")).toBeVisible();
    await shot("forge");
    await back();
    await expect(page.locator(".forge-sheet")).toHaveCount(0);
    await enter("guild");
    await expect(button("Daily Hunts")).toBeVisible();
    await expect(page.locator(".village-screen .event-board")).toBeVisible();
    await shot("guild");
    await button("Daily Hunts").tap();
    await expect(page.locator('[data-screen="challenges"]')).toBeVisible();
    await back();
    await enter("trophy");
    await expect(page.locator('.trophy-mount[data-earned="true"]')).toHaveCount(level);
    // Wait for the finished idle frames to replace the temporary full-sheet crops.
    await expect.poll(() => page.locator(".trophy-art .enemy-portrait img").evaluateAll(images =>
      images.length > 0 && images.every(img => img.complete && img.naturalWidth > 0 && img.src.startsWith("data:image/png")
        && img.clientWidth > 0 && img.clientWidth === img.parentElement.clientWidth
        && img.clientHeight > 0 && img.clientHeight === img.parentElement.clientHeight))).toBe(true);
    await shot("bosses");
    await button("Records").tap();
    await expect(page.getByText("Rift records", {exact:true})).toBeVisible();
    await button("Treasures").tap();
    await button("Browse collections").tap();
    await expect(page.locator('[data-screen="encyclopedia"]')).toBeVisible();
    await back();
    await expect(map).toBeVisible();
    await back();
    await button("Menu").tap();
    await shot("menu");
    await button("Village").tap();
    await expect(map).toBeVisible();
    await page.reload();
    await button("Visit village").tap();
    await expect(map).toHaveAttribute("data-level", ""+level);
    const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
    assert(saved.ok, saved.reason);
    assert.deepEqual(saved.profile.inventory,profile.inventory);
    assert.equal(saved.profile.gold,profile.gold);
    assert.equal(saved.profile.character.xp,profile.character.xp);
    console.log("PASS",width,"level",level,"entry, training, Forge, bounties, hunts, trophies, book, Back and reload");
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
