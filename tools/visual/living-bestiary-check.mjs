// Real first Albino victory and a set of generated guide states, confined to a disposable local browser.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  advanceGame, applyCommand, createProfile, encounterVariant, knowledge, parseSave, prepareFight, settleLibrary, startRun,
} from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/paths/field-guide/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2027,0,1,16);
const errors = [];

function fixture(cls, sample) {
  const p = createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:27,nowWallMs:now});
  const opts={contentTimeMs:now,offline:false,worldRules:2};
  const run=startRun(p,content,"greenfields","push",0);
  run.phase="fight";
  const fight=prepareFight(p,content,run,opts);
  assert.equal(encounterVariant(fight.record,0),"albino");
  advanceGame(p,content,fight.summary.durationMs,opts);
  assert.equal(knowledge(p,"meadow_slime").variants.albino,1);
  p.adventure.activity="idle";
  p.adventure.run=null;
  if(sample){
    p.stats.fights=10000;
    p.gold=10000;
    Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:10});
    p.bestiary.entries.meadow_slime={defeats:sample,variants:{ancient:8,corrupted:3,ethereal:2,gilded:1,albino:1}};
    p.bestiary.entries.elder_root={defeats:10,variants:{gilded:1}};
    for (const input of [{action:"unlock",slot:0,revision:0},{action:"start",slot:0,id:"rootAnatomy",revision:1}]){
      const result=applyCommand(p,content,{type:"research",input},opts);
      assert(result.ok,result.error);
    }
    p.clock.lastSettledWallMs=now+3600000;
    settleLibrary(p,p.clock.lastSettledWallMs);
    assert.equal(p.library.levels.rootAnatomy,1);
  }
  return p;
}

try {
  for (const [width,height,cls,sample] of [[320,568,"warrior",249],[360,640,"monk",0],[390,844,"ranger",5000],[412,915,"mage",1033]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(9000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=fixture(cls,sample);
    const screen=page.locator(".bestiary");
    const sheet=screen.getByRole("dialog");
    const shot=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      const view=await sheet.isVisible()?sheet:screen;
      assert(await view.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const open=async name=>{
      await screen.getByText(name,{exact:true}).tap();
      await expect(sheet).toBeVisible();
    };
    const notes=async()=>{
      await sheet.getByRole("button",{name:/^Knowledge /}).tap();
      await expect(sheet.locator(".field-notes li")).toHaveCount(6);
    };
    try {
      await openFixtureSave(page,site.base,p,p.clock.lastSettledWallMs);
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Menu"}).tap();
      await page.getByRole("button",{name:/Encyclopedia/}).tap();
      await page.getByRole("button",{name:"Bestiary",exact:true}).tap();
      await expect(screen.locator(".creature-tile")).toHaveCount(46);
      await shot("gallery");
      const tile=screen.locator('[data-creature="meadow_slime"]');
      await expect(tile.locator(".variant-seal")).toHaveCount(sample?5:1);
      assert(await tile.evaluate(el=>{
        const art=el.querySelector(".creature-portrait").getBoundingClientRect();
        return [...el.querySelectorAll(".variant-seal")].every(e=>{
          const icon=e.getBoundingClientRect();
          return icon.bottom<=art.bottom && (icon.right<=art.x+20 || icon.left>=art.right-20);
        });
      }),"Variant seals must leave the slime silhouette clear");
      await open("Meadow Slime");
      await shot("guide");
      await notes();
      await expect(sheet.locator(".field-notes [data-earned=true]")).toHaveCount(knowledge(p,"meadow_slime").rank);
      await expect(sheet.locator(".variant-table [data-found=true]")).toHaveCount(sample?5:1);
      await expect(sheet).toContainText(sample?"0.275%":"0.25%");
      await expect(sheet).toContainText(sample?"Root Anatomy · 1/5":"Root Anatomy · 0/5");
      await sheet.getByRole("button",{name:/^Albino,/}).tap();
      await expect(sheet.locator(".variant-preview")).toContainText("Albino Meadow Slime");
      await expect(sheet.locator(".variant-table button:disabled")).toHaveCount(sample?0:4);
      await shot("variants");
      await sheet.getByRole("button",{name:"Back"}).tap();
      const search=screen.getByRole("searchbox");
      await search.fill("Albino");
      await expect(screen.locator(".creature-tile")).toHaveCount(1);
      await expect(screen.locator(".creature-tile")).toContainText("Meadow Slime");
      await search.fill("Elder Root");
      await open("Elder Root");
      await notes();
      await expect(sheet.locator(".field-notes li").last()).toContainText("100");
      await expect(sheet.locator(".field-notes [data-earned=true]")).toHaveCount(sample?3:0);
      await shot("boss");
      await sheet.getByRole("button",{name:"Back"}).tap();
      await search.fill("Harvest Hart");
      await open("Harvest Hart");
      await expect(sheet.locator(".unique-guide")).toBeVisible();
      await notes();
      await expect(sheet).toContainText("Unique creatures have no variants");
      await expect(sheet.locator(".variant-table")).toHaveCount(0);
      await shot("unique");
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      assert.deepEqual(parsed.profile.bestiary,p.bestiary);
      console.log(width,cls,"passed",knowledge(p,"meadow_slime").rank);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
