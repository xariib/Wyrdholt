// node --import tsx tools/visual/combat-pulses-check.mjs
// Isolated rendering fixtures. The synthetic events exercise presentation only.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright";
import { CONTENT } from "@emberbound/game-content";
import { gearSkin } from "../../apps/mobile/src/art/gearSkins.ts";

const out = resolve("artifacts/class-motion-review/screens");
mkdirSync(out, { recursive:true });
const looks = ["monk", "mage", "ranger", "warrior", "crossbow", "quarterstaff"].map(name => {
  const classId = name === "crossbow" ? "ranger" : name === "quarterstaff" ? "monk" : name;
  const slots = {};
  for (const slot of ["weapon", "head", "chest", "boots", "gloves", "ring"]) {
    const item = CONTENT.items.find(i => i.classId === classId && i.slot === slot &&
      (slot === "weapon" && classId !== name ? i.weaponForm === name : i.rarity === "common"));
    if (!item) throw Error("missing "+name+" "+slot);
    slots[slot] = gearSkin(item, classId);
  }
  return { classId, slots, key:name };
});
const vite = await createServer({ root: resolve("apps/mobile"), cacheDir: resolve(out, ".vite"), logLevel:"error",
  server:{ host:"127.0.0.1", port:0, hmr:false },
  plugins:[{ name:"combat-pulses", configureServer(server) {
    server.middlewares.use("/combat-pulses", (_req, res) => {
      res.setHeader("Content-Type","text/html"); res.end("<!doctype html><title>Hero motion</title><body></body>");
    });
  }}] });
let browser;
const errors = [];
try {
  await vite.listen();
  const origin = "http://127.0.0.1:"+vite.httpServer.address().port;
  browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport:{ width:320,height:568 } });
  page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:/, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.goto(origin+"/combat-pulses");
  const results = await page.evaluate(async looks => {
    const { CombatRenderer } = await import("/src/render/CombatRenderer.ts");
    const { loadRefinedHero } = await import("/src/art/refinedPixelArt.ts");
    const { setQuietCombat } = await import("/src/platform/combatMotion.ts");
    const host = document.createElement("div");
    host.style.cssText = "width:296px;height:244px;position:relative";
    document.body.append(host);
    const r = await CombatRenderer.create(host);
    const results=[];
    const capture = () => {
      r.app.renderer.render(r.app.stage);
      return r.app.canvas.toDataURL().split(",")[1];
    };
    for (const look of looks) {
      const cls = look.classId;
      await loadRefinedHero(cls);
      r.setHeroAppearance(look);
      const scene = { hero:cls, enemies:["wolf"], pose:"attack", effect:"none", timeMs:0 };
      r.renderPreview(scene);
      const deadline = performance.now() + 15000;
      while (!r.environment.back.children[0].children.length || [...r.sprites.pending].some(k => !r.sprites.textures.get(k)?.asset)) {
        if (performance.now() > deadline) throw Error("missing combat texture");
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      r.renderPreview(scene);
      const a = r.actors.get("hero");
      const seen = new Set(), pictures = {};
      for(let ms=0;ms<=1600;ms+=5) {
        r.animate(10000+ms);
        if (a.charge?.visible && a.gestureFrame !== undefined && !seen.has(a.gestureFrame)) {
          seen.add(a.gestureFrame);
          if ([1,3,4,6,9,11].includes(a.gestureFrame)) pictures[a.gestureFrame]=capture();
        }
        const dust = r.artEffects.find(f=>f.name==="pulse/dust");
        if (dust) {
          if (dust.node.x!==Math.round(dust.from[0]) || dust.node.y!==Math.round(dust.from[1])) throw Error("sliding footprint");
          if (10000+ms-dust.start>=96 && !pictures.dust) pictures.dust=capture();
        }
      }
      if(cls!=="warrior" && seen.size!==12) throw Error(look.key+" "+[...seen]);
      if((cls==="warrior" || cls==="monk") && !pictures.dust) throw Error("missing dust");
      if(cls==="warrior") {
        const fixture = {
          guard:{type:"hit", tgt:"hero", amt:300, abs:300, eff:0, hp:7000},
          salve:{type:"heal", tgt:"hero", via:"renewal", eff:500, hp:7500},
          siphon:{type:"heal", tgt:"hero", via:"elder_blood", eff:500, hp:7500},
          brand:{type:"tick", tgt:"preview-0", status:"talent_ember_burn", eff:500, amt:500, hp:6000},
          bile:{type:"tick", tgt:"preview-0", status:"poison:touch", eff:500, amt:500, hp:6000},
        };
        for(const [name,event] of Object.entries(fixture)) {
          r.renderPreview({...scene,pose:"idle"});
          r.apply({...event,t:0},10000,false);
          r.animate(10090);
          const effect=r.artEffects.find(f=>f.name==="pulse/"+name);
          if(!effect || effect.target!==event.tgt) throw Error("missing "+name);
          const target=r.actorContact(r.actors.get(event.tgt));
          if(effect.node.x!==Math.round(target[0]) || effect.node.y!==Math.round(target[1])) throw Error("detached "+name);
          pictures[name]=capture();
        }
      }
      setQuietCombat(true);
      r.renderPreview(scene);
      r.apply({type:"heal", t:0, tgt:"hero", via:"elder_blood", eff:500, hp:7500},10000,false);
      for(let ms=0;ms<=1500;ms+=20) {
        r.animate(10000+ms);
        if(r.actors.get("hero").charge?.visible || r.artEffects.some(f=>f.name.startsWith("pulse/"))) throw Error("motion leaked");
      }
      setQuietCombat(false);
      const bytes=r.info().artDecodedBytes;
      if(bytes>=32*1024*1024) throw Error("combat memory bound");
      results.push({key:look.key,frames:seen.size,bytes,pictures});
    }
    r.destroy();
    return results;
  }, looks);
  for(const {key,frames,bytes,pictures} of results){
    console.log(key,frames,bytes);
    for(const [name,png] of Object.entries(pictures)) writeFileSync(resolve(out,key+"-"+name+".png"), Buffer.from(png,"base64"));
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await vite.close();
}
