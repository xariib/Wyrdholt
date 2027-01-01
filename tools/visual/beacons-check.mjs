// Run with node --import tsx after a QA build. Only loopback and disposable saves.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, parseSave, startGearHistory } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use a loopback preview");
const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
const out = resolve(process.env.BEACONS_CHECK_OUT ?? "tools/smoke/out/beacons");
await mkdir(out, { recursive: true });
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
const button = (parent, name) => parent.getByRole("button", { name, exact: true });
const back = async page => assert.equal(await page.evaluate(() => window.__ember.back()), true);
const read = async page => {
  const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
  assert(saved.ok, saved.reason);
  return saved.profile;
};

async function phone(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? "reduce" : "no-preference" });
  page.setDefaultTimeout(12000);
  page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:/, route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === site.base) return route.continue();
    errors.push(origin);
    return route.abort();
  });
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.setProperty("--sat", "24px");
    document.documentElement.style.setProperty("--sab", "16px");
  }));
  return page;
}

async function capture(page, label) {
  await page.screenshot({ path: resolve(out, page.viewportSize().width + "-" + label + ".png"), animations: "disabled" });
  assert(await page.evaluate(() => [...document.querySelectorAll(".beacon-screen, .beacon-goal, .beacon-picker, .sheet")]
    .every(el => el.scrollWidth <= el.clientWidth + 1)), "Horizontal overflow in " + label);
}

function fixture(id, lights) {
  const profile = createProfile(content, { activeClassId: id, alternateClassId: id === "mage" ? "monk" : "mage",
    masterSeed: 88, name: "Scout", nowWallMs: now });
  if (lights) {
    Object.assign(profile.adventure.zones.greenfields, { cleared:true, bestStage:20, completions:1 });
    profile.adventure.zones.darkwood.unlocked = true;
  }
  const ids = content.uniqueRewardPool("greenfields", id);
  const found = lights < 2 ? 0 : lights === 2 ? Math.ceil(ids.length / 2) : ids.length;
  // These designs were collected previously. Nothing from this set is in the bag.
  startGearHistory(profile, content);
  profile.gearHistory.push(...ids.slice(0, found));
  profile.gearHistory.sort();
  assert(!profile.inventory.instances.some(i => ids.includes(i.baseId)));
  return { profile, ids, found };
}

async function visit(page) {
  await button(page, "Visit village").tap();
  const village = page.getByRole("region", { name: "Village map" });
  await expect(button(village, "Training Grounds")).toHaveCount(0);
  const entry = button(village, "Beacons");
  if (page.viewportSize().height <= 320) await entry.scrollIntoViewIfNeeded();
  await expect(entry).toBeInViewport({ ratio: 1 });
  await entry.tap();
  const picker = page.getByRole("combobox", { name: "Beacon region" });
  await expect(picker).toBeFocused();
  // Leave room for the native select arrow even in a short two-column layout.
  const clipped = await picker.evaluate(el => {
    const style = getComputedStyle(el);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
    const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 20;
    return [...el.options].filter(o => ctx.measureText(o.label).width > room).map(o => o.label);
  });
  assert.deepEqual(clipped, [], "Region names exceed their picker");
  return picker;
}

