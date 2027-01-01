// Two real builds, a loopback-only browser origin and disposable IndexedDB.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { parseSave } from "@emberbound/game-core";
import { buildPhoneClient } from "../dev/phone-build.mjs";

const out = resolve("tools/smoke/out/phone-update");
const web = resolve(out, "web");
await mkdir(web, { recursive: true });
const server = await preview({
  root: resolve("apps/mobile"), configFile: false, build: { outDir: web },
  preview: { host: "127.0.0.1", port: 0, headers: { "Cache-Control": "no-store" } },
});
const base = "http://127.0.0.1:" + server.httpServer.address().port;
const errors = [];
let browser;
async function saved(page) {
  const raw = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("Disc");
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction("FileStorage").objectStore("FileStorage").get("/DATA/saves/profile.json");
      request.onsuccess = () => { resolve(request.result?.content); db.close(); };
      request.onerror = () => reject(request.error);
    };
    open.onerror = () => reject(open.error);
  }));
  const parsed = parseSave(raw);
  assert(parsed.ok);
  return parsed.profile;
}

async function create() {
  const p = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  p.setDefaultTimeout(20_000);
  p.on("pageerror", e => errors.push(e.message));
  await p.route(/^https?:/, route => {
    const url = new URL(route.request().url());
    if (url.origin === base) return route.continue();
    errors.push(url.origin);
    return route.abort();
  });
  await p.goto(base);
  assert.equal(await p.evaluate(() => typeof window.__ember), "undefined");
  await p.getByLabel("Character name", { exact: true }).fill("Fern");
  await p.getByRole("button", { name: "Begin in Greenfields" }).tap();
  const menu = p.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu" });
  const open = async () => {
    await menu.tap();
    await p.getByRole("button", { name: /^App updates/ }).tap();
  };
  await open();
  const dialog = p.getByRole("dialog", { name: "App updates" });
  const button = name => dialog.getByRole("button", { name, exact: true });
  await expect(dialog).toContainText("Local build is up to date");
  return { p, button, open, dialog };
}

try {
  const first = await buildPhoneClient(web, base);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  const { p, button, open, dialog } = await create();
  const blocked = await create();
  await expect(dialog).toContainText(first.buildId);
  const original = await saved(p);
  const next = await buildPhoneClient(web, base);
  assert.notEqual(first.entry, next.entry);
  const manifest = base + "/phone-build.json";
  assert.equal((await fetch(manifest)).headers.get("cache-control"), "no-store");
  assert((await (await fetch(base + "/" + first.entry)).text()).includes(first.buildId));
  await p.route(manifest, route => route.abort());
  await button("Check for updates").tap();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await p.unroute(manifest);
  await p.route(manifest, route => route.fulfill({ json: { ...next, entry: "https://invalid.test/build.js" } }));
  await button("Retry").tap();
  await expect(button("Retry")).toBeEnabled();
  await expect(button("Save and reload")).toHaveCount(0);
  await p.unroute(manifest);
  await button("Retry").tap();
  await expect(button("Save and reload")).toBeInViewport({ ratio: 1 });
  await p.screenshot({ path: resolve(out, "available.png") });
  // Losing the host after confirmation must leave the old tab running.
  await p.route(manifest, route => route.abort());
  await button("Save and reload").tap();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toContainText(first.buildId);
  await p.unroute(manifest);
  await button("Retry").tap();
  await button("Save and reload").waitFor();

  // The actual save guard must refuse the update if another writer owns the lock.
  await blocked.button("Check for updates").tap();
  await blocked.button("Save and reload").waitFor();
  await blocked.p.evaluate(() => new Promise(ready => {
    void navigator.locks.request("wyrdholt-save/Directory.Data/saves", () => {
      ready();
      return new Promise(() => {});
    });
  }));
  let blockedNavigations = 0;
  blocked.p.on("framenavigated", () => blockedNavigations++);
  await blocked.button("Save and reload").tap();
  await blocked.p.getByRole("heading", { name: "Adventure paused" }).waitFor();
  assert.equal(blockedNavigations, 0);
  await blocked.p.close();

  const navigation = p.waitForEvent("framenavigated", frame => frame === p.mainFrame());
  await button("Save and reload").tap();
  await navigation;
  await open();
  await expect(dialog).toContainText(next.buildId);
  await expect(dialog).toContainText("Local build is up to date");
  const restored = await saved(p);
  assert.equal(restored.masterSeed, original.masterSeed);
  assert.equal(restored.createdAtWallMs, original.createdAtWallMs);
  assert.equal(restored.character.name, "Fern");
  assert(restored.clock.simulatedMs > original.clock.simulatedMs);
  assert.deepEqual(errors, []);
  console.log("PASS", browser.version(), "loopback update, retained chunks, local-only requests, offline retry, invalid manifest, save lock, reload and preserved character");
} finally {
  await browser?.close();
  await server.close();
}
