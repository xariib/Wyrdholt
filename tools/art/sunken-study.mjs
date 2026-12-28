// Chapter VII. Use --ship for the packaged combat plate and map crop.
import { mkdirSync } from "node:fs";
import { mix, raster } from "./pixel-raster.mjs";
const dir = process.argv.includes("--ship") ? "apps/mobile/public/art/scenery/" : "artifacts/sunken/";
mkdirSync(dir,{recursive:true});
const sea = raster(384,416);
const {pixel,rect,oval,line,poly} = sea;
let seed=7007;
const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
const tint=(x,y,color,a)=>pixel(x,y,mix(sea.at(x,y)>>>8,color,a));

for(let y=0;y<416;y++) {
  for(let x=0;x<384;x++) {
    const depth = Math.min(1,Math.floor((y+Math.abs(x-226)*.26)/6)*6/286);
    const color=mix(0x7adac3,0x10254a,depth);
    pixel(x,y,mix(color,0x148b9c,Math.max(0,.5-Math.floor(Math.abs(110-y)/6)/36)));
  }
}
for(let i=0;i<320;i++) {
  const x=rand(384),y=rand(48);
  rect(x,y,rand(32)+3,1+rand(3),mix(0x358e9a,0xc0f4ca,rand(10)/10));
}
for(const [x,w,s] of [[92,34,.72],[176,12,.53],[202,5,.46],[239,41,.37],[283,14,.32],[335,28,.26],[372,4,.2]]) {
  for(let y=0;y<238;y++)for(let i=0;i<w+y*.14;i++){
    const u=Math.floor(x+i-y*s);
    if(u>=0&&u<384) tint(u,y,0xd3ffcf,.26*(1-y/238));
  }
}
// Far city, its highest towers still catching a little sun.
function spire(x,base,h,w,shade,rim) {
  const y=base-h;
  rect(x-w,y+2,w*2+1,h,shade);
  rect(x-w,y+2,2,h,rim);
  poly(shade,x-w-3,y+1,x,y-h*.39,x+w+3,y+1);
  line(x-w-3,y,x,y-h*.39,rim);
  rect(x-w-2,y+2,w*2+5,2,rim);
  for(let j=12;j<h-10;j+=17) {
    rect(x-1,y+j,3,7,rim);
    if(w>7) {rect(x-6,y+j,2,7,rim);rect(x+5,y+j,2,7,rim);}
  }
}
for(let i=0;i<44;i++)spire(rand(384),260,36+rand(74),4+rand(8),0x22617d,0x347993);
for(const [x,h,w] of [[85,99,13],[117,84,8],[155,110,12],[176,126,9],[207,132,13],[236,109,10],[256,88,9],[300,87,13]])
  spire(x,252,h,w,0x194765,0x398096);
