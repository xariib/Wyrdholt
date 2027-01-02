// node --import tsx tools/art/combat-reactions.mjs [--check | --preview]
// Original 1x PixelFX cuts. Timing studies: chain-lightning, hammer-smash,
// projectiles/arrow, plasma-explosion and soul-rise. No runtime particle loop.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ramp, sparkle } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { combatReactions } from "../../apps/mobile/src/art/combatReactions.ts";

const volt = ramp(["#182751","#35439a","#3e78d4","#56c8fc","#bcf8ff","#fcfffe"]);
const barb = ramp(["#121e2c","#175459","#32885e","#8ec549","#f1d170","#fff8cb"]);
const iron = ramp(["#1f1627","#41334a","#755361","#bc6742","#fca349","#ffec90","#fffbe7"]);
const kiln = ramp(["#351832","#823174","#d3434c","#ff8246","#ffcf7e","#fff1d2"]);
const dusk = ramp(["#211731","#394365","#4c6886","#66a3ad","#bce3d6","#fff4c9"]);

// Pick out the strongest strokes against light wisps and enemy hit flashes.
function rim(p,ink) {
  p.outline({w:p.w,h:p.h,data:p.C.slice()},p.ox-p.cellX(0,0),p.oy-p.cellY(0,0),ink);
}

