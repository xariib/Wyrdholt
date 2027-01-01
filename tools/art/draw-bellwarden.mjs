// Original native-pixel expedition plate and articulated guardian. Rebuild with Node 24.
import {mkdirSync} from "node:fs";
import {mix,raster} from "./pixel-raster.mjs";
const out="apps/mobile/public/art/bellwarden/";
const review="artifacts/bellwarden/";
for (const dir of [out,review]) mkdirSync(dir,{recursive:true});
const ink=0x100f19,blue=0x20202f,slate=0x33394c,stone=0x575766,
  bark=0x412c32,umber=0x6e4033,ochre=0xa46336,brass=0xd59748,gold=0xfad37b,
  wine=0x682536,red=0xb83937,heat=0xff7946,ice=0x87fff2,white=0xfff1d5,
  sea=0x13303b,reed=0x165057,jade=0x268481,mint=0x55bea5;
let s=567;
const rand=n=>((s=(s*16807)%2147483647)%n);
const plate=raster(432,134);
function nave({pixel:dot,rect:r,line:l,oval:o,poly:p}) {
  for(let y=0;y<91;y++) r(0,y,432,1,mix(0x171629,0x699792,Math.floor(y/5)/18));
  for(let x=0;x<432;x+=11) {
    const y=30+rand(24);
    p(0x283345,x,y+12,x+4,y-8,x+9,y+12,x+9,77,x,77);
    r(x+4,y-9,1,6,0x303443);r(x+3,y+10,1,7,0x526265);
  }
  for(const x of [25,105,327,407]){
    r(x-5,0,10,75,0x252837);
    for(const d of [-1,1]){
      p(0x252837,x,0,x+40*d,0,x+26*d,8,x+12*d,27,x,58);
      l(x+6*d,43,x+13*d,27,0x495363);l(x+13*d,27,x+27*d,8,0x495363);
      r(x-8,43,17,3,slate);r(x-9,68,19,4,0x495363);
    }
    r(x-4,47,2,20,0x495363);
  }
  // Lancets and a twelve-petal rose echoed by the guardian's nimbus.
  for(const x of [164,188,216,244,268]){
    const y=x===216?13:Math.abs(x-216)===28?22:34;
    for(const [w,c] of [[13,slate],[10,blue],[7,0x39767c],[4,0x5ca7a1]]) {
      p(c,x,y-w,x-w,y+9,x-w,79,x+w,79,x+w,y+9);
    }
    for(let i=0;i<5;i++){
      r(x-5,y+7+i*10,10,1,0x2d4756);
      r(x+rand(9)-4,y+2+rand(30),2,3,mint);
    }
    r(x-1,y+7,2,56,slate);
  }
  const X=216,Y=21;
  for(const [rad,c] of [[33,blue],[30,stone],[29,slate],[27,blue],[25,0x243241]]) o(X,Y,rad,rad,c);
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6, a=Math.cos(t),b=Math.sin(t);
    const v=(x,y)=>[X+x*a-y*b,Y+x*b+y*a];
    p(i%3===0?0xc25a44:0x398783,...v(7,0),...v(17,4),...v(24,0),...v(17,-4));
    l(...v(13,0),...v(21,0),i%3===0?brass:mint);
    dot(...v(29,0),brass);
  }
  o(X,Y,9,9,blue);o(X,Y,7,7,ochre);o(X,Y,6,6,wine);
  p(gold,X,Y-6,X-3,Y,X,Y+7,X+3,Y);
  for(let y=46;y<=90;y++) for(let x=0;x<432;x++){
    const fog=Math.min(1,(y-46)/46);
    const light=Math.max(0,1-Math.abs(x-216)/160);
    dot(x,y,mix(plate.at(x,y)>>>8,0x75b9ad,fog*(.28+light*.61)));
  }
  for(const x of [52,132,300,380]){
    r(x-11,0,22,82,blue);r(x-8,0,4,75,slate);r(x+5,0,2,74,0x2d3042);
    for(const y of [16,54,76]){
      r(x-13,y,26,6,blue);r(x-13,y,23,1,stone);r(x-10,y+1,19,2,slate);
      r(x-13,y+4,26,2,ink);
    }
    for(const d of [-1,1]){
      p(blue,x+d*9,46,x+d*17,20,x+d*35,0,x,0);
      l(x+10*d,41,x+18*d,20,slate,2);
      l(x+18*d,20,x+36*d,0,slate,2);
    }
  }
  r(0,81,432,53,0x233541);
  for(let i=0;i<670;i++){
    const x=rand(432),y=81+rand(35);
    r(x,y,rand(14)+1,1,mix(blue,plate.at(x,80-rand(35))>>>8,rand(10)*.095));
  }
  for(const x of [17,77,152,280,355,415]){
    const h=14+rand(21);
    for(let i=0;i<h;i+=5){r(x-1,i,3,4,ink);dot(x,i+1,stone);dot(x,i+4,ink);}
    l(x,h-2,x,h+5,ink);
    o(x,h+7,9,9,0x47303a);o(x,h+7,6,7,0x843738);
    r(x-4,h+1,9,12,ink);r(x-2,h+3,5,8,heat);r(x-1,h+6,3,5,gold);
    r(x-5,h+2,11,1,ochre);r(x-5,h+11,11,1,ochre);
    l(x,h+13,x,h+17,ink);
    for(let i=0;i<9;i++)r(x-4+rand(7),82+rand(15),rand(7),1,i%2?umber:ochre);
  }
  // Pooled water catches the broken edges of the pier.
  r(0,103,432,31,ink);
  for(let j=0;j<4;j++)for(let x=(j%2)*18-36;x<432;x+=36){
    const y=103+j*7+rand(2);
    r(x,y,35,6,j>1?blue:slate);r(x,y,33,1,j>1?slate:stone);
    r(x+3,y+1,rand(26),1,j?slate:0x859191);
    for(let i=0;i<6;i++)r(x+rand(29),y+rand(6),rand(8),1,i%2?blue:ink);
  }
  for(let i=0;i<100;i++)r(rand(432),110+rand(23),rand(16),1,i%2?slate:0x273446);
}
nave(plate);plate.save(out+"nave.png");

