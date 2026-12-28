// The last procession. Six original articulated figures at two atlas pixels per ink cell.
import {mkdirSync} from "node:fs";
import {raster} from "./pixel-raster.mjs";
import {packActors} from "./pack-actors.mjs";
const evidence="artifacts/worldtree/";
const root=process.argv.includes("--ship")?"apps/mobile/public/art/":evidence;
mkdirSync(root+"refined-pixel/enemies/",{recursive:true});
mkdirSync(evidence,{recursive:true});
const ink=0x100b16,shade=0x231629,iron=0x3e344a,edge=0x856879,bone=0xe6c398,
  red=0x932039,wine=0x51132a,ember=0xf64e31,oak=0x643333,brass=0xb86838,
  gold=0xffac49,white=0xfff0c5,ghost=0x96ebe0,jade=0x2d675f;
const names=["thorn_rat","wake_crow","briar_squire","gallows_knight","aldren","golden_hare"];
function pose(name,k){
  const img=raster(64,64),{oval:o,rect:r,poly:p,line:l,pixel:px}=img;
  const hit=k===5,wind=k===4,fall=k>=10&&k<=13?k-9:0;
  const x=32+[0,0,1,1,2,-4,-2,-1,3,2,2,1,0,0,0][k];
  const bob=[0,-1,-2,-1,-1,2,1,0,-1,1,0,0,0,0,0][k];
  function rod(a,b,u,v,t,c,h){
    l(a-t,b-t,u-t,v-t,ink,t*2+1);
    l(a-t+1,b-t+1,u-t+1,v-t+1,c,t*2-1);
    l(a-t+1,b-t+1,u-t+1,v-t+1,h);
  }
  function thorn(a,b,u,v,w,c=brass,h=bone){
    p(ink,a-w-1,b+1,u,v-2,a+w+1,b);
    p(c,a-w,b,u,v,a+w,b);
    l(a-w,b,u,v,h);
  }
  function gem(a,b,w,h,c,hi){
    p(ink,a-w-1,b,a,b-h-2,a+w+1,b,a,b+h+2);
    p(c,a-w,b,a,b-h,a+w,b,a,b+h);
    p(hi,a-w,b,a,b-h,a,b+h);
    px(a-1,b-1,white);
  }
  function skull(a,b,w,c){
    o(a,b,w+1,w,ink);o(a,b,w,w-1,c);
    r(a-w,b,w+1,w,ink);r(a-w+1,b+2,w-1,w-2,c);
    l(a-w,b-1,a-1,b,ink);l(a-w+1,b-2,a,b-1,white);
    if(fall<3){r(a-w+2,b,3,1,ember);px(a-w+2,b,white);}
    for(let i=0;i<2;i++)r(a-w+2+i*2,b+3,1,2,ink);
  }
  if(name==="thorn_rat"||name==="golden_hare"){
    const rare=name==="golden_hare", y=44+bob+fall*(rare?1.5:2);
    const c=rare?brass:iron, h=rare?gold:edge;
    if(rare){
      o(x+12,y-4,5,5,ink);o(x+12,y-4,4,4,bone);o(x+13,y-5,2,2,white);
    }else{
      const a=x+18,b=y-8+(wind?-6:hit?6:0);
      rod(x+8,y+1,a,y+3,1,red,red);rod(a,y+3,a+2,b,1,red,ember);
      l(a+2,b,a-3,b-4,red);px(a-3,b-4,gold);
    }
    for(const d of [1,-1]){
      const foot=x+d*8+(d<0&&hit?-4:0);
      rod(x+d*5,y+2,foot,58,2,shade,h);
      r(foot-4,58,7,3,ink);r(foot-3,58,5,1,bone);
    }
    if(rare){
      o(x+5,y-2,10,12,ink);o(x+5,y-2,9,11,c);
      o(x+6,y-2,6,9,h);o(x+5,y,6,7,c);
      l(x+9,y+2,x+10,56,brass,3);r(x+1,58,12,3,ink);r(x+2,58,10,2,bone);
      o(x-4,y+1,6,6,bone);
    }else{
      o(x+2,y,12,8,ink);o(x+3,y,10,7,c);
    }
    o(x+6,y-1,5,5,h);o(x+8,y,3,4,c);
    const a=x-9,b=y-(wind?6:hit?0:3);
    if(rare){
      for(const d of [-1,1]){
        const u=a+6+d*7+fall*4,v=b-22+fall*5+d*3;
        rod(a+d*2,b-2,u,v,2,brass,gold);l(a+d*2,b-2,u,v,white);
        if(!fall)gem(u,v,2,3,jade,ghost);
      }
    }else{
      for(let j=0;j<4;j++)thorn(x-5+4*j,y-4,x+4*j,y-11-j%2*4+fall*2,2,red,ember);
    }
    o(a,b,7,6,ink);o(a,b,6,5,h);
    if(!rare){o(a+3,b-5,4,4,ink);o(a+3,b-5,2,2,wine);}
    p(h,a-4,b-3,a-(rare?7:11),b+3,a,b+4);
    l(a-(rare?7:10),b+4,a-3,b+4,ink);
    if(fall<3){r(a-4,b-1,3,2,ink);px(a-4,b,rare?ghost:ember);}
    if(hit&&!rare)l(a-8,b+4,a-9,b+7,white);
    if(rare){
      gem(x-2,y+2,3,4,jade,ghost);
      l(a-5,b+2,a-10,b+1,bone);l(a-5,b+3,a-9,b+5,bone);
    }
  }else if(name==="wake_crow"){
    const y=35+bob+Math.round(fall*3.5);
    const lift=[-8,-13,-18,-12,-23,7,3,-4,-4,-7,0,3,2,1,-8][k];
    for(const d of [1,-1]){
      const u=x+d*(hit?15:11),v=y+lift;
      for(let j=0;j<4;j++){
        const a=u+d*(5-j),b=v+j*5-fall*3;
        p(ink,x,y+5,u,v-3,a,b,x+d*6,y+9);
        l(x+d*4,y+2,a,b,iron,2);l(x+d*4,y+2,a,b,j===0?bone:edge);
      }
      l(x+d*2,y+5,x+d*4,fall?59:y+10,gold);r(x+d*4-2,fall?59:y+10,4,1,brass);
    }
    for(let i=-1;i<=1;i++){
      const u=x+i*4;
      p(ink,u-3,y+3,u+3,y+3,u+i*2,57-Math.abs(i)*3);
      l(u-1,y+5,u+i*2,55-Math.abs(i)*3,iron);
    }
    o(x,y,7,10,ink);o(x,y,5,8,iron);gem(x,y+3,3,4,red,gold);
    o(x-4,y-8,6,5,ink);l(x-7,y-11,x-3,y-12,edge,2);
    p(brass,x-8,y-9,x-16,y-6,x-9,y-5);l(x-9,y-9,x-16,y-6,bone);
    if(!fall)r(x-7,y-8,3,1,ember);
    // A torn shroud trails from its talons, pooling as the wings fold.
    for(const d of [-1,1]){
      const u=x+d*4;
      l(u,Math.min(58,y+10),u+d*2,58,wine,2);
      l(u,Math.min(58,y+10),u+d*2,58,red);
    }
  }else{
    const boss=name==="aldren", knight=name==="gallows_knight";
    const y=(boss?28:knight?33:39)+bob+Math.round(fall*(boss?4.5:knight?4:3));
    const radius=boss?12:knight?9:6;
    const cloth=boss?red:knight?wine:jade, trim=boss?gold:knight?bone:ghost;
    const head=y-(boss?10:8);
    for(const d of [1,-1]){
      const a=x+d*(radius-1),foot=32+d*(radius-2);
      p(ink,x,y-4,a,y-3,a+d*5,59,x,53);
      p(cloth,x,y,a,y,a+d*3,56,x,50);
      l(a,y+1,a+d*3,56,brass);
      rod(x+d*3,y+7,foot,57,3,iron,edge);
      r(foot-4,57,8,4,ink);r(foot-3,57,6,2,brass);l(foot-2,57,foot,57,trim);
      if(boss){
        for(let i=0;i<3;i++){
          const u=x+d*(12+i*4),v=head-9+i*3+fall*2;
          rod(x+d*3,y,u,v+5,2,oak,brass);
          thorn(u,v+5,u+d*4,v-4,2,d<0?brass:oak,gold);
          if(!i)rod(u,v+5,u-d*3,v+1,1,oak,bone);
        }
      }
    }
    o(x,y+2,radius,radius,ink);o(x,y+1,radius-2,radius-2,iron);
    for(let i=0;i<3;i++){
      const v=y+1+i*3;
      for(const d of [-1,1])l(x,v+2,x+d*(radius-i-2),v,boss?brass:edge,2);
    }
    for(const d of [-1,1]){
      const u=x+d*radius;
      o(u,y-1,boss?6:4,5,ink);o(u,y-2,boss?5:3,3,boss?oak:iron);
      l(u-3,y-4,u+1,y-5,trim);thorn(u,y-3,u+d*2,y-9,2,cloth,brass);
      const hand=d<0?x-radius-(hit?8:wind?-2:3):u+1;
      const v=Math.min(d===1&&knight?51:54,y+(hit&&d<0?-1:wind&&d<0?-6:9));
      rod(u,y,hand,v,2,oak,brass);
      o(hand,v,3,3,ink);o(hand,v,2,2,iron);
      if(d<0){
        const tipX=hit?(boss?5:6):hand+(wind?10:-3),tipY=hit?v-2:v-(boss?12:13)+fall*3;
        rod(hand,v,tipX,tipY,1,edge,trim);
        if(boss||knight){
          gem(tipX,tipY,3,5,red,gold);
          l(hand-3,v-2,hand+3,v-2,brass);
          l(hand,v+2,hand+1,Math.min(v+10,59),brass);
        }else thorn(tipX,tipY+2,tipX-2,tipY-6,2,iron,trim);
      }else if(knight){
        p(ink,u-6,v-7,u+5,v-8,u+6,v+2,u,v+9,u-6,v+3);
        gem(u,v,5,7,oak,brass);gem(u,v,3,4,iron,bone);
      }
    }
    skull(x-1,head,boss?7:5,boss?bone:edge);
    if(boss||knight){
      r(x-7,head-5,13,2,brass);
      for(const d of [-1,0,1])thorn(x-1+d*4,head-5,x-1+d*6,head-10-(d?0:3)+fall,2,brass,trim);
    }else{
      l(x-6,head-4,x+1,head-7,jade,2);r(x+1,head-6,6,2,ghost);
    }
    gem(x,y+3,boss?4:2,boss?6:3,cloth,trim);
  }
  return img;
}
packActors({names,pose,root,evidence,ink,white});
