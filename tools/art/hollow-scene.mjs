// The root in the glass. Native 384px plate and a separate travel crop.
import {mkdirSync} from "node:fs";
import {mix,raster} from "./pixel-raster.mjs";
const dir=process.argv.includes("--ship")?"apps/mobile/public/art/scenery/":"artifacts/hollow/";
mkdirSync(dir,{recursive:true});
const glass=raster(384,416);
const {line:l,rect:r,oval:o,pixel:px,poly:p}=glass;
let state=91312;
const rand=n=>((state=Math.imul(state,1664525)+1013904223>>>0)>>>8)%n;
const voidInk=0x100e23,ink=0x1b1530,stone=0x312944,bevel=0x645472,glow=0xe6a45e;
const x=192,y=222;
for(let j=0;j<416;j++) {
  const col=j<275?mix(0x100f27,0x966085,Math.floor(j/4)*4/275):mix(0x52415f,0x1c192e,(j-275)/140);
  r(0,j,384,1,col);
  for(let i=0;i<18;i++)r(rand(384),j,1+rand(17),1,mix(col,rand(2)?0xb188cb:ink,.08));
}
for(let j=0;j<240;j++) {
  const a=rand(384),b=rand(200);
  px(a,b,0xa89bce);
  if(j%19===0){l(a-1,b,a+1,b,0xb797c2);l(a,b-2,a,b+2,0xdfc3c0);}
}
for(const d of [-1,1]) {
  const X=u=>x+d*u;
  // A distant colonnade, interrupted by drifting fragments.
  for(let i=0;i<12;i++){
    const u=45+i*13,h=100+rand(120);
    const c=mix(0x624674,ink,i/18);
    r(X(u)-5,h,11,275-h,c);r(X(u)-4,h+1,3,259-h,mix(c,0xd18ac0,.16));
    r(X(u)-7,h,15,4,0x563e68);
    p(c,X(u)-7,h,X(u),h-24-rand(21),X(u)+7,h);
    for(let k=0;k<4;k++)r(X(u)-2,h+10+k*16,3,7,0x412e55);
  }
  for(const [a,b,w] of [[120,67,13],[71,158,6],[33,139,3],[48,85,5],[158,16,19],[86,96,7]]){
    const u=X(a);
    p(ink,u-w,b,u,b-w*2,u+w,b+6,u-3,b+w*3);
    p(bevel,u-w,b,u,b-w*2,u-3,b+w*3);
    l(u,b-w*2,u+w,b+5,0xd99fd4);
  }
  for(const a of [132,86,57]) {
    const u=X(a),top=75+Math.floor(a*.8),foot=281+Math.floor(a/10);
    for(let i=0;i<5;i++){
      const b=top+i*2;
      l(u,b,X(a-8),b-25,stone,2);l(X(a-8),b-25,X(a-29),b-53,stone,2);
    }
    r(u-8,top,17,foot-top,ink);r(u-6,top,5,foot-top,stone);r(u-4,top,1,foot-top,bevel);
    for(const j of [top,top+9,foot-34,foot-15,foot-9,foot-4]){
      r(u-11,j,23,5,ink);r(u-10,j,20,1,bevel);r(u-10,j+1,12,2,stone);
    }
  }
  for(let j=0;j<5;j++){
    const b=269+j*4;
    r(x-50-j*6,b,100+j*12,4,ink);r(x-50-j*6,b,100+j*12,1,bevel);
  }
}
// The only living tree is inside the mirror.
for(const [a,b,col] of [[44,60,ink],[42,58,bevel],[40,56,stone],[37,53,0xab8063],[36,52,ink],[34,50,0xcca0b0],[33,49,0x453359]]){
  o(x,y,a,b,col);
}
for(let j=-47;j<48;j++){
  const w=Math.floor(32*Math.sqrt(1-(j/48)**2));
  r(x-w,y+j,2*w+1,1,mix(0x352856,0xbb7780,Math.floor((j+48)/3)/32));
}
o(x,y-14,17,17,0xe29b77);o(x,y-14,15,15,0xf6c48f);
for(const d of [-1,1]){
  for(let j=0;j<23;j++){
    const a=rand(26),b=200+rand(15)+Math.floor(a/4);
    o(x+d*a,b,1+rand(4),2,rand(2)?0x683653:0x9a4a60);
  }
  for(let j=0;j<4;j++) {
    const a=x+d*(9+5*j);
    l(x,230,a,214+j,ink,2);l(a,214+j,a+d*3,205+j,ink);l(a,214+j,a+d*5,213+j,ink);
    l(x,240,a,249+j,ink,2);l(a,249+j,a+d*4,252+j,ink);
  }
  for(const u of [49,75]){
    const a=x+d*u,b=253+rand(6);
    r(a-2,b,5,26,ink);r(a-1,b,1,22,bevel);r(a-4,b,9,3,stone);
    for(let j=-12;j<=12;j++) for(let i=-12;i<=12;i++){
      const light=Math.max(0,1-Math.sqrt(i*i+j*j)/12);
      if(light)px(a+i,b-5+j,mix(glass.at(a+i,b-5+j)>>>8,glow,light*light*.65));
    }
    o(a,b-5,2,4,glow);l(a,b-8,a,b-3,0xffedb2);
  }
}
p(ink,181,245,190,228,188,213,194,225,199,244);
l(190,229,191,243,0xae6d66);l(191,224,201,211,ink,2);
for(const [a,b,u,v] of [[172,184,184,205],[184,205,179,228],[179,228,199,237],[199,237,204,266],[179,228,160,230],[199,237,225,214]]){
  l(a-1,b,u-1,v,0x3e2945,2);l(a,b,u,v,0xf2c9ac);
}
for(let j=0;j<100;j++){
  const a=rand(380),b=295+rand(110);
  r(a,b,2+rand(16),1,0x63506e);
}
for(let j=0;j<35;j++){
  const a=rand(44)-22;
  r(192+a,290+rand(46),2+rand(10),1,mix(0x4c3b58,glow,.22));
}
for(const d of [-1,1]) for(let i=0;i<110;i++){
  const a=x+d*rand(195),b=398-Math.round(Math.abs(a-x)*.35)+rand(50);
  p(voidInk,a-12,b,a-5,b-19,a+9,b-11,a+15,b+28,a-18,b+30);
  l(a-5,b-18,a+8,b-11,stone,2);
}
for(const d of [-1,1])for(let i=0;i<32;i++){
  const a=192+d*(35+rand(154)),b=380-Math.round(Math.abs(a-x)*.35)+rand(36);
  const c=rand(2)?0x453055:0x28213b;
  p(ink,a-6,b,a+4*d,b-17,a+8,b-8,a+6,b+11);
  p(c,a-5,b,a+4*d,b-16,a+1,b+3);
  l(a-5,b,a+4*d,b-16,0x795381);
}
glass.save(dir+"hollow_realm-combat.png");
const card=raster(384,256);
for(let j=0;j<256;j++)for(let i=0;i<384;i++)card.pixel(i,j,glass.at(i,j+78)>>>8);
card.save(dir+"hollow_realm.png");
