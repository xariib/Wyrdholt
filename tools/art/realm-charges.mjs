// node --import tsx tools/art/realm-charges.mjs [--check]
// Original PixelFX accents. Claw-swipe and spell-charge timing studies.
// Drawn on the 1x logical grid. No particle system or clock runs in combat.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ramp, sparkle } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { realmCharges } from "../../apps/mobile/src/art/realmGestures.ts";

const inks = {
  greenfields: ["#352335","#7a4432","#cc8434","#fbc55a","#fff8b6"],
  darkwood: ["#29233f","#743c82","#bf5db5","#ffadbc","#fff3d4"],
  ashen: ["#37152a","#af252c","#ff6f1c","#ffc135","#fff1a1"],
  wisp_fen: ["#1a2830","#17655a","#579c61","#c0ed82","#faffca"],
  cinder_spire: ["#311532","#891641","#dd4546","#ff9748","#ffed9d"],
  frostveil_peaks: ["#101833","#254b93","#398dcc","#8ce8ff","#e1fffc"],
  sunken_kingdom: ["#1e2544","#1f6276","#189b9c","#78e9c2","#e9ffc7"],
  hollow_realm: ["#212141","#5b3288","#9f5fc2","#ed9dff","#fcecff"],
  worldtree: ["#251528","#762536","#c45231","#ffae31","#ffed90"],
};
function gesture(p, f, realm) {
  const c = ramp(inks[realm]);
  // Five keys collect inward. At release, slice forward and shed the charge.
  const gathering = f < 5;
  const r = [11,9,7,5,4,3,6,9,11,12][f];
  const pulse = [1,1,2,2,3,4,3,2,1,1][f];
  if (f < 8) {
    p.ellipse(0,0,pulse+1,pulse,c[1]);
    p.ellipse(-1,0,pulse,pulse-1,c[3]);
    sparkle(p,0,0,pulse+1,c[4],c[2],0);
  }
  for (const sign of [-1,1]) {
    const x = sign*r, y = sign*Math.round(r*.55);
    switch (realm) {
      case "greenfields": { // Arched thorns closing on an amber bud.
        p.polyline([[x,-sign],[x-sign*2,y],[sign,y+sign*2]],c[2]);
        p.tri(x,y,x-sign*3,y-sign,x,y-sign*3,c[3]);
        p.px(x-sign,y,c[4]);
        break;
      }
      case "darkwood": { // A pair of silk strands snap in a scissor motion.
        p.polyline([[x+sign,y],[x,y-sign*2],[y,-y],[-sign,-x]],c[2]);
        p.line(x,y-sign*2,y,-y,c[3]);
        p.px(y,-y,c[4]);
        break;
      }
      case "ashen": { // Embers skim the inside of a ragged flame.
        p.tri(x,y,x-sign*4,y-sign*2,x-sign,y-4,c[1]);
        p.tri(x,y,x-sign*2,y,x-sign,y-3,c[3]);
        p.px(x-sign*2,y-5,c[2]);
        break;
      }
      case "wisp_fen": { // Swamp lights bob on the rising edge.
        p.ellipse(x,-y,pulse,pulse+1,c[1]);
        p.px(x,-y-1,c[4]);
        p.line(x-sign,-y,x,-y+2,c[3]);
        p.px(x-sign*2,-y-4,c[2]);
        break;
      }
      case "cinder_spire": { // The forge vents in three stepped flues.
        p.polyline([[x,y],[x-sign*3,y-3],[x-sign,y-5]],c[2]);
        p.line(x,y-sign,x-sign*2,y-sign-2,c[3]);
        p.line(x-sign*4,y-3,x-sign*4,y-5,c[1]);
        p.px(x,y,c[4]);
        break;
      }
      case "frostveil_peaks": {
        p.tri(x,-y,x-sign*5,sign-y,x-sign*2,sign*4-y,c[2]);
        p.line(x,-y,x-sign*4,-y+sign,c[4]);
        p.line(y,x,y-sign,x-sign*3,c[3]);
        break;
      }
      case "sunken_kingdom": { // Foam trails the curl of twin breaking waves.
        p.polyline([[x,-sign*3],[x-sign*3,-y],[sign*2,-r*sign],[0,-x+sign]],c[2]);
        p.polyline([[x-sign,-sign*3],[x-sign*3,-y],[sign*2,-x]],c[3]);
        p.px(x-sign,-y-2*sign,c[4]);
        break;
      }
      case "hollow_realm": {
        p.poly([[x,y+3],[x-2,y],[x,y-4],[x+2,y]],c[2]);
        p.line(x-1,y,x,y-2,c[4]);
        p.px(x,y+1,c[3]);
        break;
      }
      case "worldtree": {
        p.polyline([[x,-sign],[x-sign*3,y],[x-sign*4,y+3*sign]],c[2]);
        p.line(x-sign*3,y,x-sign*6,y+sign,c[3]);
        p.px(x-sign*6,y+sign,c[4]);
        p.line(y,-x,y-sign*2,-x+sign*2,c[2]);
      }
    }
  }
  if (!gathering && f < 8) {
    const dx = (f-5)*3;
    p.poly([[-13+dx,0],[0,-2],[7+dx,-1],[0,2]],c[2]);
    p.line(-11+dx,0,4+dx,0,c[4]);
    p.line(-4+dx,-3,3+dx,-4,c[3]);
    p.px(-6+dx,4,c[3]);
  }
}
const { atlasWidth, atlasHeight, file } = realmCharges[0];
const rgba = Buffer.alloc(atlasWidth*atlasHeight*4);
for (const { id, width, height, anchor, frames } of realmCharges) {
  const realm = id.split("/")[2];
  const meta = { size:[width,height], origin:[anchor.x,anchor.y], duration:frames.length/20, fps:20 };
  const mod = { meta, draw(p,t) {
    const f = Math.round(t*meta.fps);
    if (f < frames.length) gesture(p,f,realm);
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
const path = "apps/mobile/public/" + file;
const png = encodePNG(atlasWidth,atlasHeight,rgba);
if (process.argv.includes("--check")) assert.deepEqual(readFileSync(path),png);
else writeFileSync(path,png);
