// node --import tsx tools/art/elder-arms.mjs [--check]
// Original, fixed-size combat cels. PixelFX studies: stepped lightning leaders,
// frost-nova shards, shield-block facets, healing-bloom, root-snare and flame-pillar.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ease, flare, ramp, sparkle, star } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { ascendedClips, elderClips } from "../../apps/mobile/src/art/elderFx.ts";

const amber = ramp(["#342039","#7c4031","#ca7034","#ffb33f","#ffdf7b","#fffbd6"]);
const oak = ramp(["#162934","#236047","#41984e","#89d456","#d2f887","#ffffdf"]);
const sea = ramp(["#14203a","#214463","#268482","#45ccc4","#8ef3e8","#effff0"]);
const sky = ramp(["#281a44","#404280","#437cbd","#66c5ff","#a3faff","#f4ffff"]);
const dusk = ramp(["#1b152c","#3e275d","#7155ae","#b489ed","#efbeff","#fff2fd"]);
const fire = ramp(["#411e37","#962c29","#ea4632","#ff952c","#ffdb5b","#ffffce"]);
const red = ramp(["#2d1730","#6f203d","#c42a41","#fa5251","#ffae85","#ffe9d4"]);
const ice = ramp(["#152942","#264976","#3687bd","#4dbce3","#85edfc","#eeffff"]);

// Two-tone leaf, crystal or coin. Core and rims stay opaque on every background.
function gem(p,x,y,w,h,c) {
  p.poly([[x,y-h],[x+w,y],[x,y+h],[x-w,y]],c[1]);
  p.tri(x,y-h+1,x+w-1,y,x,y+h-1,c[3]);
  p.tri(x,y-h+1,x-w+1,y,x,y+h-1,c[4]);
  p.line(x,y-h+1,x,y,c[5]);
}

function boughs(p,f) {
  for (const sign of [-1,1]) {
    const k = Math.min(1,(f+1)/4);
    const branch = [[0,-3],[9,0],[17,-3],[21,-8],[20,-14],[24,-22],[23,-31],[17,-38],[16,-43],[8,-46]];
    for (let i=Math.max(1,2*(f-5));i<branch.length*k;i++) {
      const [x,y]=branch[i-1], [u,v]=branch[i];
      for(const d of [1,-1,0]) p.line(sign*(x+d),y,sign*(u+d),v,d ? oak[1] : amber[f<5 ? 4 : 3]);
      if(i===5||i===7) p.polyline([[u*sign,v],[(u+3)*sign,v-3],[(u+5)*sign,v-8]],oak[4]);
    }
    for(const [x,y,delay] of [[17,-12,1],[27,-24,2],[19,-27,2],[24,-39,3],[12,-42,3],[6,-49,4]]) {
      const age = f-delay;
      if(age<0||age>7) continue;
      const a = x*sign+Math.sin(age*1.1)*1.5;
      const b = y+Math.max(0,age-3)*2;
      if(age>5) { sparkle(p,a,b,age===6 ? 2 : 1,oak[4],oak[2],0); continue; }
      p.poly([[a-sign,b],[a-sign,b-4],[a+sign*3,b-6],[a+sign*3,b-2]],oak[2]);
      p.line(a-sign,b-1,a,b-3,oak[3]);
      p.line(a,b,a+sign*2,b-3,oak[age<4 ? 4 : 3]);
    }
  }
  if(f>2&&f<8) sparkle(p,0,-49,f<6 ? 4 : 2,amber[5],amber[3],0);
}

