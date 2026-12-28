#!/usr/bin/env node
/**
 * App lifecycle check (C1 playtest investigation, 21 Sep 2026): backgrounding the app and
 * returning later settles Character XP AND Class Mastery, and a character that just lost a
 * Push keeps progressing when the app is closed on the result screen.
 *
 * Time away is simulated by shifting Date.now() inside the page (the session settles by wall
 * clock) and toggling document.visibilityState, which is what the lifecycle hook listens to.
 *
 *   node --import tsx tools/smoke/offline-mastery-check.mjs [distDir] [--baseline]
 * --baseline: only measure and print (for builds without the fix); no pass/fail.
 */
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { seedUninterruptedFarm, startZoneFixture } from "./zone-fixture.mjs";
import { equipCommonGear } from "../fixtures/equipment.mjs";

const args = process.argv.slice(2);
const baseline = args.includes("--baseline");
const dist = args.find((a) => !a.startsWith("--")) ?? fileURLToPath(new URL("../../apps/mobile/dist/", import.meta.url));
const out = process.env.OFFLINE_MASTERY_REPORT_DIR ?? fileURLToPath(new URL("./out/", import.meta.url));
mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".json": "application/json", ".svg": "image/svg+xml" };
const PORT = 4177;
const HOUR = 3_600_000;

