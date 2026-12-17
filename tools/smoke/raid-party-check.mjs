// Six independent mobile sessions, one disposable local world. No player saves.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";

const out = resolve("tools/smoke/out/party");
await mkdir(out, { recursive: true });
const web = await preview({ root: resolve("apps/mobile"), configFile: false, preview: { host: "127.0.0.1", port: 0 } });
const base = "http://127.0.0.1:" + web.httpServer.address().port;
const store = new SqliteAuthorityStore(":memory:");
const config = loadLiveConfig();
const api = createAuthorityHttp(store, config, { origins: [base], allowRegistration: true });
await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + api.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
async function post(path, body, token) {
  const response = await fetch(origin + "/v1/" + path, { method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) } });
  const data = await response.json();
  assert(data.ok, data.error);
  return data;
}
const button = (page, name) => page.getByRole("button", { name, exact: true });
try {
  const players = await Promise.all(["monk", "mage", "ranger", "warrior", "monk", "mage"].map((activeClassId, i) =>
    post("register", { name: ["Briar", "Reed", "Jade", "Thorn", "Juniper", "Moon"][i], activeClassId,
      alternateClassId: activeClassId === "mage" ? "monk" : "mage" })));
  const { guild } = await post("guilds", { name: "Oak Wardens", open: true }, players[0].token);
  for (const p of players.slice(1)) await post("guilds/join", { guildId: guild.id }, p.token);
  const state = await store.readSocial();
  state.guilds[guild.id].marks = 60;
  assert(await store.commitSocial(state.revision, { ...state, revision: state.revision + 1 }, []));
  await post("guilds/project", {}, players[0].token);
  await post("raids", { raidId: "cinder_breach" }, players[0].token);
  const pages = await Promise.all(players.map(async (player, index) => {
    const shortScreen = index === 1;
    const page = await browser.newPage({ viewport: shortScreen ? { width: 320, height: 568 } : { width: 390, height: 844 },
      isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => [base, origin].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
    await page.addInitScript(data => localStorage.setItem("wyrdholt.online.account.v1", JSON.stringify(data)), { origin, key: player.token });
    await page.goto(base);
    await button(page, "Log in to restore").tap();
    await button(page, "Restore saved login").tap();
    if (shortScreen) await button(page.getByRole("navigation", { name: "Game navigation" }), "Menu").tap();
    await page.getByRole("group", { name: "Community" }).getByRole("button", { name: "Party" }).tap();
    await button(page, "Join raid").tap();
    await button(page, "Ready").waitFor();
    return page;
  }));
  const lead = pages[0];
  await Promise.all(pages.slice(0, 5).map(page => button(page, "Ready").tap()));
  await expect(lead.getByText("5 ready", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(button(lead, "Start raid")).toBeDisabled();
  await button(pages[5], "Ready").tap();
  await expect(button(lead, "Start raid")).toBeEnabled({ timeout: 15000 });
  await pages[5].getByRole("button", { name: "Friends", exact: true }).tap();
  await expect(lead.getByText("5/6 online")).toBeVisible({ timeout: 15000 });
  await button(pages[5], "Raid").tap();
  await button(pages[5], "Join raid").tap();
  await expect(lead.getByText("6/6 online")).toBeVisible({ timeout: 15000 });
  await expect(button(lead, "Start raid")).toBeDisabled();
  await button(pages[5], "Ready").tap();
  for (const [i, page] of pages.slice(0, 2).entries()) {
    await expect(button(page, "Start raid")).toBeEnabled({ timeout: 15000 });
    assert(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.screenshot({ path: resolve(out, "ready-" + i + ".png") });
  }
  await button(lead, "Start raid").tap();
  await Promise.all(pages.map(page => expect(page.getByText(/Last attack · 6 heroes/)).toBeVisible({ timeout: 25000 })));
  const receipts = (await store.readSocial()).guilds[guild.id].raids[0].receipts;
  assert.equal(receipts.length, 1);
  assert.deepEqual(receipts[0].party.slice().sort(), players.map(p => p.profileId).sort());
  assert.deepEqual(errors, []);
  await lead.screenshot({ path: resolve(out, "settled.png") });
  console.log("PASS six sessions, waiting for everyone, leave, rejoin, ready check, one shared attack, six results.");
} finally {
  await browser.close();
  await new Promise(resolve => api.close(resolve));
  await web.close();
  store.close();
}
