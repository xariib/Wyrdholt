// The last binding. Pixel-native plate and travel crop, built without a runtime filter.
import {mkdirSync} from "node:fs";
import {mix,raster} from "./pixel-raster.mjs";
const dir=process.argv.includes("--ship")?"apps/mobile/public/art/scenery/":"artifacts/worldtree/";
mkdirSync(dir,{recursive:true});
const tree=raster(384,416);
const {rect:r,line:l,oval:o,pixel:px,poly:p}=tree;
let seed=3119;
const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
const ink=0x100d18, umber=0x211625,bark=0x402232,wood=0x71333c,
  russet=0xb44f3c,gold=0xffac50,fire=0xffdf8f,slate=0x36303f;
for(let y=0;y<416;y++){
  const color=y<196?mix(0x171323,0xdd694c,Math.floor(y/7)*7/196):mix(0x773140,ink,Math.min(1,(y-196)/104));
  r(0,y,384,1,color);
}
o(192,168,74,74,0xe57048);
o(192,168,69,69,0xffac60);
for(let j=0;j<90;j++)r(rand(384),rand(190),rand(55)+2,rand(3)+1,rand(2)?0x683040:0x8c3743);
for(let j=0;j<180;j++)px(rand(384),30+rand(198),rand(3)?gold:fire);
// Receding chapel spires and evergreen ridges.
for(let layer=0;layer<3;layer++){
  const c=[0x733141,0x52273b,0x312037][layer];
  for(let x=0;x<395;x+=4+rand(10)){
    const y=188+layer*32+rand(25)-Math.round(Math.abs(x-192)*.18);
    p(c,x-14,280,x,y-37,x+16,280);
    if(rand(4))continue;
    r(x-5,y-9,11,80,c);
    l(x,y-48,x,y-28,c);l(x-3,y-43,x+3,y-43,c);
    for(let i=0;i<3;i++)r(x-3+3*i,y-6+rand(4),1,3+rand(6),rand(2)?russet:gold);
  }
}
function tendril(points,size,tone,edge){
  for(let k=2;k<points.length;k+=2){
    const x=points[k-2],y=points[k-1],u=points[k],v=points[k+1];
    const dist=Math.max(1,Math.abs(u-x),Math.abs(y-v));
    for(let j=0;j<=dist;j++){
      const radius=Math.max(1,Math.floor(size*(1-(k-2+2*j/dist)/(points.length-2))));
      const a=x+(u-x)*j/dist,b=y+(v-y)*j/dist;
      o(a,b,radius,radius,tone);
      px(a,b-radius,edge);
    }
  }
}
for(const s of [-1,1]){
  const X=n=>192+n*s;
  for(let j=0;j<9;j++){
    const y=145-j*11;
    tendril([192,y,X(41),y-23,X(65+j*7),y-19-j*3,X(99+j*9),y-31,X(168+j*3),y-85],13+rand(8),umber,wood);
  }
  for(let j=0;j<95;j++){
    const x=X(32+rand(164)),y=rand(110);
    o(x,y,7+rand(21),5+rand(8),rand(4)?ink:umber);
    for(let i=0;i<14;i++)r(x+rand(17)-9,y+rand(12),rand(5)+1,2,rand(4)?bark:russet);
  }
  tendril([X(12),170,X(51),120,X(78),114,X(112),77,X(164),89],18,ink,wood);
  tendril([X(53),125,X(79),117,X(114),123,X(125),107],6,bark,russet);
  for(let i=0;i<4;i++){
    const x=X(60+i*26), y=99+rand(22),length=32+rand(56);
    for(let k=0;k<length;k+=4){
      r(x-1,y+k,3,3,ink);px(x,y+k,bark);px(x,y+k+1,wood);px(x,y+k+3,ink);
    }
    const b=y+length;
    p(ink,x-5,b,x,b-5,x+5,b,x,b+12);
    r(x-1,b,3,5,gold);l(x,b,x,b+5,fire);
  }
}
// Twisted central bole. A narrow, burning split carries the thread down to the altar.
for(let y=0;y<277;y++){
  const w=Math.floor(28+9*Math.sin(y*.049)+Math.max(0,y-211)*.59);
  const x=192+Math.round(6*Math.sin(y*.058));
  r(x-w,y,2*w,1,ink);
  for(let i=-5;i<=5;i++){
    const a=x+Math.floor(w*i/6+3*Math.sin(y*.12+i));
    const b=2+Math.floor(2*Math.cos(y*.11+i));
    r(a,y,b+1,1,i%3?bark:umber);
    if(b>1)px(a,y,wood);
    if(Math.sin(y*.08+i*2)>.78)px(a-1,y,russet);
  }
}
for(const s of [-1,1]){
  const X=n=>192+n*s;
  for(let i=0;i<8;i++){
    const y=219+rand(44);
    const root=[X(8),y-49,X(28+i*3),y-8,X(58+i*4),y+4,X(74+i*6),y+23,X(139+i*10),y+26];
    tendril(root,16,ink,bark); tendril(root,10,bark,wood);
    tendril(root,4,umber,russet);
  }
  for(let j=0;j<3;j++){
    const y=162-j*23;
    tendril([X(3),y+17,X(20),y,X(35-j*3),y-19,X(36),y-32],6,ink,wood);
    l(X(4),y+16,X(20),y,russet);
  }
}
for(const [w,h,c] of [[22,52,ink],[18,44,wood],[14,38,russet],[11,34,0xe86527],[7,29,gold],[3,22,fire]]){
  p(c,192,185-h,192+w,186,192,185+h,192-w,186);
}
p(ink,192,166,196,181,192,201,188,181);
for(let i=0;i<5;i++){
  const y=235+i*6,x=165-i*10;
  r(x,y,384-2*x,8,ink);r(x,y,384-2*x,3,slate);r(x,y,384-2*x,1,0x89514a);
  r(183-i*3,y,18+6*i,1,russet);
}
for(let y=265;y<416;y++){
  const c=mix(0x46303c,ink,Math.min(1,Math.floor((y-265)/6)/20));
  r(0,y,384,1,c);
  if(y%9===1)r(0,y,384,1,umber);
}
for(let j=0;j<580;j++){
  const x=rand(384),y=266+rand(126);
  r(x,y,rand(22)+2,1,rand(4)?0x382632:0x563339);
}
for(const s of [-1,1]){
  for(let j=0;j<5;j++){
    const x=192+s*(75+j*18),y=262+rand(32);
    r(x-5,y-19,11,21,ink);r(x-4,y-18,3,18,bark);
    r(x-8,y-15,17,5,ink);r(x-7,y-15,13,1,wood);
    r(x-2,y-23,4,5,gold);r(x-1,y-26,1,6,fire);
  }
  for(let k=0;k<55;k++){
    const x=192+s*(25+rand(166)),y=128+rand(140);
    r(x,y,2+rand(3),1,rand(3)?gold:fire);px(x+2,y-1,russet);
  }
  tendril([192+s*174,396,192+s*84,362,192+s*33,377,192-s*30,366],17,ink,bark);
}
for(let y=211;y<264;y++)px(192+5*Math.sin(y*.22),y,fire);
tree.save(dir+"worldtree-combat.png");
const card=raster(384,256);
for(let y=0;y<256;y++)for(let x=0;x<384;x++)card.pixel(x,y,tree.at(x,y+72)>>>8);
card.save(dir+"worldtree.png");
