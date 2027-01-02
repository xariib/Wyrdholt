// Real local session, offline expedition and weekend trading. Disposable saves only.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, BUILD_COSTS, BUILDING_IDS, BUILDINGS, COMPANION_COST, COMPANION_IDS, COMPANIONS,
  createProfile, parseSave, PATH_DAY, serializeSave, settleOffline, startGearHistory, startRun, townView,
} from "@emberbound/game-core";
import { content, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const friday=Date.UTC(2027,0,1,16);
const cases=[[320,568,"warrior",0],[360,640,"monk",1],[390,844,"ranger",3],[412,915,"mage",4]];
function act(p,action) {
  const input={revision:p.paths?.revision??0,classId:p.character.activeClassId,...action};
  const result=applyCommand(p,content,{type:"town",input},{contentTimeMs:p.clock.lastSettledWallMs});
  assert(result.ok,result.error);
}
function fixture(cls,rank) {
  const p=createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",
    masterSeed:71,nowWallMs:friday-120*PATH_DAY});
  p.clock.lastSettledWallMs=friday;
  p.gold=42_000_000;
  setLevel(p,40);
  setMastery(p,cls,25);
  Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:10});
  startGearHistory(p,content);
  p.schema=13;
  p.paths={lastAt:friday,revision:2000,misses:1,waystones:600,wyrdsteel:340,shrine:{},
    progress:{path:{wins:500,dailies:100,tiers:1,best:0,paidDay:Math.floor(friday/PATH_DAY)-1,deeds:[]}}};
  for(const id of BUILDING_IDS)for(let i=0;i<rank;i++)act(p,{action:"build",id});
  const saved=parseSave(serializeSave(p,friday));
  assert(saved.ok,saved.reason);
  return p;
}

function voyage(p) {
  startRun(p,content,"greenfields","farm",0);
  const target=townView(p,content,p.clock.lastSettledWallMs).supplies.target;
  const report=settleOffline(p,content,p.clock.lastSettledWallMs+target*15000+60000);
  assert(report.victories>=target,report.victories+" expedition wins");
  assert(townView(p,content,p.clock.lastSettledWallMs).supplies.ready);
  const saved=parseSave(serializeSave(p,p.clock.lastSettledWallMs));
  assert(saved.ok,saved.reason);
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/paths/town-ui/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errors=[];
try {
  for(const [width,height,cls,rank] of cases){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(11000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=fixture(cls,rank);
    const town=page.getByRole("region",{name:"Town",exact:true});
    const sheet=page.getByRole("dialog",{name:"Review purchase",exact:true});
    const button=name=>town.getByRole("button",{name,exact:typeof name==="string"});
    const enter=async()=>{
      await page.getByRole("button",{name:"Visit village",exact:true}).tap();
      await page.getByRole("button",{name:"Town",exact:true}).tap();
      await expect(town).toBeVisible();
    };
    const shot=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      const view=await sheet.isVisible()?sheet:await town.isVisible()?town:page.locator("main.screen:visible").first();
      assert(await view.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const save=async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    const purchase=async(target,gold,stones=0,label)=>{
      const before=await save();
      await target.tap();
      const confirm=sheet.getByRole("button",{name:"Confirm purchase"});
      await expect(confirm).toBeEnabled();
      if(label)await shot(label);
      await confirm.evaluate(b=>{b.click(); b.click();});
      await expect(sheet).not.toBeVisible();
      const after=await save();
      assert.equal(after.gold,before.gold-gold);
      assert.equal(after.paths.waystones,before.paths.waystones-stones);
      assert.equal(after.paths.revision,before.paths.revision+1);
      return after;
    };
    try {
      await openFixtureSave(page,site.base,p,friday);
      await enter();
      await shot("town");
      if(width===320)assert.equal(await town.locator(".town-district").evaluate(e=>getComputedStyle(e,"::after").animationName),"none");
      for(const id of BUILDING_IDS){
        await button(new RegExp("^"+BUILDINGS[id].name+" · Level")).tap();
        const after=await purchase(button(/^Upgrade · /),BUILD_COSTS[rank],0,id==="shrine"?"build":undefined);
        assert.equal(after.town.levels[id],rank+1);
      }
      await shot("upgraded");
      if(rank===4)assert.equal((await save()).gold,6_000_000);
      await button("Market").tap();
      await expect(town.locator(".town-offer")).toHaveCount(6);
      await shot("market");
      assert(await town.locator(".town-offer").evaluateAll(rows=>rows.every(row=>{
        const price=row.querySelector("strong").getBoundingClientRect();
        return row.getBoundingClientRect().bottom-price.bottom>=4 && row.scrollWidth<=row.clientWidth+1;
      })),"Leave breathing room under every market price");
      const offers=townView(await save(),content,friday).offers;
      for(const i of [0,5]){
        const item=town.locator(".town-offer").nth(i);
        await purchase(item,offers[i].price,0,"trade-"+i);
        await expect(item).toBeDisabled();
      }
      await button("Pets").tap();
      await expect(town.locator(".town-pets button")).toHaveCount(12);
      const key=COMPANION_IDS[rank*2+1];
      await button(COMPANIONS[key]).tap();
      await shot("pets");
      const adopted=await purchase(button(/^Adopt /),0,COMPANION_COST,"adopt");
      assert.equal(adopted.town.active,undefined);
      await button(/^Equip /).tap();
      await expect(button(/^Rest /)).toBeVisible();
      assert.equal((await save()).town.active,key);
      await page.getByRole("button",{name:"Back to village",exact:true}).tap();
      await expect(page.locator(".village-pet .trail-sprite")).toBeVisible();
      await shot("village");
      await page.reload();
      await expect(page.getByRole("button",{name:"Visit village",exact:true})).toBeVisible();
      await page.waitForFunction(()=>window.__emberRenderer?.lastFrame);
      await expect(page.locator(".trail-companion .trail-sprite")).toBeVisible();
      await shot("adventure");
      await enter();
      await button("Supplies").tap();
      await shot("supplies");
      const funded=await purchase(button(/^Buy supplies /),townView(await save(),content,friday).stockPrice);
      assert.equal(funded.town.active,key);
      voyage(funded);
      await openFixtureSave(page,site.base,funded,funded.clock.lastSettledWallMs);
      await enter();
      await button("Supplies").tap();
      await shot("ready");
      const prize=townView(funded,content,funded.clock.lastSettledWallMs).supplies.scrap;
      await button("Collect Forge Scrap").tap();
      await expect(button(/^Buy supplies /)).toBeVisible();
      const after=await save();
      assert.equal(after.forgeScrap,(funded.forgeScrap??0)+prize);
      assert.equal(after.town.active,key);
      console.log(width,cls,"passed",key,prize);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
