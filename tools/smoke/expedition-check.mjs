// Run with node --import tsx after the QA build. Never point this at a persistent world.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";

const out = resolve("tools/smoke/out/expedition");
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
await p.route(/^https?:/,async route=>{
  const url = new URL(route.request().url());
  if (![base,origin].includes(url.origin)) { errors.push(url.origin); return route.abort(); }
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
  await button("Clan").first().tap();
  await board.waitFor();
  await p.waitForTimeout(500);
  await shot("guest");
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
  await expect(button("Journal · 3/3")).toBeVisible();
  for(const amount of [25,10,15]) {
    const claim = board.getByRole("button",{name:new RegExp("^Claim "+amount+" Gold")});
    await claim.tap();
    await expect(claim).toHaveCount(0,{timeout:10000});
  }
  await button("Journal · 3/3").tap();
  await expect(p.getByRole("dialog",{name:"Expedition journal"})).toContainText("50 Gold earned");
  await shot("journal");
  assert.deepEqual(errors,[]);
  console.log("PASS guest, login, solo clan, 5 layouts, focus, lost response, replay, rotation, claims");
} catch(e) {
  await shot("failure");
  console.error((await p.locator("body").innerText()).slice(0,600),errors);
  throw e;
} finally { await browser.close(); api.close(); store.close(); web.httpServer.close(); }
