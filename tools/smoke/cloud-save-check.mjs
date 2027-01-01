// Two isolated phone-sized browser contexts and a disposable SQLite server.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { cloneProfile, parseSave, serializeSave, settleOffline } from "@emberbound/game-core";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";

const out = resolve("tools/smoke/out/cloud-save");
await mkdir(out, { recursive: true });
const web = await preview({ root: resolve("apps/mobile"), configFile: false,
  build: { outDir: process.env.EMBERBOUND_QA_DIST ?? "dist" }, preview: { host: "127.0.0.1", port: 0 } });
const base = "http://127.0.0.1:" + web.httpServer.address().port;
const store = new SqliteAuthorityStore(":memory:");
let offset = 0;
const config = loadLiveConfig();
const api = createAuthorityHttp(store, config, { origins: [base], allowRegistration: true, now: () => Date.now() + offset });
await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + api.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const password = crypto.randomUUID();
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const tab = (page, name) => button(page.getByRole("navigation", { name: "Game navigation" }), name);
async function phone(width) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(15000);
  page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:/, route => [base, origin].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.addInitScript(({ origin, offset }) => {
    const clock = Date.now;
    Date.now = () => clock() + Number(localStorage.getItem("testClock") ?? offset);
    const key = "wyrdholt.online.account.v1";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ origin, key: "" }));
  }, { origin, offset });
  await page.goto(base);
  return page;
}
async function read(page) {
  const result = parseSave(await page.evaluate(() => window.__ember.exportSave()));
  assert(result.ok);
  return result.profile;
}
async function sync(page) {
  const response = page.waitForResponse(r => r.url() === origin + "/v1/cloud/sync" && r.request().method() === "POST");
  await button(page, "Sync now").tap();
  const data = await (await response).json();
  assert(data.ok, data.error);
  await button(page, "Sync now").waitFor();
  return data.profileId;
}
try {
  const old = await phone(320);
  await old.getByLabel("Character name", { exact: true }).fill("Rowan");
  await old.locator(".class-option").filter({ hasText: "Warrior" }).tap();
  await button(old, "Edit Alternate class").tap();
  await old.locator(".class-option").filter({ hasText: "Ranger" }).tap();
  await button(old, "Begin in Greenfields").tap();
  await tab(old, "Menu").tap();
  const initial = await read(old);
  assert.equal(initial.schema, 11);
  assert(Array.isArray(initial.gearHistory));
  await button(old, "Cloud save & login").tap();
  assert.equal(await old.getByRole("combobox").count(), 0);
  assert(await old.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth));
  await old.screenshot({ path: resolve(out, "link.png") });
  await old.getByLabel("Username").fill("RowanQA");
  await old.getByLabel("Password", { exact: true }).fill(password);
  await old.getByLabel("Confirm password").fill(password);
  await button(old, "Create login & link save").tap();
  const id = await sync(old);
  assert.equal((await store.readProfile(id)).profile.masterSeed, initial.masterSeed);
  await old.screenshot({ path: resolve(out, "linked.png") });
  await button(old, "Back to Wyrdholt").tap();
  await old.route(origin + "/**", r => r.abort());
  await tab(old, "Character").tap();
  await button(old, "Switch to Ranger").tap();
  await tab(old, "Menu").tap();
  await old.getByRole("button", { name: /^Cloud save/ }).tap();
  await button(old, "Sync now").tap();
  await old.getByRole("alert").waitFor();
  offset = 45_000;
  await old.evaluate(value => localStorage.setItem("testClock", String(value)), offset);
  await old.reload();
  await tab(old, "Menu").waitFor();
  const offline = old.getByRole("dialog", { name: "Offline rewards" });
  await old.addLocatorHandler(offline, () => button(offline, "Continue").tap());
  const result = old.getByRole("dialog", { name: /^(Defeated|Out of time)$/ });
  await old.addLocatorHandler(result, () => result.getByRole("button", { name: /^Keep farming/ }).tap());
  await old.unroute(origin + "/**");
  await tab(old, "Menu").tap();
  await old.getByRole("button", { name: /^Cloud save/ }).tap();
  assert.equal(await sync(old), id);
  const remote = (await store.readProfile(id)).profile;
  assert.equal(remote.character.activeClassId, "ranger");
  assert.equal(remote.character.alternateClassId, "warrior");
  assert(remote.character.xp > initial.character.xp);
  // A slow login can cross a victory. Isolate the source phone and force that
  // case without sleeping or letting a background sync change the source.
  await old.route(origin + "/**", r => r.abort());
  const delay = 45_000;
  offset += delay;
  const fresh = await phone(390);
  await button(fresh, "Log in to restore").tap();
  await fresh.screenshot({ path: resolve(out, "restore.png") });
  await fresh.getByLabel("Username").fill("rowanqa");
  await fresh.getByLabel("Password").fill(password + "-wrong");
  await button(fresh, "Log in to restore").tap();
  await fresh.getByRole("alert").waitFor();
  // Capture the actual first restore write, before any live animation frames
  // advance combat. Only observe writes on this disposable browser context.
  await fresh.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (args[0]?.path === "/DATA/saves/profile.json") {
        window.__firstRestore = args[0].content;
        IDBObjectStore.prototype.put = put;
      }
      return Reflect.apply(put, this, args);
    };
  });
  await fresh.getByLabel("Password").fill(password);
  await button(fresh, "Log in to restore").tap();
  await tab(fresh, "Menu").tap();
  const raw = await fresh.evaluate(() => window.__firstRestore);
  const imported = parseSave(raw);
  assert(imported.ok);
  const restored = imported.profile;
  const at = restored.clock.lastSettledWallMs;
  assert(at - remote.clock.lastSettledWallMs >= delay);
  const expected = cloneProfile(remote);
  settleOffline(expected, config.content, at);
  assert(expected.character.xp > remote.character.xp, "Delayed restore must cross at least one victory");
  assert.equal(restored.masterSeed, initial.masterSeed);
  assert.equal(restored.createdAtWallMs, initial.createdAtWallMs);
  assert.deepEqual(restored.character, expected.character);
  assert.deepEqual(restored.inventory.instances, expected.inventory.instances);
  assert.deepEqual(restored.gearHistory, expected.gearHistory);
  assert(remote.inventory.instances.every(copy => remote.gearHistory.includes(copy.baseId)));
  assert.equal(restored.gold, expected.gold);
  assert.equal(JSON.parse(raw).checksum, JSON.parse(serializeSave(expected, at)).checksum);
  console.log("Delayed restore", { elapsedMs: at - remote.clock.lastSettledWallMs, sourceXP: remote.character.xp,
    expectedXP: expected.character.xp, actualXP: restored.character.xp });
  await fresh.getByRole("button", { name: /^Cloud save/ }).tap();
  assert.equal(await sync(fresh), id);
  const current = (await store.readProfile(id)).cloud.cursor;
  await old.unroute(origin + "/**");
  await button(old, "Sync now").tap();
  await old.getByText(/Cloud save changed/).waitFor();
  assert.equal((await store.readProfile(id)).cloud.cursor, current);
  await button(old, "Review cloud save").tap();
  await button(old, "Replace device save").waitFor();
  await button(old, "Cancel").tap();
  assert.equal((await read(old)).masterSeed, initial.masterSeed);
  assert.deepEqual(errors, []);
  console.log("PASS linked hero, offline switch and reload, reconnect, password login on a fresh phone, two classes, XP, gear, Gold, stale device refused.");
} finally {
  await browser.close();
  await new Promise(resolve => api.close(resolve));
  await web.close();
  store.close();
}
