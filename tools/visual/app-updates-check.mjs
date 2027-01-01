import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { createServer } from "vite";

// Drive the real startup gate and save path with a disposable Android bridge.
const bridgePath = "virtual:wyrdholt-update-qa";
const bridgeId = "\0" + bridgePath;
const bridge = `
let mode = localStorage.getItem("mode") ?? "offline";
const local = mode.startsWith("local-");
const installed = localStorage.getItem("installed") ?? (local ? "0.17.109-local" : "0.15.0");
const state = { currentVersion: installed, supported: true, published: true, available: false, ready: false };
if (local) state.local = true;
if (mode === "local-cached") Object.assign(state, { available: true, ready: true, version: "0.17.110-local" });
const available = () => Object.assign(state, { available: installed === "0.15.0", version: "0.16.0" });
if (mode === "cached" || mode === "missing-pairing") available();
const calls = [];
export const hasAppUpdater = () => true;
export const App = {
  async addListener(event, listener) {
    if (event === "resume") window.updateQa.resume = listener;
    return { remove() {} };
  }
};
export const AppUpdater = {
  async getState() { if (local) calls.push("state"); return { ...state }; },
  async check() {
    if (local) {
      calls.push("pc");
      if (mode === "local-offline") throw new Error("Cannot reach your PC. Check Wi-Fi.");
      return { ...Object.assign(state, { available: installed !== "0.17.110-local", version: "0.17.110-local" }) };
    }
    calls.push("check");
    if (mode === "hold") await new Promise(resolve => { window.updateQa.releaseCheck = resolve; });
    if (mode === "offline" || mode === "cached") throw new Error("Temporary network failure");
    available();
    return { ...state };
  },
  async addListener(event, listener) {
    window.updateQa.progress = listener;
    return { remove() {} };
  },
  async download() {
    calls.push("download");
    if (mode === "hold" || mode === "local-hold") {
      window.updateQa.progress({ received: 25, total: 100 });
      await new Promise(resolve => { window.updateQa.finishDownload = resolve; });
    }
    if (mode === "broken") throw new Error("Update checksum verification failed. Download it again.");
    if (mode === "live") {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("Disc", 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const saved = await new Promise((resolve, reject) => {
        const request = db.transaction("FileStorage").objectStore("FileStorage").get("/DATA/saves/profile.json");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      if (JSON.parse(JSON.parse(saved.content).payload).character.name !== "UpdaterBrowser") throw new Error("Missing fixture save");
      calls.push("save verified");
    }
    state.ready = true;
    return { ...state };
  },
  async install() {
    if (!state.ready) throw new Error("Download the update first.");
    calls.push("install");
    if (mode === "denied") throw new Error("Allow installs from Wyrdholt in Android settings, then try again.");
  },
};
window.updateQa = { calls, setMode(value) { mode = value; } };
`;

