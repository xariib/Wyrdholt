import {it,expect} from "vitest";
import {clanStock,contribution,huntResetAt} from "@emberbound/game-core";
import {emptySocialState} from "../src/social/state";
import {collect,ledger,recordClan,transact,weekView} from "../src/social/weekly";

const start=Date.UTC(2026,11,14);
const full={orders:16,wins:200,duties:5,elites:12,bosses:5};
function setup() {
  const state=emptySocialState();
  state.guilds.g={id:"g",name:"Oak",ownerId:"a",members:["a","b","idle"],invites:[],marks:60,expeditionTable:false,raids:[]};
  state.memberships={a:"g",b:"g",idle:"g"};
  for(const id of ["a","b"]) recordClan(state,id,start-1000,{wins:1});
  return {state,l:ledger(state,start)};
}
it("locks active targets, caps alternate routes and resolves one rollover payment",()=>{
  const {state,l}=setup();
  expect(l.size.g).toBe(2);
  expect(huntResetAt(l.week)).toBe(start+604800000);
  recordClan(state,"a",start,{...full,party:3,hunts:5});
  const view=(id:string)=>weekView(l,id,"g",new Map());
  expect(view("a")).toMatchObject({score:100,total:100,ready:60});
  expect(view("idle").ready).toBe(0);
  recordClan(state,"b",start,{wins:20});
  expect(view("b").ready).toBe(2);
  recordClan(state,"b",start,{orders:3});
  expect(view("b").ready).toBe(34);
  recordClan(state,"b",start,full);
  expect(view("b")).toMatchObject({ready:80,n:2,total:200});
  collect(l,"a");collect(l,"a");
  for(let i=0;i<2;i++) ledger(state,start+604800000);
  for(const id of ["a","b"]) expect(l.wallets[id]).toMatchObject({tokens:80,owedGold:120,owedScrap:12});
  expect(contribution({elites:6,hunts:1,party:1,bosses:5}).score).toBe(32);
  recordClan(state,"a",start,full);
  expect(view("a").score).toBe(0);
});
it("preserves a personal balance and rejects stale, duplicate and unaffordable purchases",()=>{
  const {state,l}=setup();
  for(const id of ["a","b"])recordClan(state,id,start,full);
  const input={quantity:1,serial:0,week:l.week,guildId:"g",offer:"gold",price:6};
  expect(transact(l,"a","g",input,"empty")).toBeUndefined();
  expect(transact(l,"a","g",{...input,offer:"claim"},"claim")).toBeDefined();
  const buy={...input,serial:1};
  for(const invalid of [{quantity:2},{week:l.week-1},{price:1},{serial:0},{offer:"fake"}])
    expect(transact(l,"a","g",{...buy,...invalid},"bad")).toBeUndefined();
  expect(transact(l,"a","g",buy,"one")).toBeDefined();
  expect(transact(l,"a","g",buy,"one")).toEqual({retry:true});
  expect(transact(l,"a","g",buy,"concurrent")).toBeUndefined();
  expect(transact(l,"a","g",{...buy,serial:2,price:10},"two")).toBeDefined();
  expect(transact(l,"a","g",{...buy,serial:3,price:10},"three")).toBeUndefined();
  state.memberships.a="other";
  recordClan(state,"a",start,full);
  expect(weekView(l,"a","other",new Map())).toMatchObject({locked:true,tokens:64,score:0});
  expect(state.guilds.g!.marks).toBe(60);
  expect(clanStock(l.week)).toHaveLength(10);
  expect(clanStock(l.week+8)[3]).not.toEqual(clanStock(l.week)[3]);
});
