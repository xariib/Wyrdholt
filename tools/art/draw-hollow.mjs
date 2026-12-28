// The glass court. Six original articulated combat drawings. Frame five makes contact.
import {mkdirSync} from "node:fs";
import {raster} from "./pixel-raster.mjs";
import {packActors} from "./pack-actors.mjs";
const root="apps/mobile/public/art/", evidence="artifacts/hollow/";
mkdirSync(evidence,{recursive:true});
const ink=0x100e21,black=0x21182f,blue=0x344163,slate=0x676795,silver=0xb2bde3,
  plum=0x46204a,red=0xa63856,rose=0xff796b,amber=0xe79b54,gold=0xffda82,
  lilac=0xda99ff,purple=0x8851c3,ice=0x79ebe7,white=0xfff5df;
const names=["shardling","glass_fox","mirror_echo","veil_knight","orren","vesper_moth"];
function pose(name,k) {
  const img=raster(64,64);
  const {oval:o,line:l,poly:p,rect:r,pixel:px}=img;
  const hit=k===5, wind=k===4, fall=k>=10&&k<14?k-9:0;
  const x=32+[0,0,1,1,3,-4,-2,-1,3,2,2,1,0,0,0][k];
  const bob=[0,-1,-2,-1,-2,2,1,0,-1,1,0,0,0,0,0][k];
  function gem(u,v,a,b,shade,light) {
    p(ink,u-a-1,v,u,v-b-2,u+a+1,v,u,v+b+2);
    p(shade,u-a,v,u,v-b,u+a,v,u,v+b);
    p(light,u-a,v,u,v-b,u,v+b);
    l(u-a+1,v,u,v-b+1,white);
  }
  function limb(u,v,a,b,w,c,h){
    l(u-w,v-w,a-w,b-w,ink,2*w+1);
    l(u-w+1,v-w+1,a-w+1,b-w+1,c,2*w-1);
    l(u-w+1,v-w+1,a-w+1,b-w+1,h);
  }
  function eyes(u,v,c){
    if(fall>2)return;
    l(u-4,v-1,u-2,v,c);l(u+1,v,u+3,v-1,c);
    px(u-2,v,white);px(u+1,v,white);
  }
  if(name==="glass_fox") {
    const y=45+bob+fall*2;
    for(const d of [1,-1]){
      const a=32+6*d;
      if(!fall){
        limb(x+3*d,y+1,a-3,52,1,black,plum);
        limb(a-3,52,a+(hit?1:-4),56,1,black,red);
      }
      limb(x+5*d,y+1,a+2*d,53,2,red,amber);
      limb(a+2*d,53,a,58,1,blue,silver);
      r(a-3,58,5,3,ink);r(a-2,58,3,1,gold);
    }
    const a=x+14,b=fall?48:hit?30:y-11+bob;
    p(ink,x+4,y,a-5,y-7,a-3,b-6,a+2,b+3,a-2,y+2,x+4,y+6);
    p(red,x+5,y,a-4,y-6,a-3,b-4,a+1,b+3,a-3,y+1,x+5,y+5);
    p(gold,a-4,b+5,a-3,b-4,a+1,b+3,a-2,b+9);
    o(x,y,9,6,ink);o(x,y-1,8,4,red);l(x-4,y-4,x+4,y-4,amber,2);
    const u=x-6,v=y-(hit?1:6);
    for(const d of [-1,1]){
      p(ink,u+d*6,v,u+d*7,v-11,u,v-3);
      p(rose,u+d*5,v-2,u+d*6,v-8,u+d,v-3);
    }
    p(ink,u-6,v-5,u+6,v-4,u+5,v+4,u-3,v+8,u-10,v+1,u-6,v);
    p(amber,u-5,v-4,u+5,v-3,u+3,v+3,u-3,v+6,u-8,v+2,u-5,v);
    p(white,u-6,v+2,u+4,v+1,u-3,v+6);
    p(red,u+1,v+2,u+5,v-2,u+2,v+5);
    l(u-4,v-4,u,v-3,gold);
    l(u-9,v+1,u-8,v+1,ink,2);
    l(u-5,v-1,u-3,v,ink,2);px(u-4,v,ice);
    gem(x+3,y,2,3,blue,ice);
  } else if(name==="shardling" || name==="mirror_echo"){
    const ghost=name==="mirror_echo", y=(ghost?34:42)+bob+fall*(ghost?3:2);
    const dark=ghost?plum:blue,mid=ghost?purple:slate,light=ghost?lilac:ice;
    for(const d of [-1,1]){
      const a=x+d*(hit?12:10),b=y+(wind?-6:hit?-1:4);
      if(ghost){
        const edge=x+d*(11+bob);
        p(ink,x,y,edge,y+3,x+d*7,48,edge,58,x,51);
        p(dark,x,y+1,edge-d,y+4,x+d*6,48,edge-d,56,x,49);
        l(edge-d,y+6,x+d*5,48,mid);
      }else {
        limb(x+d*5,y+4,32+d*6,58,2,blue,slate);
        r(29+d*6,57,6,4,ink);r(30+d*6,58,4,1,silver);
      }
      gem(a,b,3,fall?3:6,dark,mid);px(a,b,light);
    }
    gem(x,y+3,8,7,dark,mid);gem(x-1,y+3,4,5,mid,light);
    if(ghost){
      for(const d of [-1,1]) {
        const a=x+d*8;
        p(ink,x,y-5,a,y-3,a+d*3,y-17,x,y-12);
        l(a,y-7,a+d*2,y-14,lilac);
      }
      o(x-1,y-7,7,9,ink);o(x-1,y-7,6,8,silver);o(x-2,y-8,5,6,white);
      o(x-4,y-7,2,3,ink);o(x+1,y-7,1,3,ink);
      if(!fall)px(x-4,y-6,purple);
      l(x,y-13,x-2,y-10,slate);l(x-2,y-10,x,y-8,slate);
    }else{
      o(x,y-5,8,7,ink);o(x,y-7,7,4,blue);eyes(x-1,y-4,ice);
      for(const d of [-1,0,1])gem(x+5*d,y-10+Math.abs(d)*2,3,d?5:9,slate,ice);
    }
  } else if(name==="vesper_moth") {
    const y=37+bob+Math.round(fall*2.5), span=fall?23:hit?13:wind?24:21+bob*2;
    for(const d of [-1,1]) {
      const a=x+d*span,b=fall?y-11:y-24+bob;
      p(ink,x,y,a,b,a+d*2,b+9,a-d*3,y,a,y+7,x+d*9,58,x,y+8);
      p(plum,x,y,a-d,b+3,a+d,b+9,a-d*5,y,a-d,y+6,x+d*9,56,x,y+7);
      p(purple,x,y,a-d,b+3,a-d*3,b+13,x+d*6,y+3);
      l(x+d*5,y,a-d,b+5,gold);
      l(x+d*3,y+4,x+d*10,54,rose,2);
      gem(x+Math.round(d*span*.62),y-5,5,6,red,gold);
      gem(x+Math.round(d*span*.62),y-5,2,3,ink,ice);
      for(let j=0;j<3;j++)r(a-d*3-d*j,b+8+3*j,2,2,white);
      l(x,y-4,x+d*6,y-16,gold);
      o(x+d*6,y-16,1,1,lilac);
    }
    o(x,y,4,10,ink);o(x,y-1,3,8,red);
    for(let i=0;i<4;i++)r(x-2,y+i*2,5,1,amber);
    o(x,y-7,5,5,ink);eyes(x,y-6,lilac);
  } else {
    const boss=name==="orren",y=(boss?32:36)+bob+fall*3,h=y-9;
    if(boss){
      // A broken halo surrounds the binder. Roots and coat collapse independently.
      for(let j=0;j<16;j++){
        const angle=(j+.5)*Math.PI/8;
        const u=Math.round(x+Math.cos(angle)*21),v=Math.round(y-5+Math.sin(angle)*(fall?8:17));
        if(j%4!==1)gem(u,v,2,3,plum,gold);
      }
      for(const d of [-1,1]){
        const u=x+d*18;
        p(ink,x,y,u,y-3,x+d*14,45,u+d*3,60,x,55);
        p(plum,x,y,u-d*2,y,x+d*11,45,u,58,x,53);
        l(x+d*9,y+3,x+d*12,48,red,2);
        l(x+d*12,48,u,57,amber);
      }
    }else for(const d of [-1,1]){
      const a=32+d*6;
      limb(x+d*4,y+6,a,57,3,blue,slate);
      r(a-4,56,8,5,ink);l(a-3,57,a+1,57,silver,2);
    }
    p(ink,x-10,y-4,x+11,y-4,x+8,y+8,x,60,x-8,y+8);
    for(const d of [-1,1]){
      p(boss?red:slate,x,y,x+d*9,y-3,x+d*6,y+8,x,56);
      l(x+d*7,y+3,x,53,boss?amber:blue);
      o(x+d*8,y,5,5,ink);o(x+d*8,y-1,4,3,blue);
      l(x+d*8-3,y-2,x+d*8,y-4,silver);
    }
    gem(x,y+3,5,6,plum,boss?gold:ice);
    o(x-2,h,7,8,ink);o(x-2,h,6,7,boss?amber:slate);
    p(black,x-8,h,x-3,h-4,x+4,h-1,x+1,h+6,x-5,h+5);
    eyes(x-2,h+1,boss?gold:ice);
    if(boss){
      for(const d of [-1,1]){
        limb(x-2+d*4,h-4,x-2+d*11,h-11,1,amber,gold);
        l(x-2+d*11,h-10,x-2+d*10,h-15,gold);
        l(x-2+d*10,h-11,x-2+d*15,h-12,gold);
        l(x-2+d*7,h-8,x-2+d*6,h-13,amber);
      }
      gem(x-2,h-7,3,6,red,gold);
      for(const d of [-1,1]){
        l(x+d*5,y+7,x+d*10,53,amber);
        l(x+d*7,y+6,x+d*12,52,plum,2);
        l(x+d*4,y-2,x+d*8,y-4,gold);
      }
      for(const d of [-1,1]){
        const u=x+d*(hit?18:15),v=y+(wind?-6:hit?-2:8);
        limb(x+d*9,y+1,u,v,3,black,red);
        gem(u,v,5,6,blue,lilac);
        r(u-2,v-2,3,4,white);
      }
    }else {
      gem(x-2,h-7,3,5,slate,silver);
      const u=x-9,v=y+(wind?-4:hit?-2:7);
      limb(x-6,y,u,v,2,blue,silver);
      const a=hit?5:u-3,b=hit?v-2:fall?v-7:v-25;
      limb(u,v,a,b,2,blue,silver);
      l(u,v,a,b,white);l(u-4,v,u+4,v,amber);
      const m=x+8;
      gem(m,y+5,7,fall?6:11,slate,blue);
      gem(m,y+5,4,6,purple,lilac);
      l(m-2,y+5,m+1,y+2,white);
    }
  }
  return img;
}
packActors({names,pose,root,evidence,ink,white});