const W=104,H=104;
// (56,100) remains on the pier. Wind, release, strike, follow-through,
// recover, recoil, broken knees and final wreck all have independent keys.
function pose(phase,k){
  const fig=raster(W,H);
  const {oval:o,rect:r,poly:p,line:l,pixel:px}=fig;
  const x=[56,61,57,45,46,52,60,55,50][k], y=[42,38,38,49,53,46,41,59,80][k];
  const down=k===8, fall=k>=7;
  const lit=phase===3?heat:ice;
  function rivet(a,b){o(a,b,2,2,bark);o(a,b,1,1,brass);px(a-1,b-1,gold);}
  function lip(a,b,w){
    r(a-w,b,2*w+1,4,ink);r(a-w,b,2*w,2,ochre);r(a-w+1,b,w,1,gold);
    r(a-w+3,b+1,5,1,brass);r(a+2,b,3,1,brass);r(a+w-4,b,3,1,reed);
  }
  function bell(a,b,w,h){
    const floor=b+h;
    for(const [z,c] of [[0,ink],[2,umber],[4,ochre]]) {
      p(c,a-w+z,floor,a-w+5+z,floor-7,a-w+7+z,b+5+z,a-5,b+z,
        a+4,b+z,a+w-7-z,b+5+z,a+w-5-z,floor-7,a+w-z,floor);
    }
    p(bark,a+5,b+2,a+w-7,b+6,a+w-4,floor-6,a+w-1,floor,a+5,floor);
    p(reed,a+6,b+6,a+w-8,b+8,a+w-6,floor-7,a+9,floor-6);
    p(brass,a-w+9,b+6,a-4,b+2,a-6,floor-5,a-w+7,floor-5);
    l(a-w+8,b+6,a-w+6,floor-8,gold);
    lip(a,b+5,w-6);lip(a,floor-5,w-3);lip(a,floor,w);
  }
  for(const d of [-1,1]){
    const a=56+16*d;
    p(ink,x+d*4,y+8,x+d*17,y+14,a+7,95,a+6,100,a-10,100,a-7,91);
    p(sea,x+d*8,y+13,x+d*15,y+15,a+4,96,a-5,95);
    if(!fall){
      o(a,80,8,8,ink);o(a,79,6,6,umber);o(a-1,78,4,4,ochre);rivet(a-2,77);
      lip(a,88,7);
    }
    r(a-9,94,16,6,ink);r(a-8,94,14,4,bark);r(a-7,94,7,2,ochre);
    l(a-10,97,a-6,94,brass);r(a+2,94,2,4,reed);
  }
  if(phase===3&&!fall){
    for(let i=0;i<13;i++){
      const t=(i-6)*Math.PI/10;
      const pt=(rad,d)=>[x+rad*Math.sin(t+d),y-rad*Math.cos(t+d)];
      p(ink,...pt(26,-.12),...pt(36,0),...pt(26,.12));
      p(red,...pt(27,-.08),...pt(34,0),...pt(27,.08));
      l(...pt(27,0),...pt(31,0),heat);
    }
  }
  // Ragged submerged mantle streaming behind the near arm.
  if(!down){
    p(ink,x+7,y-14,x+24,y-6,x+35,81,x+23,77,x+30,94,x-7,91,x-16,95,x-14,y+16);
    p(sea,x+8,y-10,x+21,y-6,x+33,78,x+19,72,x+27,91,x-12,89,x-10,y+8);
    p(reed,x+14,y-6,x+21,y+7,x+28,73,x+17,66,x+23,84);
    p(jade,x+20,y+2,x+17,y+4,x+28,70);
    p(reed,x-6,y+14,x+1,y+18,x-7,87,x-12,89);
    p(blue,x+5,y+18,x+16,88,x+4,84);
    p(reed,x+8,y+18,x+24,89,x+17,86);
    l(x-11,86,x+6,85,ochre);l(x+7,85,x+23,89,umber);
    for(let i=0;i<4;i++)r(x-7+i*6,84+i,2,3,i%2?jade:brass);
  }
  if(!down){
    // Far gauntlet pulls the bell rope.
    l(x-17,y-5,x-23,y+13,ink,10);l(x-16,y-4,x-22,y+12,bark,7);
    o(x-19,y+15,7,7,ink);o(x-20,y+14,5,5,ochre);lip(x-19,y+11,6);
    bell(x,y-14,21,34);
    const a=x-5;
    p(ink,a,y-3,a+7,y+6,a,y+17,a-7,y+6);
    p(jade,a,y,a+4,y+6,a,y+14,a-4,y+6);
    l(a,y+3,a,y+9,lit,2);px(a,y+4,white);
    for(const d of [-1,1]){
      const b=x+15*d;
      p(ink,b-10,y-4,b-4,y-14,b+6,y-12,b+13,y+1,b+3,y+6);
      p(umber,b-8,y-4,b-4,y-12,b+5,y-10,b+10,y,b+3,y+4);
      p(brass,b-8,y-4,b-3,y-12,b+5,y-10,b-1,y-7,b-4,y);
      l(b-4,y-11,b+4,y-10,gold);rivet(b+2,y-4);
    }
  }
  // Cathedral helm. The luminous visor closes on collapse.
  const a=down?32:x-5,b=down?81:y-19;
  bell(a,b-8,15,17);
  p(ink,a-10,b+3,a-4,b,a+6,b+1,a+8,b+10,a+2,b+18,a-7,b+15,a-10,b+9);
  p(slate,a+4,b+4,a+6,b+8,a+2,b+16,a-1,b+13);
  if(!down){l(a-9,b+5,a-7,b+6,lit,2);l(a-4,b+6,a+2,b+4,lit,2);px(a-3,b+7,white);}
  l(a-6,b+7,a-7,b+13,ochre);r(a-4,b+11,1,4,brass);
  for(const d of [-1,0,1]){
    const u=a+d*9,top=b-(d?12:16);
    p(ink,u-4,b-3,u+3*d,top,u+4,b-3);
    p(brass,u-2,b-4,u+3*d,top+3,u+2,b-4);
    l(u-1,b-5,u+2*d,top+4,gold);
  }
  if(phase===2&&!fall){
    for(const d of [-1,1]){
      const u=x+d*22;
      p(ink,u-11,y-6,u+6*d,y-24,u+10,y-9,u+9,y+10,u,y+22,u-10,y+12);
      p(brass,u-9,y-5,u+6*d,y-21,u+8,y-8,u+7,y+9,u,y+19,u-8,y+9);
      p(sea,u-7,y-4,u+6*d,y-16,u+6,y-6,u+5,y+8,u,y+16,u-6,y+8);
      p(jade,u-6,y-4,u+5*d,y-13,u,y+12);rivet(u,y-1);
    }
  }
  if(down){bell(70,78,22,18);rivet(65,87);}
  // Counterweighted bronze clapper. Swing turns about elbow and wrist.
  const u=[59,69,55,30,34,51,63,53,46][k],v=[68,55,45,64,76,71,66,79,91][k];
  const h=[23,40,25,11,15,20,28,21,14][k],j=[59,29,25,68,88,80,55,88,89][k];
  const elbow=down?85:y+15;
  if(!down){l(x+16,y+1,x+20,elbow,ink,10);l(x+17,y+1,x+21,elbow-2,umber,7);}
  l(x+20,elbow,u-3,v-3,ink,12);l(x+21,elbow+1,u-2,v-2,reed,9);
  l(x+20,elbow,u-3,v-4,brass,2);
  for(let i=1;i<=3;i++){
    const m=Math.round(u+(x+24-u)*i/4),n=Math.round(v+(elbow+5-v)*i/4);
    l(m-2,n-3,m,n+3,sea,2);l(m,n-3,m+1,n-1,jade);
  }
  l(u+7,v,h,j,ink,6);l(u+8,v+1,h,j+1,umber,3);l(u+8,v+1,h,j+1,brass);
  o(h,j,10,10,ink);o(h,j,8,8,umber);o(h-1,j-1,7,7,ochre);
  o(h,j,6,6,bark);o(h,j,4,4,down?blue:reed);o(h,j,2,2,down?slate:lit);
  l(h-8,j-3,h-4,j-7,gold,2);l(h+5,j+4,h+7,j+1,jade,2);
  o(u,v,8,8,ink);o(u,v,6,6,umber);
  for(let i=-1;i<2;i++){r(u-2+3*i,v-4,2,8,ochre);r(u-2+3*i,v-4,2,2,gold);}
  return fig;
}