function portal(p,f) {
  if(f<9) {
    const r=[6,13,20,25,26,27,26,23,19][f];
    for(let i=0;i<2;i++) {
      const points = [];
      for(let j=0;j<=28;j++) {
        const a=i*Math.PI+f*.42+j*(.106-.008*f);
        points.push([Math.cos(a)*r,-17+Math.sin(a)*r*.35-Math.cos(a)*r*.39]);
      }
      for(const d of [2,-1,1,0]) p.polyline(points.map(([x,y])=>[x,y+d]),sea[d===0?5:d===1?3:1]);
      sparkle(p,...points[28],2,amber[5],amber[3],0);
    }
  }
  if(f>=2) for(const [u,delay,height] of [[-18,1,27],[21,0,24],[6,2,33],[-6,0,31],[17,3,18],[-22,3,20]]) {
    const age=(f-delay-2)/8;
    if(age<0||age>=1) continue;
    const x=Math.round(u*(.54+age*.65)), y=-14-height*Math.sin(age*2.7);
    const w=1+Math.abs(Math.floor(2*Math.cos(age*7+u)));
    if(age>.73) p.line(x,y,x,y+1,amber[4]);
    else {
      p.ellipse(x,y,w,3,amber[1]);
      p.ellipse(x,y-1,w-.5,2,amber[3]);
      p.line(x,y-2,x,y,amber[5]);
    }
  }
}

function starfall(p,f) {
  if(f<4) {
    const x=[-13,-6,0,2][f], y=[-26,-12,0,2][f];
    for(const [dx,dy] of [[-22,-46],[-11,-36],[-23,-33]]) {
      p.tri(dx,dy,x-5,y+2,x+6,y-2,sky[2]);
      p.line(dx+1,dy+2,x,y,sky[4]);
    }
    p.ellipse(x,y,6,6,sky[3]);
    gem(p,x,y,5,6,amber);
  }
  if(f>=2&&f<8) {
    const r=[13,19,21,17,11,7][f-2];
    for(const [k,c] of [[1,sky[1]],[.92,amber[3]],[.77,amber[5]]]) {
      p.poly(star(0,-2,r*.33*k,r*k,8,.27).map(([x,y])=>[x,y>0 ? y*.37 : y]),c);
    }
    flare(p,0,0,r*.5,1,amber);
  }
  for(const [x,y] of [[-21,-16],[18,-29],[25,-11],[-8,-31],[-24,0]]) {
    if(f<3) continue;
    const t=(f-2)/10, k=ease.outCubic(t);
    const u=x*k, v=y*k+8*t*t;
    if(t<.68) gem(p,u,v,3,5,sky);
    else sparkle(p,u,v,t<.85?2:1,amber[5],sky[3],0);
  }
}

function bolt(p,f) {
  const main=[[7,-46],[-6,-31],[2,-31],[-9,-16],[-1,-18],[-4,-11],[3,-12],[0,0]];
  if(f<7) {
    const n=[2,5,8,8,8,7,5][f];
    const start=Math.max(0,f-3);
    const paths=[main.slice(start,n)];
    if(f>=1&&f<=4) paths.push([[-6,-31],[-16,-26],[-15,-22],[-25,-15]],[[-1,-18],[11,-24],[13,-20],[23,-25]]);
    for (const [i,path] of paths.entries()) {
      for(const d of [-2,2,-1,1,0]) {
        if(Math.abs(d)===2&&(i>0||f>4)) continue;
        p.polyline(path.map(([x,y],j)=>[x+d+(f%2&&j%2?2:0),y]),sky[d===0?5:Math.abs(d)===1?3:1]);
      }
    }
  }
  if(f>=2&&f<6) flare(p,0,0,11-f,1,amber);
  if(f>=2) for(const s of [-1,1]) {
    const x=s*(4+ease.outQuad((f-2)/10)*23), y=1-f+2*s;
    if(f<10) p.polyline([[x*.45,y+6],[x*.75,y],[x*.69,y+3],[x,y-2],[x-s,y-6]],sky[f<6?4:3]);
    sparkle(p,x,y-6,Math.max(1,4-f*.22),sky[5],amber[3],0);
    if(f>4&&f<10) p.polyline([[x*.66,y],[x*.48,y-9],[x*.52,y-8],[x*.27,y-14]],sky[f<8?4:2]);
  }
}

