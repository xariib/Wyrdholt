// node --import tsx tools/art/hero-impacts.mjs [--check]
// Original contact cels painted with the bundled PixelFX toolkit (MIT).
// Study notes: uppercut's rising pressure, arrow's bright side, mana-burst's scattered glyphs.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ease, flare, ramp, sparkle, star } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { heroImpacts } from "../../apps/mobile/src/art/heroImpacts.ts";

const tide = ramp(["#182338","#175063","#248985","#5edbd1","#aeffdf","#f4fff9"]);
const thorn = ramp(["#15232b","#31503f","#52804c","#95cd62","#d6f680","#fcffdc"]);
const amethyst = ramp(["#22173c","#47276c","#7953b7","#b78cff","#f2caff","#fff8ff"]);
const coin = ramp(["#341935","#903337","#cb7531","#ffae49","#ffdf80","#fff9d6"]);

// Split pressure from the striking palm. Stagger the two waves as the wrist turns.
function palm(p, f, crit) {
  for (const lag of [0, 1]) {
    const n = f - lag;
    if (n < 0 || n >= 6) continue;
    const x = [2,8,12,15,17,18][n] - lag*6;
    const y = -1 - n - lag;
    const r = [8,12,14,15,13,9][n] - lag*4 + (crit ? 2 : 0);
    const width = [4,6,5,4,2,1][n] - lag*.5;
    const c = lag && crit ? coin : tide;
    p.arc(x-r,y,r,u => width * Math.sin(Math.PI * u) ** .4,-1.37,.98,
      (u,v) => c[v < .27 ? 0 : v < .49 ? 2 : v < .69 || n > 3 ? 3 : 5]);
    if (n < 4 && !lag) {
      p.arc(x-r,y,r+2,1.15,-1.03,-.33+n*.21,c[3]);
      p.tri(x-6,y+3,x+4,y-4,x-2,y+5,c[4]);
    }
    if (n > 1 && n < 5 && lag) {
      p.line(x-6,y-3,x-15+n*2,y-2,c[3]);
      p.line(x-8,y-5,x-18+n*2,y-4,c[2]);
    }
  }
  if (f < 4) {
    const r = [7,9,6,3][f] + (crit ? 2 : 0);
    for (const sign of [-1,1]) {
      p.tri(-r*1.65,sign*2,3,0,-r*.6,sign*5,tide[2]);
      p.line(-r,sign*2,2,0,tide[4]);
    }
    p.poly(star(0,0,r*.5,r,6,.22),tide[1]);
    p.poly(star(0,0,r*.33,r*.9,6,.22),tide[4]);
    flare(p,0,0,r,1,tide);
  }
}

// Fletching-shaped leaf fragments. The actual trajectory is drawn from the logged shot.
function leaves(p, f, crit) {
  if (f < 4) {
    const r = [8,10,7,3][f] + (crit ? 2 : 0);
    for (const side of [-1,1]) {
      p.poly([[0,0],[-r,side*r],[-r*.9,side*r*.56],[-r*1.4,side*r*.68],[-2,side]],thorn[0]);
      p.tri(-r*1.2,side*r*.72,-2,side*4,0,0,thorn[3]);
      p.line(-r,side*r*.6,0,0,thorn[5]);
    }
    p.ellipse(0,0,r*.45,r*.69,thorn[1]);
    p.ellipse(0,0,r*.33,r*.5,thorn[4]);
    flare(p,0,0,r*.85,1,thorn);
  }
  const leaves = [[-18,-16,8],[6,-22,7],[19,-10,8],[-11,1,6],[12,-17,9],[-8,-24,10]];
  for (const [dx,dy,life] of leaves.slice(0,crit ? 6 : 4)) {
    const age = f / life;
    if (age <= 0 || age >= 1) continue;
    const t = ease.outCubic(age);
    const x = Math.round(dx*t), y = Math.round(dy*t + age*age*10);
    const angle = Math.atan2(dy,dx) + Math.sign(dx)*age*2.7;
    const length = 5*(1-age)+.6;
    const u = Math.cos(angle)*length, v = Math.sin(angle)*length;
    const c = crit && life > 8 ? coin : thorn;
    p.poly([[x-u,y-v],[x-v*.65,y+u*.65],[x+u,y+v],[x+v*.65,y-u*.65]],c[1]);
    p.tri(x-u,y-v,x+u,y+v,x+v*.55,y-u*.55,c[3]);
    p.line(x-u,y-v,x+u,y+v,c[age<.52 ? 4 : 3]);
    if (age < .4) p.line(x,y,x-u,y-v,c[5]);
  }
}