const server = await createServer({
  root: resolve("apps/mobile"),
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0 },
  plugins: [{
    name: "disposable-update-bridge",
    enforce: "pre",
    resolveId(id) { if (id === bridgePath) return bridgeId; },
    load(id) { if (id === bridgeId) return bridge; },
    transform(code, id) {
      if (!id.endsWith("/ui/screens/AppUpdates.tsx")) return;
      return code.replace('from "../../platform/appUpdater"', `from "${bridgePath}"`)
        .replace('from "@capacitor/app"', `from "${bridgePath}"`)
        .replace("import.meta.env.VITE_WYRDHOLT_LOCAL_ANDROID",
          '(localStorage.getItem("mode") === "missing-pairing" || localStorage.getItem("mode").startsWith("local-") ? "true" : "false")');
    },
  }],
});
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
const out = resolve("tools/smoke/out/app-updates");
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  const errors = [];
  const newPage = async (initial, viewport = { width: 390, height: 844 }) => {
    const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
    await page.route(/^https?:/, route => {
      const { origin } = new URL(route.request().url());
      if (origin === base) return route.continue();
      errors.push("Unexpected request to " + origin);
      return route.abort();
    });
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(mode => { if (!localStorage.getItem("mode")) localStorage.setItem("mode", mode); }, initial);
    await page.goto(base);
    return page;
  };

  const cold = await newPage("hold");
  await cold.waitForFunction(() => window.updateQa?.releaseCheck);
  await expect(cold.getByText("Checking for updates…", { exact: true })).toBeVisible();
  await expect(cold.getByRole("button", { name: "Begin in Greenfields" })).toHaveCount(0);
  await cold.evaluate(() => window.updateQa.releaseCheck());
  const required = cold.getByRole("main", { name: "Update available" });
  await expect(required).toContainText("Install version 0.16.0 to continue playing.");
  await cold.keyboard.press("Escape");
  await expect(required).toBeVisible();
  await expect(cold.getByRole("navigation")).toHaveCount(0);
  await required.getByRole("button", { name: "Download update" }).click();
  await expect(required).toContainText("Downloading update… 25%");
  await expect(required.getByRole("button", { name: "Download update" })).toBeDisabled();
  await cold.evaluate(() => window.updateQa.finishDownload());
  await expect(required).toContainText("Tap Install update");
  await cold.evaluate(() => window.updateQa.setMode("denied"));
  await required.getByRole("button", { name: "Install update" }).click();
  await expect(required.getByRole("alert")).toContainText("Allow installs from Wyrdholt");
  await cold.evaluate(() => window.updateQa.setMode("online"));
  await required.getByRole("button", { name: "Install update" }).click();
  await expect(required).toContainText("Tap Install update");
  assert.deepEqual(await cold.evaluate(() => window.updateQa.calls), ["check", "download", "install", "install", "install"]);
  await cold.screenshot({ path: resolve(out, "required-update-390.png") });
  await cold.evaluate(() => localStorage.setItem("mode", "cached"));
  await cold.reload();
  await expect(required.getByRole("alert")).toHaveText("Temporary network failure");
  await expect(cold.getByRole("button", { name: "Begin in Greenfields" })).toHaveCount(0);
  await cold.evaluate(() => window.updateQa.setMode("broken"));
  await required.getByRole("button", { name: "Download update" }).click();
  await expect(required.getByRole("alert")).toContainText("checksum verification failed");
  assert.deepEqual(await cold.evaluate(() => window.updateQa.calls), ["check", "download"]);
  await cold.evaluate(() => {
    localStorage.setItem("installed", "0.16.0");
    localStorage.setItem("mode", "online");
  });
  await cold.reload();
  await expect(cold.getByRole("button", { name: "Begin in Greenfields" })).toBeVisible();
  await cold.close();

  const live = await newPage("offline");
  await live.getByRole("textbox", { name: "Character name" }).fill("UpdaterBrowser");
  await live.getByRole("button", { name: "Begin in Greenfields", exact: true }).click();
  await live.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu", exact: true }).click();
  await live.getByRole("button", { name: /^App updates/ }).click();
  const sheet = live.getByRole("dialog", { name: "App updates" });
  await expect(sheet.getByRole("alert")).toHaveText("Temporary network failure");
  await live.evaluate(() => window.updateQa.setMode("live"));
  await sheet.getByRole("button", { name: "Check for updates" }).click();
  const gate = live.getByRole("main", { name: "Update available" });
  await expect(gate).toBeVisible();
  const stopped = await live.evaluate(() => window.__ember.simulatedMs());
  await live.waitForTimeout(300);
  assert.equal(await live.evaluate(() => window.__ember.simulatedMs()), stopped);
  await gate.getByRole("button", { name: "Download update" }).click();
  await expect(gate).toContainText("Tap Install update");
  assert.deepEqual(await live.evaluate(() => window.updateQa.calls), ["check", "check", "download", "save verified", "install"]);
  await live.evaluate(() => {
    localStorage.setItem("installed", "0.16.0");
    localStorage.setItem("mode", "online");
  });
  await live.reload();
  await expect(live.getByText("UpdaterBrowser", { exact: true }).first()).toBeVisible();
  await expect(live.getByRole("navigation", { name: "Game navigation" })).toBeVisible();
  await expect(gate).toHaveCount(0);
  await live.close();
  console.log("PASS: startup waits for the update check, verified releases block play across reload and outages, an installed update unlocks play, and a live handoff preserves the save.");

  const localMenu = async () => {
    const page = await newPage("local-offline", { width: 320, height: 568 });
    await page.getByLabel("Character name", { exact: true }).fill("Fern");
    await page.getByRole("button", { name: "Begin in Greenfields", exact: true }).tap();
    await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu", exact: true }).tap();
    const open = () => page.getByRole("button", { name: /^App updates/ }).tap();
    await open();
    const dialog = page.getByRole("dialog", { name: "App updates" });
    const action = name => dialog.getByRole("button", { name, exact: true });
    await expect(dialog).toContainText("Installed version 0.17.109-local");
    await expect(dialog).toContainText("Cloud sync is offline");
    await page.evaluate(async () => {
      const { session } = await import("/src/game/session.ts");
      const save = session.saveNow.bind(session);
      session.saveNow = async () => {
        const result = await save();
        if (result.status === "saved" && result.mainHash === session.getSnapshot().save.mainHash) {
          window.updateQa.calls.push("saved");
        }
        return result;
      };
      // Simulate a resume after the normal check interval, without moving the battle clock.
      const now = Date.now;
      Date.now = () => now() + 31 * 60_000;
      try { window.updateQa.resume(); } finally { Date.now = now; }
    });
    const calls = () => page.evaluate(() => window.updateQa.calls);
    assert.deepEqual((await calls()).filter(c => c !== "saved"), ["state"]);
    return { page, open, dialog, action, calls };
  };
  const pc = await localMenu();
  await pc.action("Check for updates").tap();
  await expect(pc.dialog.getByRole("alert")).toContainText("Check Wi-Fi");
  await pc.page.evaluate(() => window.updateQa.setMode("local-hold"));
  await pc.action("Check for updates").tap();
  await expect(pc.action("Download update")).toBeInViewport({ ratio: 1 });
  await expect(pc.dialog).toContainText("Version 0.17.110-local available.");
  await expect(pc.action("Check for updates")).toBeInViewport({ ratio: 1 });
  assert(await pc.dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await pc.page.screenshot({ path: resolve(out, "paired-pc-320.png") });
  const before = await pc.page.evaluate(() => window.__ember.simulatedMs());
  await pc.action("Download update").tap();
  await expect(pc.dialog).toContainText("Downloading update… 25%");
  await expect(pc.action("Download update")).toBeDisabled();
  await pc.page.waitForFunction(t => window.__ember.simulatedMs() > t, before);
  await pc.page.evaluate(() => window.updateQa.finishDownload());
  await expect(pc.dialog).toContainText("Tap Install update");
  assert.match((await pc.calls()).join(" "), /state pc state pc (saved )+download (saved )+install/);
  await pc.page.evaluate(() => window.updateQa.setMode("denied"));
  await pc.action("Install update").tap();
  await expect(pc.dialog.getByRole("alert")).toContainText("Allow installs");
  await pc.page.evaluate(() => window.updateQa.setMode("local-online"));
  await pc.action("Install update").tap();
  await expect(pc.dialog).toContainText("Tap Install update");
  assert.deepEqual((await pc.calls()).filter(c => !["state", "saved"].includes(c)),
    ["pc", "pc", "download", "install", "install", "install"]);
  await pc.page.evaluate(() => localStorage.setItem("installed", "0.17.110-local"));
  await pc.page.reload();
  await expect(pc.page.getByText("Fern", { exact: true }).first()).toBeVisible();
  assert.deepEqual(await pc.calls(), ["state"]);
  await pc.page.close();

  const later = await localMenu();
  await later.page.evaluate(() => window.updateQa.setMode("local-hold"));
  await later.action("Check for updates").tap();
  await later.action("Download update").tap();
  await expect(later.dialog).toContainText("25%");
  await later.page.keyboard.press("Escape");
  await expect(later.dialog).toHaveCount(0);
  await later.page.evaluate(() => window.updateQa.finishDownload());
  await later.open();
  await expect(later.action("Install update")).toBeEnabled();
  assert(!(await later.calls()).includes("install"));
  // A local APK in cache must not take over the screen at startup.
  await later.page.evaluate(() => localStorage.setItem("mode", "local-cached"));
  await later.page.reload();
  await later.page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu", exact: true }).tap();
  await later.open();
  await expect(later.action("Install update")).toBeEnabled();
  assert.deepEqual(await later.calls(), ["state"]);
  // A competing writer prevents a handoff, even with a verified APK already cached.
  await later.page.evaluate(() => new Promise(ready => {
    void navigator.locks.request("wyrdholt-save/Directory.Data/saves", () => {
      ready();
      return new Promise(() => {});
    });
  }));
  await later.action("Install update").tap();
  await expect(later.page.getByRole("heading", { name: "Adventure paused" })).toBeVisible();
  assert(!(await later.calls()).includes("install"));
  await later.page.close();
  const missing = await newPage("missing-pairing");
  await missing.getByRole("button", { name: "Begin in Greenfields", exact: true }).tap();
  await missing.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu", exact: true }).tap();
  await missing.getByRole("button", { name: /^App updates/ }).tap();
  const mismatch = missing.getByRole("dialog", { name: "App updates" });
  await expect(mismatch.getByRole("alert")).toContainText("pairing is missing");
  await mismatch.getByRole("button", { name: "Check for updates" }).tap();
  await expect(mismatch.getByRole("alert")).toContainText("pairing is missing");
  assert.deepEqual(await missing.evaluate(() => window.updateQa.calls), []);
  await missing.close();
  assert.deepEqual(errors, []);
  console.log("PASS paired PC bridge, optional startup and resume, offline retry, progress, two verified saves, dismissal, install retry and blocked save.");
} finally {
  await browser?.close();
  await server.close();
}