function eclipse(p,f) {
  const r=[4,8,11,13,13,13,12,10,8,7,5,3][f];
  const x=14, y=-31-Math.min(f,7);
  for(const [d,c] of [[1,dusk[1]],[0,dusk[4]],[-2,dusk[2]],[-3,dusk[0]]]) if(r+d>0) p.ellipse(x,y,r+d,r+d,c);
  p.arc(x,y,r+.5,u=>1+3*Math.sin(u*Math.PI),-.6,2.4,amber[f<7?4:3]);
  if(f>=2&&f<10) {
    const width=Math.min(5,10-f);
    const u=22-Math.max(0,f-5)*4, v=-50+Math.max(0,f-5)*5;
    const a=20-Math.min(f,5)*4, b=-47+Math.min(f,5)*6;
    p.poly([[u,v],[a+width,b],[a,b+3],[a-width,b-3]],dusk[3]);
    p.line(u,v,a-width,b-3,sky[5]);
    p.line(a-6,b-4,a+6,b+4,amber[4]);
    p.line(a,b,a-4,b+5,dusk[4]);
    sparkle(p,u,v,3,sky[5],dusk[3],0);
  }
}

function inferno(p,f) {
  if(f>0&&f<7) {
    const r=[0,5,11,17,20,22,22][f];
    p.poly([[-r,0],[-r-3,-8],[0,-1],[r+4,-11],[r,0],[0,3]],fire[1]);
    p.poly([[-r,-4],[-8,-2],[0,-6],[8,-2],[r,-4],[0,2]],fire[3]);
  }
  for (const [side,lag] of [[1,1],[-1,0],[0,2]]) {
    const t=f-lag;
    if(t<0||t>9) continue;
    const x=side*12,y=3-Math.max(0,t-4)*6;
    const h=(side===0?1:.8)*[4,12,23,34,32,27,19,14,9,6][t];
    const w=[3,6,8,9,9,8,6,5,4,2][t];
    for(const [k,c] of [[1,1],[.89,2],[.71,3],[.47,4],[.26,5]]) {
      const u=w*k, v=h*k, bend=Math.sin(t+lag*3)*u;
      p.poly([[x,y],[x-u,y-v*.25],[x-u*.45,y-v*.75],[x,y-v*.52],[x+bend,y-v],[x+u,y-v*.42],[x+u*.88,y-v*.12]],fire[c]);
    }
  }
  if(f>=2&&f<6) flare(p,0,-3,9-f,1,fire);
  if(f>2) for(const [x,y] of [[18,-8],[-15,-7],[-23,0],[5,-10],[21,2]]) {
    const u=x+Math.sin(f+x)*3, v=y-4*(f-2);
    p.line(u,v,u,v+2,fire[3]); p.px(u,v,fire[5]);
  }
}

function aegis(p,f) {
  const x=12,y=-21, k=[.14,.55,.9,1,1,1,1,.95,.8,.42,.3,.2][f];
  if(f<10) {
    const rim=[[0,-16],[7,-12],[12,-12],[11,1],[9,6],[0,15],[-9,6],[-11,1],[-12,-12],[-7,-12]];
    for(const [s,c] of [[1,oak[0]],[.93,amber[4]],[.83,oak[2]],[.7,oak[1]]]) p.poly(rim.map(([u,v])=>[x+u*k*s,y+v*s]),c);
    p.line(x,y-10,x,y+9,oak[3]);
    for(const sign of [-1,1]) {
      p.polyline([[x,y-2],[x+sign*5*k,y-5],[x+sign*5*k,y-8]],oak[4]);
      p.line(x,y+3,x+sign*4*k,y+6,oak[3]);
    }
    gem(p,x,y,4*k,5,amber);
  }
  if(f>=2) for(const side of [-1,1]) {
    const u=x+side*(11+Math.min(f,4)),v=-29-f*1.6;
    if(f<8) p.polyline([[x+side*9,-28],[u,v+8],[u,v],[u-side*2,v-3]],amber[4]);
    if(f<7) p.line(u,v+5,u-side*4,v,amber[3]);
    sparkle(p,u,v-3,f<6 ? 3 : 1,oak[5],oak[3],0);
  }
}

