// Original, integer-grid pixel drawings. Run from the project root using Node 24.
// No external textures, fonts or source images. The 64x64 actor grid is rendered at 2x.
import { crc32, deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
const root = "apps/mobile/public/art/";
const evidence = "artifacts/frostveil/";
mkdirSync(evidence,{recursive:true});
const u32 = n => { const b=Buffer.alloc(4); b.writeUInt32BE(n); return b; };
function chunk(name,bytes) {
  const part=Buffer.concat([Buffer.from(name),bytes]);
  return Buffer.concat([u32(bytes.length),part,u32(crc32(part))]);
}
function raster(w,h) {
  const stride=1+4*w, data=Buffer.alloc(h*stride);
  const pixel=(x,y,c)=>{
    x=Math.round(x);y=Math.round(y);
    if(x>=0 && x<w && y>=0 && y<h) data.writeUInt32BE(c*256+255,y*stride+1+x*4);
  };
  const rect=(x,y,width,height,c)=>{
    for(let j=0;j<height;j++)for(let i=0;i<width;i++) pixel(x+i,y+j,c);
  };
  const line=(x,y,X,Y,c,n=1)=>{
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-X),Math.abs(y-Y))));
    for(let i=0;i<=steps;i++) rect(x+(X-x)*i/steps,y+(Y-y)*i/steps,n,n,c);
  };
  const poly=(c,...p)=>{
    const ys=p.filter((_,i)=>i%2);
    for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++) {
      const xs=[];
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
        if((p[i+1]>y)!==(p[j+1]>y)) xs.push(p[i]+(y-p[i+1])*(p[j]-p[i])/(p[j+1]-p[i+1]));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2) for(let x=Math.round(xs[i]);x<=Math.round(xs[i+1]);x++) pixel(x,y,c);
    }
  };
  const oval=(x,y,a,b,c)=>{
    for(let j=-b;j<=b;j++){
      const r=Math.round(a*Math.sqrt(1-(j/b)**2));
      rect(x-r,y+j,2*r+1,1,c);
    }
  };
  const save=file=>writeFileSync(file,Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),
    chunk("IHDR",Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),
    chunk("IDAT",deflateSync(data,{level:9})),chunk("IEND",Buffer.alloc(0))]));
  return {pixel,rect,line,poly,oval,save,data,stride,w,h,at:(x,y)=>data.readUInt32BE(y*stride+1+x*4)};
}
const mix=(a,b,t)=>[16,8,0].reduce((n,s)=>n+ (Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s),0);
let seed=5743;
const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
const plate=raster(384,416);
function pass({rect:r,oval:o,line:l,pixel:px,poly:p}) {
  for(let y=0;y<240;y++){
    const t=Math.floor(y/5)*5/240;
    r(0,y,384,1,mix(0x121631,0x6979ae,t));
  }
  for(let i=0;i<230;i++){
    const x=rand(384),y=rand(173);
    px(x,y,0xbce7ed);
    if(i%20===0){r(x-1,y,3,1,0x77bcd9);r(x,y-2,1,5,0x9ecfd9);px(x,y,0xffffff);}
  }
  for(let band=0;band<2;band++)for(let x=0;x<384;x+=2) {
    const tip=Math.round(85+band*14+Math.sin(x*.027+band)*19+Math.cos(x*.053)*6);
    const rise=15+rand(14)+Math.floor(10*Math.cos(x/23));
    for(let j=1;j<=rise;j++){
      const pos=x+j*.4,y=tip-j;
      const a=plate.at(Math.round(pos)%384,y)>>>8;
      r(pos,y,2,1,mix(a,band?0x65e3cf:0x468acd,(1-j/rise)*.58));
    }
  }
  o(247,102,27,27,0xd4e7ef);o(244,99,23,23,0xeaf4ef);
  for(let i=0;i<58;i++) {
    const x=rand(384),y=118+rand(44);
    r(x,y,15+rand(42),2,0x7487b0);r(x+8,y-2,16,2,0x8c9bbb);
  }
  function peak(x,y,w,b,dark,shadow,lit) {
    p(dark,x-w,b,x-w*.58,y+(b-y)*.57,x-w*.39,y+(b-y)*.45,x,y,x+w*.17,y+(b-y)*.2,x+w*.28,y+(b-y)*.23,x+w,b);
    p(shadow,x-w,b,x,y,x-5,y+31,x-w*.31,b,x-w*.45,b-14);
    p(lit,x-w*.56,y+(b-y)*.58,x,y,x+w*.15,y+(b-y)*.2,x+w*.06,y+(b-y)*.17,x+5,y+30,x-1,y+13,x-8,y+39,x-8,y+26,x-23,y+48,x-17,y+40);
    for(let i=0;i<26;i++){
      const u=rand(w*.7|0),v=Math.floor((b-y)*u/w);
      l(x-u,y+v+rand(9)+6,x-u-8,y+v+19,shadow,2);
    }
  }
  for(let i=0;i<10;i++) peak(i*46,113+rand(54),83,222,0x485a84,0x798cb2,0xc0d6df);
  for(const [x,y,w] of [[5,112,101],[86,85,120],[146,124,102],[319,95,115],[378,124,96]])
    peak(x,y,w,249,0x303f68,0x536e9a,0xa0bed3);
  r(0,225,384,191,0x587491);
  // A wind-scoured stair leads to a broken gate, flanked by two hooded gods.
  for(let i=0;i<10;i++){
    r(185-i*3,223+i*4,40+i*6,4,0x344c6c);
    r(185-i*3,223+i*4,40+i*6,1,0xa0c0d0);
  }
  const rock=0x20324e, edge=0x587695, snow=0xb6d5de;
  o(205,201,23,23,rock);r(182,200,47,24,rock);
  o(205,201,17,17,0x101f3c);r(188,201,35,22,0x101f3c);
  for(let i=0;i<=16;i++) {
    const a=i/16*Math.PI, x=205+21*Math.cos(a),y=200-21*Math.sin(a);
    r(x-1,y-2,3,4,i%2?edge:0x7495ac);
    if(i>2&&i<14)r(x-2,y-3,5,2,snow);
  }
  for(const side of [-1,1]){
    const x=205+side*40;
    p(rock,x-20,232,x-14,171,x-7,161,x-8,148,x,136,x+9,147,x+7,161,x+16,169,x+21,232);
    p(edge,x-17,231,x-14,171,x,161,x-7,181,x-4,188,x-8,228);
    p(0x405979,x+3,163,x+13,170,x+18,222,x+8,204);
    p(0x6786a2,x-9,152,x,135,x+9,150,x,145);
    p(0x101e38,x-6,151,x,145,x+5,151,x,163);
    r(x-4,152,3,1,0x7affed);r(x+2,152,2,1,0x7affed);
    l(x-14,171,x-4,164,snow,2);l(x+4,164,x+13,169,snow,2);
    for(const dir of [-1,1]){
      l(x+dir*6,147,x+dir*13,136,edge,3);l(x+dir*13,136,x+dir*13,128,snow,2);
      l(x+dir*14,175,x-1,188,rock,5);l(x+dir*12,175,x,186,edge,2);
    }
    r(x-1,166,3,51,0x7fa7b8);r(x-8,178,17,2,0xc59d6a);
    r(x-1,181,1,36,snow);r(x-20,226,41,3,edge);r(x-22,229,45,5,rock);
  }
  for(let y=184;y<223;y++) {
    const span=Math.min(16,Math.floor(Math.sqrt(y-184)*4));
    r(205-span,y,span*2,1,mix(0x182338,0x68c6ca,Math.floor((y-184)/3)/15));
  }
  l(205,190,205,212,0xbdfffa);l(200,201,210,201,0xdbffff);
  for(let i=0;i<4;i++)r(200-i*2,224+i*4,8+i*5,1,0x89e2df);
  function pine(x,y,height,deep,shade,top) {
    r(x-2,y-height,4,height,deep);
    for(let j=0;j<7;j++){
      const w=Math.round((.055+.022*j)*height),b=y-height+Math.round(height*(.18+.115*j));
      p(deep,x-w,b,x,b-height*.265,x+w,b,x,b-3);
      p(shade,x-w,b-2,x,b-height*.24,x+3,b-4);
      p(top,x-w,b-2,x,b-height*.254,x+4,b-height*.14,x-2,b-height*.17,x-4,b-6);
    }
  }
  for(let i=0;i<86;i++){
    const x=rand(384);if(Math.abs(x-205)<45)continue;
    pine(x,248+rand(21),24+rand(44),0x243b59,0x3e5976,0x91afc2);
  }
  for(let y=260;y<416;y++)r(0,y,384,1,mix(0x99b7ca,0x44597e,Math.floor((y-260)/8)/20));
  for(let i=0;i<560;i++){
    const y=260+rand(140);
    r(rand(384),y,3+rand(27),1+rand(2),y<296?0x8caac2:0x6a87a8);
  }
  for(const x of [6,34,72,97,304,358,382]) pine(x,292+rand(18),84+rand(67),0x10243b,0x21425a,0x93afc7);
  for(const x of [126,279]){
    r(x-5,252,11,45,rock);r(x-6,249,13,4,snow);r(x-4,254,2,39,edge);
    r(x-3,260,7,9,0xc66949);r(x-2,261,4,6,0xffd27a);r(x-1,262,2,4,0xfff3c5);
  }
  for(let i=0;i<110;i++){
    const x=rand(384),y=361+rand(61),w=7+rand(34);
    o(x,y,w,7+rand(14),0x223653);
    p(0x425878,x-w,y,x-6,y-16,x+w,y-6,x+w/2,y+2);
    p(0x94b2c7,x-w,y-1,x-5,y-17,x+w,y-8,x+4,y-8);
  }
  for(let x=0;x<384;x++)if(x<132||x>273) {
    const h=rand(12);l(x,390,x-5,360-h,0x172b46,2);
  }
}
pass(plate);
plate.save(root+"scenery/frostveil_peaks-combat.png");
const trail=raster(384,256);
for(let y=0;y<256;y++) for(let x=0;x<384;x++)trail.pixel(x,y,plate.at(x,Math.floor(y*1.32)+48)>>>8);
trail.save(root+"scenery/frostveil_peaks.png");

