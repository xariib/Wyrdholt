// node --import tsx tools/visual/first-days-check.mjs [local QA dist]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { firstDaysWeapons, parseSave, PATH_DAY, startRun } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { claim, command, veteran } from "../../packages/game-core/test/fixtures/firstDays.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(resolve(process.argv[2] ?? process.env.EMBERBOUND_QA_DIST ?? "apps/mobile/dist"));
const out = resolve("artifacts/first-days");
await mkdir(out, { recursive:true });
const cases = [[320,568,"warrior"], [360,640,"monk"], [390,844,"ranger"], [412,915,"mage"]];
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  {
    const p=veteran("warrior");
    const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    try {
      await page.route(/^https?:/, route=>new URL(route.request().url()).origin===site.base ? route.continue() : route.abort());
      await openFixtureSave(page,site.base,p,p.clock.lastSettledWallMs);
      await page.getByRole("button",{name:/^Today · Daily adventures.*reward/}).tap();
      const tab=page.getByRole("button",{name:"The First 14 Days"});
      await expect(tab).toHaveAttribute("aria-description","Reward ready");
      await tab.tap();
      const collect=page.getByRole("button",{name:"Claim day 1",exact:true});
      await expect(collect).toBeInViewport({ratio:1});
      await page.screenshot({path:resolve(out,"320-day-1.png")});
      await collect.tap();
      await expect(tab).not.toHaveAttribute("aria-description","Reward ready");
      await expect(page.getByRole("button",{name:/Day 1 · Epic gloves · Collected/})).toBeVisible();
    } finally { await page.close(); }
  }
  for (const [index,[width,height,cls]] of cases.entries()) {
    const p = veteran(cls);
    command(p, claim(p,1), p.clock.lastSettledWallMs);
    const now = p.clock.lastSettledWallMs += 21 * PATH_DAY;
    const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:width===320 ? "reduce" : "no-preference"});
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    page.on("response", r=>{if(r.status()>=400 && r.url().includes("/art/"))errors.push(r.url());});
    await page.route(/^https?:/, route=>new URL(route.request().url()).origin===site.base ? route.continue() : route.abort());
    const shot = label=>page.screenshot({path:resolve(out,width+"-"+label+".png")});
    const dialog = page.getByRole("dialog",{name:"Daily adventures"});
    const screen = dialog.getByRole("region",{name:"Introduction campaign"});
    const button = name=>screen.getByRole("button",{name,exact:typeof name==="string"});
    const open = async()=>{
      await page.getByRole("button",{name:/^Today · Daily adventures/}).tap();
      await dialog.getByRole("button",{name:"The First 14 Days"}).tap();
      await expect(screen).toBeVisible();
    };
    const read = async()=>{
      const saved = parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(saved.ok,saved.reason);
      return saved.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await open();
      await expect(screen.getByRole("group",{name:"Campaign days"}).getByRole("button")).toHaveCount(14);
      for (let day=2;day<=14;day++) {
        const action = button("Claim day "+day);
        if (day===5) {
          await expect(action).toBeDisabled();
          await screen.getByLabel("Epic weapon",{exact:true}).selectOption(firstDaysWeapons(cls)[index]);
        }
        await expect(action).toBeEnabled();
        await expect(action).toBeInViewport({ratio:1});
        assert(await screen.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && [...e.querySelectorAll("button, select")].every(b=>{
          const r=b.getBoundingClientRect();
          return r.width>=44 && r.height>=44;
        })),width+" invalid target or overflow on day "+day);
        if ([3,5,7,10,12,14].includes(day)) await shot("day-"+day);
        if (day===7) await action.evaluate(b=>{b.click(); b.click();});
        else await action.tap();
        await expect(screen).toHaveAttribute("aria-busy","false");
        await expect(button(new RegExp("^Day "+day+" .*Collected"))).toBeVisible();
      }
      const paid = await read();
      assert.equal(paid.elderSparks,10);
      assert.equal(paid.firstDays.days.length,14);
      assert.equal(paid.firstDays.gear[1],firstDaysWeapons(cls)[index]);
      await button(/^Day 12 /).tap();
      await button("Firstlight · On").tap();
      await expect(button("Firstlight · Off")).toBeVisible();
      await page.reload();
      await open();
      await button(/^Day 12 /).tap();
      await button("Firstlight · Off").tap();
      await expect(button("Firstlight · On")).toBeVisible();
      const saved = await read();
      assert.equal(saved.elderSparks,10);
      assert.deepEqual(saved.firstDays,paid.firstDays);
      const run=startRun(saved,content,"greenfields","push",0);
      run.phase="fight";
      run.stageIndex=19;
      await openFixtureSave(page,site.base,saved,now);
      await page.waitForFunction(()=>{
        const r=window.__emberRenderer;
        return r?.heroAppearance?.slots.weapon?.firstlight && !!r.actors.get("hero")?.tex.asset && !!r.actors.get("e0")?.tex.asset;
      });
      const report=await page.evaluate(()=>{
        const renderer=window.__emberRenderer;
        const hero=renderer.actors.get("hero");
        const source=hero.body.texture.source.resource;
        const pixels=source.getContext("2d").getImageData(0,0,source.width,source.height).data;
        let lit=0;
        for(let i=0;i<pixels.length;i+=4) if (pixels[i+3] && pixels[i]===255 && pixels[i+1]===189 && pixels[i+2]===73) lit++;
        return {lit,bytes:renderer.info().artDecodedBytes,mode:hero.body.texture.source.scaleMode};
      });
      assert(report.lit>0 && report.bytes<32*1024**2 && report.mode==="nearest",JSON.stringify(report));
      await shot("firstlight");
      assert.deepEqual(errors,[]);
      console.log(width,cls,"14 days, double claim, toggle, restore, Firstlight",report);
    } catch (error) {
      await shot("error");
      console.error(errors,(await page.locator("body").innerText()).slice(-920));
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser?.close(); await site.close(); }