function frost(p,f) {
  const y=-13, r=[3,8,14,18,21,23,24,24,24,24,24,24][f];
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, u=Math.cos(a), v=Math.sin(a);
    const x=r*u, z=y+r*v;
    const d=Math.min(1,Math.max(0,(f-4)/4));
    if(f<8) {
      p.line(x*d,y+r*v*d,x,z,ice[1]);
      p.line(x*d,y+r*v*d+1,x,z+1,ice[4]);
      for(const sign of [-1,1]) p.line(.48*x,y+.48*r*v,.75*x-sign*v*4,y+.75*r*v+sign*u*4,ice[3]);
    }
    if(f<9) {
      const t=1-d*.65;
      p.poly([[x+u*3*t,z+v*3*t],[x+v*3*t,z-u*3*t],[x-u*6*t,z-v*6*t],[x-v*3*t,z+u*3*t]],ice[3]);
      p.line(x+u*3*t,z+v*3*t,x-u*5*t,z-v*5*t,ice[5]);
    } else sparkle(p,x,z+f-9,f===9?2:1,ice[5],ice[3],0);
  }
  if(f<7) {
    gem(p,0,y,5,8,ice);
    if(f>1) flare(p,0,y,9-f,1,ice);
  }
}

function siphon(p,f) {
  const x=14,y=-17-f;
  for(const s of [-1,1]) {
    const a=[7,10,13,14,14,14,13,12,10,8,6,3][f];
    if(f>0&&f<9) {
      p.poly([[x+s*a,y-12],[x+s*(a-2),y-13],[x+s*(a-8),y-9],[x+s*(a-2),y+4],[x+s*(a-3),y-6]],red[2]);
      p.line(x+s*(a-7),y-9,x+s*(a-2),y+4,red[5]);
      p.arc(x,y+1,a,u=>4*Math.sin(u*Math.PI)**.45,s>0?.11:1.75,s>0?1.38:3.03,(u,v)=>red[v<.5?2:4]);
    }
    for(const [off,k] of [[0,0],[6,1],[12,3]]) {
      const z=x+s*(a-1)+Math.sin(f+k)*1.5;
      if(f>1) p.line(z,y-off-f,z,y-off-f+1,red[k===0?5:3]);
    }
  }
  const r=[3,3,4,5,6,6,5,5,4,3,2,1][f];
  p.tri(x-r,y-1,x+r,y-1,x,y-r*2.15,red[3]);
  p.ellipse(x,y,r,r,red[2]);
  p.ellipse(x,y-1,r*.7,r*.65,red[3]);
  if(f<9) p.line(x-2,y-2,x-2,y,red[5]);
}

function pack(p,f) {
  if(f>1) for(const i of [-1,0,1]) {
    const u=f+10+i*6, v=Math.min(9,-8+f*3)-Math.abs(i)*2;
    const length=[0,0,12,23,27,29,25,22,17,11,7,3][f];
    const x=u-Math.min(13,length*.58);
    p.tri(u-3,v-length,u+2,v-length,x,v,sea[2]);
    p.line(u,v-length,x,v,sea[f<7?5:3]);
  }
  if(f<9) {
    // Muzzle leads the cheek tufts. The crest and forepaw trail behind the lunge.
    const x=[-11,-6,0,3,5,6,7,8,10][f], y=-4-Math.abs(3-f);
    const c=f<6?sea:sky;
    const wolf=[[-18,-20],[-7,-14],[0,-24],[1,-13],[6,-8],[6,-5],[15,-4],[14,0],[6,3],[2,2],[6,6],[-4,3],[-13,8],[-11,3],[-18,4],[-14,-3],[-19,-1],[-14,-10]];
    const paint=(pts,tone)=>p.poly(pts.map(([u,v])=>[x+u,y+v]),tone);
    paint(wolf,c[0]);
    paint([[-16,-17],[-7,-11],[-1,-20],[0,-13],[5,-7],[4,-4],[11,-4],[11,-1],[6,1],[-1,0],[2,3],[-6,1],[-11,5],[-8,-2],[-15,2],[-11,-5],[-15,-4],[-10,-10]],c[2]);
    paint([[-15,-15],[-6,-10],[-2,-16],[-1,-10],[3,-7],[-5,-8],[-13,-3],[-9,-9]],c[3]);
    paint([[-6,0],[-1,-5],[3,-3],[11,-4],[11,-2],[6,0],[0,-2]],c[4]);
    paint([[-6,-8],[3,-7],[2,-4],[-1,-4]],c[0]);
    p.line(x-2,y-7,x+1,y-6,amber[4]);
    p.px(x+1,y-6,amber[5]);
    p.px(x+13,y-3,c[4]);
  }
}

