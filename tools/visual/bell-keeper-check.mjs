// node --import tsx tools/visual/bell-keeper-check.mjs [QA dist]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { bellEncounter, content, now } from "../fixtures/bell-keeper.mjs";

const out = resolve("tools/smoke/out/bell-keeper");
mkdirSync(out, { recursive: true });
const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, cls] of [[320,568,"monk"],[360,640,"mage"],[390,844,"ranger"],[412,915,"warrior"]]) {
    const { profile, fight, active } = bellEncounter(cls);
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: width === 360 ? "reduce" : "no-preference" });
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--sat","24px");
      document.documentElement.style.setProperty("--sab","16px");
    }));
    const hud = page.locator(".boss-tell");
    const cast = fight.events.find(e => e.status === "death_knell");
    const swing = fight.events.filter(e => e.type === "attack" && e.src === "e0")[1];
    let at = 0;
    const advance = async target => {
      while (at < target) {
        const step = Math.min(2900, target - at);
        await page.clock.fastForward(step);
        at += step;
      }
    };
    const shot = async label => {
      await page.screenshot({path: resolve(out, width + "-" + label + ".png")});
      const overflow = await page.evaluate(() => [...document.querySelectorAll(".combat-host,.boss-tell,.boss-tell-title,.unique-scene")]
        .filter(e => e.clientWidth < e.scrollWidth - 1).map(e => [e.className,e.clientWidth,e.scrollWidth]));
      assert.deepEqual(overflow, []);
    };
    async function open(time) {
      at = active.elapsedMs = time;
      await openFixtureSave(page, site.base, profile, now);
      await page.locator(".combat-host canvas").first().waitFor({ timeout: 8000 });
      await advance(at + 80);
      await expect.poll(async () => {
        await advance(at + 16);
        return page.evaluate(() => window.__emberRenderer?.presentationSnapshot()?.actors?.find(a => a.id === "e0")?.production);
      }, { timeout: 5000, intervals: [30,60,90,120] }).toBe(true);
    }
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    await open(0);
    await expect(hud).toContainText("Every third blow burns");
    await hud.getByRole("button").tap();
    await expect(hud).toHaveCount(0);
    await advance(swing.t + 160);
    await expect(hud).toContainText("Next hit burns");
    const pose = () => page.evaluate(() => window.__emberRenderer.presentationSnapshot().bellKeeper);
    assert.equal(await pose(), "warning");
    await shot("warning");
    await advance(cast.t + 100);
    await expect(hud).toContainText("Burning knell");
    assert.equal(await pose(), "curse");
    await shot("knell");
    await open(cast.t + 1120);
    await expect(hud).toContainText("One pulse left");
    await shot("restored");
    await advance(cast.until + 100);
    await expect(hud).toContainText("Burn ended");
    await open(fight.summary.durationMs - 430);
    await advance(fight.summary.durationMs - 90);
    await advance(fight.summary.durationMs + 30);
    const won = fight.summary.outcome === "victory";
    if (won && width !== 360) {
      await expect(page.getByText("The bell falls silent")).toBeVisible();
      await advance(at + 32);
      await advance(at + 180);
      assert.equal(await pose(), "fallen");
      await shot("fall");
      await advance(at + 400);
    }
    const result = page.getByLabel("Unique encounter result");
    await expect(result).toBeVisible();
    await expect(page.locator(".toast")).toHaveCount(0);
    if (won) await expect(result).toContainText(content.item(active.rewardBaseId).name);
    else await expect(result).toContainText("escaped");
    await shot("receipt");
    await page.getByRole("button", { name: "Return to Adventure" }).tap();
    await expect(page.getByLabel("Unique encounter scene")).toHaveCount(0);
    await page.close();
    console.log("PASS", width, cls, fight.summary.outcome, "restored mid-knell and verified receipt");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
