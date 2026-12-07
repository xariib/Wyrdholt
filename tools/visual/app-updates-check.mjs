import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { createServer } from "vite";

// Drive the real startup gate and save path with a disposable Android bridge.
const bridgePath = "virtual:wyrdholt-update-qa";
const bridgeId = "\0" + bridgePath;
const bridge = `
const installed = localStorage.getItem("installed") ?? "0.15.0";
const state = { currentVersion: installed, supported: true, published: true, available: false };
let mode = localStorage.getItem("mode") ?? "offline";
const available = () => Object.assign(state, { available: installed === "0.15.0", version: "0.16.0" });
if (mode === "cached") available();
const calls = [];
export const hasAppUpdater = () => true;
export const AppUpdater = {
  async getState() { return { ...state }; },
  async check() {
    calls.push("check");
    if (mode === "hold") await new Promise(resolve => { window.updateQa.releaseCheck = resolve; });
    if (mode === "offline" || mode === "cached") throw new Error("Temporary network failure");
    available();
    return { ...state };
  },
  async openDownload() {
    calls.push("download");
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
      return code.replace('from "../../platform/appUpdater"', `from "${bridgePath}"`);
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
  const newPage = async initial => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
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
  await expect(required).toContainText("Open the finished download");
  await cold.screenshot({ path: resolve(out, "required-update-390.png") });
  await cold.evaluate(() => localStorage.setItem("mode", "cached"));
  await cold.reload();
  await expect(required.getByRole("alert")).toHaveText("Temporary network failure");
  await expect(cold.getByRole("button", { name: "Begin in Greenfields" })).toHaveCount(0);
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
  await live.getByRole("button", { name: "App updates", exact: true }).click();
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
  await expect(gate).toContainText("Open the finished download");
  assert.deepEqual(await live.evaluate(() => window.updateQa.calls), ["check", "check", "download", "save verified"]);
  assert.deepEqual(errors, []);
  await live.close();
  console.log("PASS: startup waits for the update check, verified releases block play across reload and outages, an installed update unlocks play, and a live handoff preserves the save.");
} finally {
  await browser?.close();
  await server.close();
}
