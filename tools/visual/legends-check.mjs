import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium,expect } from "playwright/test";
import { creditLegend,createProfile,legendView,legendArrival,parseSave } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite,openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/legends/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors=[];
try {
  const now=Date.UTC(2027,0,1);
  for(const [width,height,cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]){
    const p=createProfile(content,{name:"Rowan",masterSeed:40,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",nowWallMs:now});
    p.clock.simulatedMs=legendArrival(p.masterSeed,7);
    p.createdAtWallMs-=p.clock.simulatedMs;
    creditLegend(p,content,p.clock.simulatedMs);
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(11000);
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const photo=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      assert(await page.locator("main.screen:visible").first().evaluate(e=>e.scrollWidth<=e.clientWidth+1),label);
    };
    const read=async()=>{
      const save=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(save.ok,save.reason);
      return save.profile;
    };
    const tap=name=>page.getByRole("button",{name,exact:typeof name==="string"}).tap();
    const menu=()=>page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Menu"}).tap();
    await openFixtureSave(page,site.base,p,now);
    try {
      await tap(/^Today · Daily adventures/);
      const waiting=page.getByRole("button",{name:/8 waiting/});
      await waiting.scrollIntoViewIfNeeded();
      await photo("today");
      await waiting.tap();
      const panel=page.getByRole("region",{name:"Legendary Encounters"});
      await expect(panel).toBeVisible();
      let previous=await read();
      assert.equal(previous.legends.choices,"");
      for(let index=0;index<8;index++){
        const {id,story}=legendView(previous);
        await expect(panel).toContainText(story.name);
        await photo("story-"+id);
        const choice=index%2;
        const reward=story.choices[choice];
        const action=panel.getByRole("button",{name:new RegExp("^"+reward.label)});
        await expect(action).toBeInViewport({ratio:1});
        await action.evaluate(button=>{button.click();button.click();});
        await expect(panel.getByRole("status")).toContainText(reward.story);
        const current=await read();
        assert.equal(current.legends.choices,previous.legends.choices+choice);
        assert.equal(current.gold,previous.gold+reward.gold);
        assert.equal(current.forgeScrap??0,(previous.forgeScrap??0)+reward.scrap);
        if(!index){
          await photo("result");
          await menu();
          const places=page.getByRole("group",{name:"Places",exact:true});
          await expect(places.getByRole("button")).toHaveCount(4);
          await expect(places.getByRole("button",{name:"Legendary Encounters · 7 waiting"})).toBeVisible();
          const motion=await places.locator(".place-view").evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el,"::after").animationName));
          assert.equal(motion.filter(name=>name!=="none").length,width===320?0:3);
          await expect(page.getByRole("button",{name:"Encyclopedia",exact:true})).toBeInViewport({ratio:1});
          assert(await places.locator("b").evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1)));
          await photo("places");
          await tap(/^Legendary Encounters/);
        }else await tap(index===7?"Done":"Next encounter");
        previous=current;
      }
      await expect(panel).toContainText("8 / 16 endings");
      await tap(/^The Golden Caravan/);
      await photo("journal");
      await tap("Close journal");
      assert.deepEqual(await read(),previous);
      console.log("PASS",cls,width);
    } catch (error) {await photo("failure");throw error;}
    finally {await page.close();}
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();await site.close();}
