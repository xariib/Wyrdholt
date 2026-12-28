// node --import tsx tools/visual/elder-root-check.mjs [QA dist directory]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { parseSave } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { now, content, elderRoot } from "../fixtures/elder-root.mjs";

const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const out = resolve("tools/smoke/out/elder-root");
await mkdir(out, { recursive: true });
const errors = [];
const read = async page => {
  const save = parseSave(await page.evaluate(() => window.__ember.exportSave()));
  assert(save.ok, save.reason);
  return save.profile;
};
async function check(width, height, classId, level, legacy = false, index = 19) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? "reduce" : "no-preference" });
  page.on("pageerror", e => errors.push(e.message));
  const shot = async label => {
    await page.screenshot({ path: resolve(out, width + "-" + label + ".png") });
    assert(await page.evaluate(() => [...document.querySelectorAll(".combat-host,.root-pulse,.boss-tell-title,.training-screen,.rematch")]
      .every(el => el.scrollWidth <= el.clientWidth + 1)), "Horizontal overflow in " + label);
  };
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.setProperty("--sat", "24px");
    document.documentElement.style.setProperty("--sab", "16px");
  }));
  const catalog = legacy ? content.forFightVersion("emberbound-content/0.26.0-specializations") : content;
  const { hero, fight } = elderRoot({ classId, level, elapsedMs: 1, catalog, index });
  await page.clock.install({ time: now - 1_000 });
  await page.clock.pauseAt(now);
  await openFixtureSave(page, site.base, hero, now);
  const canvas = page.locator(".combat-host canvas").first();
  await canvas.waitFor();
  const hud = page.locator(".root-pulse");
  const button = name => page.getByRole("button", { name, exact: true });
  const scene = () => page.evaluate(() => window.__emberRenderer.presentationSnapshot().rootPulse);
  let at = 1;
  async function to(time) {
    while (at < time) {
      const ms = Math.min(3500, time - at);
      await page.clock.fastForward(ms);
      at += ms;
    }
  }
  await to(201);
  await to(651);
  if (index === 18) {
    const tip = page.locator(".upcoming-boss");
    await tip.locator("summary").tap();
    await expect(tip).toContainText("6s, 12s, 18s");
    await expect(tip).toBeInViewport({ ratio: 1 });
    await shot("preparation");
    await tip.locator("summary").tap();
    await page.close();
    return;
  }
  if (legacy) {
    await to(5101);
    await expect(hud).toHaveCount(0);
    assert.equal(await scene(), null);
    await shot("archive");
    await to(fight.summary.durationMs + 70);
    assert.equal((await read(page)).adventure.zones.greenfields.completions, 1);
    await page.close();
    return;
  }
  await expect(hud).toBeInViewport({ ratio: 1 });
  await expect(hud).toContainText("Elder Root");
  await shot("intro");
  await button("Skip Elder Root introduction").tap();
  await expect(hud).toHaveCount(0);
  await to(3951);
  await expect(hud).toHaveCount(0);
  await to(4051);
  await expect(hud).toHaveAttribute("data-phase", "casting");
  await to(4901);
  const bar = hud.getByRole("progressbar");
  await expect(bar).toHaveAttribute("aria-valuetext", /1\.[01]s remaining/);
  assert.equal(await scene(), "charging");
  await expect(page.locator(".adventure-goals")).toBeHidden();
  await shot("warning");
  await to(5911);
  await to(6091);
  await expect(hud).toContainText("+14.69 HP");
  assert.equal(await scene(), "healed");
  await shot("heal");
  await to(10101);
  await expect(hud).toContainText("Heal 2/3");
  if (fight.summary.outcome === "victory") {
    const death = fight.events.find(e => e.type === "death" && e.actor === "e0").t;
    await to(death - 190);
    await to(death + 110);
    await expect(hud).toHaveAttribute("data-phase", "fallen");
    await shot("fall");
    await to(fight.summary.durationMs + 110);
    const saved = await read(page);
    assert(saved.adventure.zones.darkwood.unlocked && !saved.adventure.zones.darkwood.bestStage);
    assert.equal(saved.adventure.run.mode, "farm");
    const award = page.locator(".first-moment button");
    await expect(award).toContainText(/Greenfields cleared!.*Darkwood unlocked.*Elder Root cache · 40 XP · [\d,]+ gold/);
    await expect(award).toBeInViewport({ ratio: 1 });
    await shot("cache");
  } else {
    await to(fight.summary.durationMs + 80);
    const result = page.locator(".rematch");
    await expect(result).toContainText("Kept");
    await expect(result.getByRole("button", { name: "Training Grounds" })).toBeInViewport({ ratio: 1 });
    await shot("loss");
    await result.locator(".boss-tactics summary").tap();
    await expect(result).toContainText("6s, 12s, 18s");
    await button("Training Grounds").tap();
    await expect(page.locator(".training-screen .boss-tactics")).toBeVisible();
    await button("Try once").tap();
    await button("Watch A").tap();
    await canvas.waitFor();
    await page.clock.runFor(4500);
    await expect(hud).toContainText("Heal 1/3");
    await shot("practice");
    await button("Results").tap();
    await expect(page.locator(".training-side")).toContainText("Root Pulse");
    assert.equal((await read(page)).adventure.zones.darkwood.unlocked, false);
  }
  await page.close();
}
try {
  for (const args of [[320,568,"monk",12,false,18], [320,568,"monk",12], [360,640,"mage",7], [390,844,"ranger",12], [412,915,"warrior",12], [390,844,"monk",12,true]]) {
    await check(...args);
    console.log("PASS", ...args);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
