// Run against an isolated QA build with a disposable Farm and real research settlement.
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import assert from "node:assert/strict";
import { advanceAdventure,applyCommand,cloneProfile,createProfile,parseSave,serializeSave,simulateOffline } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
const now = Date.UTC(2027,0,2,12);
function fixture(offline) {
  const started=offline?now-600000:now;
  const p=createProfile(content,{activeClassId:"monk",alternateClassId:"mage",name:"Scholar",masterSeed:3,nowWallMs:started});
  const options={contentTimeMs:started,offline:false};
  const apply=command=>{
    const result=applyCommand(p,content,command,options);
    assert(result.ok,result.error);
  };
  if(offline) {
    p.adventure.zones.greenfields.bestStage=6;
    p.gold=400;
    apply({type:"research",input:{action:"unlock",slot:0,revision:0}});
    apply({type:"research",input:{action:"start",id:"speed",slot:0,revision:1}});
  }
  apply({type:"startFarm",zoneId:"greenfields"});
  const probe=cloneProfile(p);
  if(offline) {
    const s=simulateOffline(probe,content,now-started,now);
    assert.equal(s.research?.completed,1);
    assert(s.levelAfter>s.levelBefore);
  } else {
    let finish;
    advanceAdventure(probe,content,600000,{...options,onEvent(e) {
      if(e.type==="fightSettled"&&e.levelsGained>0) finish??=probe.clock.simulatedMs;
    }});
    assert(finish>2000);
    advanceAdventure(p,content,finish-2000,options);
  }
  const save=parseSave(serializeSave(p,now));
  assert(save.ok,save.reason);
  return p;
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/paths/compact-ui/screens");
await mkdir(out,{recursive:true});
const errors=[];
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  for (const [width,height,offline] of [[320,568,true],[390,844,true],[360,640,false],[412,915,false]]) {
    const quiet=width<390;
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,
      reducedMotion:quiet?"reduce":"no-preference"});
    page.setDefaultTimeout(20000);
    page.on("pageerror",error=>errors.push(error.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const verify=async (root,kind)=>{
      const seal=root.locator(".progress-seal[data-kind="+kind+"]");
      await expect(seal).toBeInViewport({ratio:1});
      await expect(seal).toHaveCSS("animation-name",quiet?"none":"progress-seal");
      assert(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1),kind+" overflow");
    };
    const shot=async label=>{
      await page.waitForTimeout(300);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
    };
    try {
      if(!offline) {
        await page.clock.install({time:now-1000});
        await page.clock.pauseAt(now);
      }
      const p=fixture(offline);
      await openFixtureSave(page,site.base,p,now);
      if(offline) {
        const report=page.getByRole("dialog",{name:"Offline rewards"});
        await expect(report).toBeVisible({timeout:30000});
        await verify(report,"level");
        await verify(report,"research");
        await shot("offline");
        await report.getByRole("button",{name:"Continue",exact:true}).tap();
        await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Menu"}).tap();
        await page.getByRole("button",{name:"The Grand Library"}).tap();
        const row=page.locator(".library-completed");
        await expect(row).toContainText("Research Speed · 1");
        await row.scrollIntoViewIfNeeded();
        await verify(row,"research");
        await shot("completed");
      } else {
        await page.locator(".combat-host canvas").first().waitFor();
        // The simulation clock is paused. Reserve the first second for texture
        // decoding and show the actual sprite even on a cold browser start.
        let elapsed=0;
        await expect.poll(async ()=>{
          await page.clock.fastForward(20);
          elapsed+=20;
          return page.evaluate(()=>!!window.__emberRenderer?.actors.get("hero")?.tex.asset);
        },{timeout:10000,intervals:[30,60,120,240]}).toBe(true);
        await page.clock.fastForward(1000-elapsed);
        await page.clock.fastForward(1100);
        const milestone=page.locator(".first-moment button");
        await expect(milestone).toContainText(/Level up!.*Train in Character/);
        await verify(milestone,"level");
        await shot("level");
      }
      const saved=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(saved.ok,saved.reason);
      assert(saved.profile.character.level>p.character.level);
      if(offline) assert.equal(saved.profile.library.levels.speed,1);
      console.log("PASS",width,offline?"offline and library":"online level-up",quiet?"reduced":"animated");
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await site.close();
}
