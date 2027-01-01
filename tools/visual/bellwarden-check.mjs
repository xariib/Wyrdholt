// node --import tsx tools/visual/bellwarden-check.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright";
import { partySnapshot, runBellwarden } from "@emberbound/game-core";
import { content, newProfile } from "../../packages/game-core/test/helpers.ts";
import { equippedAppearance } from "../../apps/mobile/src/art/gearSkins.ts";

const out = resolve("artifacts/bellwarden");
mkdirSync(out,{recursive:true});
const server = await createServer({
  root:resolve("apps/mobile"), cacheDir:resolve(out,".vite"),logLevel:"error",
  server:{host:"127.0.0.1",port:0,hmr:false},
  plugins:[{name:"bellwarden-art-review", configureServer(s) {
    s.middlewares.use("/review",(_,res) => {
      res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><title>Bellwarden review</title><body style="margin:0;background:#111119"></body>');
    });
  }}],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
  const page = await browser.newPage({viewport:{width:1296,height:812}});
  const origin = "http://127.0.0.1:"+server.httpServer.address().port;
  await page.route("**/*",route=>route.request().url().startsWith(origin+"/") ? route.continue() : route.abort());
  await page.goto(origin+"/review");
  const fixtures = ["warrior","monk","ranger","mage"].map((cls,i)=>{
    const profile=newProfile(1,cls,cls==="monk"?"mage":"monk");
    const member=partySnapshot(content,"test",1,profile);
    return {width:[320,360,390,412][i]-76, look:equippedAppearance(profile,content),
      fights:[1,2,3].map(phase=>runBellwarden(content,member,phase,1))};
  });
  const result=await page.evaluate(async fixtures=>{
    const { expeditionPainter } = await import("/src/render/bellwarden.ts");
    const warnings=[],times=[];
    document.body.style.display="flex";
    for(const {width,look,fights} of fixtures){
      const col=document.createElement("section");
      document.body.append(col);
      for(const fight of fights){
        const {phase}=fight.record;
        const paint=await expeditionPainter(look,phase,fight);
        const surge=fight.events.find(e=>e.status==="tidal_surge");
        const frames=phase===1?[0,fight.summary.durationMs+500]:phase===2?[1000,2800]:[surge?.t+500 || 2000,fight.summary.durationMs+500];
        for(const t of frames){
          const c=document.createElement("canvas");
          c.width=width;c.height=134;c.style.display="block";col.append(c);
          const ctx=c.getContext("2d");
          const text=ctx.fillText.bind(ctx);
          ctx.fillText=(label,...args)=>{if(label.startsWith("Surge ")) warnings.push(label);text(label,...args);};
          paint(ctx,t,t>fight.summary.durationMs);
          ctx.fillText=text;
          const begin=performance.now();
          for(let j=0;j<20;j++)paint(ctx,t,t>fight.summary.durationMs);
          times.push((performance.now()-begin)/20);
          if(!ctx.getImageData(0,0,1,1).data[3]) throw Error("Empty stage");
        }
      }
    }
    return {warnings,times:times.sort((a,b)=>a-b)};
  },fixtures);
  assert.equal(result.warnings.length,4);
  await page.screenshot({path:out+"/browser.png"});
  await page.evaluate(()=>document.body.style.filter="grayscale(1)");
  await page.screenshot({path:out+"/grayscale.png"});
  console.log("Bellwarden 4 classes, 3 phases, 24 frames. Surge warnings",result.warnings,
    "Warm canvas submission ms per draw, median",result.times[12],"p95",result.times[22]);
} finally {
  await browser?.close();
  await server.close();
}
