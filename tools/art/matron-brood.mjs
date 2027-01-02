// node tools/art/matron-brood.mjs [--check]
// Original hatchlings at the heroes' native two texels per world unit.
// Four idle, four attack, two recoil, four defeat, one matching hit silhouette.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createFrame, painterFor, ramp } from "../../.agents/skills/pixelfx/src/core/index.js";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";

const shell = ramp(["#171525","#30243e","#514257","#74576e","#a57994","#dbb1b8","#fff0d6"]);
const amber = ramp(["#8b3c43","#e8764e","#ffbd69","#ffefac"]);
const fen = ramp(["#191932","#393143","#605075","#88749a","#b2a1be","#53797a","#78a4a0","#a5ccbd","#d3e7d0","#fff9de"]);

function hatchling(p, f) {
  const [ink, dark, shade, mid, light, pearl, white] = shell;
  const x = [0,0,0,0,2,-3,-1,1,3,1,0,1,2,2][f];
  const y = [-17,-18,-19,-18,-14,-21,-19,-16,-18,-16,-18,-13,-10,-8][f];
  const fall = Math.max(0, f - 10);
  const spit = f === 5 || f === 6;
  // Eight legs. Back feet stay planted, the front hooks lift before the spray.
  function leg(side, knee, foot, high, near, raised = false) {
    const u = side * knee + x, v = y + high + fall;
    const a = raised ? x - 21 : side * foot, b = raised ? y - (f === 5 ? 7 : 2) : -1;
    const j = Math.round((u + a) / 2) + 2 * side;
    const k = Math.round((v + b) / 2) - 2;
    p.beam(x, y + 4, u, v, 5, ink);
    p.beam(x, y + 3, u, v, 3, near ? mid : shade);
    p.beam(u, v, j, k, 4, ink);
    p.line(u, v, j, k, near ? pearl : mid);
    p.poly([[j-2,k-1],[j+2,k-1],[a+1,b+1],[a-1,b+1]], ink);
    p.line(j, k, a, b, t => t > .72 ? ink : near ? light : mid);
    p.rect(u-1, v-1, 2, 2, near ? pearl : mid);
  }
  for (const dir of [-1, 1]) {
    leg(dir, 9, 6, 2, false);
    leg(dir, 14, 14, -2, false);
  }
  const hump = y - 4 + fall;
  p.ellipse(x+5,hump,11,10-fall,ink);
  p.ellipse(x+5,hump,10,9-fall,dark);
  p.ellipse(x+4,hump-2,9,7-fall,shade);
  p.ellipse(x+3,hump-3,7,5-fall,mid);
  for (let n = 0; n < 2; n++) {
    const v = hump-7+fall+n*4;
    p.polyline([[x-1,v+2],[x+4,v-1],[x+9,v],[x+12,v+3]], n ? light : pearl);
    p.line(x+3,v,x+6,v+1,n ? mid : white);
  }
  // Echo the mother's pale diamond and copper thread on the back.
  p.poly([[x+5,hump-6],[x+9,hump-2],[x+6,hump+2],[x+2,hump-2]],dark);
  p.rect(x+5,hump-4,2,4,amber[1]);
  p.rect(x+4,hump-3,4,1,amber[2]);
  for (const dir of [-1, 1]) {
    leg(dir, 15, 21, -4, true, spit && dir < 0);
    leg(dir, 10, 12, 0, true);
  }
  p.ellipse(x,y+3,9,6-fall,dark);
  p.line(x+3,y,x+8,y-4,light);
  p.line(x+3,y+1,x+6,y-2,mid);
  p.line(x+2,y+2,x+4,y+3,light);
  const h = x - 7, v = y + 2;
  p.ellipse(h,v,9,7-fall,ink);
  p.ellipse(h,v-1,8,5-fall,shade);
  p.ellipse(h-1,v-2,6,3,mid);
  p.line(h-6,v-3,h-2,v-5,pearl);
  p.rect(h-7,v-1,11,4,ink);
  if (!fall) {
    for (const u of [h-7,h-3,h+1]) {
      p.rect(u,v,3,2,amber[1]); p.rect(u,v,2,1,amber[3]);
    }
    for (const u of [h-6,h]) {
      p.tri(u-1,v+3,u+2,v+3,u-1,v+9,pearl);
      p.line(u,v+3,u-1,v+5,white);
    }
    if (spit) p.ellipse(h-9,v+2,3,2,fen[7]);
  }
}

