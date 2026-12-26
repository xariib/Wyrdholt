import { createServer } from 'vite';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const web=await createServer({root:resolve('apps/mobile'),logLevel:'error',server:{host:'127.0.0.1',port:0}});await web.listen();let browser;
try{
browser=await chromium.launch();const page=await browser.newPage({viewport:{width:960,height:640}});
await page.goto(`http://127.0.0.1:${web.httpServer.address().port}`);
const data=await page.evaluate(async()=>{
 const output={};document.body.replaceChildren();document.body.style.cssText='background:#243746;display:flex;flex-wrap:wrap;gap:12px;color:white;font:14px sans-serif';
 for(const name of ['lineup','warrior-gear','mage-gear','ranger-gear','monk-gear']){
  const image=new Image();image.src=`/art/refined-pixel/${name}-v1.png`;await image.decode();
  const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
  const rgba=ctx.getImageData(0,0,c.width,c.height).data;let zero=0,solid=0,partial=0;for(let i=3;i<rgba.length;i+=4){if(!rgba[i])zero++;else if(rgba[i]===255)solid++;else partial++;}
  output[name]={width:c.width,height:c.height,zero,solid,partial,corners:[...rgba.slice(0,4)],boxes:[]};
  const cols=name==='lineup'?4:8,rows=name==='lineup'?2:4;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   let left=c.width,top=c.height,right=-1,bottom=-1;
   for(let y=Math.floor(row*c.height/rows);y<Math.floor((row+1)*c.height/rows);y++)for(let x=Math.floor(col*c.width/cols);x<Math.floor((col+1)*c.width/cols);x++){
    if(rgba[(y*c.width+x)*4+3]<180)continue;left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
   }
   output[name].boxes.push({left,top,right,bottom});
  }
  if(name==='lineup')for(let n=0;n<4;n++){
   const box=output[name].boxes[n],w=box.right-box.left+1,h=box.bottom-box.top+1;
   const p=document.createElement('canvas');p.width=128;p.height=128;const pc=p.getContext('2d');pc.imageSmoothingEnabled=false;const height=[96,100,104,98][n],width=Math.round(w*height/h);
   pc.drawImage(image,box.left,box.top,w,h,64-Math.round(width/2),120-height,width,height);
   p.style.cssText='width:224px;height:224px;image-rendering:pixelated';document.body.append(p);
   output[name].boxes[n].normalized={width,height};
  }
 }
 return output;
});
writeFileSync('artifacts/refined-sheet-metrics.json',JSON.stringify(data,null,2));console.log(JSON.stringify(Object.fromEntries(Object.entries(data).map(([k,{boxes,...v}])=>[k,v])),null,2));
await page.screenshot({path:'artifacts/refined-native-bodies.png',fullPage:true});
}finally{await browser?.close();await web.close();}