// Shatter a faceted spell seal. Four sides separate, three rune fragments rise.
function seal(p, f, crit) {
  const r = [6,10,13,15,16,17,17][f];
  if (r) {
    const y = -Math.ceil(f*1.2);
    const corners = [[0,y-r],[r,y],[0,y+r*.8],[-r,y]];
    for (const [i,[u,v]] of corners.entries()) {
      const [x,z] = corners[(i+1)%4];
      const k = .54*(1 - f/7);
      for (const d of [-1,1]) {
        const [a,b] = corners[(i+d+4)%4];
        p.line(u,v+1,u+(a-u)*k,v+(b-v)*k+1,amethyst[1]);
        p.line(u,v,u+(a-u)*k,v+(b-v)*k,amethyst[f > 3 ? 3 : 4]);
      }
      if (f < 4) p.line(u+Math.sign(x-u),v,u+(x-u)*k,v+(z-v)*k,amethyst[3]);
      sparkle(p,u,v,f<3 ? 2 : 1,crit ? coin[5] : amethyst[5],amethyst[3],0);
    }
  }
  if (f >= 2 && f <= 5) for (let j=0; j<3; j++) {
    const a = j*Math.PI*2/3 + f*.53;
    p.arc(0,-2,f*1.9,1.7,a,a+1.24,amethyst[f>3 ? 2 : 3]);
    p.arc(0,-2,f*1.9+.9,.9,a+.2,a+.87,amethyst[5]);
  }
  if (f < 4) {
    const size = [8,10,8,4][f] + (crit ? 2 : 0);
    p.poly(star(0,0,size*.53,size,4),amethyst[1]);
    p.poly(star(0,0,size*.42,size*.92,4),amethyst[3]);
    flare(p,0,0,size,1,amethyst);
  }
  if (f > 1 && f < 8) for (const [dx,dy,dir] of [[-17,-12,1],[5,-17,-1],[17,-3,1]]) {
    const x = Math.round(dx*ease.outCubic(f/8)), y = dy-f+2;
    if (f > 5) p.px(x,y,amethyst[3]);
    else {
      p.line(x,y-2,x,y+2,crit ? coin[4] : amethyst[4]);
      p.polyline([[x,y-2],[x+2*dir,y],[x,y+1]],crit ? coin[3] : amethyst[3]);
    }
  }
}

function chips(p, f, crit, palette) {
  if (!f) return;
  const sparks = [[13,-15,6],[-11,-9,8],[19,4,7],[-8,4,6],[18,-17,10],[-18,-9,9],[-6,-20,8],[2,5,6]];
  for (const [u,v,life] of sparks.slice(0,crit ? 8 : 4)) {
    const t = f/life;
    if (t >= 1) continue;
    const x = Math.round(u*ease.outQuad(t)), y = Math.round(v*ease.outCubic(t)+6*t*t);
    const c = crit ? coin : palette;
    p.line(x,y,x-u*.3*(1-t),y-v*.32*(1-t),c[t < .5 ? 4 : 2]);
    p.px(x,y,c[t < .6 ? 5 : 3]);
  }
  if (crit && f <= 5) sparkle(p, 9+f, -8-f, f <= 2 ? 4 : 2, coin[5], coin[3], 0);
}

const { atlasWidth, atlasHeight, file } = heroImpacts[0];
const rgba = Buffer.alloc(atlasWidth*atlasHeight*4);
assert(rgba.length < 640 * 1024);
for (const { id, width, height, anchor, frames } of heroImpacts) {
  const crit = id.endsWith("_crit");
  const [ink, colors] = id.includes("monk") ? [palm,tide] : id.includes("arrow") ? [leaves,thorn] : [seal,amethyst];
  const ms = frames[0].durationMs;
  const meta = { size:[width,height], origin:[anchor.x,anchor.y], duration:frames.length*ms/1000, fps:1000/ms };
  const mod = { meta, draw(p,t) {
    const f = Math.round(t*meta.fps);
    if (f >= frames.length) return;
    ink(p,f,crit);
    chips(p,f,crit,colors);
  }};
  const margin = 12;
  const rendered = renderFrames({meta,mod},{margin,actor:false,bg:"none"});
  assert.equal(rendered.n,frames.length+1);
  for (const [i,{clear}] of rendered.frames.entries()) {
    let pixels = 0;
    for (let k=0;k<clear.length;k+=4) if (clear[k+3]) {
      const x = (k/4)%rendered.w-margin, y = Math.floor(k/4/rendered.w)-margin;
      assert.equal(clear[k+3],255);
      assert(x>0 && x<width-1 && y>0 && y-anchor.y<=12,id+" cel "+i+" at "+x+","+y);
      rgba.set(clear.subarray(k,k+4),((frames[i].y+y)*atlasWidth+frames[i].x+x)*4);
      pixels++;
    }
    assert.equal(pixels>0,i<frames.length,id+" cel "+i);
  }
}
const path = "apps/mobile/public/" + file;
const png = encodePNG(atlasWidth,atlasHeight,rgba);
if (process.argv.includes("--check")) assert.deepEqual(readFileSync(path),png);
else writeFileSync(path,png);