async function check(page, cls, lights) {
  const { profile, ids, found } = fixture(cls, lights);
  await openFixtureSave(page, site.base, profile, now);
  await expect(button(page, "Visit village")).toBeVisible();
  const before = await read(page);
  const picker = await visit(page);
  await expect(picker).toHaveValue(lights ? "darkwood" : "greenfields");
  const screen = page.locator(".beacon-screen");
  const goal = screen.getByRole("region", { name: "Beacon goal" });
  const action = button(goal, lights ? "Farm Greenfields" : "Push Greenfields");
  const finds = button(goal, "Finds · " + found + "/" + ids.length);
  const checkStory = async () => {
    await expect(screen.getByRole("img", { name: lights + " of 3 beacon fires lit" })).toBeVisible();
    await expect(screen.locator(".beacon-letter")).toHaveCount(lights ? 1 : 0);
    if (lights) {
      const story = ["A girl left a lantern on the fence. Her father was three nights late.",
        "She had cut a hart into the handle.", "By dawn every gate bore the same mark."];
      await expect(screen.locator(".beacon-letter p")).toHaveText(story.slice(0,lights).join(" "));
      await expect(screen.getByRole("progressbar", { name: "Regional designs found" })).toHaveAttribute("value", String(found));
    }
  };
  await button(screen, "Next region").tap();
  await expect(goal.getByText("Locked", { exact:true })).toBeVisible();
  await expect(goal.getByRole("button", { name:/^(Farm|Push|Watch) / })).toHaveCount(0);
  await capture(page, "locked");
  await button(goal, "View " + (lights ? "Darkwood" : "Greenfields")).tap();
  if (lights) await button(screen, "Previous region").tap();
  await expect(picker).toHaveValue("greenfields");
  await button(screen, "Previous region").tap();
  await expect(picker).toHaveValue("worldtree");
  await button(screen, "Next region").tap();
  await checkStory();
  await expect(action).toBeInViewport({ ratio:1 });
  await expect(finds).toBeInViewport({ ratio:1 });
  assert(await screen.locator("button,select").evaluateAll(nodes => nodes.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)));
  await capture(page, "fires-" + lights);
  const help = screen.getByRole("button", { name:/^\d+\/\d+ lit$/ });
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name:"The lantern road" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
  await finds.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name:"Greenfields finds" });
  await expect(sheet).toBeFocused();
  assert(await button(sheet,"Back").evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length === 1;
  }), "The finds Back label wrapped");
  const region = sheet.getByRole("group", { name:"Regional gear" });
  await expect(region.getByRole("button", { name:/ · Found$/ })).toHaveCount(found);
  await expect(region.getByRole("button", { name:/ · Missing$/ })).toHaveCount(ids.length-found);
  assert(await region.getByRole("button").evaluateAll(nodes => nodes.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)));
  const tracked = content.item(ids.at(-1)).name + (found === ids.length ? " · Found" : " · Missing");
  await button(region, tracked).tap();
  await button(sheet, "Track for " + content.classDef(cls).name).tap();
  await expect(button(sheet, "Stop tracking")).toBeVisible();
  await capture(page, "finds");
  await back(page);
  await expect(finds).toBeFocused();
  if (lights === 3) {
    await button(screen, "Next unfinished beacon").tap();
    await expect(picker).toHaveValue("darkwood");
  }
  await button(screen, "Back").tap();
  await expect(page.locator(".village-map")).toBeVisible();
  assert.deepEqual(await read(page), before, "Browsing or tracking changed the character");
  await page.reload();
  const reopened = await visit(page);
  await reopened.selectOption("greenfields");
  await checkStory();
  await finds.tap();
  await expect(button(region, tracked)).toHaveAttribute("aria-pressed", "true");
  await button(sheet, "Stop tracking").tap();
  await button(sheet, "Back").tap();
  assert.deepEqual(await read(page), before, "Reloading the journal changed the character");
  await action.tap();
  await expect(page.locator(".adventure-screen")).toBeVisible();
  const after = await read(page);
  assert.equal(after.adventure.activity, lights ? "farm" : "push");
  assert.equal(after.adventure.run.zoneId, "greenfields");
  assert.deepEqual(after.gearHistory, before.gearHistory);
}

async function firstDefeat(page) {
  await page.clock.install({ time:now });
  await page.clock.pauseAt(now + 1000);
  await page.goto(site.base);
  await button(page,"Begin in Greenfields").tap();
  await page.locator(".combat-host canvas").first().waitFor();
  const loss = page.getByRole("dialog", { name:"Defeated" });
  for (let i=0; i<30 && !await loss.count(); i++) await page.clock.fastForward(3000);
  await expect(loss).toBeVisible();
  await capture(page,"defeat");
  const before = await read(page);
  assert.equal(before.adventure.activity,"farm");
  await expect(button(loss,"Beacons")).toBeInViewport({ ratio:1 });
  await button(loss,"Beacons").tap();
  const picker = page.getByRole("combobox", { name:"Beacon region" });
  await expect(picker).toHaveValue("greenfields");
  await expect(page.getByRole("progressbar", { name:"Best stage reached" }))
    .toHaveAttribute("value", String(before.adventure.zones.greenfields.bestStage));
  await expect(button(page,"Push Greenfields")).toBeVisible();
  await back(page);
  await expect(page.locator(".adventure-screen")).toBeVisible();
  assert.deepEqual(await read(page),before,"Opening the beacon after defeat changed the rewards or safe Farm");
  console.log("PASS first defeat, reached stage, Back and preserved rewards in Farm");
}

try {
  for (const [width, height, cls, lights] of [[640,320,"monk",2],[320,568,"monk",0],[360,640,"mage",1],
    [390,844,"warrior",2],[412,915,"ranger",3]]) {
    const page = await phone(width, height);
    try {
      await check(page, cls, lights);
      console.log("PASS", width, cls, lights, "fires, locked preview, story, tracking, reload, focus, manual travel");
    } catch (error) {
      await page.screenshot({ path: resolve(out, width + "-failure.png") });
      throw error;
    } finally { await page.close(); }
  }
  const fresh = await phone(320,568);
  try { await firstDefeat(fresh); } finally { await fresh.close(); }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
