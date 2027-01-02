import { cloneProfile } from "../profile/clone";
import type { ElderClock, ElderId } from "@emberbound/shared-types";
import { elderRanks, validStudy } from "./research";
import { TEMPERED_COSTS, ASCENSION_COSTS, ascensionQuote, validAscension } from "./ascension";
import { deriveSeed, Prng } from "../math/prng";
import type { Profile } from "../profile/types";
import { ASCENSION_SAVE_SCHEMA_VERSION, ELDER_SAVE_SCHEMA_VERSION, ELDER_RESEARCH_SAVE_SCHEMA_VERSION } from "../rules/version";

const joint=[80,105,135,175,225,285];
const standard=[5,10,15,20,30,40,55,75,95,120,150,185,225,270,325,390,470,565,680,820];
const unlocks=[10,30,60,100,150,225,325,450,600,800];
// Legacy rates remain available for saved purchases and queued v1 commands.
const temperedUnlocks=[10,30,60,80,100,120,140,160,180,200];
const temperedRanks=[2,3,4,5,6,7,8,9,10,12,14,16,18,20,22,24,26,28,30,32];
const temperedSync=[10,14,18,22,26,30,34,38];
const economy:ElderId[]=["worldtree","treasure","starfall"];
function arm(name:string, powerLabel:string, secondaryLabel:string, start:number, min:number, stride:number,
  power:number, increment:number, duration:number, count=1, prices=standard) {
  return {name,powerLabel,secondaryLabel,start,min,stride,power,increment,duration,count,prices};
}

export const ELDER_ARMS={
  worldtree:arm("Worldtree's Blessing","XP & Mastery","Duration",90,30,5,5000,1000,10,1,[15,25,35,45,55,65,...joint]),
  treasure:arm("Treasure Rift","Ordinary loot","Duration",60,20,5,5000,1000,8,1,[...joint,345,420]),
  starfall:arm("Starfall","Meteor damage","Meteors",100,30,5,15000,2500,6,2,[5,10,15,20,25,30,40,55,...joint]),
  storm:arm("Stormcaller","Lightning damage","Chain hits",18,4,1,8500,1500,0,2),
  eclipse:arm("Eclipse Blade","Extra damage","Duration",45,12,3,3000,500,7),
  inferno:arm("Heart of the Inferno","Burn per second","Duration",36,10,2,2500,500,5),
  guardian:arm("Heartwood Guardian","Shield · max HP","Duration",50,12,2,2000,400,7),
  winter:arm("Winter's Grasp","Damage reduction","Duration",40,12,2,2000,300,7),
  blood:arm("Bloodreaver","Lifesteal","Duration",55,12,3,1000,200,7),
  pack:arm("Spirit Pack","Wolf damage","Wolves",48,10,2,6500,1250,0,2),
} satisfies Record<ElderId,ReturnType<typeof arm>>;
export const ELDER_IDS=Object.keys(ELDER_ARMS) as ElderId[];
export type ElderStep={id:ElderId;branch:"power"|"secondary"|"cooldown"};
type Level={power:number;secondary:number;cooldown:number;enabled:boolean;startMs:number;ascension?:number};
type Levels=Partial<Record<ElderId,Level>>;
export interface ElderState {
  tempered?:true;
  revision:number;
  owned:Levels;
  order:ElderId[];
  goal?:number;
  shield?:{activation:number;hp100:number};
}
export type ElderCommand={revision:number;temper?:true} & (
  | {action:"unlock";id:ElderId}
  | {action:"ascend";id:ElderId}
  | {action:"toggle";id:ElderId;enabled:boolean}
  | {action:"align";ids:ElderId[]}
  | {action:"plan";steps:ElderStep[];confirmBreak:boolean}
  | {action:"goal";amount:number}
);