const brushes = {
  storm(p,f) {
    // A crooked pair of branches re-strikes the same contact, then snaps.
    const flip = f%2 === 0 ? 1 : -1;
    if (f < 6) {
      const arc = [[-18,-20],[-10,-14],[-13,-11],[-3,-7],[-5+flip,-5],[0,0]];
      const line = arc.slice(Math.max(0,f-2));
      p.polyline(line.map(([x,y])=>[x+1,y-1]),volt[1]);
      p.polyline(line,volt[f<4?5:3]);
      if (f < 3) {
        p.poly([[-6,-11],[-1,-6],[-4,-4],[0,0],[-7,-5],[-5,-7],[-10,-11]],volt[3]);
        p.polyline([[-8,-10],[-3,-6],[-5,-5],[0,0]],volt[5]);
      }
      if (f < 5) rim(p,volt[0]);
    }
    for (const sign of [-1,1]) {
      const x = sign*(5+f), y = -5 - f + flip*2;
      if (f < 5) p.polyline([[0,0],[x-sign*4,-3],[x,-2],[x-sign*2,y+2],[x+sign*3,y]],volt[f%2?3:4]);
      p.px(x+sign,y-1,volt[f<6?4:2]);
      p.line(x,3+flip,x+sign*2,4+flip,volt[3]);
    }
    if (f < 5) sparkle(p,0,0,[4,6,3,4,2][f],volt[5],volt[3],0);
  },
  split(p,f) {
    // A matched pair of feathered points separates after contact.
    const x = 2*f;
    for (const d of [-1,1]) {
      const y = d*[0,2,4,6,8,9,10,11][f];
      const tail = x-17+Math.floor(f/2);
      if (f<6) {
        p.line(tail,y-5*d,x-1,y,barb[0]);
        p.line(tail,y-5*d+1,x-1,y+1,barb[4]);
        p.poly([[x-4,y-5*d],[x+3,y+d],[x-5,y+2*d],[x-3,y-d]],barb[1]);
        p.tri(x-3,y-3*d,x+2,y+d,x-4,y+d,barb[3]);
        p.line(x-2,y-2*d,x+1,y,barb[4]);
        p.line(x-2,y,x+2,y+d,barb[5]);
        p.tri(tail,y-8*d,tail+5,y-4*d,tail,y-5*d,barb[2]);
        p.line(tail,y-8*d,tail+3,y-6*d,barb[3]);
        p.line(tail,y-4*d,tail+3,y-3*d,barb[4]);
      }
      p.line(x-4,y+d*3,x-1,y+d*4,barb[f<6?4:2]);
      p.px(x+1,y+2*d,barb[5]);
    }
    if (f<6) rim(p,barb[0]);
    if (f<3) sparkle(p,0,0,4-f,barb[5],barb[3],0);
  },
  hammer(p,f) {
    // A flanged head turns up off the anvil. The rim still reads at 320 CSS px.
    if (f < 5) {
      const v=[0,0,-1,-3,-5][f];
      const lead=[-17,-15,-14,-13,-12][f];
      p.poly([[-6,v-1],[lead,v-13],[lead+3,v-16],[-1,v-5]],iron[0]);
      p.line(lead+1,v-13,-3,v-4,iron[3]);
      p.line(lead+2,v-14,-3,v-5,iron[4]);
      p.line(lead,v-12,lead+3,v-15,iron[5]);
      p.poly([[-8,v-5],[-6,v-8],[6,v-8],[8,v-6],[8,v],[-8,v]],iron[0]);
      p.rect(-7,v-6,14,5,iron[2]);
      p.rect(-7,v-2,14,2,iron[4]);
      for(const d of [-1,1]) {
        p.line(d*5,v-6,d*5,v-1,iron[0]);
        p.line(d*6,v-6,d*6,v-3,iron[5]);
      }
      p.line(-4,v-7,4,v-7,iron[4]);
      p.polyline([[-3,v-5],[0,v-3],[3,v-5]],iron[5]);
      if (f<2) sparkle(p,0,0,4-f,iron[6],iron[4],0);
    }
    for (const d of [-1,1]) {
      const x=d*(7+f), y=[0,-3,-6,-8,-7,-5,-2,2][f];
      if(f < 5) p.tri(0,0,d*(10+f),-1,d*(10+f),2,iron[5]);
      if(f<7) p.line(d*2,1,d*(7+f),4,iron[f<4?4:3]);
      p.rect(x,y,2,2,iron[2]);
      p.px(x,y,iron[5]);
      p.px(x+2*d,y-2,iron[4]);
      p.px(d*(8+f),y+5,iron[3]);
    }
  },
  bloom(p,f) {
    // Four petals open around a glass centre, throwing off kiln splinters.
    const radius=[3,5,8,11,12,13,14,14][f];
    for (let k=0;k<4;k++) {
      const angle=Math.PI*k/2+f*.12;
      const at=(x,y)=>[Math.round(x*Math.cos(angle)-y*Math.sin(angle)),Math.round(x*Math.sin(angle)+y*Math.cos(angle))];
      const end=at(radius,0);
      if (f < 6) {
        p.poly([at(radius-8,0),at(radius-3,-3),end,at(radius-2,3)],kiln[1]);
        p.poly([at(radius-6,0),at(radius-3,-2),end,at(radius-2,1)],kiln[3]);
        p.line(...at(radius-4,-1),...end,kiln[5]);
      }
      p.px(...at(radius-1,5),kiln[f<5?5:3]);
      p.line(...at(radius-3,-4),...at(radius-1,-5),kiln[4]);
    }
    if (f < 4) {
      p.ellipse(0,0,5-f,4-f,kiln[2]);
      sparkle(p,0,0,6-f,kiln[5],kiln[4],0);
    }
  },
  fall(p,f) {
    // A soft split of teal ash. The last footprint stays visible below a collapse.
    for (const d of [-1,1]) {
      const x = d*(3+f*2);
      if (f<5) {
        p.poly([[d*2,0],[x-2*d,-3],[x,-2],[x+3*d,0]],dusk[1]);
        p.line(x-d,-2,x+d,-1,dusk[3]);
      }
      for (let j=0;j<3;j++) {
        const u = d*(2+j*4+Math.floor(f/2)+(j===0?1:-1)*Math.floor(f/3));
        const v = -2-(f+j%2)*(j%2?3:2)-j;
        if (f+j<8) {
          p.px(u,v,dusk[f<5?4:3]);
          if (f>0 && f<6) p.px(u+d,v+1,dusk[2]);
          if (j===1 && f<6) sparkle(p,u,v-1,f<4?2:1,dusk[5],dusk[3],0);
        }
      }
    }
    if (f>0 && f<5) rim(p,dusk[0]);
  },
};
const { atlasWidth, atlasHeight, file } = combatReactions[0];
const rgba = Buffer.alloc(atlasWidth*atlasHeight*4);
for (const { id, width, height, anchor, frames } of combatReactions) {
  const cut = id.split("/")[2];
  const meta = { size:[width,height], origin:[anchor.x,anchor.y], duration:frames.length/20, fps:20 };
  const mod = { meta, draw(p,t) {
    const f = Math.round(t*meta.fps);
    if (f < frames.length) brushes[cut](p,f);
  }};
  const margin = 8;
  const rendered = renderFrames({meta,mod},{margin,actor:false,bg:"none"});
  assert.equal(rendered.n,frames.length+1);
  for (const [i,{clear}] of rendered.frames.entries()) {
    let count = 0;
    for (let k=0;k<clear.length;k+=4) if (clear[k+3]) {
      const x = (k/4)%rendered.w-margin, y = Math.floor(k/4/rendered.w)-margin;
      assert.equal(clear[k+3],255);
      assert(x>0 && x<width-1 && y>0 && y<height-1,id+" cel "+i+" at "+x+","+y);
      rgba.set(clear.subarray(k,k+4),((frames[i].y+y)*atlasWidth+frames[i].x+x)*4);
      count++;
    }
    assert.equal(count>0,i<frames.length,id+" cel "+i);
  }
}
const preview = process.argv.includes("--preview");
if (preview) mkdirSync("artifacts/finish/fx-audit",{recursive:true});
const path = preview ? "artifacts/finish/fx-audit/reactions.png" : "apps/mobile/public/" + file;
const png = encodePNG(atlasWidth,atlasHeight,rgba);
if (process.argv.includes("--check")) assert.deepEqual(readFileSync(path),png);
else writeFileSync(path,png);
