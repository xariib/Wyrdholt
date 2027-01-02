// Local browser + in-memory authority. The disposable login never leaves localhost.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium,expect } from "playwright/test";
import { applyCommand,createProfile,cruciblePin,crucibleOffers,crucibleResetAt,crucibleWeekAt,replayCrucible,serializeSave,sha256Hex } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite,openFixtureSave } from "../fixtures/browser-save.mjs";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { CloudSaves } from "../../apps/server/src/authority/cloud.ts";
import { crucibleStandings } from "../../apps/server/src/authority/crucible.ts";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/crucible/honors");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const store=new SqliteAuthorityStore(":memory:");
const start=Date.UTC(2027,0,1),week=crucibleWeekAt(start),now=crucibleResetAt(week)+1000;
const key="h".repeat(43),username="laurel",account="login-"+sha256Hex(username);
try {
  const p=createProfile(content,{name:"Rowan",masterSeed:1,activeClassId:"warrior",alternateClassId:"mage",nowWallMs:start});
  const input={week,classId:"monk",choices:[]};
  for(let n=0;n<17;n++){
    const run=replayCrucible(content,input);
    if(run.status!=="choice")break;
    input.choices.push(run.offers[0]);
  }
  assert(applyCommand(p,content,{type:"submitCrucible",input},{contentTimeMs:start}).ok);
  const save=serializeSave(p,start);
  const receipt=await new CloudSaves(content,store,()=>start).link({username,salt:"a".repeat(32),save},key);
  assert(receipt.ok,receipt.error);
  // A new contender's pin comes from this week's server-verified replay.
  // Last week's title must still belong to Rowan.
  const second=createProfile(content,{name:"Thistle",masterSeed:7,activeClassId:"mage",alternateClassId:"monk",nowWallMs:now});
  const trial={week:week+1,classId:"warrior",choices:[]};
  const policy=["edge","renewal","heart","hunt","roots","feast"];
  for(let n=1;n<=16;n++){
    if(replayCrucible(content,trial).status!=="choice")break;
    const offers=crucibleOffers(trial.week,n*3);
    trial.choices.push(policy.find(id=>offers.includes(id)));
  }
  assert(applyCommand(second,content,{type:"submitCrucible",input:trial},{contentTimeMs:now}).ok);
  const pin=cruciblePin(second.crucible.score.completed);
  assert(pin);
  const linked=await new CloudSaves(content,store,()=>now).link({username:"thistle",salt:"c".repeat(32),
    save:serializeSave(second,now)},"s".repeat(43));
  assert(linked.ok,linked.error);
  for(const [width,height] of [[320,568],[360,640],[390,844],[412,915]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(7500);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:/,async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==site.base)return route.abort();
      if(url.pathname==="/v1/crucible"){
        const data=await crucibleStandings(store,account,url.searchParams,now);
        assert.equal(data.honor?.rank,1);
        return route.fulfill({json:data});
      }
      if(url.pathname.startsWith("/v1/"))return route.abort();
      return route.continue();
    });
    const journal={receipt,owner:p.createdAtWallMs+"/"+p.masterSeed,login:sha256Hex(site.base+"/"+key),lastSync:now,
      start:0,end:0,steps:[],checksum:JSON.parse(serializeSave(p,now)).checksum};
    await page.addInitScript(({account,journal})=>{
      localStorage.setItem("wyrdholt.online.account.v1",JSON.stringify(account));
      localStorage.setItem("wyrdholt.cloud.journal.v1",JSON.stringify(journal));
    },{account:{origin:site.base,key,username},journal});
    await openFixtureSave(page,site.base,p,now);
    const nav=page.getByRole("navigation",{name:"Game navigation"});
    const capture=async name=>{
      await page.waitForTimeout(140);
      await page.screenshot({path:resolve(out,width+"-"+name+".png")});
    };
    await nav.getByRole("button",{name:"Gear"}).tap();
    await expect(page.getByRole("button",{name:"Runes & Relics"})).toBeVisible();
    await capture("gear");
    await nav.getByRole("button",{name:"Challenges"}).tap();
    await page.getByRole("button",{name:"Crucible",exact:true}).tap();
    await page.getByRole("button",{name:"Rankings",exact:true}).tap();
    await expect(page.getByText("Crown of Cinders")).toBeVisible();
    const row=page.locator(".crucible-ranks li").filter({hasText:"Thistle"});
    await expect(row.getByRole("img",{name:pin.name})).toBeVisible();
    assert(await row.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await capture("rank");
    assert.equal(errors.length,0);
    await page.close();
  }
  console.log("Verified a real archived rank and trophy at four widths.");
} finally {
  store.close();
  await browser.close();
  await site.close();
}
