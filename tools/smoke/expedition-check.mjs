// Run with node --import tsx after the QA build. Never point this at a persistent world.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";

const out = resolve(process.env.EXPEDITION_CHECK_OUT ?? "tools/smoke/out/expedition");
await mkdir(out,{recursive:true});
const web = await preview({root:resolve("apps/mobile"),configFile:false,build:{outDir:process.env.EMBERBOUND_QA_DIST ?? "dist"},preview:{host:"127.0.0.1",port:0}});
const base = "http://127.0.0.1:"+web.httpServer.address().port;
const store = new SqliteAuthorityStore(":memory:");
let offset = 0;
const api = createAuthorityHttp(store,loadLiveConfig(),{origins:[base],allowRegistration:true,now:()=>Date.now()+offset});
await new Promise(done=>api.listen(0,"127.0.0.1",done));
const origin = "http://127.0.0.1:"+api.address().port;
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors = [];
const p = await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
p.setDefaultTimeout(20000);
const button = name=>p.getByRole("button",{name,exact:true});
const shot = name=>p.screenshot({path:resolve(out,name+".png")});
const board = p.getByRole("region",{name:"Clan expedition"});
const film = p.getByRole("dialog",{name:"Expedition replay"});
const clan = p.getByRole("navigation",{name:"Online navigation"}).getByRole("button",{name:"Clan",exact:true});
p.on("pageerror",error=>errors.push(error.message));
let drop = true;
let advertise = false;
let journalFixture;
await p.route(/^https?:/,async route=>{
  const url = new URL(route.request().url());
  if (![base,origin].includes(url.origin)) { errors.push(url.origin); return route.abort(); }
  if (!advertise && url.pathname === "/v1/events") {
    assert(!route.request().headers().authorization);
    const response = await route.fetch();
    const data = await response.json();
    delete data.expeditionVersion;
    return route.fulfill({response,json:data});
  }
  if (journalFixture && url.pathname === "/v1/social" && route.request().method()==="GET") {
    const response = await route.fetch();
    const data = await response.json();
    if (journalFixture === "legacy") delete data.expedition.completedPhases;
    else data.expedition.completedPhases = 36;
    return route.fulfill({response,json:data});
  }
  if (drop && url.pathname === "/v1/expeditions/contribute" && route.request().method()==="POST") {
    drop = false;
    const committed = await route.fetch();
    assert((await committed.json()).ok);
    return route.abort();
  }
  await route.continue();
});
await p.addInitScript(origin=>localStorage.setItem("wyrdholt.online.account.v1",JSON.stringify({origin,key:""})),origin);
try {
  await p.goto(base);
  await p.locator(".class-option").filter({hasText:"Warrior"}).tap();
  await button("Begin in Greenfields").tap();
  const legacy = p.waitForResponse(origin+"/v1/events");
  await button("Clan").first().tap();
  await (await legacy).finished();
  await expect(button("Link save or log in")).toBeVisible();
  await expect(board).toHaveCount(0);
  advertise = true;
  await p.evaluate(()=>window.dispatchEvent(new Event("online")));
  await board.waitFor();
  await p.waitForTimeout(500);
  await shot("guest");
  await button("How to play").tap();
  await button("3 Toll").tap();
  await expect(p.getByRole("dialog",{name:"Expedition journal"})).toContainText("heavy wave for two seconds");
  await p.keyboard.press("Escape");
  await button("Link save or log in").tap();
  const pass = crypto.randomUUID();
  await p.getByLabel("Username").fill("tide");
  await p.getByLabel("Password",{exact:true}).fill(pass);
  await p.getByLabel("Confirm password").fill(pass);
  await button("Create login & link save").tap();
  await button("Sync now").waitFor();
  await clan.tap();
  await p.getByText("Start a clan",{exact:true}).tap();
  await p.getByLabel("Clan name",{exact:true}).fill("Nightwatch");
  await button("Create clan").tap();
  const fight = button("Fight solo");
  await fight.waitFor();
  const screen = p.locator(".online-screen");
  await expect(fight).toBeInViewport({ratio:1});
  for (const [width,height] of [[320,568],[360,640],[390,844],[412,915],[640,320]]) {
    await p.setViewportSize({width,height});
    await p.waitForTimeout(250);
    await shot("clan-"+width);
    assert(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert(await board.locator("button").evaluateAll(nodes=>nodes.every(el=>el.clientHeight>=42)));
    await expect(board.getByRole("progressbar",{name:"Clan phase progress"})).toBeVisible();
    await expect(fight).toBeInViewport({ratio:1});
  }
  await p.setViewportSize({width:320,height:568});
  await p.emulateMedia({reducedMotion:"reduce"});
  const journal = button("Journal · 0/3");
  await journal.focus();
  await p.keyboard.press("Enter");
  await expect(p.getByRole("dialog",{name:"Expedition journal"})).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(journal).toBeFocused();
  await fight.tap();
  await button("Refresh clan & sync").tap();
  const replay = board.getByRole("button",{name:/^Replay/});
  await replay.tap();
  await film.waitFor();
  await film.getByText("Pause",{exact:true}).tap();
  await shot("recovered");
  await film.getByText("Back",{exact:true}).tap();
  assert.equal(await board.getByText("Fight solo").count(),0);
  // Only the isolated authority clock moves. Every extra attempt needs a new gesture.
  for(let i=0;i<8;i++) {
    offset+=4*3600_000+1000;
    await p.evaluate(()=>window.dispatchEvent(new Event("online")));
    await fight.tap();
    await film.waitFor();
    await shot("replay-"+i);
    await p.keyboard.press("Escape");
    await expect(film).toHaveCount(0);
    await expect(replay).toBeFocused();
    if(await board.getByText(/Voyage 2/).count()) break;
  }
  const full = board.getByRole("button",{name:/^Journal · 3\/3/});
  await expect(full).toContainText("Keepsakes 0/8");
  for(const amount of [25,10,15]) {
    const claim = board.getByRole("button",{name:new RegExp("^Claim "+amount+" Gold")});
    await claim.tap();
    await expect(claim).toHaveCount(0,{timeout:10000});
  }
  await full.tap();
  const log = p.getByRole("dialog",{name:"Expedition journal"});
  await expect(log).toContainText("50 Gold earned");
  await expect(log).toContainText("Ferry compass · 3/4 phases");
  await expect(log).toContainText("Help finish 1 more phase");
  await button("Phases · 3/3").tap();
  await expect(log).toContainText("Two voices rose from the lake");
  await shot("journal");
  await p.keyboard.press("Escape");
  await expect(full).toBeFocused();
  // Earn the fourth phase credit. Unclaimed Gold must still count in the journal.
  for(let i=0;i<5;i++){
    offset+=4*3600_000+1000;
    await p.evaluate(()=>window.dispatchEvent(new Event("online")));
    await fight.tap();
    await film.waitFor();
    await p.keyboard.press("Escape");
    if(await board.getByText("Keepsakes 1/8").count()) break;
  }
  await expect(full).toContainText("Keepsakes 1/8");
  await full.tap();
  await expect(log).toContainText("60 Gold earned");
  await expect(log).toContainText("two empty chairs");
  for (const [width,height] of [[320,568],[360,640],[390,844],[412,915],[640,320]]) {
    await p.setViewportSize({width,height});
    await expect(button("Ferry compass · Found")).toBeInViewport();
    await expect(log.getByText(/two empty chairs/)).toBeInViewport({ratio:1});
    assert(await log.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const items = log.getByRole("group",{name:"Choose a keepsake"}).getByRole("button");
    await expect(items).toHaveCount(8);
    assert(await items.evaluateAll(nodes=>nodes.every(el=>el.offsetWidth>=44 && el.offsetHeight>=44)));
    await shot("keepsakes-"+width);
  }
  await p.setViewportSize({width:320,height:568});
  await button("Singer’s bead · Locked until 6 phases").tap();
  await expect(log).toContainText("Help finish 2 more phases");
  await expect(log).not.toContainText("count the shallows");
  await log.getByRole("button",{name:"Back"}).tap();
  // Presentation fixtures only. Do not fast-forward or alter the authority ledger.
  journalFixture = "legacy";
  await p.evaluate(()=>window.dispatchEvent(new Event("online")));
  await expect(full).not.toContainText("Keepsakes");
  await full.tap();
  await button("1 Choir").tap();
  await expect(log).toContainText("Two voices rose from the lake");
  await expect(log).not.toContainText("Keepsakes");
  await p.keyboard.press("Escape");
  journalFixture = "complete";
  await p.evaluate(()=>window.dispatchEvent(new Event("online")));
  await expect(full).toContainText("Keepsakes 8/8");
  await full.tap();
  await expect(log).toContainText("Collection complete");
  await expect(log).toContainText("single, sleepy toll");
  await shot("collection");
  assert.deepEqual(errors,[]);
  console.log("PASS guest capability, login, solo clan, 5 layouts, focus, lost response, replay, rotation, claims, keepsakes and older worlds");
} catch(e) {
  await shot("failure");
  console.error((await p.locator("body").innerText()).slice(0,600),errors);
  throw e;
} finally { await browser.close(); api.close(); store.close(); web.httpServer.close(); }
