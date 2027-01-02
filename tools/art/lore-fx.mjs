// node --import tsx tools/art/lore-fx.mjs [--check]
// Original contact cels painted with the bundled PixelFX toolkit (MIT).
// From the PixelFX studies in root-snare, flame-pillar, healing-bloom and shield-block.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ease, flare, ramp, sparkle, star } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { loreClips } from "../../apps/mobile/src/art/loreFx.ts";

const tide = ramp(["#182338","#175063","#248985","#5edbd1","#aeffdf","#f4fff9"]);
const thorn = ramp(["#15232b","#31503f","#52804c","#95cd62","#d6f680","#fcffdc"]);
const amethyst = ramp(["#22173c","#47276c","#7953b7","#b78cff","#f2caff","#fff8ff"]);
const coin = ramp(["#341935","#903337","#cb7531","#ffae49","#ffdf80","#fff9d6"]);

const fire = ramp(["#411e37","#962c29","#ea4632","#ff952c","#ffdb5b","#ffffce"]);
const red = ramp(["#2d1730","#6f203d","#c42a41","#fa5251","#ffae85","#ffe9d4"]);
const ice = ramp(["#152942","#264976","#3687bd","#4dbce3","#85edfc","#eeffff"]);

function gem(p,x,y,w,h,c) {
  p.poly([[x-w,y],[x,y-h],[x+w,y],[x,y+h]],c[1]);
  p.tri(x-w*.75,y,x,y-h,x,y+h,c[3]);
  p.line(x,y-h,x+w,y,c[4]);
  p.px(x,y-h,c[5]);
}

function flash(p,f,c){
  if (f>2) return;
  const r = [5,7,3][f];
  p.poly(star(0,0,r*.27,r,4,.7),c[3]);
  flare(p,0,0,r,1,c);
}

function scatter(p,f,c) {
  if (f<1) return;
  for(const [u,v] of [[15,-11],[-12,-16],[7,-20],[-17,-2]]){
    const x = Math.round(u*ease.outQuad(f/8));
    const y = Math.round(v*ease.outCubic(f/8)+f*f/11);
    if(f<4) p.line(x-u*.19,y-v*.19,x,y,c[2]);
    p.px(x,y,c[f<5 ? 5 : 3]);
  }
}

