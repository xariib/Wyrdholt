// Run against the disposable QA build. Never contact an account server.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, fieldMissionBoard, FIRST_FIELD_EVENT, wardrobe, styles, applyCommand } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = FIRST_FIELD_EVENT + 25 * 3_600_000;
const content = new ContentIndex(CONTENT);
const out = resolve("tools/smoke/out/regalia");
mkdirSync(out, { recursive:true });
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors = [];
try {
  for (const [width,height,cls,theme] of [[320,568,"monk",6],[360,640,"mage",4],[390,844,"warrior",0],[412,915,"ranger",2]]) {
    const p = createProfile(content,{ activeClassId:cls, alternateClassId:cls === "monk" ? "mage" : "monk",
      name:"Rimekeeper", masterSeed:44, nowWallMs:now });
    p.fieldMissions = fieldMissionBoard(p,now).state;
    p.fieldMissions.collection = wardrobe.map(o=>o.id);
    for (const slot of ["frame","familiar","archive","banner","flare"]) {
      const id = slot+"_"+(slot==="banner" ? Math.max(theme,3) : slot==="flare" ? 0 : theme);
      const r = applyCommand(p,content,{ type:"wearStyle",id,equip:true },{contentTimeMs:now});
      assert(r.ok,r.error);
    }
    const page = await browser.newPage({ viewport:{width,height}, hasTouch:true, isMobile:true,
      reducedMotion:width===320 ? "reduce" : "no-preference" });
    page.on("pageerror", e=>errors.push(e.message));
    page.on("response", r=>{if(r.status()>=400 && r.url().includes("/art/")) errors.push(r.url());});
    await page.route(/^https?:/, route=>new URL(route.request().url()).origin===site.base ? route.continue() : route.abort());
    if(width===360) await page.addInitScript(()=>localStorage.setItem("ember.reduce-combat-motion","1"));
    await openFixtureSave(page,site.base,p,now);
    const portrait = page.locator(".header .portrait");
    const border = async n=>{
      await expect(portrait).toHaveAttribute("data-border",String(n));
      await expect.poll(()=>portrait.evaluate(el=>getComputedStyle(el,"::after").borderImageSource)).toContain("frame-"+n+".png");
    };
    await border(theme);
    await expect(portrait.locator(".collection-enamel")).toHaveCount(3);
    await expect(portrait.locator(".familiar")).toHaveCSS("animation-name",width<=360?"none":"drift-spirit");
    await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Challenges"}).tap();
    await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Seasons"}).tap();
    await page.getByRole("region",{name:"Season mission board"}).getByRole("button",{name:"Market",exact:true}).tap();
    await page.getByRole("group",{name:"Market sections"}).getByRole("button",{name:"My collection"}).tap();
    const section = page.getByRole("region",{name:"My collection"});
    const slots = section.getByRole("combobox",{name:"Collection slot"});
    const rows = section.locator(".market-row");
    await expect(section.getByRole("heading")).toContainText("("+wardrobe.length+")");
    const nav = await page.getByRole("navigation",{name:"Game navigation"}).boundingBox();
    const audited = [];
    for (const style of styles) {
      await slots.selectOption(style);
      const entries = wardrobe.filter(o=>o.style===style);
      await expect(rows).toHaveCount(entries.length);
      const visible = await rows.evaluateAll((items,fold)=>items.map(row=>{
        const i = row.querySelector(".collection-enamel");
        const button = row.querySelector("button").getBoundingClientRect();
        return [i.getAttribute("aria-label"),getComputedStyle(i).backgroundPosition,
          row.scrollWidth<=row.clientWidth+1 && button.width>=44 && button.height>=44,
          button.bottom<=fold+1 && button.left>=0 && button.right<=innerWidth];
      }),nav.y);
      assert.deepEqual(visible.map(r=>r[0]),entries.map(o=>o.name));
      audited.push(...visible);
    }
    assert.equal(new Set(audited.map(r=>r[1])).size,wardrobe.length);
    assert.equal(audited.length,wardrobe.length);
    assert.deepEqual(audited.filter(r=>!r[2]||!r[3]),[]);
    await slots.selectOption("frame");
    const frames = wardrobe.filter(o=>o.style==="frame");
    const row = n=>rows.filter({has:page.getByRole("img",{name:frames[n].name,exact:true})});
    await page.screenshot({path:resolve(out,width+"-market.png")});
    await row(theme).getByRole("button",{name:"Remove"}).tap();
    await expect(portrait).not.toHaveAttribute("data-border",String(theme));
    for (const f of frames) {
      await row(f.theme).getByRole("button",{name:"Equip"}).tap();
      await border(f.theme);
      // Inspect a real composited corner. A centered grid child can have the
      // correct border-image URL but collapse to 2px in the middle of the face.
      const shot = await portrait.screenshot({path:resolve(out,width+"-frame-"+f.theme+".png")});
      const corner = await page.evaluate(async ({png,theme})=>{
        async function pixels(url,header) {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          const inset = header ? 1 : 0;
          ctx.drawImage(image,image.width-inset-7,inset,7,7,0,0,7,7);
          return ctx.getImageData(0,0,7,7).data;
        }
        const target = await pixels("art/regalia/frame-"+theme+".png",false);
        const actual = await pixels("data:image/png;base64,"+png,true);
        const expected = [...target.keys()].filter(i=>i%4!==3 && target[i-i%4+3]);
        return expected.filter(i=>target[i]===actual[i]).length/expected.length;
      }, {png:shot.toString("base64"),theme:f.theme});
      assert(corner>0.95, "Visible frame "+f.theme+" corner agreement "+corner);
    }
    await page.reload();
    await border(6);
    await page.close();
    console.log(width,wardrobe.length,"distinct entries, 7 borders, removal and reload");
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await site.close();
}