// The feet live on row 59. Each attack has a coil, reaching contact, weight transfer and recovery.
// The source coordinates are joints, so front feet and weapons can travel independently of the chest.
const ink=0x111931,deep=0x263552,mid=0x465882,steel=0x789bc1,pale=0xb7d9ec,white=0xeaffff;
const gold=0xeab666,bronze=0x855242,green=0x69ffdf,blue=0x318eb8,iris=0xb189ed;
function pose(name,k) {
  const img=raster(64,64),{poly:p,line:l,oval:o,pixel:dot,rect:r}=img;
  const down=k>=10&&k<14?k-9:0;
  const rush=[0,0,0,0,4,-7,-4,1,4,2,4,5,4,4,0][k];
  const dip=[0,-1,-2,-1,3,1,3,1,2,1,4,9,13,16,0][k];
  const star=(x,y,n,c)=>{
    l(x-n,y,x+n,y,c);l(x,y-n,x,y+n,c);r(x-1,y-1,3,3,white);
  };
  function gem(x,y,n,c=green) {
    p(ink,x,y-n-2,x+n+1,y,x,y+n+2,x-n-1,y);
    p(blue,x,y-n,x+n,y,x,y+n,x-n,y);
    p(c,x,y-n,x+1,y,x,y+n,x-n,y);
    l(x,y-n+1,x-1,y,white);
  }
  function tine(x,y,s,h) {
    const tip=x+s*5;
    for(const [color,n] of [[ink,3],[steel,2],[green,1]]) {
      l(x,y,x+s*6,y-5,color,n);
      l(x+s*6,y-5,tip,y-h,color,n);
      l(x+s*6,y-8,x+s*10,y-h+2,color,n);
      l(x+s*4,y-4,x+s*2,y-h+3,color,n);
    }
    dot(tip,y-h,white);
  }
  function leg(x,y,foot,z,front,wide) {
    const w=wide?6:3, knee=x+(front?-2:3),v=(z+y)/2;
    l(x-w/2,y,knee-w/2,v,ink,w+1);l(knee-w/2,v,foot-w/2,z-w,ink,w+1);
    l(x-w/2,y,knee-w/2,v,front?mid:deep,w-1);
    l(knee-w/2+1,v,foot-w/2+1,z-w,front?steel:mid,w-1);
    r(foot-w,z-3,w+3,4,ink);r(foot-w+1,z-2,w+1,2,front?steel:mid);
    if(wide){r(foot-w+1,z-5,w+1,2,gold);r(foot-w,z-2,2,1,pale);}
  }
  if(name==="rime_light"){
    const x=32+rush,y=Math.min(37,29+dip+down*2);
    if(down<3){
      for(const sign of [-1,1]){
        const end=x+sign*(k===5?19:15+Math.min(dip,4));
        p(ink,x,y+11,end,y-10,end+sign*3,y-17,end+sign*4,y-2,x+sign*10,y+9,x+sign*13,y+15);
        p(iris,x+sign*4,y+7,end+sign*2,y-13,end+sign*2,y-3,x+sign*9,y+7);
        l(x+sign*7,y+6,end+sign*2,y-9,pale);
        gem(x+sign*15,y+9,2,iris);
      }
      p(blue,x,y+23,x-8,y+10,x+6,y-3,x+7,y+12,x+1,y+15,x+5,y+20);
      gem(x,y,10);gem(x,y-14,4,iris);
      o(x-2,y,4,4,deep);star(x-3,y-1,k===5?6:2,white);
      r(x-1,y+11,2,6,green);
    }else for(let i=0;i<5;i++)gem(13+i*8,56-i%2*4,2,i%2?green:iris);
  } else if(name==="aurora_stag"||name==="firn_wolf"){
    const stag=name==="aurora_stag",stride=k===5?6:k===6?4:0;
    const x=32+rush,y=Math.min(50,(stag?36:43)+dip+down*2);
    const headX=Math.max(12,x-15+(down?2:0)),headY=Math.min(52,Math.max(stag?22:14,y-(stag?15:5)+(k===5?10:0)+down*4));
    if(!down) {
      leg(x-6,y+3,29-stride,59-stride,false,false);
      leg(x+8,y,39,59,false,false);
    }
    const tx=x+21,ty=y-6+(k%4);
    p(ink,x+7,y-4,tx,ty,tx+2,ty-4,tx+3,ty+3,x+19,y+6,x+9,y+4);
    p(stag?blue:steel,x+10,y-4,tx,ty+1,x+20,y+3,x+12,y+4);
    o(x,y,14,8,ink);o(x,y-1,13,6,stag?blue:mid);
    p(stag?0x246079:deep,x-13,y-4,x+11,y-5,x+6,y+7,x-7,y+6);
    l(x-6,y-6,x+9,y-7,pale,2);
    if(down<3) {
      leg(x-9,y,18-stride+down*4,59-stride, true,false);
      leg(x+10,y,49-down,59,true,false);
    } else {r(x-17,56,33,4,deep);r(x-14,57,15,2,mid);}
    l(headX-3,headY,x-12,y,ink,10);
    l(headX-2,headY,x-11,y,stag?steel:mid,8);
    l(headX-1,headY+1,x-10,y+4,pale,3);
    if(stag && down<3) {
      tine(headX+2,headY-4,-1,13);tine(headX+4,headY-5,1,14);
      star(headX+3,headY-13,3,gold);
    } else if(!stag && down<3) {
      for(let j=0;j<4;j++) {
        const a=x-12+j*5;
        p(ink,a-3,y-5,a+5,y-14+j,a+3,y-4);
        p(blue,a-2,y-5,a+4,y-12+j,a+1,y-4);
        l(a-1,y-5,a+4,y-12+j,pale);
      }
    }
    p(ink,headX-6,headY-4,headX+1,headY-6,headX+6,headY-11,headX+5,headY+4,headX-8,headY+8,headX-10,headY+3);
    p(stag?0x41949c:steel,headX-5,headY-3,headX+4,headY-6,headX+3,headY+3,headX-7,headY+6,headX-8,headY+3);
    l(headX-8,headY+3,headX-4,headY-3,white);
    r(headX-5,headY,5,2,ink);r(headX-4,headY,2,1,down>2?ink:stag?green:gold);
    r(headX-9,headY+4,4,2,ink);
    if(stride) r(headX-6,headY+6,2,2,white);
    for(let i=0;i<3;i++)gem(x-6+i*6,y-1+i%2,2,stag?green:pale);
  } else {
    const god=name==="skadiir", sent=name==="icebound", guard=!god&&!sent;
    const x=34+rush, y=Math.min(46,(god?33:guard?35:39)+dip+down*2);
    const h=god?15:guard?13:10, head=y-h, body=god?13:guard?10:14;
    const trim=god?gold:guard?green:pale;
    if(god||guard) {
      p(ink,x-5,y-7,x+12,y-8,x+22,53,x+14,58,x-10,55);
      p(god?0x51376c:0x1e5266,x,y-6,x+11,y-6,x+20,53,x+12,55,x-5,50);
      l(x+9,y-4,x+18,51,god?iris:blue,2);
    }
    if(down<3) {
      leg(x+6,y+5,44+down,59,false,true);
      leg(x-6,y+4,23-(k===5?5:0),59,true,true);
    } else {o(x-7,56,16,4,ink);r(x-20,55,17,3,steel);}
    p(ink,x-body,y-8,x+body,y-8,x+body-2,y+7,x+7,y+12,x-10,y+12);
    p(mid,x-body+2,y-7,x+body-2,y-6,x+7,y+10,x-8,y+10);
    for(let i=0;i<3;i++) {
      const row=y-7+i*5;
      p(deep,x-10,row,x+8,row,x+6,row+5,x-3,row+9,x-10,row+5);
      l(x-10,row,x-3,row+4,steel,2);l(x-3,row+4,x+7,row,blue);
    }
    gem(x-3,y,4,trim);
    for(const s of [-1,1]) {
      const a=x+s*body;
      o(a,y-4,6,7,ink);o(a,y-5,5,5,steel);
      p(deep,a-5,y-4,a+4,y-7,a+5,y+1,a-4,y+2);
      p(blue,a-5,y-6,a+s*5,y-(sent?18:13),a+4,y-6);
      l(a-4,y-6,a+s*5,y-(sent?18:13),white);
      l(a-4,y,a+4,y-2,trim);
    }
    const hx=x-4;
    o(hx,head,7,8,ink);o(hx,head,6,7,steel);
    p(deep,hx-6,head-1,hx,head-5,hx+6,head-1,hx+3,head+7,hx-4,head+7);
    l(hx-6,head,hx-3,head+1,down>2?ink:green,2);
    l(hx-1,head+1,hx+3,head,down>2?ink:green);
    if(god) {
      if(!down) {
        for(const s of [-1,1]) {
          l(hx+s*4,head-4,hx+s*11,head-8,bronze,3);
          l(hx+s*11,head-8,hx+s*12,head-12,gold,2);
          l(hx+s*4,head-4,hx+s*11,head-8,pale);
          gem(x+s*16,y-14,3,green);
        }
      }
      for(let i=-1;i<=1;i++) {
        const a=hx+i*4;
        p(bronze,a-3,head-5,a+i*4,head-13,a+2,head-5);
        l(a-2,head-5,a+i*4,head-13,gold);
      }
      gem(hx,head-6,3);l(hx+4,head+2,hx+1,head+10,pale,2);
      l(hx-5,head+3,hx-3,head+8,steel);
    } else if(guard) {
      p(ink,hx-5,head-6,hx+7,head-12,hx+11,head-9,hx+4,head-5);
      l(hx-3,head-6,hx+8,head-10,green,2);
    }
    const fistX=x-(k===5?16:k===4?9:15),fistY=y+(k===5?-6:k===4?-12:6);
    l(x-body-2,y-1,fistX-2,fistY,ink,6);
    l(x-body-2,y-1,fistX-2,fistY,mid,4);
    if(!sent) {
      const dx=k===5?-3:k===4?-4:down?12:1, dy=k===5?0:down?-5:k===4?-11:-19;
      const X=fistX+dx,Y=fistY+dy;
      l(fistX-dx*.75,Math.min(56,fistY-dy*.75),X,Y,ink,4);
      l(fistX-dx*.75+1,Math.min(56,fistY-dy*.75),X+1,Y,bronze,2);
      p(ink,X-5,Y,X,Y-9,X+6,Y-1,X,Y+8);
      gem(X,Y,5,god?green:gold);
      if(god) { l(X-6,Y+3,X-5,Y-5,pale,2); l(X+6,Y+3,X+7,Y-5,pale,2); }
    }
    o(fistX,fistY,sent?7:4,sent?7:4,ink);o(fistX,fistY,sent?6:3,sent?5:3,mid);
    l(fistX-3,fistY-1,fistX+1,fistY-3,trim,2);
    const a=x+body-3;
    o(a,y+6,6,8,ink);o(a,y+5,5,7,mid);gem(a,y+5,3);
    if(guard) {l(a+3,y-3,a+3,y+11,steel,2);l(a-5,y+3,a+4,y-2,pale);}
  }
  return img;
}
const names=["firn_wolf","rime_light","icebound","pass_guard","skadiir","aurora_stag"];
const review=raster(8*128,6*128);
review.rect(0,0,review.w,review.h,0x879db6);
for(const [row,name] of names.entries()){
  const atlas=raster(576,512);
  for(let k=0;k<15;k++) {
    const frame=pose(name,k);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const value=frame.at(x,y);
      if(!value)continue;
      if(x===0||x===63||y===0||y===63) throw Error("Clipped "+name+" "+k+" "+x+"/"+y);
      const col=value>>>8;
      atlas.rect((k%4)*144+x*2,Math.floor(k/4)*128+y*2,2,2,k===14?white:col);
      for(const [index,key] of [0,4,5,6,8,13,0,0].entries())if(k===key) {
        const lum=Math.round(.21*(col>>16)+.72*((col>>8)&255)+.07*(col&255));
        review.rect(index*128+x*2,row*128+y*2,2,2,index===6?ink:index===7?lum*65793:col);
      }
    }
  }
  atlas.save(root+"refined-pixel/enemies/"+name+"-v1.png");
}
review.save(evidence+"cast.png");
