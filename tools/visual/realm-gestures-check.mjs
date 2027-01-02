// node --import tsx tools/visual/realm-gestures-check.mjs
// One disposable Pixi renderer. No player session, save, server or emulator.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright";
import { CONTENT } from "@emberbound/game-content";
import { realmCuts } from "../../apps/mobile/src/art/realmCuts.ts";
import { zoneScenery } from "../../apps/mobile/src/art/scenery.ts";
import { gearSkin, bareAppearance } from "../../apps/mobile/src/art/gearSkins.ts";

const out = resolve("artifacts/finish/realm/playback");
mkdirSync(out,{ recursive:true });
const looks = ["warrior","mage","monk","ranger"].map(cls => {
  const look = bareAppearance(cls);
  for (const slot of ["weapon","head","chest","gloves","boots","ring"]) {
    const item = CONTENT.items.find(i => i.classId === cls && i.slot === slot && i.ancient &&
      (slot === "weapon" ? !i.gearSetId : i.gearSetId === "molten"));
    look.slots[slot] = gearSkin(item,cls);
  }
  return look;
});
const cases = realmCuts.map(({region,sprite},i) => {
  const zone = CONTENT.zones.find(z => zoneScenery(z) === region);
  const role = ["normal","elite","boss"][i%3];
  const enemies = zone.stages.filter(s => s.role === role)
    .map(s => s.enemies.map(id => CONTENT.enemies.find(e => e.id === id).sprite))
    .find(group => group.includes(sprite));
  assert(enemies,`${region}/${sprite} missing from ${role} encounters`);
  return { region, sprite, role, enemies };
});
assert.equal(new Set(cases.map(c=>c.region)).size,9);
assert.equal(cases.length,27);