const count=(n:unknown,max=Number.MAX_SAFE_INTEGER):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=max;
const known=(v:unknown):v is ElderId=>ELDER_IDS.includes(v as ElderId);
export const validElderIds=(v:unknown):v is ElderId[]=>Array.isArray(v)&&v.length<=10&&new Set(v).size===v.length&&v.every(known);
const zero=(startMs:number):Level=>({power:0,secondary:0,cooldown:0,enabled:true,startMs});
export function isElderCommand(value:unknown):value is ElderCommand {
  if(!value || typeof value!=="object" || Array.isArray(value))return false;
  const c=value as ElderCommand, size=Object.keys(c).length-(c.temper===true?1:0);
  if ("temper" in c && c.temper!==true)return false;
  if(!count(c.revision))return false;
  switch(c.action){
    case "ascend":case "unlock":return size===3 && known(c.id);
    case "goal":return size===3 && count(c.amount,99_999);
    case "toggle":return size===4 && known(c.id) && typeof c.enabled==="boolean";
    case "align":return size===3 && validElderIds(c.ids) && c.ids.length>=2;
    case "plan":return size===4 && typeof c.confirmBreak==="boolean" && Array.isArray(c.steps)
      && c.steps.length>0 && c.steps.length<=400 && c.steps.every(s=>s && known(s.id)
        && Object.keys(s).length===2 && ["power","secondary","cooldown"].includes(s.branch));
    default:return false;
  }
}

// Offers depend only on immutable character seed and the ordered purchase
// history. Saving and reloading, toggles, timers and UI visits cannot reroll.
function offer(seed:number,order:readonly ElderId[]) {
  const seen=new Set<ElderId>();
  let row:ElderId[]=[];
  for(let i=0;i<=order.length;i++){
    const prefix=order.slice(0,i);
    const pool=ELDER_IDS.filter(id=>!prefix.includes(id));
    const rng=new Prng(deriveSeed(seed,"elder/offers/v1/"+prefix.join("/")));
    row=i===4?economy.filter(id=>!seen.has(id)):[];
    for(const id of row) pool.splice(pool.indexOf(id),1);
    while(pool.length && row.length<3)row.push(pool.splice(rng.nextInt(pool.length),1)[0]!);
    row.forEach(id=>seen.add(id));
    if(i<order.length && !row.includes(order[i]!))return null;
  }
  return row;
}
export function elderOffers(p:Profile){return offer(p.masterSeed,p.elder?.order??[])??[];}
export function unlockCost(p:Profile){return (p.elder?.tempered?temperedUnlocks:unlocks)[p.elder?.order.length??0]??0;}
function cap(id:ElderId,branch:ElderStep["branch"]) {
  const a=ELDER_ARMS[id];
  return branch==="cooldown"?Math.ceil((a.start-a.min)/a.stride):branch==="power"?10:a.count>1?6:Math.min(8,a.min-a.duration);
}
function price(id:ElderId,branch:ElderStep["branch"],rank:number,tempered=false){
  if(tempered){
    if(branch!=="cooldown" || !economy.includes(id))return temperedRanks[rank]!;
    const afterSync=rank-(ELDER_ARMS[id].start-60)/5;
    if(afterSync>=0)return temperedSync[afterSync]!;
  }
  return branch==="cooldown"?ELDER_ARMS[id].prices[rank]!:standard[rank]!;
}
export function nextElderCost(id:ElderId,branch:ElderStep["branch"],levels:Levels,tempered=false){
  const rank=levels[id]?.[branch];
  return rank===undefined || rank>=cap(id,branch)?null:price(id,branch,rank,tempered);
}
export function elderClock(id:ElderId,levels:Levels,nowMs=0):ElderClock {
  const level=levels[id]??zero(0), spec=ELDER_ARMS[id];
  const periodMs=1000*Math.max(spec.min,spec.start-spec.stride*level.cooldown);
  const elapsed=Math.max(0,nowMs-level.startMs);
  const durationMs=Math.min(periodMs,1000*(spec.duration+(spec.count===1?level.secondary:0)));
  return { id,nextMs:periodMs-elapsed%periodMs,periodMs,
    ...(level.ascension && {ascension:level.ascension}),
    powerBp:spec.power+spec.increment*level.power,durationMs,
    count:spec.count+(spec.count===1?0:level.secondary),...(elapsed<periodMs && {fresh:true as const}) };
}

