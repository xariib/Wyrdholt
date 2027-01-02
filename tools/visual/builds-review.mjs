// Built-browser check with disposable saves: node --import tsx tools/visual/builds-review.mjs
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { chromium, expect } from 'playwright/test';
import { CONTENT } from '@emberbound/game-content';
import { ContentIndex, createInstance, createProfile, fieldMissionBoard, parseSave, serializeSave } from '@emberbound/game-core';


// Pass --paths to inspect all locked alternatives at cap, --ring for the single-slot restart check,
// or a previous dist directory for the baseline captures.
const locks = process.argv[2] === "--paths";
const ringOnly = process.argv[2] === "--ring";
const baseline = !locks && !ringOnly ? process.argv[2] : undefined;
const content = new ContentIndex(CONTENT);
const out = resolve('tools/smoke/out/builds-review');
mkdirSync(out, { recursive: true });
const server = await preview({ root: resolve('apps/mobile'), build:{outDir:resolve(baseline??process.env.EMBERBOUND_QA_DIST??'apps/mobile/dist')}, configFile: false, preview: { host: '127.0.0.1', port: 0 } });
const report = { cases: [], errors: [] };
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  for (const width of [320,360,390,412,430]) {
    const cls=locks ? ({320:"warrior",360:"mage",390:"ranger",412:"monk",430:"monk"})[width] : "mage";
    const tree=content.talentTrees.get(cls);
    const profile=createProfile(content,{name:"Birch",activeClassId:cls,alternateClassId:cls==="mage"?"warrior":"mage",masterSeed:39,nowWallMs:Date.now()});
    profile.character.level=40;
    profile.character.xp=content.levelTotals[39];
    if (locks) {
      const first=tree.branches[0];
      profile.schema=7;
      profile.character.huntTalentClasses=[cls];
      profile.character.talents={[cls]:[...first.nodes,first.hunt[0]].map(n=>n.id).sort()};
    } else {
      for (const item of CONTENT.items.filter(i=>i.gearSetId==="glassfire")) {
        profile.equipment[item.slot]=createInstance(profile,item.id,{isNew:false}).id;
      }
      const ids=["oath_of_embers_mage","oath_of_embers_mage","ghostwalk_mage","unique_greenfields_mage_husk","vault_mage_ring"];
      for(const id of ids.filter(i=>!ringOnly || i!=="ghostwalk_mage")) createInstance(profile,id,{isNew:true});
      if (baseline) {
        profile.contentVersion=CONTENT.previousChallengeCatalog.contentVersion;
        profile.inventory.instances.pop();
      }
      if (!baseline) {
        profile.fieldMissions=fieldMissionBoard(profile,Date.now()).state;
        profile.fieldMissions.seals=480;
      }
      if (!baseline) for(const slot of ["boots","ring"]) {
        const item=CONTENT.items.find(i=>i.classId==="mage" && i.gearSetId==="precision" && i.slot===slot);
        profile.equipment[slot]=createInstance(profile,item.id,{isNew:false}).id;
        profile.equipment[slot]=profile.inventory.instances.find(copy=>copy.baseId==="glassfire_"+(slot==="ring"?"loop":"boots")).id;
      }
    }
    const raw=serializeSave(profile,Date.now());
    assert(parseSave(raw).ok);
    const context=await browser.newContext({viewport:{width,height:Math.round(width*2.12)},isMobile:true,hasTouch:true});
    try {
        const page = await context.newPage();
        page.on('pageerror', e => report.errors.push(e.message));
        const base = `http://127.0.0.1:${server.httpServer.address().port}`;
        // Write only into this disposable browser context, before the game starts.
        await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Fixture</title>' }));
        await page.goto(`${base}/fixture`);
        await page.evaluate(async raw => {
          const db = await new Promise((ok, fail) => {
            const r = indexedDB.open('Disc', 1);
            r.onupgradeneeded = () => r.result.createObjectStore('FileStorage', { keyPath: 'path' }).createIndex('by_folder', 'folder');
            r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
          });
          await new Promise((ok, fail) => {
            const tx = db.transaction('FileStorage', 'readwrite');
            tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves', type: 'file', content: raw, size: raw.length, ctime: 1, mtime: 1 });
            tx.oncomplete = ok; tx.onerror = () => fail(tx.error);
          });
          db.close();
        }, raw);
        await page.goto(base);
        if (locks) {
          const button=name=>page.getByRole("button",{name,exact:true});
          await button("Character").click();
          await button(content.classDef(cls).name+" skill tree").click();
          for(const branch of tree.branches.slice(1)) {
            await button(branch.name).click();
            await expect(page.locator(".path-hint")).toContainText("Reset or equip");
            for(const position of [1,8,0]) {
              await page.locator(".path-scroll button").nth(position).click();
              const details=page.getByRole("dialog",{name:"Skill details"});
              await expect(details).toContainText("Preview only");
              const learn=details.locator("button.gold");
              await expect(learn).toHaveCount(position===1 ? 1 : 2);
              for(const option of await learn.all()) await expect(option).toBeDisabled();
              await details.getByRole("button",{name:"Back",exact:true}).click();
            }
          }
          await button(tree.branches[0].name).click();
          await expect(page.locator(".path-hint")).toContainText("Core path complete");
          await expect(button("Save changes")).toHaveCount(0);
          console.log(cls,"three locked paths verified");
          continue;
        }
        await page.getByRole('navigation').getByRole('button', { name: 'Gear', exact: true }).click();

      page.setDefaultTimeout(12000);
      const screen=async label=>{
        await page.waitForTimeout(380);
        await page.screenshot({path:resolve(out,width+"-"+label+".png")});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      };
      await screen(baseline?"before":ringOnly?"ring":"alerts");
      if(baseline) continue;
      const badge=page.locator(".gear-upgrade");
      await expect(badge).toHaveText("↑");
      await expect(page.locator("#nav-gear-ready")).toHaveText(ringOnly?"Unseen higher rarity · Ring":"Unseen higher rarity · Boots, Ring");
      const button=name=>page.getByRole("button",{name,exact:typeof name==="string"});
      const nav=name=>page.getByRole("navigation").getByRole("button",{name,exact:true});
      await button(/Compare unseen higher rarity Ring/).click();
      if(!ringOnly) {
        await expect(badge).toHaveText("↑");
        await expect(page.locator("#nav-gear-ready")).toHaveText("Unseen higher rarity · Boots");
        await button("Close equipment").click();
        await button(/Compare unseen higher rarity Boots/).click();
      }
      await expect(badge).toHaveCount(0);
      await button("Close equipment").click();
      await page.waitForTimeout(1700);
      await page.reload();
      await nav("Gear").click();
      await expect(badge).toHaveCount(0);
      await expect(page.locator('[data-slot=ring]')).toContainText('Glassfire');
      await expect(page.locator(".slot-card .set-crest")).toHaveCount(6);
      await expect(page.locator(".slot-card .worn-mark i[data-active=true]")).toHaveCount(18);
      if (ringOnly) { console.log(width,"Ring reviewed and original retained on restart"); continue; }
      await page.locator('[data-slot=chest]').click();
      await page.locator('.slot-inventory button').filter({hasText:"Lamplit Husk Mantle"}).click();
      await expect(page.locator(".set-comparison")).toContainText("Keeps Glass Veil");
      await screen("trade");
      await button("Equip Lamplit Husk Mantle").click();
      await page.locator('[data-slot=ring]').click();
      await page.locator(".slot-inventory button").filter({hasText:"Briarheart Seal"}).click();
      await button("Where to find").click();
      await screen("vault");
      await button("Done").last().click();
      await button("Close equipment").click();
      for(const slot of ["boots","ring"]) {
        await page.locator("[data-slot="+slot+"]").click();
        await page.locator(".slot-inventory button").filter({hasText:"Precision"}).first().click();
        await button(/^Equip .*Precision/).first().click();
      }
      await expect(page.locator(".outfit-links")).toContainText("Precision 2/6");
      // The Lamplit chest broke Glassfire first. Three pieces remain beside two Precision pieces.
      await expect(page.locator(".outfit-links")).toContainText("Glassfire 3/6");
      await expect(page.locator(".slot-card .worn-mark")).toHaveCount(5);
      await expect(page.locator(".slot-card .worn-mark i[data-active=true]")).toHaveCount(5);
      await screen("mixed");
      await nav("Character").click();
      await button("Mage skill tree").click();
      await screen("paths");
      await button("Stormcall").click();
      await page.locator(".path-scroll button").nth(4).click();
      await screen("fork");
      await button("Back").last().click();
      await button("Close skill tree").click();
      await nav("Challenges").click();
      await button(/Seasons/).first().click();
      await button("Market").click();
      await screen("market");
      const market = name=>page.getByRole("group",{name:"Market sections"}).getByRole("button",{name,exact:true});
      await market("Supplies").click();
      const purse=page.locator(".market-row").filter({hasText:"120 Gold"}).first();
      await purse.getByRole("button",{name:"12 Seals"}).click();
      await expect(purse).toContainText("20 Seals");
      await market("Collection").click();
      await page.locator(".market-row").filter({hasText:"Herald title"}).first().getByRole("button").click();
      await market("My collection").click();
      await expect(page.getByRole("combobox",{name:"Collection slot"})).toHaveValue("title");
      const equip=page.getByRole("article",{name:/Herald title/}).getByRole("button");
      await expect(equip).toHaveAccessibleName(/^Equip .*Herald title/);
      await equip.click();
      await expect(equip).toHaveAccessibleName(/^Remove .*Herald title/);
      await expect(page.locator(".header-name").first()).toContainText("♛");
      await screen("collection");
      await equip.click();
      await expect(equip).toHaveAccessibleName(/^Equip .*Herald title/);
      console.log(width,"ok");
    } finally {await context.close();}
  }
  assert.deepEqual(report.errors,[]);
} finally { await browser?.close(); await server.close(); }
