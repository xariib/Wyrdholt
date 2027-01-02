// node --import tsx tools/visual/mobile-review.mjs [output-directory] [dist-directory]
// Disposable local fixture, screenshots and geometry checks; never player storage.
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {CONTENT} from '@emberbound/game-content';
import {ContentIndex,createProfile,createInstance,applyCommand,serializeSave,parseSave} from '@emberbound/game-core';
import {openFixtureSave} from '../fixtures/browser-save.mjs';
const out=resolve(process.argv[2]??'tools/smoke/out/visual');mkdirSync(out,{recursive:true});
const content=new ContentIndex(CONTENT);
const p=createProfile(content,{name:'WWWWWWWWWWWWWWWW',activeClassId:'mage',alternateClassId:'monk',masterSeed:1042,nowWallMs:Date.now()});
p.character.level=14;p.character.xp=content.levelTotals[13];p.gold=123456789012345;
// Paid Ancient Forge designs require one unique purchase and a matching ledger.
for(const item of CONTENT.items)if(!item.ancient)for(let i=0;i<2;i++)createInstance(p,item.id,{isNew:true});
assert(applyCommand(p,content,{type:'devUnlockZones'},{contentTimeMs:Date.now()}).ok);
Object.assign(p.adventure.zones.ashen_mountains,{unlocked:true,cleared:true,bestStage:10,completions:1});
assert(applyCommand(p,content,{type:'startPush',zoneId:'darkwood'},{contentTimeMs:Date.now()}).ok);
const checked=parseSave(serializeSave(p,Date.now()));
assert(checked.ok,checked.reason);
const web=await preview({root:resolve('apps/mobile'),configFile:false,build:{outDir:resolve(process.argv[3]??'apps/mobile/dist')},preview:{host:'127.0.0.1',port:0}});
const url=`http://127.0.0.1:${web.httpServer.address().port}`;
const report=[];let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [width,height] of [[320,568],[360,640],[390,844],[412,915],[480,854],[768,1024],[640,360]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/^https?:/,r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
   const shot=async name=>{
    await page.evaluate(async()=>{await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));});
    assert.doesNotMatch(await page.locator('body').innerText(),/Save failed|Save access blocked/, `${width}×${height} ${name}: save warning on screen`);
    if(name==='adventure'||name==='safe-area'){
     const actions=await page.locator('.adventure-screen .activity').boundingBox();
     const nav=await page.locator('.nav').boundingBox();
     assert(actions && nav && actions.y+actions.height<=nav.y+1,`${width}×${height} ${name}: navigation covers the adventure actions`);
    }
    await page.screenshot({path:join(out,`${width}x${height}-${name}.png`),animations:'disabled'});
    const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,
     shortArenas:[...document.querySelectorAll('.combat-frame .combat-host')].filter(e=>e.getClientRects().length&&e.clientHeight<220).map(e=>e.clientHeight),
     wideSheets:[...document.querySelectorAll('.sheet')].filter(e=>{
       const landscapeComparison=e.classList.contains('gear-comparison-sheet') && matchMedia('(orientation:landscape) and (max-height:560px)').matches;
       return e.getBoundingClientRect().width>Math.min(innerWidth,landscapeComparison?860:480)+0.5;
     }).map(e=>e.getBoundingClientRect().width),
     brokenImages:[...document.images].filter(e=>e.getClientRects().length&&(!e.complete||!e.naturalWidth)).map(e=>e.src),
     outside:[...document.querySelectorAll('button,input,select,.header-name,.gold-chip,.combat-vitals,.nav')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').flatMap(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.left<-.5||r.right>innerWidth+.5)?[{tag:e.tagName,cls:e.className,text:(e.textContent??'').slice(0,70),left:r.left,right:r.right}]:[];})}));
    report.push({width,height,name,...layout,errors:[...errors]});
   };
   await page.goto(url);await page.locator('.class-option').first().waitFor();await shot('create');
   // Seed a disposable IndexedDB origin, then reload through the real save gate.
   const now=Date.now();
   p.clock.lastSettledWallMs=now;
   await openFixtureSave(page,url,p,now);
   await page.locator('.adventure-screen .combat-canvas').waitFor();await page.waitForTimeout(1500);
   await shot('adventure');
   const logo=await page.locator('.header-brand img').boundingBox();
   for(const selector of ['.header-name','.header-sub']){
    const label=await page.locator(selector).boundingBox();
    assert(logo && label && label.x>=logo.x+logo.width-0.5, width+'px: character identity must sit beside the wordmark');
   }
   const nav=name=>page.getByRole('navigation',{name:'Game navigation'}).getByRole('button',{name,exact:true}).click();
   for(const tab of ['Character','Gear','Challenges','Menu']){await nav(tab);await shot(tab.toLowerCase());}
   const dialog=name=>page.getByRole('dialog',{name,exact:true});
   const button=(root,name)=>root.getByRole('button',{name,exact:typeof name==='string'});
   await button(page,'Encyclopedia').click();
   await page.getByRole('group',{name:'Encyclopedia categories'}).waitFor();await shot('encyclopedia');
   await nav('Gear');
   const loadout=page.getByRole('region',{name:'Loadout',exact:true});
   await loadout.locator('[data-slot="head"]').click();
   const equipment=dialog('Equipment');
   const candidate=equipment.locator('.slot-inventory .list-item:not(.equipped)').first();
   await candidate.waitFor();await shot('slot');
   await candidate.click();await equipment.locator('.comparison-title').waitFor();await shot('comparison');
   await button(equipment,'Close equipment').click();
   await button(loadout,/^Inventory ·/).click();
   const inventory=dialog('Gear inventory');
   const loot=inventory.locator('.loot-rules > summary');
   await loot.waitFor();await shot('inventory');
   await loot.click();await inventory.getByLabel('Common loot rule',{exact:true}).waitFor();await shot('loot-rules');
   await loot.click();
   await inventory.locator('.inventory-filters-disclosure > summary').click();
   await inventory.getByLabel('Salvage eligibility',{exact:true}).waitFor();await shot('filters');
   await button(inventory,'Close inventory').click();
   await button(loadout,'Forge').click();
   const forge=dialog('Forge');
   await forge.locator('.forge-hearth').waitFor();await shot('forge');
   await button(forge,'Close Forge').click();
   await nav('Adventure');
   await page.evaluate(()=>{document.documentElement.style.setProperty('--safe-area-inset-top','24px');document.documentElement.style.setProperty('--safe-area-inset-bottom','24px');});
   await shot('safe-area');
   await nav('Challenges');
   const categories=page.getByRole('group',{name:'Challenge categories'});
   await button(categories,'Solo boss').click();
   await button(page.getByRole('region',{name:'Start Ashen King attempt'}),'Challenge Tier 1').click();
   await page.locator('.boss-combat .combat-canvas').waitFor();await page.waitForTimeout(1000);
   await shot('boss');
   const banner = await page.locator('.boss-combat .combat-banner').boundingBox();
   const tabs = await categories.boundingBox();
   assert(banner && tabs && banner.y >= tabs.y + tabs.height - 1, `${width}×${height}: challenge tabs obscure the boss banner`);
   console.log(`Captured ${width}x${height}`);
  }finally{await context.close();}
 }
}finally{writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));await browser?.close();await web.close();}
const failures=report.filter(r=>r.overflow||r.outside.length||r.errors.length||r.brokenImages.length||r.shortArenas.length||r.wideSheets.length);
assert.deepEqual(failures,[]);
console.log(`PASS: ${report.length} screen captures; no horizontal overflow, missing images, undersized arenas, oversized sheets or page errors.`);
