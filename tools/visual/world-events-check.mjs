// Exercise each seasonal encounter on the local, disposable test site.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { WORLD_EVENTS, FIRST_FIELD_EVENT, PATH_DAY, createProfile, startRun } from "@emberbound/game-core";
import { content, setLevel } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/paths/world/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  for(const [i,event] of WORLD_EVENTS.entries()){
    const [width,height]=[[320,568],[360,640],[390,844],[412,915]][i%4];
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:i===1?"reduce":"no-preference"});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const at=FIRST_FIELD_EVENT+(i*14+1)*PATH_DAY;
    const p=createProfile(content,{name:"Rowan",activeClassId:"warrior",alternateClassId:"mage",masterSeed:71,nowWallMs:at});
    setLevel(p,12);
    Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:10});
    const run=startRun(p,content,"greenfields","push",0);
    run.phase="fight";
    run.stageIndex=19;
    try{
      await page.clock.install({time:at-1000});
      await page.clock.pauseAt(at);
      await openFixtureSave(page,site.base,p,at);
      await expect.poll(async()=>{
        await page.clock.fastForward(30);
        return page.evaluate(()=>{
          const r=window.__emberRenderer;
          return !!r?.actors.get("hero")?.tex.asset&&!!r.actors.get("e0")?.tex.asset&&
            !!r.actors.get("e0").trophy?.crest.visible;
        });
      },{timeout:30000,message:"Wait for the hero, body and seasonal trophy atlases"}).toBe(true);
      await page.clock.fastForward(240);
      const data=await page.evaluate(()=>{
        const r=window.__emberRenderer;
        const foe=r.actors.get("e0"), crest=foe.trophy.crest;
        return {id:r.lastFrame.season?.id,mat:foe.variant,bytes:r.info().artDecodedBytes,
          standard:foe.trophy.atlas.asset.file,
          behind:foe.root.getChildIndex(crest)<foe.root.getChildIndex(foe.body),
          count:[...r.actors.values()].filter(a=>a.trophy).length,
          frame:crest.texture.frame.x};
      });
      console.log(width,event.id,data);
      await page.screenshot({path:resolve(out,event.id+".png")});
      assert.equal(data.id,event.id);
      assert.equal(data.mat,event.id);
      assert.equal(data.count,1);
      assert(data.behind);
      assert.match(data.standard,/^art\/events\/trophies\/[a-z_]+\.png$/);
      if(i===1)assert.equal(data.frame,0);
      assert(data.bytes<32*1024*1024);
      await page.getByRole("button",{name:"Visit village",exact:true}).tap();
      const sign=page.locator(".sky-sign summary");
      await expect(sign).toHaveAccessibleName("World Event · "+event.name);
      await page.screenshot({path:resolve(out,event.id+"-village.png")});
      await sign.tap();
      await expect(page.locator(".sky-sign p").first()).toContainText(event.title);
      await page.screenshot({path:resolve(out,event.id+"-details.png")});
      assert.deepEqual(errors,[]);
    } finally {await page.close();}
  }
} finally {await browser.close();await site.close();}
