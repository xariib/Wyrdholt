import type { WorldEvent } from "@emberbound/game-core";

const light={
  bloodMoon:0xb81932, greatHunt:0xd98632, winterArrival:0x90dafa,
  fallingStars:0x312480, festival:0x622251, awakening:0x5ab766,
};

type PaintBox = (x:number,y:number,width:number,height:number,color:number,alpha?:number)=>void;
export function paintSeason(id:WorldEvent["id"],w:number,h:number,ground:number,t:number,box:PaintBox,village=false) {
  const night=id==="festival"||id==="fallingStars"||id==="bloodMoon";
  box(0,0,w,h,light[id],night ? .21 : .09);
  box(0,0,w,Math.floor(ground*.6),light[id],.07);
  if(id==="bloodMoon"){
    const x=Math.floor(w*(village ? .41 : .75)),y=Math.floor(ground*(village ? .05 : .33));
    for(let d=-15;d<=15;d++){
      const span=Math.floor(Math.sqrt(225-d*d));
      box(x-span,y+d,2*span+1,1,0xfd5265,.12);
      if(Math.abs(d)>9)continue;
      const edge=Math.floor(Math.sqrt(81-d*d));
      box(x-edge,y+d,2*edge+1,1,d>3?0xc7383f:0xfe6242,.92);
    }
    box(x-6,y-3,3,2,0xffac66);box(x-4,y-5,4,2,0xffac66);
    box(x-12,y+4,18,1,0x561935,.6);
  }
  const count=id==="festival"?7:id==="fallingStars"?9:id==="winterArrival"?40:id==="bloodMoon"?26:18;
  for(let i=0;i<count;i++){
    const n=(i*41+i*i*13+3), s=t+n, band=ground+14;
    const x=(n*31+Math.floor(i/2)*17)%w;
    const y=(n*37+Math.floor(t*(1+i%3)*.65))%band;
    const drift=Math.round(Math.sin(s*.37)*3);
    if(id==="festival"){
      const top=ground-(n*7+Math.floor(t*(2+i%2)/5))%band;
      const a=x+drift;
      box(a-3,top-2,7,9,0xff902e,.13);
      box(a-1,top-1,3,7,0x622436);
      box(a-2,top,5,4,0xe64626);
      box(a-1,top,3,4,0xff962d);
      box(a,top+1,1,3,0xfff298);
      box(a,top+6,1,2,0xffb836);
    }else if(id==="fallingStars"){
      const dx=(w+x-(t*4)%w)%w, dy=(3*t+n*5)%band;
      for(let a=1;a<6;a++)box(dx+a*2,dy-a,2,1,0xa6c8ff,.85-a*.12);
      box(dx,dy,2,1,0xfffcd3);box(dx,dy-1,1,3,0xc0eaff);
    }else if(id==="bloodMoon"){
      const drop=(n+t*7)%band;
      box(x,drop,1,4,0xfc7156,.55);box(x-1,drop+4,1,2,0xffab77,.8);
    }else if(id==="winterArrival"){
      box(x+drift,y,1+(i%6===0?1:0),1,0xf5ffff,.9);
      if(i%5===0)box(x+drift,y-1,1,3,0xbfecff,.85);
    }else{
      const a=(x+Math.floor(t*(id==="greatHunt"?2.2:.6)))%w;
      box(a,y+drift,2,1,id==="greatHunt"?0xd87428:0xf695b0);
      box(a+(s%6<3?1:-1),y+drift-1,2,1,id==="greatHunt"?0xffc566:0xffe6de);
    }
  }
}