const server = await createServer({ root: resolve("apps/mobile"), cacheDir: resolve(out,".vite"),
  logLevel:"error", server:{ host:"127.0.0.1",port:0,hmr:false,watch:null },
  plugins:[{ name:"realm-gestures-check", configureServer(s) {
    s.middlewares.use("/realm-test", (_req,res) => {
      res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><title>Creature gestures</title><style>body{margin:0}canvas{image-rendering:pixelated}</style><body><main style="position:relative;width:100vw;height:340px"></main></body>');
    });
  }}] });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page = await browser.newPage({viewport:{width:320,height:680}});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (!r.ok()) errors.push(r.url()+" "+r.status()); });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/realm-test`);
  await page.evaluate(async () => {
    const { CombatRenderer } = await import("/src/render/CombatRenderer.ts");
    const { loadRefinedHero } = await import("/src/art/refinedPixelArt.ts");
    const { setQuietCombat } = await import("/src/platform/combatMotion.ts");
    await Promise.all(["warrior","mage","monk","ranger"].map(c => loadRefinedHero(c)));
    window.quiet = setQuietCombat;
    window.r = await CombatRenderer.create(document.querySelector("main"));
  });
  const all = [];
  for (const [j,width] of [320,360,390,412].entries()) {
    await page.setViewportSize({width,height:760});
    await page.evaluate(look => { window.r.resize(); window.r.setHeroAppearance(look); }, looks[j]);
    for (const [i,c] of cases.entries()) {
      const probe = await page.evaluate(async ({c,width,interval}) => {
        const { region,sprite,enemies } = c;
        const r = window.r, hero = r.heroAppearance.classId;
        const expect = (ok,msg) => { if (!ok) throw Error(`${width} ${region}/${sprite} ${msg}`); };
        const before = r.sprites, old = r.actors.get("preview-0")?.realm;
        r.setBackground(region);
        r.renderPreview({hero,enemies,pose:"idle",effect:"none",timeMs:0});
        if (old) expect(old.rear.destroyed && old.light.destroyed,"gesture leaked");
        if (before !== r.sprites) expect(before.decodedBytes === 0,"atlas retained after disposal");
        const deadline = performance.now() + 15000;
        while ([...r.sprites.pending].some(id => !r.sprites.textures.get(id)?.asset) || !r.environment.textureBytes) {
          expect(performance.now() < deadline,"load timeout "+[...r.sprites.pending].filter(id => !r.sprites.textures.get(id)?.asset));
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        const foe = r.actors.get("preview-"+enemies.indexOf(sprite));
        const rear = foe.realm?.rear, light = foe.realm?.light;
        expect(rear?.visible && !light.visible,"idle pose missing");
        const tex = foe.realm.anatomy;
        expect(new Set(tex.frames.map(f=>f.normal.source)).size===1,"pose atlas not shared");
        expect(tex.scale===.5 && tex.normal.source.scaleMode==="nearest","wrong native pitch");
        const sheet=document.createElement("canvas");
        sheet.width=width*3; sheet.height=240;
        const ctx=sheet.getContext("2d"); ctx.imageSmoothingEnabled=false;
        const snap = k => {
          r.app.renderer.render(r.app.stage);
          ctx.drawImage(r.app.canvas,0,70,width,240,k*width,0,width,240);
        };
        expect(r.app.canvas.width===width,"width mismatch");
        const time=11000;
        foe.targetId="hero";
        foe.motion.scheduledAttack(time,interval);
        const timing=foe.motion.attackTiming;
        let elapsed=0;
        const keys=[], releases=[];
        for (const [phase,ms] of timing.entries()) {
          for (const progress of [0,.5]) {
            r.animate(time+elapsed+Math.ceil(ms*progress));
            const key=tex.frames.findIndex(f => f.normal === rear.texture);
            keys.push(key);
            expect(rear.visible && key===keys.length+3,"attack keys "+keys);
            expect(light.visible===(phase<3),"charge visibility "+key);
            if (phase < 2 && !progress) {
              const { asset } = foe.tex;
              const f = asset.frames[phase];
              const x = f.x+asset.anchor.x+light.x*2, y=f.y+asset.anchor.y+light.y*2;
              const image = foe.body.texture.source.resource.getContext("2d").getImageData(x-4,y-4,9,9).data;
              let contact = 0;
              for (let p=3;p<image.length;p+=4) if (image[p]) contact++;
              expect(contact >= 5,"floating charge "+key);
            }
            expect(foe.root.y===r.ground(),"foot left ground");
            const x = foe.root.x - tex.anchorX/2;
            expect(x>=-1 && x+tex.width/2<=r.W+1 && foe.root.y>=tex.anchorY/2,
              "anatomy outside crop "+[x,x+tex.width/2,r.W,foe.root.y,tex.anchorY/2]);
            if (phase===0 && progress===.5) snap(0);
            if (phase===1) {
              releases.push([foe.root.x+light.x,foe.root.y+light.y]);
              if (progress===.5) snap(1);
            }
          }
          elapsed+=ms;
        }
        const end=time+elapsed;
        r.animate(end);
        foe.motion.hit(end+1,false);
        r.animate(end+60);
        expect(rear.texture===tex.frames[12].normal && !light.visible,"recoil");
        snap(2);
        r.animate(end+100);
        expect(rear.texture===tex.frames[13].normal,"recovery");
        window.quiet(true);
        foe.motion.scheduledAttack(end+250,interval);
        r.animate(end+250+foe.motion.windupMs);
        expect(!light.visible && rear.visible && foe.root.x===foe.baseX,"reduced motion");
        window.quiet(false);
        r.apply({type:"death",actor:foe.id,t:0},end+350,false);
        for (let d=0;d<4;d++) {
          r.animate(end+350+d*90);
          expect(rear.texture===tex.frames[14+d].normal && !light.visible,"collapse "+d);
        }
        const raw = r.info();
        const fallback = r.background.texture.source;
        const bytes = raw.artDecodedBytes + fallback.pixelWidth*fallback.pixelHeight*4;
        expect(bytes>0 && bytes<=32*1024*1024,"decoded bytes "+bytes);
        return { width,hero,keys,bytes,renderer:raw.renderer,environmentBytes:r.environment.textureBytes,releases,
          image:sheet.toDataURL("image/png").split(",")[1] };
      },{c,width,interval:j%2===0 ? 1000 : 240});
      const {image,...result}=probe;
      writeFileSync(resolve(out,`${width}-${c.region}-${c.role}.png`),Buffer.from(image,"base64"));
      all.push({...c,...result});
      if (i===cases.length-1) console.log(width+" CSS px × "+cases.length+" encounters");
    }
  }
  assert.deepEqual(errors,[]);
  await page.evaluate(() => {
    const r=window.r, bank=r.sprites, gesture=r.actors.get("preview-0").realm;
    r.destroy();
    if (bank.decodedBytes || !gesture.rear.destroyed || !gesture.light.destroyed) throw Error("renderer retained art");
  });
  writeFileSync(resolve(out,"report.json"),JSON.stringify(all,null,2));
  console.log(`PASS: ${all.length} actor clips, ${Math.max(...all.map(x=>x.bytes))} B peak including environment and fallback.`);
} finally { await browser?.close(); await server.close(); }
