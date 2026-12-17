import { CHESTS, clanStock, contribution, huntResetAt, huntWeekAt, type ClanWeekView, type ClanWork, type WorldDelivery } from "@emberbound/game-core";
import type { SocialState } from "./state";

interface Wallet {
  tokens:number; serial:number; owned:string[]; purchases:Record<string,number>;
  owedGold:number; owedScrap:number; lastRequest?:string;
}
interface Member { guild:string; work:ClanWork; paid:number; claimed:number; departed?:true }
export interface Ledger {
  week:number; members:Record<string,Member>; wallets:Record<string,Wallet>; size:Record<string,number>;
  joined?:Record<string,number>; activity:Record<string,number>; founded:Record<string,number>;
}
function wallet(l:Ledger,id:string) {
  return l.wallets[id] ??= {tokens:0,serial:0,owned:[],purchases:{},owedGold:0,owedScrap:0};
}
function summary(l:Ledger,guild:string,id:string) {
  const member=l.members[id], n=l.size[guild]??1;
  const members=Object.entries(l.members).filter(([,m])=>m.guild===guild).map(([id,m])=>({id,score:contribution(m.work).score}));
  const total=members.reduce((s,m)=>s+m.score,0);
  const work=member?.guild===guild ? member.work : {};
  const {score,tokens}=contribution(work);
  const unlocked=score>=10 && !member?.departed ? CHESTS.filter(c=>total>=c.target*n).length : 0;
  const claimed=member?.guild===guild ? member.claimed : 0;
  const tiers=tokens-(member?.guild===guild ? member.paid : 0);
  const chests=CHESTS.slice(claimed,unlocked);
  return {n,members,total,work,score,claimed,tiers,chests,ready:tiers+chests.reduce((sum,c)=>sum+c.tokens,0)};
}
export function collect(l:Ledger,id:string) {
  const m=l.members[id];
  if (!m) return;
  const result=summary(l,m.guild,id);
  const w=wallet(l,id);
  w.tokens+=result.ready;
  m.paid+=result.tiers;
  m.claimed+=result.chests.length;
  for (const c of result.chests) { w.owedGold+=c.gold; w.owedScrap+=c.scrap; }
}
export function ledger(state:SocialState,now:number) {
  const week=huntWeekAt(now);
  const l:Ledger=state.weekly ??= {week,members:{},wallets:{},size:{},activity:{},founded:{}};
  if (week>l.week) {
    for (const id of Object.keys(l.members)) collect(l,id);
    for (const w of Object.values(l.wallets)) w.purchases={};
    l.members={}; l.size={}; l.week=week;
  }
  if (week<l.week) return l;
  for (const guild of Object.values(state.guilds)) {
    const start=huntResetAt(l.week-1);
    l.size[guild.id] ??= Math.max(1,Math.min(20,guild.members.filter(id=>(l.activity[id]??0)>=start-604800000 && (l.activity[id]??0)<start).length));
  }
  return l;
}
export function recordClan(state:SocialState,id:string,now:number,work:ClanWork) {
  const guild=state.memberships[id];
  if (!guild) return;
  const l=ledger(state,now);
  if (l.week!==huntWeekAt(now)) return;
  l.activity[id]=now;
  const existing=l.members[id];
  if (existing && existing.guild!==guild && contribution(existing.work).score>0) return;
  const m:Member=existing?.guild===guild ? existing : {guild,work:{},paid:0,claimed:0};
  delete m.departed;
  l.members[id]=m;
  for (const key of Object.keys(work) as (keyof ClanWork)[]) m.work[key]=Math.min(200,(m.work[key]??0)+(work[key]??0));
}
export function weekView(l:Ledger,id:string,guild:string,names:Map<string,string>):ClanWeekView {
  const w=wallet(l,id), member=l.members[id];
  const {n,score,work,claimed,members,total,ready}=summary(l,guild,id);
  return {week:l.week,resets:huntResetAt(l.week),tokens:w.tokens,n,score,total,ready,claimed,work,
    locked:!!member && member.guild!==guild && contribution(member.work).score>0,
    partial:(l.founded[guild]??0)>huntResetAt(l.week-1),
    members:members.map(m=>({name:names.get(m.id)??"Former member",score:m.score})),
    purchases:w.purchases,owned:w.owned,serial:w.serial};
}
export function transact(l:Ledger,id:string,guild:string,input:Record<string,unknown>,requestId:string) {
  const w=wallet(l,id);
  if (w.lastRequest===requestId) return {retry:true as const};
  if (l.week!==input.week || w.serial!==input.serial || input.guildId!==guild || input.quantity!==1) return;
  const delivery:WorldDelivery={id:requestId};
  if (input.offer==="claim") {
    if (l.members[id]?.guild!==guild || !summary(l,guild,id).ready) return;
    collect(l,id);
  } else {
    const offer=clanStock(l.week).find(o=>o.id===input.offer);
    if (!offer || w.owned.includes(offer.id)) return;
    const count=w.purchases[offer.id]??0;
    const price=offer.costs[count];
    if (!price || price!==input.price || price>w.tokens) return;
    w.tokens-=price;
    w.purchases[offer.id]=count+1;
    if (offer.style) {w.owned.push(offer.id);delivery.cosmetic=offer.id;}
    if (offer.gold) w.owedGold+=offer.gold;
    if (offer.scrap) w.owedScrap+=offer.scrap;
    if (offer.tonic) delivery.tonic=offer.tonic;
  }
  w.serial++; w.lastRequest=requestId;
  return {delivery};
}
