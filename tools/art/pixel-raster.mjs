// Node 24 integer drawing surface for original campaign scenes and actor sheets.
import { crc32, deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
const u32 = n => { const b=Buffer.alloc(4); b.writeUInt32BE(n); return b; };
function chunk(name,bytes) {
  const part=Buffer.concat([Buffer.from(name),bytes]);
  return Buffer.concat([u32(bytes.length),part,u32(crc32(part))]);
}
export function raster(w,h) {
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
export const mix=(a,b,t)=>[16,8,0].reduce((n,s)=>n+ (Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s),0);
