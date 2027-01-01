// node --import tsx tools/smoke/legacy-social-check.mjs <path to signed 0.17.108 (147) APK>
// Exercise the pre-expedition web client in a fresh browser, never on a player's device.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import JSZip from "jszip";
import { chromium, expect } from "playwright/test";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";
import { linkFixture } from "./login-fixture.mjs";

assert(process.argv[2], "Supply a local copy of Wyrdholt-Idle.apk from android-v0.17.108-147");
const apk = await readFile(process.argv[2]);
assert.equal(createHash("sha256").update(apk).digest("hex"),
  "737aefbc391c935643cbc11604844604becae0de3e6f00ef56991ff62001b729", "Expected the original 0.17.108 APK");
const bundle = await JSZip.loadAsync(apk);
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png",
  ".woff2": "font/woff2", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };
const web = createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  const file = bundle.file("assets/public" + (path === "/" ? "/index.html" : path));
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": mime[extname(file.name)] ?? "application/octet-stream" });
  res.end(await file.async("nodebuffer"));
});
const listen = (server, port = 0) => new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
const stop = server => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
await listen(web);
const base = "http://127.0.0.1:" + web.address().port;
const store = new SqliteAuthorityStore(":memory:");
const config = loadLiveConfig();
// Keep the duty check away from the daily reset, including on midnight runs.
let offset = Date.UTC(2027, 0, 1, 12) - Date.now();
const authority = createAuthorityHttp(store, config, {
  origins: [base], allowRegistration: true, now: () => Date.now() + offset,
});
await listen(authority);
const port = authority.address().port;
const origin = "http://127.0.0.1:" + port;
async function post(path, body, token) {
  const response = await fetch(origin + "/v1/" + path, { method: "POST", redirect: "error",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) });
  const data = await response.json();
  assert(response.ok && data.ok, path);
  return data;
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 360, height: 720 },
    isMobile: true, hasTouch: true, serviceWorkers: "block" });
  page.setDefaultTimeout(20_000);
  const issues = [];
  page.on("pageerror", error => issues.push(error.message));
  await page.context().route(/^https?:/, route => {
    if ([base, origin].includes(new URL(route.request().url()).origin)) return route.continue();
    issues.push("Unexpected external request");
    return route.abort();
  });
  await page.addInitScript(({ origin, offset }) => {
    const key = "wyrdholt.online.account.v1";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ origin, key: "" }));
    const clock = Date.now;
    Date.now = () => clock() + Number(localStorage.getItem("testClock") ?? offset);
  }, { origin, offset });
  const button = name => page.getByRole("button", { name, exact: true });
  const nav = page.getByRole("navigation", { name: "Online navigation" });
  const tab = name => page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name, exact: true });
  const responseFor = (path, method) => page.waitForResponse(r => r.url() === origin + "/v1/" + path &&
    r.request().method() === method && r.ok()).then(r => r.json());
  const defeat = page.getByRole("dialog", { name: /^(Defeated|Out of time)$/ });
  await page.addLocatorHandler(defeat, () => defeat.getByRole("button", { name: /^Keep farming/ }).tap());
  const away = page.getByRole("dialog", { name: "Offline rewards" });
  await page.addLocatorHandler(away, () => away.getByRole("button", { name: "Continue" }).tap());

  await page.goto(base);
  await page.getByLabel("Character name", { exact: true }).fill("Alder");
  await page.locator(".class-option").filter({ hasText: "Warrior" }).tap();
  await button("Edit Alternate class").tap();
  await page.locator(".class-option").filter({ hasText: "Ranger" }).tap();
  await button("Begin in Greenfields").tap();
  await button("Clan").first().tap();
  await button("Link save or log in").tap();
  const password = crypto.randomUUID();
  await page.getByLabel("Username").fill("alder");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await button("Create login & link save").tap();
  await button("Sync now").waitFor();
  const clan = nav.getByRole("button", { name: "Clan", exact: true });
  const login = nav.getByRole("button", { name: "Login", exact: true });
  await clan.tap();
  await page.getByText("Start a clan", { exact: true }).tap();
  await page.getByLabel("Clan name", { exact: true }).fill("Torchlight");
  const [created] = await Promise.all([responseFor("guilds", "POST"), button("Create clan").tap()]);
  const guildId = created.guild.id;
  await page.getByRole("heading", { name: "Torchlight" }).waitFor();
  await login.tap();

  // A second, expedition-aware player uses the current HTTP API while the old client is away.
  const ally = await linkFixture(post, config.content, "Skiff", "mage", Date.now() + offset);
  await post("guilds/join", { guildId }, ally.token);
  const { receipt } = await post("expeditions/contribute", { guildId, cycle: 1, phase: 1, serial: 1 }, ally.token);
  assert(receipt.progress > 0);
  const [social, events] = await Promise.all([responseFor("social", "GET"), responseFor("events", "GET"), clan.tap()]);
  assert.equal(events.expeditionVersion, 1);
  assert.equal(social.expedition.version, 1);
  assert.equal(social.expedition.completedPhases, 0);
  assert.equal(social.expedition.current.progress, receipt.progress);
  assert.equal(social.guild.members.length, 2);
  const [duty] = await Promise.all([responseFor("guilds/duty", "POST"), button("Accept daily duty").tap()]);
  assert(duty.ok);
  await button("Turn in daily duty").waitFor();
  await expect(page.getByRole("region", { name: "Clan expedition" })).toHaveCount(0);
  const before = (await store.readProfile(social.profileId)).profile;
  assert.equal(before.character.activeClassId, "warrior");
  console.log("PASS 0.17.108 signed APK web assets, linked hero, clan creation, new expedition data and legacy duty");

  // Shut down only the authority listener. The APK assets and SQLite database stay available.
  await button("Back to Wyrdholt").tap();
  await stop(authority);
  await tab("Character").tap();
  await button("Switch to Ranger").tap();
  const openCloud = async () => {
    await tab("Menu").tap();
    await page.getByRole("button", { name: /^Cloud save/ }).tap();
  };
  await openCloud();
  await button("Sync now").tap();
  await page.getByRole("alert").waitFor();
  offset += 60_000;
  await page.evaluate(value => localStorage.setItem("testClock", String(value)), offset);
  await page.reload();
  await tab("Character").tap();
  await button("Switch to Warrior").waitFor();
  await openCloud();
  await listen(authority, port);
  const [upload] = await Promise.all([responseFor("cloud/sync", "POST"), button("Sync now").tap()]);
  assert.equal(upload.profileId, social.profileId);
  // The pending pre-reload write is acknowledged before the offline journal's second POST.
  await expect(button("Sync now")).toBeEnabled();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const after = (await store.readProfile(social.profileId)).profile;
  assert.equal(after.masterSeed, before.masterSeed);
  assert.equal(after.createdAtWallMs, before.createdAtWallMs);
  assert.equal(after.character.activeClassId, "ranger");
  assert(after.character.xp > before.character.xp);
  const [resumed] = await Promise.all([responseFor("social", "GET"), clan.tap()]);
  assert.equal(resumed.guildDuty.accepted, true);
  assert.deepEqual(resumed.expedition.current, social.expedition.current);
  await button("Turn in daily duty").waitFor();
  assert.deepEqual(issues, []);
  console.log("PASS", browser.version(), "authority stopped, class switch, offline reload, XP, sync and clan progress retained");
} finally {
  await browser?.close();
  if (authority.listening) await stop(authority);
  await stop(web);
  store.close();
}
