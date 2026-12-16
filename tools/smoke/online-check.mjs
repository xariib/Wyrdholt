import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer, preview } from "vite";
import { mkdir } from "node:fs/promises";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";

const store = new SqliteAuthorityStore(":memory:");
const config = loadLiveConfig();
const eventStart = Date.UTC(2026, 11, 7);
const origins = [];
const offset = eventStart + 600_000 - Date.now();
const api = createAuthorityHttp(store, config, { origins, allowRegistration: true, now: () => Date.now() + offset });
await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${api.address().port}`;
const root = resolve("apps/mobile");
const dist = process.argv[2] && resolve(process.argv[2]);
const web = dist
  ? await preview({ root, configFile: false, build: { outDir: dist }, preview: { host: "127.0.0.1", port: 0 } })
  : await createServer({ root, define: { "import.meta.env.VITE_WYRDHOLT_AUTHORITY_URL": JSON.stringify(origin) }, server: { host: "127.0.0.1", port: 0 } });
if (!dist) await web.listen();
const appOrigin = `http://127.0.0.1:${web.httpServer.address().port}`;
origins.push(appOrigin);
const out = resolve("tools/smoke/out/world");
await mkdir(out, { recursive: true });
let browser;

async function call(path, payload, token) {
  const response = await fetch(`${origin}/v1/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(payload),
  });
  const data = await response.json();
  assert(response.ok && data.ok, data.error);
  return data;
}

try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("response", async r => {
    if (r.url().startsWith(origin) && !r.ok()) console.log(r.status(), new URL(r.url()).pathname, (await r.json()).error);
  });
  page.on("pageerror", error => errors.push(error.message));
  await page.route(/^https?:/, route => [appOrigin, origin].includes(new URL(route.request().url()).origin)
    ? route.continue() : route.abort());
  page.setDefaultTimeout(18000);
  await page.addInitScript(({ origin, offset }) => {
    const clock = Date.now;
    Date.now = () => clock() + offset;
    if (!localStorage.getItem("wyrdholt.online.account.v1")) localStorage.setItem("wyrdholt.online.account.v1", JSON.stringify({ origin, key: "" }));
  }, { origin, offset });
  await page.goto(appOrigin);
  await page.getByLabel("Character name", { exact: true }).fill("Online QA");
  await page.getByRole("button", { name: "Begin in Greenfields" }).tap();
  const community = page.getByRole("group", { name: "Community" });
  await community.waitFor();
  await page.locator(".combat-host canvas").first().waitFor();
  await page.screenshot({ path: resolve(out, "adventure-links.png") });
  await community.getByRole("button", { name: "Leaderboard", exact: true }).tap();
  assert.equal(await page.getByLabel("Server origin").isVisible(), false);
  assert.equal(await page.getByLabel("Account key", { exact: true }).isVisible(), false);
  await page.getByText("No player has submitted a score this event.").waitFor();
  await page.getByRole("button", { name: "Clans", exact: true }).tap();
  await page.getByText("No clan has earned renown this week.").waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Back to Wyrdholt" }).tap();
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  const button = name => page.getByRole("button", { name, exact: true });
  const nav = page.getByRole("navigation", { name: "Online navigation" });
  await button("Link save or log in").tap();
  const password = crypto.randomUUID();
  await page.getByLabel("Username").fill("player1");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await button("Create login & link save").tap();
  await button("Sync now").waitFor();
  await page.getByText("Recovery key", { exact: true }).tap();
  await button("Show recovery key").tap();
  const key = await page.getByRole("textbox", { name: "Recovery key", exact: true }).inputValue();
  const { profileId } = await store.read(store.authenticate(createHash("sha256").update(key).digest("hex")));
  await button("Back to Wyrdholt").tap();
  await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Character" }).tap();
  await button("Monk skill tree").tap();
  await button("Upgrade Attack").tap();
  await button("Save changes").tap();
  await button("Close skill tree").tap();
  await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Adventure" }).tap();
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  await page.getByText("Start a clan", { exact: true }).waitFor();
  await page.reload();
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  await page.getByText("Start a clan", { exact: true }).waitFor();
  await nav.getByRole("button", { name: "Login" }).tap();
  await button("Log out").tap();
  await button("Confirm log out").tap();

  // Controlled late-game fixtures through the test store. Browser actions use normal APIs.
  const allies = await Promise.all(["warrior", "ranger"].map(activeClassId => call("register", { name: `QA ${activeClassId}`, activeClassId, alternateClassId: "mage" })));
  for (const token of [key, ...allies.map(ally => ally.token)]) {
    const id = store.authenticate(createHash("sha256").update(token).digest("hex"));
    const row = await store.read(id);
    row.profile.adventure.activity = "idle";
    row.profile.adventure.run = null;
    row.profile.character.level = 30;
    row.profile.character.xp = config.content.levelTotals[29];
    Object.assign(row.profile.adventure.zones.greenfields, { unlocked: true, cleared: true, bestStage: 10, completions: 1 });
    assert(await store.commit(row.revision, { ...row, revision: row.revision + 1 }));
  }
  for (const ally of allies) {
    await call("borrowing", { enabled: true }, ally.token);
    await call("friends", { profileId, add: true }, ally.token);
  }

  // Directory joins use a separate fixture guild, before registering our own clan.
  await call("guilds", { name: "QA Visitors", open: true }, allies[0].token);
  await button("Log in").tap();
  await button("Use recovery key").tap();
  await page.getByLabel("Recovery key", { exact: true }).fill(key);
  await button("Log in to restore").tap();
  await button("Replace device save").tap();
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  await page.getByRole("button", { name: "Join QA Visitors" }).tap();
  await page.getByRole("heading", { name: "QA Visitors", exact: true }).waitFor();
  await page.getByText(/Clan hall · Raid training/).tap();
  await page.getByRole("button", { name: "Leave clan", exact: true }).tap();
  await page.getByText("Start a clan", { exact: true }).tap();
  await page.getByLabel("Clan name", { exact: true }).fill("QA Expedition");
  await page.getByRole("button", { name: "Create clan", exact: true }).tap();
  await page.getByRole("heading", { name: "QA Expedition", exact: true }).waitFor();
  await page.getByRole("button", { name: "Dungeon & raid" }).tap();
  await page.getByRole("button", { name: /^Friends/ }).tap();
  for (const ally of allies) await page.getByRole("button", { name: `Accept ${ally.profileId.slice(0, 8)}…` }).tap();
  await page.getByRole("button", { name: "Dungeon", exact: true }).tap();
  await page.getByLabel("Companion 1").selectOption(allies[0].profileId);
  await page.getByLabel("Companion 2").selectOption(allies[1].profileId);
  await page.getByRole("button", { name: "Enter Briar Vault" }).tap();
  await page.getByText("Dungeon cleared · 3 waves won", { exact: true }).waitFor();
  await nav.getByRole("button", { name: "Clan", exact: true }).tap();
  await page.getByText(/Clan hall · Raid training/).tap();
  assert(await page.getByRole("button", { name: "Build Expedition Table · 60 marks" }).isDisabled());
  await page.getByText(/Clan hall · Raid training/).tap();
  await page.getByRole("button", { name: "Accept daily duty" }).tap();
  await page.getByRole("button", { name: "Daily orders", exact: true }).tap();
  const dialog = page.getByRole("dialog", { name: "Daily orders" });
  await dialog.getByRole("button", { name: /Deliver .*20 Gold/ }).tap();
  await dialog.getByRole("button", { name: "Claim 30 Gold" }).tap();
  await dialog.getByRole("button", { name: "Missions", exact: true }).tap();
  await dialog.getByRole("button", { name: "Deliver · 20 Gold" }).tap();
  await dialog.getByRole("button", { name: "Deliver · 20 Gold" }).tap();
  await dialog.getByRole("button", { name: "Claim all · 12 Seals" }).tap();
  await dialog.getByRole("button", { name: "Back", exact: true }).tap();
  await page.getByRole("button", { name: "Turn in daily duty" }).tap();
  await page.getByText("1 member · 32 clan marks", { exact: true }).waitFor();
  await page.getByRole("heading", { name: "Clan", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(out, "clan.png") });
  await nav.getByRole("button", { name: "Leaderboard", exact: true }).tap();
  await page.getByRole("button", { name: "Submit my score" }).tap();
  await page.getByRole("listitem").filter({ hasText: "Online QA" }).getByText("12 Seals").waitFor();
  await page.getByRole("button", { name: "Clans", exact: true }).tap();
  await page.getByRole("listitem").filter({ hasText: "QA Expedition" }).getByText("12 renown").waitFor();
  await page.screenshot({ path: resolve(out, "leaderboard.png") });
  await page.getByRole("button", { name: "Back to Wyrdholt" }).tap();
  await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu", exact: true }).tap();
  await community.getByRole("button", { name: "Leaderboard", exact: true }).tap();
  await page.getByRole("listitem").filter({ hasText: "Online QA" }).getByText("12 Seals").waitFor();
  assert.deepEqual(errors, []);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log("PASS mobile direct clan and leaderboard, anonymous standings, local character preserved, private registration, persistent reconnect, recovery, open clan join, party, dungeon, clan duties and weekly standings");
} finally {
  await browser?.close();
  await new Promise(resolve => api.close(resolve));
  await web.close();
  store.close();
}
