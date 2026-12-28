// Original actors drawn on the combat grid. Frame 5 is the contact pose.
// Run from the repository root with Node 24.
import { raster } from "./pixel-raster.mjs";
import { mkdirSync } from "node:fs";
const root="apps/mobile/public/art/", evidence="artifacts/sunken/";
mkdirSync(evidence,{recursive:true});
const ink=0x0d1126,deep=0x1c2446,shadow=0x33244b,steel=0x34537a,blue=0x286882,
  sea=0x19979a,mint=0x69e4cd,white=0xf2fff1,bronze=0x854044,gold=0xe79650,sun=0xffdf83,
  plum=0x672c54,red=0xc03c50,coral=0xff7255,rose=0xffb697,violet=0x8054ba,lilac=0xd098e9;

function pose(name,k) {
  const img=raster(64,64);
  // Lay out the small creatures with a shorter reach. Rasterize outlines at full
  // pixel thickness so a three-member school fits the 160px combat lane.
  const scale=({reef_crab:.59,shoal_ray:.61,tide_lancer:.65,reef_warden:.72})[name]??1;
  const X=u=>Math.round(32+(u-32)*scale);
  const Y=v=>name==="shoal_ray"?v-9:v;
  const wide=n=>Math.max(1,Math.round(n*scale));
  const o=(x,y,a,b,c)=>img.oval(X(x),Y(y),wide(a),b,c);
  const l=(x,y,u,v,c,n=1)=>img.line(X(x),Y(y),X(u),Y(v),c,wide(n));
  const p=(c,...points)=>img.poly(c,...points.map((z,i)=>i%2?Y(z):X(z)));
  const px=(x,y,c)=>img.pixel(X(x),Y(y),c);
  const r=(x,y,w,h,c)=>img.rect(X(x),Y(y),wide(w),h,c);
  const bob=[0,-1,-2,-1,-3,2,1,0,-1,1,0,2,3,4,0][k];
  const lean=[0,0,1,1,4,-5,-3,-1,4,2,1,2,1,0,0][k];
  const down=k>=10&&k<14?k-9:0;
  const hit=k===5, wind=k===4, x=32+lean;
  function bead(a,b,size,c=mint){
    o(a,b,size,size,ink);o(a,b,size-1,size-1,c);px(a-1,b-1,white);
  }
  function arm(a,b,u,v,t,c,h){
    l(a-t,b-t,u-t,v-t,ink,t*2+1);
    l(a-t+1,b-t+1,u-t+1,v-t+1,c,t*2-1);
    l(a-t+1,b-t+1,u-t+1,v-t+1,h);
  }
  function curl(a,b,u,v,c,h) {
    const m=Math.round((a+u)/2);
    arm(a,b,m,v,2,c,h);arm(m,v,u,v-2,1,c,h);l(u,v-2,u-1,v-4,h);
  }
  if(name==="reef_crab") {
    const y=43+(down?Math.round(down*1.5):bob);
    for(const dir of [-1,1]) for(let i=0;i<3;i++){
      const a=32+dir*(19-i*5),b=49+down+i*2;
      arm(x+dir*6,y+3,a,b,2,plum,red);
      arm(a,b,a+dir*3,59-i%2,1,red,gold);
    }
    o(x,y,15,10,ink);o(x,y,14,9,plum);o(x,y-2,13,6,red);
    for(let i=-1;i<=1;i++) {
      const a=x+i*7;
      p(ink,a-6,y-5,a-2,y-14,a+5,y-5);p(coral,a-5,y-5,a-2,y-12,a+3,y-5);
      l(a-3,y-10,a-5,y-6,sun);l(a-5,y-4,a,y-2,rose);
    }
    o(x-2,y+2,11,5,ink);for(const d of [-1,1])bead(x-2+d*5,y+1,3,down?plum:sun);
    for(const d of [1,-1]){
      const a=x+d*(hit?16:17), b=y-(down?2:hit?1:wind?16:9)+d*(k===3?3:1);
      arm(x+d*10,y+5,a,b,3,red,coral);
      o(a,b,7,7,ink);o(a,b,6,6,red);o(a-1,b-2,5,4,coral);
      const n=hit?2:5;
      for(const f of [-1,1]){
        p(ink,a,b,a-9,b+f*n,a-7,b+f*(n+4),a+2,b+f*6);
        p(coral,a+1,b+f,a-8,b+f*n,a-6,b+f*(n+3),a+2,b+f*5);
      }
      l(a-5,b-5,a,b-5,sun);l(a+3,b-4,a+4,b-2,rose);
    }
  } else if(name==="shoal_ray"){
    const y=43+(down?down*2:bob), fin=down?4:hit?25:17-bob*2;
    let a=x+6,b=y;
    for(let j=1;j<=18;j++){
      const u=x+6+j, v=y-Math.round(Math.sin(j/5)*3+(down?0:j*.6));
      arm(a,b,u,v,1,sea,mint);a=u;b=v;
    }
    for(const d of [-1,1]){
      const u=x+(d<0?-5:7),v=d<0?y-fin:59;
      p(ink,x-16,y,u-6,v,u+13,y+d*6,x+15,y);
      p(blue,x-14,y,u-5,v-d*2,u+12,y+d*6,x+13,y);
      p(violet,x-12,y,u-4,v-d*4,x+2,y+d*6);
      l(u-4,v-d*3,x-11,y+d*2,lilac);
    }
    o(x-3,y,15,7,ink);o(x-4,y,14,6,steel);o(x-6,y-1,12,4,sea);
    for(let i=0;i<5;i++)l(x-7+i*4,y-4,x-5+i*4,y-2,i%2?mint:white);
    for(let i=0;i<2;i++)curl(x-11,y+2,x-20-i*2,y+5-i*7,sea,mint);
    bead(x-11,y,3,down?blue:sun);
    l(x-6,y+4,x+4,y+4,lilac);
  } else if(name==="pearl_nautilus"){
    const a=x+5,y=35+(down?down*2:bob);
    for(let i=0;i<6;i++)curl(x+i*2,y+4,x-13-i*2,(hit?37:49)+i*2+(k===1&&i%2?-2:0),i%2?plum:red,coral);
    o(a,y,19,19,ink);o(a,y,18,18,bronze);o(a,y-1,17,16,rose);
    for(let i=0;i<16;i++){
      const t=i*Math.PI/8, dx=Math.cos(t),dy=Math.sin(t);
      l(a+9*dx,y+9*dy,a+16*dx,y+16*dy,i%2?sun:coral,2);
    }
    for(let i=0;i<100;i++){
      const t=i*.13,R=16-i*.14;
      px(a+R*Math.cos(t),y+R*Math.sin(t),bronze);
    }
    bead(a,y,7,violet);o(a-1,y-1,4,4,mint);o(a-2,y-2,2,2,white);
    o(x-10,y+8,9,6,ink);o(x-10,y+7,8,4,plum);
    bead(x-14,y+7,3,down?plum:sun);
    l(x-18,y+3,x-11,y+2,rose);
  } else {
    const queen=name==="vaelora", diver=name==="reef_warden";
    const y=(queen?28:diver?33:36)+(down?down*(queen?5:3):bob);
    if(diver){
      for(const d of [-1,1]){
        const a=32+d*9;
        arm(x+d*6,y+7,a,56,4,deep,steel);
        r(a-6,54,11,7,ink);r(a-5,55,9,4,bronze);r(a-5,55,8,1,gold);
      }
    } else {
      const tip=down?50:hit?33:43+bob;
      p(ink,38,53,54,tip,60,tip-6,59,tip+6,53,tip+12,44,55);
      p(queen?lilac:coral,42,54,58,tip-3,57,tip+6,52,tip+10);
      let a=x,b=y+5;
      for(let j=0;j<=16;j++){
        const w=Math.max(2,8-Math.floor(j*.4)),u=Math.round(x+(50-x)*j/16-7*Math.sin(j/4));
        const v=Math.round(b+(57-b)*Math.sin(j*.14));
        o(u,v,w,Math.min(w,4),ink);o(u,v,w-1,Math.min(w-1,3),queen?steel:blue);
        l(u-w+1,v-1,u-w+3,v-2,j%3?sea:mint);
        if(j%2)l(u,v-2,u+2,v-1,queen?lilac:mint);
        a=u;
      }
    }
    if(queen){
      for(let i=0;i<4;i++){
        const v=y-7+i*4;
        curl(x+3,v,Math.min(59,x+19+i),v+(down?1:3-bob),plum,coral);
      }
      p(ink,x+5,y-4,x+20,y+3,x+18,51,x+4,y+11);
      p(plum,x+7,y-3,x+19,y+4,x+17,48,x+6,y+10);
      p(red,x+11,y+3,x+17,y+5,x+16,42);
      l(x+8,y+6,x+16,44,gold);
      l(x+17,46,x+14,y+6,coral);
    }
    const body=diver?12:7;
    o(x,y+3,body+1,11,ink);o(x,y+2,body,10,deep);
    for(let i=0;i<3;i++){
      p(diver?bronze:blue,x-body,y+i*3-2,x,y+i*3,x+body,y+i*3-3,x+body-2,y+i*3+1,x,y+i*3+4,x-body+2,y+i*3+1);
      l(x-body+1,y+i*3-1,x-1,y+i*3+1,queen||diver?gold:mint);
    }
    bead(x-2,y+2,3,queen?rose:mint);
    const h=y-8;
    if(diver){
      o(x,h,12,12,ink);o(x,h,11,11,bronze);o(x-1,h-2,9,8,gold);
      o(x-4,h,8,8,ink);o(x-4,h,7,7,blue);o(x-4,h,6,6,deep);
      if(!down){o(x-5,h,5,4,sea);o(x-6,h-1,3,2,mint);l(x-8,h-1,x-6,h-3,white);}
      for(const d of [-1,1])l(x-4+d*3,h-6,x-4+d*3,h+6,ink);
      l(x-10,h+2,x+2,h+2,ink);l(x-6,h-10,x,h-10,sun);
      bead(x+6,h,3,coral);
    } else {
      p(ink,x-6,h,x+12,h-8,x+9,h+5,x-3,h+7);
      p(queen?red:coral,x-6,h,x+11,h-6,x+8,h+4,x-3,h+6);
      for(let i=0;i<3;i++)l(x+4,h+i,x+10,h-5+i*4,queen?gold:rose);
      o(x-3,h,7,7,ink);o(x-3,h,6,6,queen?plum:sea);
      p(deep,x-9,h-2,x+2,h-1,x-2,h+5,x-8,h+3);
      if(!down){l(x-8,h,x-6,h+1,sun);px(x-3,h+1,white);}
      if(queen){
        const top=down?h-7:h-14;
        for(let i=-1;i<=1;i++){
          const a=x-3+i*5;
          p(ink,a-3,h-3,a+i*2,top+Math.abs(i)*2,a+4,h-3);
          l(a,h-4,a+i*2,top+2+Math.abs(i)*2,gold,2);px(a+i*2,top+1+Math.abs(i)*2,sun);
        }
        l(x-9,h-4,x+3,h-4,sun);
        l(x+3,h-3,x+3,h+4,gold);
        l(x-8,h+4,x-2,h+6,lilac);
        px(x+3,h+6,white);bead(x-4,h-4,2,mint);
      }
    }
    const u=x-14,v=y+(hit?-3:wind?-7:4);
    arm(x-7,y,u,v,3,deep,steel);
    if(diver){
      o(u,v,8,9,ink);o(u,v,7,8,bronze);
      for(let i=-1;i<=1;i++)arm(u-4,v+i*4,u+2,v+i*4,1,gold,sun);
    } else {
      const a=hit?3:u-(down?10:4),b=hit?v:down?v-6:Math.max(7,v-(queen?18:15));
      arm(a+3,b+2,u+5,Math.min(58,v+(hit?1:12)),1,bronze,sun);
      for(const d of queen?[-1,0,1]:[0]){
        const dx=hit?0:d*4,dy=hit?d*4:0;
        arm(a+3,b+2,a+dx,b+dy,1,gold,sun);
        l(a+dx,b+dy,hit?a-2:a+dx-1,hit?b+dy:b-5,white);
      }
      if(queen) l(a+3,b+2,u,v+3,sun);
      bead(u,v,3,gold);
    }
    const A=x+body+1;
    o(A,y+2,diver?7:5,7,ink);o(A,y+1,diver?6:4,6,diver?bronze:sea);
    l(A-3,y-2,A,y-4,sun,2);bead(A,y+1,3,diver?mint:coral);
  }
  return img;
}
const names=["reef_crab","shoal_ray","tide_lancer","reef_warden","vaelora","pearl_nautilus"];
const review=raster(8*128,6*128);
review.rect(0,0,review.w,review.h,0x879db6);
for(const [row,name] of names.entries()){
  const atlas=raster(576,512);
  let standingFoot;
  for(let k=0;k<15;k++) {
    const frame=pose(name,k);
    const scale=128/frame.w;
    let foot=-1;
    for(let y=0;y<frame.h;y++)for(let x=0;x<frame.w;x++){
      const value=frame.at(x,y);
      if(!value)continue;
      if(x*scale<2||(frame.w-1-x)*scale<2||y*scale<2||(frame.h-1-y)*scale<2) throw Error("Clipped "+name+" "+k+" "+x+"/"+y);
      foot=y*scale+scale-1;
      const col=value>>>8;
      atlas.rect((k%4)*144+x*scale,Math.floor(k/4)*128+y*scale,scale,scale,k===14?white:col);
      for(const [index,key] of [0,4,5,6,8,13,0,0].entries())if(k===key) {
        const lum=Math.round(.21*(col>>16)+.72*((col>>8)&255)+.07*(col&255));
        review.rect(index*128+x*scale,row*128+y*scale,scale,scale,index===6?ink:index===7?lum*65793:col);
      }
    }
    if (k===0) standingFoot=foot;
    if (k===13 && Math.abs(foot-standingFoot)>2) throw Error("Defeat shifted baseline: "+name);
  }
  atlas.save(root+"refined-pixel/enemies/"+name+"-v1.png");
}
review.save(evidence+"cast.png");