function threadlight(p, f) {
  const x = [0,1,0,-1,3,-4,-2,1,3,1,0,1,1,0][f];
  const y = [-37,-39,-41,-39,-35,-36,-38,-37,-39,-35,-36,-26,-16,-9][f];
  const phase = [0,1,2,1,-1,4,3,0,-2,-1,0,1,3,5][f];
  const fall = Math.max(0, f - 10);
  const [ink,dark,shade,mid,pearl,shadow,teal,mint,frost,white] = fen;
  // The tail stays coiled around the same point of the path. Light runs up it.
  for (let j = 0; j < -y; j++) {
    const t = j / -y;
    const dx = Math.round(x*t + Math.sin(t*7 + phase*.35)*8*Math.sin(t*Math.PI));
    const w = Math.round(1 + 6*t);
    p.rect(dx-w-1,-1-j,2*w+2,1,ink);
    p.rect(dx-w,-1-j,2*w,1,shadow);
    p.rect(dx-w,-1-j,w+1,1,teal);
    p.rect(dx-w+1,-1-j,2,1,(j+phase*4)%19 < 7 ? frost : mint);
  }
  const tip = y - 21 + 4*fall;
  for (const dir of [-1,1]) {
    const u = x + dir*(16 - fall);
    const v = y - 6 - dir*phase;
    const crown = Math.min(-3,tip+3+dir*phase);
    p.poly([[x,y],[u,v-1],[u+dir*4,crown],[u-dir*3,crown+7],[x,y-8]],ink);
    p.poly([[x,y-3],[u-dir,v-2],[u+dir*3,crown+3],[u-dir*3,crown+9],[x,y-7]],teal);
    p.polyline([[x+dir*6,y-6],[u-dir*2,v-3],[u+dir,crown+6]],frost);
    if (!fall) {
      const hand = (f === 5 || f === 6) && dir < 0;
      const end = hand ? -23 : u, h = hand ? y - 2 : y + 9 + dir*phase;
      p.poly([[x,y-3],[u,v+8],[u-dir*5,h+2],[x+dir*5,y+10],[x,y+6]],shadow);
      p.polyline([[x+dir*5,y+1],[u-dir*3,v+8],[u-dir*4,h+1]],teal);
      p.poly([[x,y-4],[end,h-4],[end-dir*2,h+6],[end-dir*5,h-2],[x,y+3]],dark);
      p.polyline([[x,y-3],[end-dir*2,h-2],[end-dir,h+2]],mint);
      p.line(end-dir*2,h-3,end-dir*2,h,frost);
      p.line(end-dir*3,h,end-dir*4,h+4,teal);
    }
  }
  // Ivory horn mask over a dark, hollow face.
  p.ellipse(x,y-2,11,13-2*fall,ink);
  p.ellipse(x,y-3,10,11-2*fall,shade);
  p.ellipse(x-2,y-2,8,8-2*fall,dark);
  p.poly([[x-10,y-4],[x-8,tip],[x-3,y-10],[x+6,tip+2],[x+7,y-4],[x-3,y+4]],pearl);
  p.poly([[x-8,y-6],[x-7,tip+6],[x-3,y-8],[x+3,tip+6],[x+4,y-5],[x-3,y+2]],mid);
  p.poly([[x-8,y-5],[x-3,y-7],[x+3,y-4],[x-3,y+2]],ink);
  if (fall < 2) {
    p.line(x-7,y-4,x-5,y-3,mint); p.line(x-2,y-3,x+1,y-4,frost);
    p.rect(x-4,y-10,2,3,white);
    p.line(x-6,y+5,x-1,y+9,teal);
    p.line(x-1,y+9,x+5,y+4,frost);
    p.rect(x-2,y+9,3,3,mint);
    p.px(x-1,y+9,white);
  }
}

for (const [name, draw, anchorX, anchorY, hitY] of [
  ["spider", hatchling, 56, 88, -16], ["wisp", threadlight, 64, 120, -38],
]) {
  const atlas = createFrame(576, 512);
  for (let i=0; i<15; i++) {
    const frame = createFrame(144,128);
    draw(painterFor(frame).place(anchorX,anchorY), i === 14 ? 0 : i);
    let foot = 0;
    for (let k=0; k<frame.color.length; k++) {
      const x = k % 144, y = Math.floor(k / 144);
      if ((i <= 10 || i === 14) && Math.abs(x-anchorX)<=2 && Math.abs(y-anchorY-hitY)<=2)
        assert(frame.color[k], name + " missing chest at " + i);
      if (!frame.color[k]) continue;
      assert(Math.abs(x-anchorX)<=26, name + " exceeds lane at " + i);
      foot = Math.max(foot,y);
      const dest = (Math.floor(i/4)*128+y)*atlas.w + (i%4)*144+x;
      atlas.color[dest] = i === 14 ? 0xffffffff : frame.color[k];
    }
    assert.equal(foot,anchorY-1,name + " foot at " + i);
  }
  const png = encodePNG(atlas.w,atlas.h,new Uint8Array(atlas.color.buffer));
  const path = "apps/mobile/public/art/refined-pixel/enemies/brood-" + name + ".png";
  if (process.argv.includes("--check")) assert.deepEqual(readFileSync(path),png);
  else writeFileSync(path,png);
}