const paint = {worldtree:boughs,treasure:portal,starfall,storm:bolt,eclipse,inferno,guardian:aegis,winter:frost,blood:siphon,pack};

// Ascended arms inherit the original contact and anchor. The extra drawing
// is baked into the plate so the live scene still spends one sprite per lane.
function ascension(p,f,name) {
  const size = [1,2,4,6,6,6,5,4,4,3,2,1][f];
  for (const sign of [-1,1]) {
    const x = sign*(14+Math.min(11,f*2)), y = -24+Math.round(4*Math.sin(f*.55));
    switch(name) {
      case "worldtree": {
        // Golden Bough. Gilded leaves open in pairs toward the clasp.
        for(let i=0;i<5;i++) {
          const u=sign*(6+i*5), v=-51+i*i;
          if(f<=i||f>=9+i) continue;
          p.line(u-sign*4,v-1,u,v,amber[2]);
          p.poly([[u-sign*3,v+1],[u,v-4],[u+sign*3,v-4],[u+sign*2,v]],amber[3]);
          p.line(u-sign*2,v+1,u+sign*2,v-3,amber[5]);
        }
        if(sign===1) gem(p,0,-49,size,Math.min(7,size+1),amber);
        break;
      }
      case "treasure": {
        // Star Gate. Two keyed arcs rise out of the horizontal rift.
        if(f>=1&&f<=9) {
          const k=Math.min(1,f/3,(10-f)/2), u=Math.round(k*21);
          for(const d of [1,-1,0]) p.polyline([[0,-47+d],[u*sign,-32+d],[u*sign,-18+d],[0,-6+d]],d?amber[1]:amber[4]);
          gem(p,sign*u,-25,3,5,sea);
        }
        if(sign===1) p.poly(star(0,-46,size*.58,size*1.6,4,0),amber[5]);
        break;
      }
      case "starfall": {
        // Skybreaker. The satellite strikes fan out on either side of the main impact.
        const g=f-(sign>0 ? 1:0);
        if(g>=0&&g<=5) {
          const u=sign*(27-2*g), v=-37+g*7;
          p.line(sign*29,Math.max(-47,v-15),u,v,amber[3]);
          gem(p,u,v,3,5,sky);
        }
        if(g>=5&&g<10) {
          const r=10-g;
          p.poly(star(sign*17,0,r*.62,r*1.65,5,0),amber[4]);
          sparkle(p,sign*17,0,Math.max(1,r-1),amber[5],sky[3],0);
        }
        break;
      }
      case "storm": {
        // Thunderclap. Jagged electric wake splits around the target.
        const u=(f<2?7+f*3:15+Math.min(9,2*(f-2)))*sign, v=-17+Math.min(16,f*2);
        const points=[[u-sign*6,v-13],[u,v-5],[u-sign*3,v-5],[u+sign*3,v+2],[u,v+2],[u-sign*5,v+9]];
        if(f<10) {
          p.polyline(points.map(([a,b])=>[a,b+1]),sky[1]);
          p.polyline(points.map(([a,b])=>[a-sign,b]),amber[3]);
          p.polyline(points,sky[5]);
        }
        sparkle(p,u,v,Math.min(3,size),amber[5],amber[3],0);
        break;
      }
      case "eclipse": {
        // Umbra Mantle. Split feathered wings close around the blade.
        const k=Math.min(1,(f+1)/4,(12-f)/4);
        for(let i=0;i<5;i++) {
          const a=6+sign*(4+4*i), u=a+sign*(7-i*1.25)*k;
          const b=-44+2*i, v=b+k*(18-i*5);
          p.poly([[a-sign*5,b-3],[u,v],[a+sign*2,b-2],[a,b-5]],dusk[1]);
          p.line(a-sign*4,b-3,u,v,dusk[i===4 ? 5 : 3]);
          p.line(a-sign*3,b-4,u,v-2,dusk[2]);
          p.px(u,v,dusk[5]);
        }
        gem(p,6+sign*7,-45,size*.6,size,amber);
        break;
      }
      case "inferno": {
        // Funeral Pyre. A pair of forked gold flames jump above the main fire.
        const u=x-sign*5, v=-6-Math.min(25,4*f), h=size*2+2;
        p.poly([[u-4,v],[u-sign,v-h],[u+sign*2,v-h+6],[u+sign*6,v-h-2],[u+3,v]],fire[2]);
        p.tri(u-2,v,u+sign*2,v-h+3,u+2,v,amber[4]);
        p.line(u,v,u,v-size,fire[5]);
        break;
      }
      case "guardian": {
        // Thornwall. The outer briar coils upward, thorn by thorn.
        for(let i=0;i<6;i++) {
          if(f<i||f>i+7) continue;
          const u=11 + sign*(10+[0,3,4,4,2,0][i]), v=-3-i*8;
          p.line(u,v,u-sign*2,v-7,oak[2]);
          p.tri(u-sign*3,v-5,u+sign*5,v-11,u,v-1,oak[3]);
          p.line(u,v-5,u+sign*4,v-10,amber[5]);
        }
        break;
      }
      case "winter": {
        // Diamond Dust. Mirrored ice stars break into snow.
        const u=x-sign*2, v=y+f;
        for(let i=0;i<3;i++) {
          const a=i*Math.PI/3+f*.08, dx=Math.cos(a)*size, dy=Math.sin(a)*size;
          p.line(u-dx,v-dy,u+dx,v+dy,ice[i===0 ? 5 : 4]);
        }
        gem(p,u,v,Math.max(1,size/2),Math.max(1,size*.7),amber);
        sparkle(p,u-sign*7,v-8,2,ice[5],ice[2],0);
        break;
      }
      case "blood": {
        // Red Tithe. Twin droplets rise to the crest on a binding thread.
        const u=4+sign*(6+Math.round(14*Math.sin(f*.29))), v=-10-f*4;
        if(f>0) p.line(u,v,u+sign*(f>6?4:-4),v+6,red[2]);
        if(f<11) {
          p.tri(u-3,v,u,v-size-2,u+3,v,red[3]);
          p.ellipse(u,v,3,3,red[3]);
          p.line(u-1,v-2,u-1,v,red[5]);
          p.px(u,v+2,amber[4]);
        }
        break;
      }
      case "pack": {
        // Pack Leader. Two wolf heads answer the lead wolf's pounce.
        const u=sign*(f<4?10+2*f:16+Math.min(4,f-4)), v=-21-(f<5?2*f:10-Math.round((f-5)*.8))-sign*3;
        if(f>0&&f<10) {
          const paint=(path,c)=>p.poly(path.map(([a,b])=>[u+sign*a,v+b]),c);
          paint([[-7,-6],[-2,-3],[3,-7],[4,-1],[9,4],[1,6],[-6,3]],sky[1]);
          paint([[-6,-4],[-1,-1],[2,-5],[4,1],[7,4],[0,4],[-4,2]],sea[3]);
          p.line(u-sign,v,u+sign*2,v+1,amber[5]);
          p.line(u-sign*3,v+4,u-sign*8,v+9,sea[2]);
          p.line(u-sign*4,v+3,u-sign*7,v+6,sea[4]);
          p.px(u+sign*8,v+4,sea[5]);
        }
        sparkle(p,u-sign*7,v+1,size>3?2:1,sea[5],sea[3],0);
        break;
      }
    }
  }
}

for (const clips of [elderClips,ascendedClips]) {
  const { atlasWidth, atlasHeight, file } = clips[0];
  const rgba = Buffer.alloc(atlasWidth*atlasHeight*4);
  assert(rgba.length < 2 * 1024 * 1024);
  for (const { id, width, height, anchor, frames } of clips) {
    const name = id.split("/").at(-1);
    const draw = paint[name];
    const ms = frames[0].durationMs;
    const meta = { size:[width,height], origin:[anchor.x,anchor.y], duration:frames.length*ms/1000, fps:1000/ms };
    const mod = { meta, draw(p,t) {
      const f = Math.round(t*meta.fps);
      if (f < frames.length) {
        if (clips === ascendedClips) ascension(p,f,name);
        draw(p,f);
      }
    }};
    const margin = 12;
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
}
