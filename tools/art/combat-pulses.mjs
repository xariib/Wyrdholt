// node --import tsx tools/art/combat-pulses.mjs [--check]
// Original contact cels painted with the bundled PixelFX toolkit (MIT).
// Studies in dust-puff, flame-pillar, healing-bloom, poison and shield-block.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ramp, sparkle } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { combatPulses } from "../../apps/mobile/src/art/combatPulses.ts";

const thorn = ramp(["#15232b","#31503f","#52804c","#95cd62","#d6f680","#fcffdc"]);
const coin = ramp(["#341935","#903337","#cb7531","#ffae49","#ffdf80","#fff9d6"]);

const fire = ramp(["#411e37","#962c29","#ea4632","#ff952c","#ffdb5b","#ffffce"]);
const red = ramp(["#2d1730","#6f203d","#c42a41","#fa5251","#ffae85","#ffe9d4"]);
const ice = ramp(["#152942","#264976","#3687bd","#4dbce3","#85edfc","#eeffff"]);

const root = ramp(["#162532","#19553c","#279a58","#6ed672","#bced88","#ffffce"]);
const shade = ramp(["#242438","#453747","#775751","#ac7b5f","#dbb27c","#ffe2a1"]);
const ink = {
  salve(p,f) {
    // Paired healing leaves. Each blade opens away from the torso.
    const r=[2,4,5,4,3,2,1,1][f], y=4-2*f;
    if(f<7) for(const [w,j] of [[3,1],[2,3],[1,5]]) {
      p.rect(-r,y-w+1,2*r+1,2*w-1,root[j]);
      p.rect(-w+1,y-r,2*w-1,2*r+1,root[j]);
    }
    for(const sign of [-1,1]) {
      const u=sign*(6+Math.min(f,4)*2), v=7-f*3;
      if(f<6) {
        p.poly([[u-sign*5,v+2],[u,v-4],[u+sign*2,v-5],[u+sign,v],[u-sign*3,v+2]],root[1]);
        p.tri(u-sign*3,v+1,u,v-3,u+sign,v,root[3]);
        p.line(u-sign*3,v+1,u+sign,v-4,root[4]);
        p.line(u-sign*5,v+3,u-sign*3,v+1,root[2]);
      }
      sparkle(p,u-sign*3,v+3,f<6?2:1,root[5],root[3],0);
    }
  },
  siphon(p,f) {
    // A red stream runs inward, not out from the healer.
    const x=[15,13,9,6,3,1,0,0][f], y=[-9,-7,-3,1,3,2,1,0][f];
    if(f<6) for(const k of [-1,1]) {
      const u=x*k, v=y+(k<0?2:0);
      p.poly([[u+3*k,v-5],[u+k,v+2],[u-3*k,v+2],[u-3*k,v-1]],red[2]);
      p.ellipse(u-k,v,2,2,red[3]);
      p.line(u,v-2,u-k,v,red[5]);
      p.px(u+2*k,v-7,red[4]);
      if(f>0 && f<5) p.polyline([[u+5*k,v-8],[u+2*k,v-6],[u+k,v-3]],red[2]);
    }
    if(f>=3 && f<7) {
      const n=f===5?5:3;
      p.tri(-n,1,n,1,0,-6,red[2]);
      p.ellipse(0,1,n,n-1,red[3]);
      p.line(-1,-2,-2,1,red[5]);
    }
    if(f>=5) sparkle(p,0,-2*(f-5),8-f,red[5],red[4],0);
  },
  guard(p,f) {
    // Folded steel. A brass flash marks the exact moment the guard takes a hit.
    if(f<6) {
      const x=6+Math.min(f,3), y=-1, k=[.75,1,1,.95,.66,.42][f];
      const plate=[[0,-9],[7,-6],[6,1],[3,6],[0,9],[-6,4],[-7,-6]];
      for(const [scale,color] of [[1.13,ice[0]],[1,coin[4]],[.78,ice[1]]])
        p.poly(plate.map(([a,b])=>[x+a*scale*k,y+b*scale]),color);
      p.poly([[x,y-6],[x+k*5,y-4],[x+k*4,y+1],[x,y+6]],ice[3]);
      p.polyline([[x-4*k,y],[x,y-4],[x+4*k,y],[x,y+4],[x-4*k,y]],ice[5]);
      p.line(x,y-2,x,y+2,coin[5]);
    }
    if(f<3) sparkle(p,13,-5,4-f,coin[5],coin[4],0);
    for(const sign of [-1,1]) {
      const v=-1+sign*(3+1.4*f), u=11+Math.min(5,f);
      if(f<7) p.line(u-3,v-sign*3,u,v,coin[3]);
      if(f===5 || f===6) sparkle(p,u-2,v-sign*3,1,coin[5],coin[4],0);
      p.px(u,v,coin[f<4?5:4]);
    }
  },
  bile(p,f) {
    // Air pockets in a suspended bead. They burst before the vapor rises.
    const r=[1,3,5,4,3,1,0,0][f];
    for(const sign of [-1,1]) {
      const x=sign*(3+Math.min(f*2,9)), y=5-f*2+sign*2;
      if(r) {
        p.ellipse(x,y,r+1,r+1,thorn[1]);
        p.ellipse(x,y,r,r,thorn[3]);
        p.line(x-r/2,y-r/2,x,y-r/2,thorn[5]);
        p.px(x+1,y+1,thorn[2]);
      }
      const u=x-sign*5,v=y-5;
      if(f<7) {
        p.ellipse(u,v,1.8,1.8,thorn[2]);
        p.px(u-1,v-1,thorn[5]);
      } else {
        for(const z of [-1,1]) p.px(u+z*2,v+z,thorn[4]);
      }
      p.px(x+sign*3,y+4,thorn[4]);
    }
  },
  brand(p,f) {
    // A forked lick rolls up the side of the silhouette.
    for(const sign of [-1,1]) {
      const x=sign*(5+Math.min(f*1.6,6)),y=6-f*1.8+sign;
      const h=[4,9,13,16,13,9,5,3][f];
      for(const [offset,col] of [[0,fire[1]],[1,fire[2]],[3,fire[4]]]) {
        if(h<=offset*2) continue;
        const u=(5-offset)*sign,v=y-offset;
        p.poly([[x-u,v-4],[x-u,v-h*.7+offset],[x-u*.4,v-h*.53+offset],[x+u*.36,v-h+offset],
          [x+u,v-h*.32],[x+u*.67,v-1],[x,v+1]],col);
      }
      if(f<7) p.line(x,y-4,x-sign,y-1,fire[5]);
      p.px(x+sign*5,y-h*.6-3,fire[4]);
      if (f>0 && f<6) p.px(x-sign*3,y-h-1,fire[3]);
      p.px(x-sign*6,y-h*.4,fire[3]);
    }
  },
  dust(p,f) {
    // Short, low ochre puffs behind the driving foot. No sparks above the knees.
    for(const [i,start] of [0,1,2].entries()) {
      if(f<start) continue;
      const t=f-start, x=-1-3*i-t, y=-1-Math.floor(t*(1.42-.30*i));
      const r=[1,2,3,3,2,1,1,0][t];
      if(r) {
        p.ellipse(x,y,r+1,r*.76,shade[1]);
        p.ellipse(x,y,r,r*.75,shade[2]);
        p.ellipse(x+1,y-1,r,r*.75,shade[3]);
        if(t<5) p.line(x-r+1,y-1,x,y-r,shade[4]);
      }
      p.px(x-4,y-3,shade[t<4?5:3]);
      p.px(x+i+4,y-1,shade[4]);
      if(t<6) p.px(x-1,y-4-i,shade[4]);
      if(f<4) p.line(x,-1,1-i,-1,shade[2]);
    }
  },
};

const { atlasWidth, atlasHeight, file } = combatPulses[0];
const rgba = Buffer.alloc(atlasWidth*atlasHeight*4);
assert(rgba.length < 288 * 1024);
for (const { id, width, height, anchor, frames } of combatPulses) {
  const name = id.split("/")[2];
  const ms = frames[0].durationMs;
  const meta = { size:[width,height], origin:[anchor.x,anchor.y], duration:frames.length*ms/1000, fps:1000/ms };
  const mod = { meta, draw(p,t) {
    const f = Math.round(t*meta.fps);
    if (f >= frames.length) return;
    ink[name](p,f);
  }};
  const margin = 20;
  const rendered = renderFrames({meta,mod},{margin,actor:false,bg:"none"});
  assert.equal(rendered.n,frames.length+1);
  for (const [i,{clear}] of rendered.frames.entries()) {
    let pixels = 0;
    for (let k=0;k<clear.length;k+=4) if (clear[k+3]) {
      const x = (k/4)%rendered.w-margin, y = Math.floor(k/4/rendered.w)-margin;
      assert.equal(clear[k+3],255);
      assert(x>0 && x<width-1 && y>0 && y<height-1,id+" cel "+i+" at "+x+","+y);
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
