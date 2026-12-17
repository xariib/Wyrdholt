import { linkFixture } from "./login-fixture.mjs";
import { createInstance } from "@emberbound/game-core";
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
  await page.getByText("No synced Adventure results yet.").waitFor();
  await page.getByRole("button", { name: "Clans", exact: true }).tap();
  await page.getByText("No clan has earned renown this week.").waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Back to Wyrdholt" }).tap();
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  const button = name => page.getByRole("button", { name, exact: true });
  const nav = page.getByRole("navigation", { name: "Online navigation" });
  const capture = async name => {
    for (const [width, height] of [[320, 568], [360, 740], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.locator(".online-screen").evaluate(screen => screen.scrollTop = 0);
      assert(await page.locator(".online-screen").evaluate(screen => screen.scrollWidth <= screen.clientWidth), name + " overflows at " + width);
      await page.screenshot({ path: resolve(out, name + "-" + width + ".png") });
    }
  };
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
  await button("Monk stat tree").tap();
  await button("Upgrade Attack").tap();
  await button("Save changes").tap();
  await button("Close stat tree").tap();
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
  const login = (name, cls) => linkFixture(call, config.content, name, cls, Date.now() + offset);
  const allies = await Promise.all(["warrior", "ranger"].map(cls => login("QA " + cls, cls)));
  for (const token of [key, ...allies.map(ally => ally.token)]) {
    const id = store.authenticate(createHash("sha256").update(token).digest("hex"));
    const row = await store.read(id);
    if (token === allies[0].token) {
      const tree = config.content.talentTrees.get("warrior");
      row.profile.character.talents = { warrior: [tree.branches[0].nodes[0].id, tree.statTracks[0].ranks[0].id] };
      for (const item of config.content.snapshot.items.filter(item => item.classId === "warrior" && item.rarity === "rare")) {
        row.profile.equipment[item.slot] ??= createInstance(row.profile, item.id, { isNew: false }).id;
      }
    }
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
  const visitors = await call("guilds", { name: "QA Visitors", open: true }, allies[0].token);
  const extras = [];
  for (const name of ["Alder", "Hearth", "Moon"]) {
    const hero = await login(name, "mage");
    await call("guilds/join", { guildId: visitors.guild.id }, hero.token);
    extras.push(hero);
  }
  await call("presence", {}, allies[0].token);
  for (const [hero, ago] of [[extras[0], 24], [extras[1], 72 * 60], [allies[1], 180]]) {
    const id = store.authenticate(createHash("sha256").update(hero.token).digest("hex"));
    await store.pulse(id, Date.now() + offset - ago * 60_000);
  }
  await button("Log in").tap();
  await button("Use recovery key").tap();
  await page.getByLabel("Recovery key", { exact: true }).fill(key);
  await button("Log in to restore").tap();
  await button("Replace device save").tap();
  await page.getByRole("img", { name: "Adventure rank 1" }).waitFor();
  await page.screenshot({ path: resolve(out, "rank-header.png") });
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  await button("4 members").tap();
  const preview = page.getByRole("dialog", { name: "QA Visitors" });
  await preview.getByText("QA warrior").waitFor();
  assert.equal(await preview.locator(".hero-activity").count(), 0);
  await page.screenshot({ path: resolve(out, "directory-preview.png"), animations: "disabled" });
  await preview.getByRole("button", { name: /QA warrior/ }).tap();
  const build = page.getByRole("dialog", { name: "QA warrior · Build" });
  await build.getByText("Bloodletter", { exact: true }).waitFor();
  assert.equal(await build.locator("summary").count(), 6);
  assert.equal(await build.getByRole("button", {name: "Remove member"}).count(), 0);
  for (const [width, height] of [[320,568], [360,740], [390,844]]) {
    await page.setViewportSize({ width, height });
    assert(await build.evaluate(node => node.scrollWidth <= node.clientWidth));
    await page.screenshot({ path: resolve(out, "build-" + width + ".png"), animations: "disabled" });
  }
  await build.getByText("Bloodletter", { exact: true }).tap();
  await build.getByRole("list", { name: "Item stats" }).waitFor();
  await build.getByRole("button", { name: "Skills" }).tap();
  await build.getByText("Notching Cut").waitFor();
  await build.getByRole("button", { name: "Back" }).tap();
  await preview.getByRole("button", { name: "Back" }).tap();
  await page.getByRole("button", { name: "Join QA Visitors" }).tap();
  await page.getByRole("heading", { name: "QA Visitors", exact: true }).waitFor();
  await page.getByText("2 online", { exact: true }).waitFor();
  await button("All 5 members").tap();
  const members = page.getByRole("list", { name: "Clan members" });
  await members.getByText("Seen 3d ago").waitFor();
  await members.getByText("Seen 24m ago").waitFor();
  await members.getByText("Last seen unknown").waitFor();
  assert.equal(await members.getByRole("listitem").count(), 5);
  assert.equal(await members.getByText("Build shared").count(), 1);
  await capture("members");
  await members.getByRole("button", { name: /QA warrior/ }).tap();
  await build.getByText("Bloodletter", { exact: true }).waitFor();
  await build.getByRole("button", { name: "Back" }).tap();
  await page.getByText(/Clan hall · Raid training/).tap();
  await page.getByRole("button", { name: "Leave clan", exact: true }).tap();
  await page.getByText("Start a clan", { exact: true }).tap();
  await page.getByLabel("Clan name", { exact: true }).fill("QA Expedition");
  await page.getByRole("button", { name: "Create clan", exact: true }).tap();
  await page.getByRole("heading", { name: "QA Expedition", exact: true }).waitFor();
  await page.getByText("Add member", { exact: true }).tap();
  await page.getByLabel("Character code", { exact: true }).fill(allies[1].profileId);
  await button("Invite to clan").tap();
  await page.getByText("Invitation sent").waitFor();
  const guildId = (await store.readSocial()).memberships[profileId];
  await call("guilds/join", { guildId }, allies[1].token);
  await button("Back to Wyrdholt").tap();
  await community.getByRole("button", { name: "Clan", exact: true }).tap();
  await members.getByRole("button", { name: /QA ranger/ }).tap();
  await button("Remove member").tap();
  await button("Confirm removal").tap();
  await page.getByText("Member removed").waitFor();
  assert.equal((await store.readSocial()).memberships[allies[1].profileId], undefined);
  await button("Browse clans").tap();
  const browse = page.getByRole("dialog", { name: "Browse clans" });
  await browse.getByRole("button", { name: "4 members" }).tap();
  await preview.getByText("QA warrior").waitFor();
  await preview.getByRole("button", { name: "Back" }).tap();
  await browse.getByRole("button", { name: "Back" }).tap();
  await page.getByRole("button", { name: "Dungeon & raid" }).tap();
  await page.getByRole("button", { name: /^Friends/ }).tap();
  for (const ally of allies) await page.getByRole("button", { name: new RegExp(`Accept QA .* · ${ally.profileId.slice(0, 8)}`) }).tap();
  await page.getByRole("list", { name: "Friends" }).getByText("Seen 3h ago").waitFor();
  await page.getByRole("button", { name: "Dungeon", exact: true }).tap();
  const companions = page.getByRole("group", { name: "Dungeon companions" });
  await companions.getByRole("button", { name: /QA warrior.*Online/ }).tap();
  assert(await button("Enter Briar Vault").isDisabled());
  await companions.getByRole("button", { name: /QA ranger.*Seen 3h ago/ }).tap();
  assert.equal(await companions.locator('[aria-pressed=true]').count(), 2);
  await capture("dungeon");
  await page.getByRole("button", { name: "Enter Briar Vault" }).tap();
  await page.getByText(/^Dungeon cleared · 3 waves won/).waitFor();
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
  await page.getByText("32 clan marks · #1 this week", { exact: true }).waitFor();
  await page.getByRole("heading", { name: "Clan", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(out, "clan.png") });
  await page.getByRole("button",{name:/^Missions/}).first().tap();
  await page.getByLabel("Weekly clan contribution").waitFor();
  await capture("weekly-chests");
  await page.getByRole("button",{name:"Claim all · 9 Tokens",exact:true}).tap();
  await page.getByRole("button",{name:"Claim all · 0 Tokens",exact:true}).waitFor();
  await page.getByRole("button",{name:/^Shop/}).first().tap();
  await page.locator(".market-row").filter({hasText:"100 Gold"}).first().waitFor();
  await capture("clan-shop");
  await page.getByRole("button",{name:"6 Tokens",exact:true}).tap();
  await page.getByRole("heading",{name:"3 Clan Tokens",exact:true}).waitFor();
  await page.getByRole("button",{name:"10 Tokens",exact:true}).waitFor();
  await nav.getByRole("button", { name: "Leaderboard", exact: true }).tap();
  assert.equal(await page.getByRole("button", { name: /Submit/ }).count(), 0);
  await page.getByRole("listitem").filter({ hasText: "Online QA" }).getByText("✓ Cleared").waitFor();
  await page.getByRole("listitem").filter({ hasText: "Online QA" }).getByText("QA Expedition").waitFor();
  await capture("players");
  await page.getByRole("button", { name: "Clans", exact: true }).tap();
  await page.getByRole("listitem").filter({ hasText: "QA Expedition" }).getByText("12 renown").waitFor();
  await page.screenshot({ path: resolve(out, "leaderboard.png") });
  await button("1 member").tap();
  await page.getByRole("dialog").getByText("Online QA").waitFor();
  await page.screenshot({ path: resolve(out, "rank-preview.png"), animations: "disabled" });
  await page.getByRole("dialog").getByRole("button", { name: "Back" }).tap();
  await page.getByRole("button", { name: "Back to Wyrdholt" }).tap();
  await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Menu", exact: true }).tap();
  await community.getByRole("button", { name: "Leaderboard", exact: true }).tap();
  await page.getByRole("listitem").filter({ hasText: "Online QA" }).getByText("✓ Cleared").waitFor();
  // Keep the first selection when choosing a companion from another page.
  for (const extra of extras) {
    await call("friends", { profileId, add: true }, extra.token);
    await call("friends", { profileId: extra.profileId, add: true }, key);
    await call("borrowing", { enabled: true }, extra.token);
  }
  await button("Back to Wyrdholt").tap();
  await community.getByRole("button", { name: "Party" }).tap();
  await companions.getByRole("button", { name: /QA warrior/ }).tap();
  await button("Next heroes").tap();
  await companions.getByRole("button", { name: /Moon/ }).tap();
  await page.getByText("Party 3/3").waitFor();
  await capture("party-page");
  await button("Remove QA warrior").tap();
  await page.getByText("Party 2/3").waitFor();
  assert.deepEqual(errors, []);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log("PASS mobile direct clan and leaderboard, anonymous standings, local character preserved, private registration, persistent reconnect, recovery, open clan join, party, dungeon, clan duties and weekly standings");
} finally {
  await browser?.close();
  await new Promise(resolve => api.close(resolve));
  await web.close();
  store.close();
}