function copy(to,from,u,v,scale=1){
  for(let y=0;y<from.h;y++)for(let x=0;x<from.w;x++){
    const c=from.at(x,y); if(c&255)to.rect(u+x*scale,v+y*scale,scale,scale,c>>>8);
  }
}
const sheet=raster(W*9,H*3),scene=raster(432,134*3),proof=raster(W*3*3,H*3*3);
for(let phase=1;phase<=3;phase++){
  const row=phase-1;
  copy(scene,plate,0,row*134);
  for(let k=0;k<9;k++){
    const frame=pose(phase,k);
    copy(sheet,frame,k*W,row*H);
    if(!k)copy(scene,frame,255,row*134+12);
    if([0,3,8].includes(k))copy(proof,frame,[0,3,8].indexOf(k)*W*3,row*H*3,3);
  }
}
sheet.save(out+"guardian.png");scene.save(review+"scene.png");proof.save(review+"keys.png");
const choir=raster(32,40);
{
  const {oval:o,poly:p,line:l,rect:r}=choir;
  p(ink,4,36,8,22,6,12,16,2,24,8,25,24,30,37,19,34,11,39);
  p(reed,6,34,10,22,9,13,16,4,22,9,23,25,28,34,18,31,11,37);
  p(jade,7,33,12,19,15,21,10,32);
  p(sea,14,34,17,20,19,21,20,31);
  o(14,15,8,7,ink);l(6,12,15,4,mint,2);l(7,11,16,6,white);
  r(9,14,3,2,ice);r(14,14,4,2,ice);
  l(6,20,15,24,brass,2);l(15,24,23,18,ochre,2);r(12,23,4,4,gold);
  r(12,27,3,3,ink);l(23,23,26,31,jade);
}
choir.save(out+"choir.png");