function activeClocks(p: Profile, levels: Levels, at: number) {
  return ELDER_IDS.filter(id => levels[id]?.enabled).map(id => {
    const clock = elderClock(id, levels, at);
    if (clock.ascension && p.elder?.tempered) clock.rootWard=true;
    if (p.library) {
      const ranks = elderRanks(p, id);
      if (ranks.some(Boolean)) clock.study = ranks;
    }
    return clock;
  });
}
export function elderClocks(p:Profile,at=p.clock.simulatedMs) {
  if(!p.elder)return [];
  const clocks=activeClocks(p,p.elder.owned,at);
  const shield=p.elder.shield, guard=clocks.find(c=>c.id==="guardian");
  if(shield && guard && !guard.fresh && at+guard.nextMs-guard.periodMs===shield.activation)guard.shield100=shield.hp100;
  return clocks;
}

export function remainingShield(p:Profile,clocks:readonly ElderClock[]|undefined,durationMs:number,left?:number){
  const guard=clocks?.find(c=>c.id==="guardian");
  if(!p.elder || !guard || left===undefined)return;
  const level=p.elder.owned.guardian;
  const since=durationMs-guard.nextMs;
  if(since<0 && guard.fresh)return;
  const activation=p.clock.simulatedMs-((since%guard.periodMs+guard.periodMs)%guard.periodMs);
  if(level?.enabled && level.startMs<activation)p.elder.shield={activation,hp100:left};
}

export function pinElder(p:Profile){
  const run=p.adventure.run;
  if(run?.phase==="fight")run.elder??=elderClocks(p,p.clock.simulatedMs-run.elapsedMs);
}

function gcd(a:number,b:number):number {while(b){const t=a%b;a=b;b=t;}return a;}
function lcm(a:number,b:number){return a/gcd(a,b)*b;}
function breaksAlignment(previous:ElderClock[],next:ElderClock[]){
  for(let i=0;i<previous.length;i++)for(let j=i+1;j<previous.length;j++){
    const a=previous[i]!,b=previous[j]!,c=next[i]!,d=next[j]!;
    if((a.nextMs-b.nextMs)%gcd(a.periodMs,b.periodMs)!==0)continue;
    if((c.nextMs-d.nextMs)%gcd(c.periodMs,d.periodMs)!==0 ||
       lcm(c.periodMs,d.periodMs)>lcm(a.periodMs,b.periodMs))return true;
  }
  return false;
}
export function elderPreview(p:Profile,steps:readonly ElderStep[]=[]){
  const levels:Levels={};
  for(const id of ELDER_IDS){
    const l=p.elder?.owned[id];
    if(l)levels[id]={...l};
  }
  const time=p.clock.simulatedMs;
  const previous=activeClocks(p,levels,time);
  let cost=0, error:string|undefined;
  for(const {id,branch} of steps){
    const amount=nextElderCost(id,branch,levels,p.elder?.tempered);
    if(amount===null){error="Arm unavailable or fully developed.";break;}
    cost+=amount;
    levels[id]![branch]++;
    if(branch==="cooldown")levels[id]!.startMs=time;
  }
  const clocks=activeClocks(p,levels,time);
  return {levels,cost,clocks,breaksSync:breaksAlignment(previous,clocks),error};
}

/** Apply the difference once against the same earned Spark ledger. Do not
 * move clocks, reset ranks or modify the original profile during a quote. */
