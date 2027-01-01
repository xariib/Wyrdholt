// Run against a local QA build with disposable heroes.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const content = new core.ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
const out = resolve(process.argv[2] ?? "tools/smoke/out/gear-portraits");
await mkdir(out, { recursive: true });
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
let dressedPixels;
try {
  for (const [id, width, height, dpr, dyed] of [
    ["ranger",390,844,1.5,true], ["ranger",390,844,1.5,false], ["mage",320,640,2,true],
    ["warrior",360,800,3,true], ["monk",412,915,2.625,true], ["ranger",740,360,2,true],
  ]) {
    const profile = core.createProfile(content, { activeClassId:id, alternateClassId:id === "mage" ? "monk" : "mage",
      masterSeed:42, name:"Scout", nowWallMs:now });
    profile.character.level = 20;
    profile.character.xp = content.levelTotals[19];
    for (const item of CONTENT.items.filter(t => t.classId === id && t.gearSetId === "tempo" && t.rarity === "epic")) {
      profile.equipment[item.slot] = core.createInstance(profile, item.id, {isNew:false}).id;
    }
    assert.equal(Object.keys(profile.equipment).length, 6);
    if (dyed) {
      profile.fieldMissions = core.fieldMissionBoard(profile, now).state;
      profile.fieldMissions.collection = ["outfit_1"];
      assert(core.applyCommand(profile,content,{type:"wearStyle",id:"outfit_1",equip:true},{contentTimeMs:now}).ok);
    }
    const page = await browser.newPage({ viewport:{ width,height }, deviceScaleFactor:dpr, hasTouch:true,
      isMobile:true, reducedMotion:"reduce" });
    page.setDefaultTimeout(15000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await openFixtureSave(page, site.base, profile, now);
    let village;
    if (width === 390 && dyed) {
      await page.getByRole("button",{name:"Visit village"}).tap();
      const hero = page.locator(".village-hero .production-portrait");
      await page.waitForFunction(() => document.querySelector(".village-hero img")?.src.startsWith("data:image/"));
      assert(!await hero.evaluate(el => getComputedStyle(el).filter.includes("hue-rotate")));
      village = await hero.locator("img").getAttribute("src");
      await page.evaluate(() => window.__ember.back());
    }
    await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Gear",exact:true}).tap();
    await page.waitForFunction(() => {
      const node = document.querySelector(".equipped-figure .production-portrait");
      return node && !node.dataset.appearance.endsWith(":bare") && node.querySelector("img")?.naturalWidth > 0;
    });
    const figure = page.locator(".equipped-figure");
    const label = id+"-"+width+"-"+(dyed?"dyed":"plain");
    await figure.screenshot({path:resolve(out,label+".png")});
    const actor = figure.locator(".production-portrait");
    const result = await actor.evaluate(node => {
      const img = node.querySelector("img");
      return { filter:getComputedStyle(node).filter, height:img.naturalHeight, width:img.naturalWidth,
        size:node.getBoundingClientRect().height * devicePixelRatio,
        moving:img.getAnimations().some(animation => animation.playState === "running") };
    });
    assert.equal(result.filter,"none");
    assert.equal(result.moving,false);
    assert.deepEqual([result.width,result.height],[512,128]);
    if (width === 390) {
      assert(Math.abs(result.size - 384) < 1);
      const pixels = await actor.locator("img").evaluate(img => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d");
        ctx.drawImage(img,0,0);
        return Array.from(new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer));
      });
      if (dyed) {
        assert.equal(await actor.locator("img").getAttribute("src") === village,true,"Village differs from Gear");
        dressedPixels = pixels;
      } else {
        const changed = [0,0,0,0];
        pixels.forEach((color,i) => {
          if (color === dressedPixels[i]) return;
          const x = i % 128, y = Math.floor(i / 512);
          assert(x >= 49 && x <= 79 && y >= 61 && y <= 87,"Dye escaped the waist at " + [x,y]);
          assert.equal(color >>> 24,dressedPixels[i] >>> 24);
          changed[Math.floor((i % 512) / 128)]++;
        });
        assert(changed.every(count => count > 40),"Missing sash in idle " + changed);
        console.log("Pixels changed at waist",changed);
      }
    }
    if (id === "ranger" && width === 390 && !dyed) {
      const strip = await figure.locator("img.pixelated").evaluate(img => {
        const c = document.createElement("canvas");
        c.width = c.height = 896;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#435363";
        ctx.fillRect(0,0,896,896);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img,0,0,128,128,0,0,896,896);
        return c.toDataURL();
      });
      await writeFile(resolve(out,"native.png"),Buffer.from(strip.split(",")[1],"base64"));
    }
    console.log(label,result);
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await site.close();
}
