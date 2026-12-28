// Shared by chapters VII and VIII. Frames are padded and clamped at authoring time.
import { raster } from "./pixel-raster.mjs";
export function packActors({names, pose, root, evidence, ink, white}) {
  const review=raster(8*128,names.length*128);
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
}