for(let i=0;i<22;i++) {
  const x=111+rand(152), y=223+rand(17);
  rect(x,y,rand(29)+8,26,0x193952);
}
// Pearl bell, framed by an open lancet and two smaller spires.
const ink=0x102440,stone=0x1b3955,blue=0x2d5a71,edge=0x57878c,gold=0xd49d60;
for(const x of [168,230]) spire(x,246,x===168?81:76,7,stone,edge);
poly(ink,165,251,170,191,199,139,228,191,233,251);
poly(blue,171,202,173,191,199,144,225,191,226,202,199,155);
for(let y=163;y<=243;y++) {
  const w=Math.min(19,Math.floor(Math.sqrt(y-163)*3.25));
  rect(199-w,y,2*w+1,1,mix(0x48a8a0,0x112f4f,Math.floor((y-163)/5)/16));
}
for(const sign of [-1,1]) {
  const x=199+sign*24;
  line(199,141,x,185,edge,2);
  rect(x-3,187,7,57,stone);rect(x-3,187,2,57,blue);
  rect(x-5,190,11,2,gold);rect(x-5,236,11,2,edge);
}
rect(198,166,2,16,ink);
oval(199,185,7,8,ink);poly(ink,192,185,206,185,209,196,189,196);
line(193,184,192,193,gold);rect(189,195,21,2,gold);
oval(199,200,3,3,0x9fe5bc);rect(198,198,2,2,0xfff0ad);
for(let i=0;i<7;i++){
  const w=30+i*7,y=242+i*4;
  rect(199-w,y,2*w,4,0x173b57);rect(199-w,y,2*w,1,0x437487);
}
// A passing ray and shoals give the architecture a scale.
poly(0x1f586c,76,108,96,98,107,81,112,96,130,101,108,106,95,118,92,111);
line(84,106,56,110,0x1f586c);line(56,110,45,106,0x1f586c);
line(109,96,122,100,0x418592);
for(let i=0;i<43;i++){
  const x=rand(67)+[86,239][i%2],y=(i%2?109:151)+rand(24)-Math.floor(x%67/6);
  oval(x,y,2+rand(2),1,0x18546a);rect(x-4,y-1,1,3,0x18546a);
}
for(let i=0;i<730;i++){
  const x=rand(384),y=rand(247);
  tint(x,y,0xadffdf,.15+rand(6)*.06);
}
for(let y=270;y<416;y++)rect(0,y,384,1,mix(0x487a85,0x183054,Math.floor((y-270)/6)/24));
for(let i=0;i<450;i++){
  const x=rand(384),y=270+rand(128);
  const c=sea.at(x,y)>>>8;
  rect(x,y,3+rand(22),1+rand(2),mix(c,i%2?ink:0x9fdcc5,.08));
}
// Broken colonnade, quiet centre lane and reef fragments.
function pillar(x,y,h) {
  rect(x-12,y,25,h,ink);rect(x-10,y,19,h,stone);
  for(let i=0;i<4;i++) rect(x-10+i*5,y,2,h,blue);
  for(let j=0;j<h;j+=27)rect(x-12,y+j,25,2,ink);
  for(const z of [y,y+h-11]){
    rect(x-16,z,33,12,ink);rect(x-16,z,33,3,edge);rect(x-15,z+4,30,3,blue);
    rect(x-14,z+9,29,1,0x9c7951);
  }
  for(let j=0;j<14;j++)rect(x-16+rand(32),y+rand(7),2,7+rand(17),0x164457);
}
for(const [x,y,h] of [[32,117,166],[103,210,63],[283,224,50],[336,138,150],[372,88,202]])pillar(x,y,h);
for(let i=0;i<185;i++){
  const x=rand(384),y=380+rand(52)-Math.max(0,(Math.abs(x-192)-114)*1.5);
  const w=8+rand(24);
  oval(x,y,w,rand(12)+6,ink);poly(stone,x-w,y,x-5,y-14,x+w,y-2,x-2,y-6);
}
function coral(x,y,h,dir,depth,c,tip) {
  const b=x+dir*h*.38;
  const n=depth+1;
  line(x,y,b,y-h*.55,c,n);
  line(b,y-h*.55,b,y-h,c,n);
  line(x,y,b,y-h*.55,tip);
  if(!depth) {rect(b,y-h,2,2,tip);return;}
  coral(b,y-h,h*.64,dir,depth-1,c,tip);
  coral(b,y-h*.62,h*.61,-dir,depth-1,c,tip);
}
for(const [x,y,h,d] of [[39,305,28,1],[78,359,16,-1],[325,340,19,1],[351,308,21,-1],[113,401,12,1],[286,411,21,-1]]) {
  coral(x,y,h,d,4,0x783c58,0xdf7965);coral(x+7,y,h*.66,-d,3,0xa54e60,0xf5a26c);
}
for(let i=0;i<96;i++){
  const x=rand(384),y=409+rand(55)-Math.max(0,(Math.abs(x-192)-125)*1.6);
  const h=12+rand(49),a=rand(20)-10;
  poly(i%2?0x0b243c:0x114254,x,y,x+a,y-h,x+7,y-h*.42,x+6,y);
}
// Close-cropped phones keep only the stairs and the paving in view.
for(const [x,y,d] of [[121,272,1],[134,275,-1],[273,270,-1],[288,277,1]]) {
  coral(x,y,15,d,3,0x714568,0xde8368);
  coral(x+6,y,10,-d,3,0x9b5566,0xf2ab73);
  oval(x,y+1,13,3,stone);
  for(let i=0;i<6;i++) {
    const bx=x+rand(14)-7,by=y-44-rand(36);
    oval(bx,by,2,2,0x418899);
    oval(bx,by,1,1,0x254967);
    pixel(bx,by-1,0x7bbab2);
  }
}
for(const [cx,cy] of [[144,218],[246,236]]) {
  for(let i=0;i<7;i++){
    const x=cx+rand(26),y=cy+rand(18)-Math.floor((x-cx)/3);
    oval(x,y,3,1,0x102944);
    rect(x-4,y-1,1,3,0x102944);pixel(x+1,y-1,0x55999a);
  }
}
for(const [x,y] of [[110,284],[250,278],[182,342],[88,336],[275,350]]){
  for(let i=0;i<11;i++) {
    const u=x+rand(47),v=y+rand(10),w=rand(16)+6;
    line(u,v,u+w*.55,v+2,0x467c8b);
    line(u+w*.55,v+2,u+w,v-1,0x467c8b);
  }
}
sea.save(dir+"sunken_kingdom-combat.png");
const card=raster(384,256);
for(let y=0;y<256;y++) for(let x=0;x<384;x++)card.pixel(x,y,sea.at(x,y+64)>>>8);
card.save(dir+"sunken_kingdom.png");
