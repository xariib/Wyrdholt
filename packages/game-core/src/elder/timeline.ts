import type { ElderClock } from "@emberbound/shared-types";
const WINDOW=900_000;

function gcd(a:number,b:number):number {while(b){const t=a%b;a=b;b=t;}return a;}

/** Each cooldown repeats forever, independently of whether a target exists.
 * Match the next clock against repeats of all previously matched clocks.
 * At most period / gcd repetitions are needed for a compatible offset. */
export function syncPreview(clocks:readonly ElderClock[]){
  if (clocks.some(c=>!Number.isSafeInteger(c.periodMs)||c.periodMs<1000||!Number.isSafeInteger(c.nextMs)||c.nextMs<0||c.nextMs>c.periodMs)) throw Error("Invalid Elder timeline");
  const timeline=clocks.map(c=>{
    const times:number[]=[];
    for(let t=c.nextMs;t<=WINDOW;t+=c.periodMs)times.push(t);
    return {id:c.id,times};
  });
  let firstMs:number|null=clocks[0]?.nextMs??null,intervalMs=clocks[0]?.periodMs??0;
  for(const clock of clocks.slice(1)){
    const factor=gcd(intervalMs,clock.periodMs);
    if(firstMs!==null){
      if((firstMs-clock.nextMs)%factor!==0)firstMs=null;
      else {
        while(firstMs<clock.nextMs || (firstMs-clock.nextMs)%clock.periodMs!==0)firstMs+=intervalMs;
      }
    }
    intervalMs=intervalMs/factor*clock.periodMs;
  }

  // Sweep half-open buff windows. A burst has zero duration even when it
  // activates together with another burst. Count ongoing windows at t=0.
  let overlapMs=0;
  if(clocks.length && clocks.every(c=>c.durationMs>0)){
    const points:{t:number;delta:number}[]=[];
    for(const c of clocks){
      for(let t=c.fresh?c.nextMs:c.nextMs-c.periodMs;t<WINDOW;t+=c.periodMs){
        if(t+c.durationMs<=0)continue;
        points.push({t:Math.max(t,0),delta:1},{t:Math.min(t+c.durationMs,WINDOW),delta:-1});
      }
    }
    let prev=0,active=0;
    for(const point of points.sort((a,b)=>a.t-b.t)){
      if(active===clocks.length)overlapMs+=point.t-prev;
      prev=point.t;
      active+=point.delta;
    }
  }
  return {firstMs,intervalMs,overlapMs,timeline};
}

export function economyAt(clocks:readonly ElderClock[]|undefined,durationMs:number){
  let xp=0,loot=0,mark=false;
  for(const c of clocks??[]){
    const elapsed=durationMs-c.nextMs;
    if((elapsed<0&&c.fresh) || (elapsed+c.periodMs)%c.periodMs>=c.durationMs)continue;
    if(c.id==="worldtree")xp=c.powerBp;
    if(c.id==="treasure")loot=c.powerBp;
    if(c.id==="starfall")mark=true;
  }
  return {xp:10000+(mark?xp*5/4:xp),loot:10000+(mark?loot*5/4:loot)};
}
