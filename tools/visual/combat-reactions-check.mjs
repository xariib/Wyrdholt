// node --import tsx tools/visual/combat-reactions-check.mjs
// Isolated real combat logs. Extra synthetic probes exercise overload and flash limits.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright";
import { CONTENT } from "@emberbound/game-content";
import { ArraySink, buildEncounter, combineRuleEffects, createInstance, currentBuild, equippedInstances, resolveHeroStats, simulateFight } from "@emberbound/game-core";
import { content, newProfile, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { gearSkin, bareAppearance } from "../../apps/mobile/src/art/gearSkins.ts";
import { reactionCut } from "../../apps/mobile/src/art/combatReactions.ts";

const cases = [
  ["storm","mage","stormcaller"], ["split","ranger","gale_bow"], ["hammer","warrior","anvilwatch"],
  ["bloom","mage","glassfire"], ["fall","monk","wayfarer_wraps"],
].map(([cut,cls,gear]) => {
  const look = bareAppearance(cls);
  look.key = gear;
  const p = newProfile(7,cls,cls==="monk" ? "mage" : "monk");
  setLevel(p,12);
  setMastery(p,cls,15);
  for (const slot of ["weapon","head","chest","gloves","boots","ring"]) {
    const item = CONTENT.items.find(i => i.classId===cls && i.gearSetId===gear && i.slot===slot)
      ?? CONTENT.items.find(i => i.classId===cls && i.slot===slot && (slot==="weapon" ? i.id===gear : i.rarity==="common"));
    look.slots[slot] = gearSkin(item,cls);
    p.equipment[slot] = createInstance(p,item.id,{ isNew:false }).id;
  }
  const build = currentBuild(p);
  const hero = resolveHeroStats(content,build,equippedInstances(p,build));
  const effects = combineRuleEffects(content,[]);
  const setup = buildEncounter(content,"darkwood",8,effects);
  const sink = new ArraySink();
  const summary = simulateFight({seed:17,hero,startHp100:null,enemies:setup.enemies,effects,config:CONTENT.config},sink);
  const ev = sink.events.find(e => cut==="fall" ? e.type==="death" && e.actor!=="hero"
    : e.type==="hit" && reactionCut(e.via)===cut && e.eff>0);
  assert(ev,gear+" never triggered "+cut);
  const record = { encounter:{zoneId:"darkwood",stageIndex:8},startHp100:null };
  return { cut,look,ev,fight:{ key:gear,record,setup,hero,summary,events:sink.events } };
});
const out = resolve("artifacts/finish/fx-audit/screens");
for (const via of ["gale_arrow","talent_ricochet","set_greenflight"]) assert.equal(reactionCut(via),"split");
for (const via of ["basic","elder_storm","retaliation","wildfire"]) assert.equal(reactionCut(via),undefined);
mkdirSync(out,{recursive:true});
const server = await createServer({root:resolve("apps/mobile"),cacheDir:resolve(out,".vite"),
  logLevel:"error",server:{host:"127.0.0.1",port:0,hmr:false,watch:null},
  plugins:[{name:"combat-reactions-check",configureServer(s) {
    s.middlewares.use("/reactions",(_req,res)=>{
      res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><title>Combat contacts</title><style>body{margin:0}canvas{image-rendering:pixelated}</style><main style="position:relative;width:100vw;height:340px"></main>');
    });
  }}]});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page = await browser.newPage({viewport:{width:320,height:680}});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (!r.ok()) errors.push(r.url()+" "+r.status()); });
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/reactions");
  await page.evaluate(async () => {
    const { CombatRenderer } = await import("/src/render/CombatRenderer.ts");
    const { loadRefinedHero } = await import("/src/art/refinedPixelArt.ts");
    const { setQuietCombat } = await import("/src/platform/combatMotion.ts");
    await Promise.all(["warrior","mage","monk","ranger"].map(c => loadRefinedHero(c)));
    window.quiet = setQuietCombat;
    window.r = await CombatRenderer.create(document.querySelector("main"));
    window.r.setBackground("darkwood");
  });
  const results = [];
  for (const width of [320,360,390,412]) {
    await page.setViewportSize({width,height:760});
    for (const c of cases) {
      const probe = await page.evaluate(async ({width,c}) => {
        const { ART_BUDGET } = await import("/src/art/types.ts");
        const { cut,look,ev,fight } = c;
        const expect = (ok,msg) => { if (!ok) throw Error(width+" "+cut+" "+msg); };
        const r = window.r, now = 20000;
        const start = () => r.loadFight(fight,{elapsedMs:0},now-ev.t,true);
        const live = () => {
          start();
          r.play(ev.t-1,now-1);
          r.animate(now-1);
          expect(!r.artEffects.some(f=>f.name.startsWith("reaction/")),"early reaction");
          r.play(ev.t,now);
          r.animate(now);
        };
        r.resize(); r.setHeroAppearance(look);
        start();
        const deadline = performance.now() + 15000;
        while ([...r.sprites.pending].some(id=>!r.sprites.textures.get(id)?.asset) || !r.environment.textureBytes) {
          expect(performance.now()<deadline,"missing texture");
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        live();
        const id = ev.tgt ?? ev.actor;
        const reaction = () => r.artEffects.find(e=>e.target===id && e.name==="reaction/"+cut);
        const fx = reaction(), a = r.actors.get(id);
        expect(fx && fx.start===now && fx.tex.frames.length===8,"no contact");
        expect(fx.node.texture.source.scaleMode==="nearest","blurred");
        expect(a.hp100===(ev.hp??0),"HP mismatch");
        const sheet = document.createElement("canvas");
        sheet.width=width*3; sheet.height=218;
        const ctx=sheet.getContext("2d"); ctx.imageSmoothingEnabled=false;
        expect(r.app.canvas.width===width,"layout");
        const frames = new Set();
        for (let k=0;k<8;k++) {
          r.animate(now+k*fx.frameMs);
          const point = cut==="fall" ? [a.root.x,a.root.y] : r.actorContact(a);
          expect(fx.node.x===Math.round(point[0]) && fx.node.y===Math.round(point[1]),"contact slid");
          frames.add(fx.node.texture);
          const col = [1,3,5].indexOf(k);
          if (col>=0) {
            r.app.renderer.render(r.app.stage);
            ctx.drawImage(r.app.canvas,0,66,width,218,col*width,0,width,218);
          }
        }
        expect(frames.size===8,"stale cels");
        r.animate(now+fx.duration);
        expect(!reaction() && fx.node.destroyed,"pulse leaked");
        if (cut==="fall") expect(!a.alive && !a.hud.visible,"enemy survived");
        start();
        r.play(ev.t,now);
        expect(!reaction(),"replayed on resume");
        window.quiet(true);
        live();
        expect(!reaction() && r.world.x===0,"quiet mode leaked motion");
        const hit = { type:"hit", src:"e0",tgt:"hero",via:"basic",crit:0,amt:200,eff:200,hp:5000,t:ev.t };
        r.apply(hit,now,false);
        r.animate(now);
        const quietFlash = r.actors.get("hero").flash.alpha;
        expect(quietFlash<=.16 && quietFlash>0,"quiet flash "+quietFlash);
        const hero = r.actors.get("hero");
        hero.motion = undefined;
        r.animate(now);
        expect(hero.flash.alpha<=.16 && hero.root.x===hero.baseX,"legacy flash or knockback");
        window.quiet(false);
        start();
        r.apply(hit,now,false);
        r.animate(now);
        expect(r.actors.get("hero").flash.alpha>.5,"normal flash lost");
        if (cut!=="fall") {
          start();
          r.apply({...ev,eff:0,abs:ev.amt},now,false);
          expect(!reaction(),"fully absorbed proc");
          start();
          const key="vfx/reaction/"+cut, sheet=r.sprites.textures.get(key);
          r.sprites.textures.delete(key);
          r.apply(ev,now,false);
          expect(!reaction() && r.effects.length===1,"cold fallback missing");
          r.sprites.textures.set(key,sheet);
        }
        start();
        r.apply(ev,now,false);
        r.apply(ev,now,false);
        expect(r.artEffects.filter(e=>e.name==="reaction/"+cut).length===1 && !r.effects.length,"stacked contact");
        if (cut==="bloom") {
          for (const via of ["set_kiln_bloom","split_arrow","stormcall","set_hammer_fall"])
            for(const tgt of ["e0","e1","e2"]) r.apply({...ev,via,tgt},now,false);
          expect(r.artEffects.length===ART_BUDGET.maxVfx/2,"pulse budget");
          expect(r.artEffects.filter(e=>e.name==="reaction/bloom").length===3,"shared contact across targets");
          expect(r.artEffects.length+r.effects.length<=ART_BUDGET.maxVfx,"budget overflow");
          window.quiet(true);
          r.animate(now+1);
          expect(!r.artEffects.length,"quiet transition");
          window.quiet(false);
        }
        const raw = r.info(), fallback = r.background.texture.source;
        const bytes = raw.artDecodedBytes+fallback.pixelWidth*fallback.pixelHeight*4;
        expect(bytes>0 && bytes<=ART_BUDGET.maxDecodedBytes,"combat memory "+bytes);
        return { width, cut, via:ev.via, at:ev.t, bytes, quietFlash, frames:frames.size, renderer:raw.renderer,
          image:sheet.toDataURL("image/png").split(",")[1] };
      },{width,c});
      const {image,...result} = probe;
      writeFileSync(resolve(out,width+"-"+c.cut+".png"),Buffer.from(image,"base64"));
      results.push(result);
    }
    console.log(width+" CSS px × "+cases.length+" combat logs");
  }
  await page.evaluate(()=>{
    const r=window.r, bank=r.sprites;
    r.destroy();
    if(bank.decodedBytes) throw Error("renderer retained art");
  });
  assert.deepEqual(errors,[]);
  writeFileSync(resolve(out,"report.json"),JSON.stringify(results,null,2));
  console.log("PASS: "+results.length+" clips · "+Math.max(...results.map(x=>x.bytes))+" B including environment and fallback.");
} finally { await browser?.close(); await server.close(); }