const ink = {
  thorn(p,f){
    const r=[2,6,9,12,14,16,16,15][f];
    for(const k of [-1,1]){
      const x=r*k,y=-r*.7;
      const t=Math.max(0,1-f/7);
      if(f < 6){
        p.poly([[x,y],[x+k*1,2],[k*5,7],[x-k*3,2],[x-k*6,-3],[x-k*2,-1]],thorn[1]);
        p.polyline([[x,y],[x-k,1],[x-k*6,-3],[x-k,2],[k*5,7]],thorn[3]);
        p.line(x,y,x-k,0,thorn[4]);
      }
      gem(p,x,y,1+2*t,1+4*t,thorn);
    }
    scatter(p,f,thorn);
    flash(p,f,thorn);
  },
  venom(p,f){
    for(const k of [-1,1]){
      const x=(4+f)*k;
      const y=[-5,0,3,5,6,7,8,9][f];
      const n=[5,9,11,9,7,4,2,1][f];
      p.poly([[x-3*k,y],[x-3*k,y-n],[x+2*k,y-n],[x+1*k,y-n*.5]],amethyst[2]);
      p.tri(x-3*k,y,x-2*k,y-n,x+k,y-n,amethyst[4]);
      if(f<4) p.line(x-2*k,y,x+k,y-n,amethyst[5]);
      if(f>2) gem(p,k*(f+9),y-6-f,1,2,amethyst);
    }
    flash(p,f,amethyst);
  },
  ember(p,f){
    const n=[2,6,7,6,4,3,2,1][f];
    for (const k of [-1,0,1]){
      const x=(3+f)*k, y=(k ? 4 : 0)-f*2.5;
      const c=k<0 ? red : fire;
      p.poly([[x-n*.67,y],[x-n*.6,y-n],[x,y-n*.6],[x+k*n*.8,y-n*1.7],[x+n*.6,y-n*.1],[x,y+n]],c[2]);
      p.tri(x-n*.45,y,x,y-n,x+n*.3,y+n*.5,c[3]);
      p.line(x,y-n*.5,x+k,y+n*.25,c[4]);
    }
    scatter(p,f,fire);
    flash(p,f,fire);
  },
  echo(p,f){
    for (const k of [-1,1]) for (const delay of [0,2]) {
      const t = f-delay;
      if(t<0||t>5) continue;
      const c=delay ? ice : amethyst;
      const r=6+1.6*t, x=k*t;
      p.arc(x,-3,r,(u)=>(3.1-t*.37)*Math.sin(Math.PI*u)**.5,k===1?-1.08:2.06,k===1?1.08:4.22,
        (_,v)=>c[v<.4?2:t<4?5:3]);
    }
    flash(p,f,amethyst);
  },
  ward(p,f){
    for(const k of [-1,1]){
      const x=k*(16-f*.5), y=4-f*2;
      if(f<6){
        p.poly([[x-1*k,y-5],[x-k*10,y],[0,y+3],[x-k*4,y+2],[x,y-1]],ice[1]);
        p.polyline([[x,y-6],[x,y],[x-k*5,y+2],[0,y+3]],ice[f<4?4:3]);
      }
      if(f>1) sparkle(p,x,y,4-f*.4,ice[5],ice[3],0);
    }
    gem(p,0,3-2*f,Math.max(1,5-f),8-f,ice);
  },
  blood(p,f){
    const c=f<5 ? red : coin;
    for(const k of [-1,1]){
      const x=k*(15-1.6*f), y=7-f*3;
      const r=[2,3,3,3,2,2,1,1][f];
      p.tri(x-r,y,x+k*.5,y-r*2,x+r,y,c[2]);
      p.ellipse(x,y,r,r*.9,c[3]);
      p.line(x-1,y,x,y-r,c[5]);
    }
    if(f<4) {
      const r=2+f*.7;
      p.line(-r,-f,r,-f,red[4]);
      p.line(0,-f-r,0,-f+r,red[5]);
    }
    if(f>2 && f<7) sparkle(p,0,2-f*2,4,coin[5],red[3],0);
  },
  storm(p,f){
    if(f<6) for (const k of [-1,1]) {
      const x=(3+f)*k,y=2-f;
      const a=f%2===0 ? k*5 : k*2;
      const points=[[x+k*4,y-18],[x,y-11],[x+a,y-12],[x-k*5,y-3],[x,y-4],[x-k*6,y+5]];
      p.polyline(points.map(([u,v])=>[u+k,v+1]),ice[2]);
      p.polyline(points,ice[f<3 ? 5 : 3]);
      if(f>0&&f<4) p.polyline([[x,y-11],[x+6*k,y-7],[x+4*k,y-5],[x+9*k,y-2]],ice[3]);
    }
    flash(p,f,ice);
    scatter(p,f,ice);
  },
  sand(p,f){
    const n=[4,7,9,9,8,7,5,2][f];
    for (const k of [-1,1]){
      const y=k*n-3;
      p.line(-n*.68,y,n*.68,y,coin[3]);
      p.tri(-n*.63,y+k,n*.63,y+k,0,-3,coin[1]);
      p.polyline([[-n*.6,y],[0,-3],[n*.6,y]],coin[f<4?5:3]);
      p.line(k*n,-6,k*n,-2,amethyst[4]);
    }
    p.px(0,-3+f*.23,coin[5]);
    scatter(p,f,coin);
  },
  oath(p,f){
    for (const k of [-1,1]){
      const c=k<0?tide:coin;
      const y=5-f*2;
      const x=k*(7+f);
      if(f>=6){gem(p,x,y-6,1,3,c);gem(p,x-3*k,y,1,2,c);continue;}
      p.polyline([[0,y-3],[x,y-8],[x,y+3],[0,y-3]],c[f<4?4:3]);
      gem(p,x,y-8,2,3,c);
      if(f<6) gem(p,x,y+3,1,2,c);
    }
    if(f<4) sparkle(p,0,3-2*f,4-f*.5,coin[5],tide[3],0);
  },
  phoenix(p,f){
    const span=[13,17,20,21,21,20,17,14][f];
    const y=[2,2,1,-1,-3,-5,-9,-12][f];
    const rise=[7,12,17,20,17,15,12,8][f];
    // The wrist stays beside the chest as four long primary feathers fan
    // outwards. A gold spine over a wine-red rim survives the red hit flash.
    for(const k of [-1,1]){
      const wrist=[k*(4+f),y+1];
      if(f<6){
        p.poly([wrist,[k*span,-rise],[k*(span-4),y+6],[k*3,y+4]],red[1]);
      }
      for(let j=0;j<4;j++) {
        const a=(span-j*2)*k, b=-rise+j*(f===0?4:f===1?5:6);
        if(f>=6&&j>1)continue;
        const u=f>=6 ? a-4*k : wrist[0], v=f>=6 ? b+4 : wrist[1]+j;
        p.tri(a,b,u,v,a-2*k,b+7,red[2]);
        p.tri(a,b,u,v,a-4*k,b+2,fire[3]);
        p.line(a,b,u,v,fire[f>5?3:4]);
        if(f<6) p.line(a,b,a+(u-a)*.53,b+(v-b)*.53,fire[5]);
      }
      if(f>0 && f<6) p.polyline([[k*2,y+5],[k*9,y+2],[k*12,y-4]],coin[4]);
    }
    if(f<6){
      p.poly([[0,y+9],[-5,y],[-1,y-7],[6,y-5],[3,y-3]],fire[1]);
      p.poly([[0,y+8],[-4,y],[-1,y-6],[5,y-5],[2,y-3]],fire[3]);
      p.line(0,y+5,0,y-5,fire[5]);
      p.px(1,y-5,fire[1]);
      sparkle(p,0,y+2,6-f*.42,coin[5],fire[4],0);
    }
    scatter(p,f,coin);
  }
};

const { atlasWidth, atlasHeight, file } = loreClips[0];
const rgba = Buffer.alloc(atlasWidth*atlasHeight*4);
assert(rgba.length < 640 * 1024);
for (const { id, width, height, anchor, frames } of loreClips) {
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