export function temperedOffer(p: Profile) {
  if (p.elder?.tempered) return p;
  const quote: Profile = {...p, elder: {...(p.elder ?? {revision:0,owned:{},order:[]}), tempered:true}};
  quote.elderSparks = (p.elderSparks??0) + elderSpending(p) - elderSpending(quote);
  return quote;
}

export function elderCommand(p:Profile,input:ElderCommand):string|undefined {
  if(!p.special || !isElderCommand(input) || (p.elder?.revision??0)!==input.revision)return "Check your Elder Arms and balance.";
  if(input.temper && !p.elder?.tempered) {
    // Freeze an in-progress encounter at the pre-upgrade rules. Invalid or
    // duplicate purchases must not even change its snapshot.
    const draft=cloneProfile(p);
    pinElder(draft);
    const quote=temperedOffer(draft);
    const {temper:_,...command}=input;
    const error=elderCommand(quote,command);
    if(!error)Object.assign(p,quote);
    return error;
  }
  const state:ElderState=p.elder??{revision:0,owned:{},order:[]};
  const owned=state.owned,now=p.clock.simulatedMs;
  const balance=p.elderSparks??0;
  let cost=0;
  switch(input.action){
    case "ascend":{
      const {rank,cost:price,locked,affordable}=ascensionQuote(p,input.id);
      if(locked)return "Unlock all ten Elder Arms to ascend.";
      if(price===null)return "Already fully ascended.";
      if(!affordable)return "Not enough Elder Sparks.";
      pinElder(p);
      owned[input.id]!.ascension=rank+1;
      p.schema=Math.max(p.schema,ASCENSION_SAVE_SCHEMA_VERSION);
      cost=price;
      break;
    }
    case "unlock":
      cost=unlockCost(p);
      if(!cost || !elderOffers(p).includes(input.id) || balance<cost)return "Offer unavailable or not enough Elder Sparks.";
      pinElder(p);
      owned[input.id]=zero(now);
      state.order.push(input.id);
      break;
    case "toggle":{
      const level=owned[input.id];
      if(!level || level.enabled===input.enabled)return "Arm already changed.";
      pinElder(p);
      level.enabled=input.enabled;
      level.startMs=now;
      break;
    }
    case "align":
      if(input.ids.some(id=>!owned[id]?.enabled))return "Choose active arms.";
      pinElder(p);
      for(const id of input.ids)owned[id]!.startMs=now;
      break;
    case "goal":
      if(input.amount)state.goal=input.amount;else delete state.goal;
      break;
    case "plan":{
      const quote=elderPreview(p,input.steps);
      if(quote.error)return quote.error;
      if(quote.breaksSync && !input.confirmBreak)return "This purchase breaks a synchronization.";
      cost=quote.cost;
      if(balance<cost)return "Not enough Elder Sparks.";
      pinElder(p);
      state.owned=quote.levels;
      break;
    }
  }
  state.revision++;
  p.elder=state;
  p.elderSparks=balance-cost;
  p.schema=Math.max(p.schema,ELDER_SAVE_SCHEMA_VERSION);
}

