import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, createProfile, parseSave } from "@emberbound/game-core";
import { content, setLevel, withLegacyStarterGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/paths/screens");
await mkdir(out,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const now=Date.UTC(2027,0,1,16);
const errors=[];
try {
  for (const [width,height,cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(7500);
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=withLegacyStarterGear(createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:888,nowWallMs:now}));
    setLevel(p,12);
    Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:1});
    assert(applyCommand(p,content,{type:"startFarm",zoneId:"greenfields"},{contentTimeMs:now}).ok);
    await openFixtureSave(page,site.base,p,now);
    const open=async()=>{
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Challenges"}).tap();
      await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Paths"}).tap();
    };
    const screen=page.locator(".four-paths");
    const photo=async k=>{
      await page.waitForTimeout(140);
      await page.screenshot({path:resolve(out,width+"-"+k+".png")});
      assert(await screen.evaluate(e=>e.clientWidth>=e.scrollWidth-1),k+" overflow");
    };
    const tap=name=>screen.getByRole("button",{name}).first().tap();
    const save=async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    let clock=now;
    const advance=async()=>{
      await expect(screen.locator(".path-battle")).toBeVisible();
      clock+=15000;
      await page.clock.setFixedTime(clock);
      // A time jump does not advance setTimeout on a fixed Date clock.
      await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Hunts"}).tap();
      await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Paths"}).tap();
      await expect(screen.locator(".path-battle")).toHaveCount(0,{timeout:15000});
    };
    try {
      await open();
      await photo("hub");
      await tap(/The Cursed Vault/); await tap("Fury"); await photo("curses");
      const nav = await page.getByRole("navigation",{name:"Game navigation"}).boundingBox();
      const checkAboveNav = async locator=>{
        for (const control of await locator.all()) {
          const r=await control.boundingBox();
          assert(r && r.height>=44 && r.y+r.height<=nav.y+1, (await control.innerText())+" below thumb reach");
        }
      };
      await checkAboveNav(screen.locator(".paths-curses button, .paths-level select, .primary"));
      await expect(screen.locator(".path-quote")).toContainText("11 Waystones");
      await expect(screen.locator(".path-quote")).toContainText("3% Wyrdsteel");
      const reward=await screen.locator(".path-quote").boundingBox();
      assert(reward.y+reward.height<=nav.y+1,"Vault payout must fit");
      await tap("All paths"); await tap(/The Wandering Path/); await tap(/Enter/);
      await expect(screen.locator(".wandering-map")).toBeVisible();
      await photo("route");
      await tap(/^Briar den .*Choose/);
      await expect(screen.locator(".path-battle canvas").first()).toBeVisible();
      await page.waitForTimeout(600);
      await photo("battle");
      const frame=await screen.locator(".path-battle").boundingBox();
      assert(frame.y+frame.height<=height-56,"Feet below the fold");
      await page.reload(); await open();
      await advance();
      await tap(/^Oak altar .*Choose/); await tap(/^Stream bank .*Choose/); await advance();
      await tap(/^Moss camp .*Choose/); await tap(/^Hidden ford .*Choose/); await tap(/^Hearth .*Choose/);
      await photo("guardian");
      await tap(/^Flinttusk .*Choose/); await advance();
      await expect(screen.getByRole("status")).toContainText("First clear");
      await photo("victory");
      const won=await save();
      assert.equal(won.paths.progress.path.wins,1);
      assert(won.paths.waystones>=10 && won.paths.waystones<=15);
      assert(won.clock.simulatedMs>0);
      await tap("Waystone Shrine"); await tap(/Heart of Oak/); await tap(/Spend 10/);
      await expect(screen).toContainText("Heart of Oak · 1/10");
      await photo("shrine");
      await checkAboveNav(screen.locator(".shrine-blessings button"));
      assert.equal((await save()).paths.waystones,won.paths.waystones-10);
      await tap("All paths"); await tap(/The Forgotten Forge/); await tap(/The Foundry/); await tap(/Enter/); await advance();
      await expect(screen.getByRole("status")).toContainText("Wyrdsteel");
      const gear=(await save()).paths.receipt.item;
      assert.equal(content.item(gear).slot,"ring");
      const balances = (await save()).paths;
      await page.getByRole("button",{name:"Wallet",exact:true}).tap();
      const wallet = page.getByRole("dialog",{name:"Wallet"});
      for (const [name,value] of [["Waystones",balances.waystones],["Wyrdsteel",balances.wyrdsteel]]) {
        const currency = wallet.locator("details").filter({has:page.getByText(name,{exact:true})});
        await expect(currency.locator("b")).toHaveText(String(value));
      }
      await wallet.getByRole("button",{name:"Back"}).tap();
      assert.deepEqual((await save()).paths,balances);
      console.log(width,cls,"passed",gear);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
