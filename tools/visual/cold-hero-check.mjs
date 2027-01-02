// Run against a local QA build. Observe real frame delivery without advancing the clock.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { applyCommand, createProfile } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { REFINED_LINEUP } from "../../apps/mobile/src/art/refinedPixelSources.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [width, hero, delayed] of [[320,"warrior"], [360,"monk"], [390,"ranger"], [412,"mage"], [360,"monk",true]]) {
    const page = await browser.newPage({ viewport: { width, height: 680 }, hasTouch: true, isMobile: true });
    const errors = [];
    let release;
    const gate = new Promise(done => { release = done; });
    try {
      page.on("pageerror", e => errors.push(e.message));
      await page.route(/^https?:/, async route => {
        const url = new URL(route.request().url());
        if (url.origin !== site.base) return route.abort();
        if (delayed && url.pathname.endsWith("/" + REFINED_LINEUP.file)) await gate;
        return route.continue();
      });
      await page.addInitScript(() => {
        window.heroFrames = { temporary: 0, final: false };
        function sample() {
          const hero = window.__emberRenderer?.actors.get("hero");
          if (hero?.tex.asset) { window.heroFrames.final = true; return; }
          if (hero) window.heroFrames.temporary++;
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      const now = Date.UTC(2027,0,2,12);
      const p = createProfile(content, { activeClassId: hero, alternateClassId: hero === "mage" ? "monk" : "mage",
        name: "Sentinel", masterSeed: 11, nowWallMs: now });
      assert(applyCommand(p,content,{ type: "startFarm", zoneId: "greenfields" },{ contentTimeMs: now, offline: false }).ok);
      await openFixtureSave(page,site.base,p,now,true);
      if (delayed) {
        await page.waitForFunction(() => window.heroFrames.temporary > 0, null, {timeout: 10000});
        release();
      }
      await page.waitForFunction(() => window.heroFrames.final, null, {timeout: 15000});
      const result = await page.evaluate(() => window.heroFrames);
      assert.deepEqual(errors, []);
      console.log(width,hero,delayed ? "held sheet recovered" : "cold load",result);
    } finally { release(); await page.close(); }
  }
} finally { await browser?.close(); await site.close(); }