export function elderSpending(p:Profile){
  const s=p.elder;
  if(!s)return 0;
  let total=(s.tempered?temperedUnlocks:unlocks).slice(0,s.order.length).reduce((sum,n)=>sum+n,0);
  for(const id of s.order) {
    const rank=s.owned[id]!.ascension;
    if(rank)total+=(s.tempered?TEMPERED_COSTS:ASCENSION_COSTS).slice(0,rank).reduce((sum,n)=>sum+n,0);
  }
  for(const id of s.order)for(const branch of ["power","secondary","cooldown"] as const){
    for(let i=0;i<s.owned[id]![branch];i++)total+=price(id,branch,i,s.tempered);
  }
  return total;
}
export function validClocks(clocks:unknown):clocks is ElderClock[] {
  return Array.isArray(clocks)&&clocks.length<=10&&new Set(clocks.map(c=>c?.id)).size===clocks.length&&clocks.every((c:ElderClock)=>{
    if(!c || !known(c.id) || !count(c.periodMs,100000) || !c.periodMs || !count(c.nextMs,c.periodMs) || !c.nextMs
      || !count(c.count,8) || !c.count || !count(c.powerBp,50_000) || !count(c.durationMs,c.periodMs)
      || (c.study!==undefined && !validStudy(c.study))
      || (c.rootWard!==undefined && (c.rootWard!==true || !c.ascension))
      || (c.ascension!==undefined && !validAscension(c.ascension))
      || (c.fresh!==undefined && c.fresh!==true) || (c.shield100!==undefined && (c.id!=="guardian" || !count(c.shield100))))return false;
    const a=ELDER_ARMS[c.id];
    const power=(c.powerBp-a.power)/a.increment;
    const cooldown=Math.ceil((a.start-c.periodMs/1000)/a.stride);
    const secondary=a.count===1?c.durationMs/1000-a.duration:c.count-a.count;
    if(!count(power,10)||!count(cooldown,cap(c.id,"cooldown"))||!count(secondary,cap(c.id,"secondary")))return false;
    const ref=elderClock(c.id,{[c.id]:{power,secondary,cooldown,enabled:true,startMs:0}});
    return c.periodMs===ref.periodMs&&c.durationMs===ref.durationMs&&c.count===ref.count;
  });
}
/** A frozen fight may predate a purchase, but may never refer to a stronger arm. */
export function validOwnedClocks(p:Profile,value:unknown) {
  return validClocks(value) && value.every(c=>{
    const owned=p.elder?.owned;
    if((c.rootWard&&!p.elder?.tempered)||!owned?.[c.id])return false;
    if (c.study) {
      const maximumStudy = elderRanks(p, c.id);
      if (c.study.some((rank, index) => rank > maximumStudy[index]!)) return false;
    }
    const maximum=elderClock(c.id,owned);
    return (c.ascension??0)<=(maximum.ascension??0) && c.powerBp<=maximum.powerBp && c.durationMs<=maximum.durationMs &&
      c.count<=maximum.count && c.periodMs>=maximum.periodMs;
  });
}
export function elderProblem(p:Profile){
  const s=p.elder,run=p.adventure?.run;
  if(run?.elder!==undefined && (!s||run.phase!=="fight"||!validOwnedClocks(p,run.elder)))return true;
  if(s===undefined)return (p.schema>=ELDER_SAVE_SCHEMA_VERSION && p.schema<=ELDER_RESEARCH_SAVE_SCHEMA_VERSION);
  if(!s || (s.tempered!==undefined && s.tempered!==true) || !p.special || p.schema<ELDER_SAVE_SCHEMA_VERSION || !count(s.revision) || !s.revision
    || !validElderIds(s.order) || !offer(p.masterSeed,s.order) || !s.owned || typeof s.owned!=="object" || Array.isArray(s.owned)
    || Object.keys(s.owned).length!==s.order.length || (s.goal!==undefined&&!count(s.goal,99999))
    || (s.shield!==undefined&&(!s.owned.guardian||!s.shield||!count(s.shield.activation,p.clock.simulatedMs)||!count(s.shield.hp100))))return true;
  let ascensions=0;
  const invalid=s.order.some(id=>{
    const level=s.owned[id];
    if(level?.ascension!==undefined) {
      if(p.schema<ASCENSION_SAVE_SCHEMA_VERSION || s.order.length!==ELDER_IDS.length || !validAscension(level.ascension))return true;
      ascensions+=level.ascension;
    }
    return !level || typeof level.enabled!=="boolean" || !count(level.startMs,p.clock.simulatedMs)
      || !count(level.power,cap(id,"power")) || !count(level.secondary,cap(id,"secondary"))
      || !count(level.cooldown,cap(id,"cooldown"));
  });
  return invalid || (ascensions>0 && s.revision<s.order.length+ascensions);
}