const server = createServer((req, res) => {
  let path = new URL(req.url, "http://x").pathname;
  if (path === "/") path = "/index.html";
  const file = join(dist, path);
  if (!existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await seedUninterruptedFarm(context);
// Controllable wall clock and visibility (applies to the page and its workers' main-thread inputs).
await context.addInitScript(() => {
  const realNow = Date.now.bind(Date);
  window.__timeOffset = 0;
  Date.now = () => realNow() + window.__timeOffset;
  let hidden = false;
  Object.defineProperty(document, "visibilityState", { get: () => (hidden ? "hidden" : "visible") });
  Object.defineProperty(document, "hidden", { get: () => hidden });
  window.__setHidden = (h) => {
    hidden = h;
    document.dispatchEvent(new Event("visibilitychange"));
  };
});
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

const header = async () => (await page.locator(".header").innerText()).replace(/\s+/g, " ");
const mastery = () => page.evaluate(() => {
  const { character } = JSON.parse(JSON.parse(window.__ember.exportSave()).payload);
  return character.masteryXp[character.activeClassId] ?? 0;
});
const away = async (ms) => {
  await page.evaluate(() => window.__setHidden(true));
  const beforeMastery = await mastery();
  await page.waitForTimeout(300);
  await page.evaluate((d) => (window.__timeOffset += d), ms);
  await page.evaluate(() => window.__setHidden(false));
  return beforeMastery;
};
const readOffline = async (beforeMastery) => {
  const modal = page.getByRole("dialog", { name: "Offline rewards", exact: true });
  const shown = await modal.waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
  if (!shown) return { shown: false, text: "", details: "", mastery: null };
  const earnedMastery = await mastery() - beforeMastery;
  const text = (await modal.innerText()).replace(/\s+/g, " ");
  await page.screenshot({ path: join(out, `offline-mastery-${Date.now()}.png`) });
  const open = modal.getByRole("button", { name: "All rewards", exact: true });
  let details = "";
  if (!baseline || await open.count()) {
    await open.tap();
    const rewards = page.getByRole("dialog", { name: "All rewards", exact: true });
    details = (await rewards.innerText()).replace(/\s+/g, " ");
    await rewards.getByRole("button", { name: "Back", exact: true }).tap();
    await rewards.waitFor({ state: "hidden" });
  }
  await modal.getByRole("button", { name: "Continue", exact: true }).tap();
  return { shown: true, text, details, mastery: earnedMastery };
};

// 1. Fresh character, a few seconds of play.
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.getByText("Begin in Greenfields").tap({ timeout: 15_000 });
await page.locator(".combat-canvas").waitFor({ timeout: 15_000 });
await page.waitForTimeout(8_000);
const h0 = await header();

// 2. Backgrounded for 2 hours while pushing/farming.
const first = await readOffline(await away(2 * HOUR));
const h1 = await header();

// 3. Lose a Push in the foreground, then close the app on the result screen for 1 hour.
await startZoneFixture(page, "ashen_mountains");
const defeated = await page.getByText("Defeated").waitFor({ timeout: 90_000 }).then(() => true).catch(() => false);
await page.waitForTimeout(500);
if (defeated) await page.getByText("Battle details", { exact: true }).tap();
const result = page.getByRole("dialog", { name: "Defeated", exact: true });
const resultText = defeated ? (await result.innerText()).replace(/\s+/g, " ") : "";
const trail = result.getByTestId("attempt-trail");
const attempts = await trail.isVisible() ? await trail.innerText() : "";
const modeTag = (await page.locator(".zone-card .tag").first().innerText().catch(() => "")).trim();
await page.screenshot({ path: join(out, "offline-mastery-defeat.png") });
const h2 = await header();
const second = await readOffline(await away(1 * HOUR));
const h3 = await header();

// 4. With Greenfields cleared, the Farm button in an uncleared zone farms Greenfields (not the trail).
const keep = page.getByRole("button", { name: /Keep farming/ });
if (await keep.count()) await keep.tap();
await startZoneFixture(page, "greenfields", (profile, content) => {
  profile.character.level = 30;
  profile.character.xp = content.levelTotals[29];
  equipCommonGear(profile, content);
});
const third = await readOffline(await away(30 * 60_000));
await startZoneFixture(page, "darkwood");
await page.waitForTimeout(500);
const farmLabel = (await page.locator('[data-testid="farm-button"]').innerText().catch(() => "")).replace(/\s+/g, " ");
await page.locator('[data-testid="farm-button"]').tap();
await page.waitForTimeout(500);
const afterFarm = { zone: (await page.locator(".zone-name").textContent()).trim(), tag: (await page.locator(".zone-card .tag").first().textContent()).trim() };

await browser.close();
server.close();

const level = (h) => Number((h.match(/Lv\.\s*(\d+)/) ?? [])[1] ?? NaN);
const totalMastery = first.details.match(/Level\s*\d+\s*→\s*\d+\s*·\s*\+([\d,]+)\s+Mastery/i)?.[1];
const report = { dist, h0, first, h1, defeated, resultText, modeTag, h2, second, h3, third: { shown: third.shown, text: third.text }, farmLabel, afterFarm, errors };
const checks = {
  backgroundSettlesMastery: first.shown && (first.mastery ?? 0) > 0,
  backgroundSettlesXp: first.shown && level(h1) > level(h0),
  rewardsShowMasteryAndTarget: /Level\s*\d+\s*→\s*\d+/i.test(first.text) && /Mastery\s*\d+/i.test(first.text) && /Greenfields/.test(first.text),
  rewardsShowExactMastery: first.shown && totalMastery === first.mastery.toLocaleString("en-US"),
  summaryShowsExactMastery: [first, second].every(r => r.shown &&
    r.text.match(/Mastery XP\s*\+([\d,]+)/)?.[1] === r.mastery.toLocaleString("en-US")),
  defeatKeepsFarming: defeated && /Farming/.test(modeTag) && /Keep farming/.test(resultText),
  closedOnResultScreenStillProgresses: second.shown && (second.mastery ?? 0) > 0,
  greenfieldsClearedOffline: third.shown && /Greenfields cleared/.test(third.text),
  farmButtonPicksClearedZone: /Stop Push · Greenfields/.test(farmLabel) && afterFarm.zone === "Greenfields" && /^Farming$/.test(afterFarm.tag),
  offlinePushFailureExplained: /Greenfields · (?:Stage|reached encounter) \d+/.test(first.text) &&
    /Gold\s*\+\d/i.test(first.text) && /XP\s*\+\d/i.test(first.text),
  resultShowsAttempts: /stage \d+\)? \d+%/i.test(attempts),
  noConsoleErrors: errors.length === 0,
};
writeFileSync(join(out, "offline-mastery-report.json"), JSON.stringify({ ...report, checks }, null, 2));
console.log(JSON.stringify({ ...report, checks }, null, 2));
process.exit(baseline || Object.values(checks).every(Boolean) ? 0 : 1);
