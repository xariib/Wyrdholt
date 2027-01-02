import { expect,it } from "vitest";
import {
  applyCommand, cloneProfile, crucibleWeekAt, dailyChestPlan, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave, PATH_DAY,
  replayCrucible, serializeSave, specialRewards, verifiedCompetition,
  type Command, type CrucibleSubmission, type Profile,
} from "@emberbound/game-core";
import { recordFieldWork } from "../src/progression/fieldMissions";
import { content,newProfile } from "./helpers";

const at=FIRST_FIELD_EVENT+16*3600_000;
const apply=(p:Profile,command:Command,time=at)=>applyCommand(p,content,command,{contentTimeMs:time});
function orders(p:Profile,time=at,n=6,specials?:1) {
  const limits=fieldMissionBoard(p,time).orders.filter(o=>o.daily && !o.claimed).slice(0,n);
  for(const order of limits) {
    recordFieldWork(p,time,order.work,order.target);
    const cmd={type:"claimFieldMission" as const,id:order.id,...(specials && {specials})};
    expect(apply(p,cmd,time).ok).toBe(true);
    expect(apply(p,cmd,time).ok).toBe(false);
  }
  return limits.length;
}
const chest=(p:Profile,time=at)=>apply(p,{type:"openDailyChest",day:Math.floor(time/PATH_DAY)},time);

it("offers the chest at completion and quotes just the missing claims in deadline order", () => {
  const p = newProfile(19);
  recordFieldWork(p, at, "supply");
  expect(dailyChestPlan(p,at)).toMatchObject({ready:false, completed:2, orderIds:[]});
  recordFieldWork(p, at, "channel", 2);
  const before = serializeSave(p,at);
  const plan = dailyChestPlan(p,at);
  expect(plan).toMatchObject({ready:true, completed:3, gold:90, points:30, sparks:0, orderIds:["d0_0","d0_1","d1_1"]});
  expect(serializeSave(p,at)).toBe(before);
  expect(apply(p, { type:"claimFieldMission", id:"d1_1", specials:1 }).ok).toBe(true);
  expect(dailyChestPlan(p,at)).toMatchObject({ready:true, gold:60, points:20, orderIds:["d0_0","d0_1"]});
});

it("drops paid credit at UTC midnight and retains only unexpired orders through their own deadlines", () => {
  const p = newProfile(42), midnight = FIRST_FIELD_EVENT + PATH_DAY;
  for (const work of ["supply", "channel", "salvage"] as const) recordFieldWork(p,at,work,2);
  for (const id of ["d0_0","d0_1"]) expect(apply(p,{type:"claimFieldMission", id, specials:1}).ok).toBe(true);
  expect(dailyChestPlan(p, midnight - 1)).toMatchObject({ready:true, orderIds:["d1_0"]});
  const next = dailyChestPlan(p,midnight);
  expect(next).toMatchObject({ready:true, gold:90, points:30, sparks:2, orderIds:["d1_0","d1_1","d2_0"]});
  expect(dailyChestPlan(p,midnight + PATH_DAY / 3)).toMatchObject({ready:false, completed:2});
  const reset = FIRST_FIELD_EVENT + 7 * PATH_DAY;
  for (const work of ["supply", "channel", "salvage"] as const) recordFieldWork(p,reset-1,work,2);
  expect(dailyChestPlan(p,reset-1).ready).toBe(true);
  expect(dailyChestPlan(p,reset)).toMatchObject({ready:false, completed:0});
});

it("preserves old journals, then rolls once on the third collected order with no UTC carry",()=>{
  const legacy=newProfile();
  orders(legacy,at,3);
  expect(legacy.special).toBeUndefined();
  expect(chest(legacy).ok).toBe(false);
  const p=newProfile(19);
  orders(p,at,2,1);
  expect(chest(p).ok).toBe(false);
  orders(p,at,1,1);
  const before=cloneProfile(p);
  expect(chest(p).ok).toBe(true);
  expect(chest(before).ok).toBe(true);
  expect(p).toEqual(before);
  const paid=serializeSave(p,at);
  const saved=parseSave(paid);
  if(!saved.ok)throw Error(saved.reason);
  expect(chest(saved.profile).ok).toBe(false);
  expect(serializeSave(saved.profile,at)).toBe(paid);
  expect(specialRewards(p,at+PATH_DAY)).toMatchObject({dayClaims:0,points:30});
  expect(chest(p,at+PATH_DAY).ok).toBe(false);
});
it("makes all 24 Sparks reachable with six daily orders and no dependency on a second mode",()=>{
  const p=newProfile(30);
  for(let i=0;i<14;i++){
    const t=at+i*PATH_DAY;
    expect(orders(p,t,6,1)).toBe(6);
    expect(chest(p,t).ok).toBe(true);
    expect(parseSave(serializeSave(p,t)).ok).toBe(true);
  }
  expect(p.special).toMatchObject({points:840,paid:5,eventSparks:24,opened:14});
  expect(p.elderSparks).toBe(24+p.special!.chestSparks);
  const tomorrow=at+14*PATH_DAY;
  expect(specialRewards(p,tomorrow)).toMatchObject({points:0,paid:0,dayClaims:0});
  orders(p,tomorrow,5,1);
  expect(p.special?.eventSparks).toBe(26);
  expect(parseSave(serializeSave(p,tomorrow)).ok).toBe(true);
  expect(verifiedCompetition(p,content,tomorrow)).toBe(true);
  p.special!.chestSparks+=2;
  p.elderSparks!+=2;
  expect(verifiedCompetition(p,content,tomorrow)).toBe(false);
});
it("repeats a weekly tournament free of charge and retains a verifiable prior week",()=>{
  const p=newProfile(702);
  p.createdAtWallMs=at;
  for (const t of [at,at+7*PATH_DAY]) {
    const input:CrucibleSubmission={classId:"warrior",week:crucibleWeekAt(t),choices:[]};
    for(let i=0;i<16;i++){
      const offer=replayCrucible(content,input);
      if(offer.status!=="choice")break;
      input.choices=[...input.choices,offer.offers[0]!];
    }
    const cmd={type:"submitCrucible" as const,input};
    expect(apply(p,cmd,t).ok).toBe(true);
    const saved=serializeSave(p,t);
    expect(apply(p,cmd,t).ok).toBe(true);
    expect(serializeSave(p,t)).toBe(saved);
    expect(parseSave(saved).ok).toBe(true);
    expect(verifiedCompetition(p,content,t)).toBe(true);
  }
  expect(p.special!.priorWeeks.length).toBe(1);
  expect(p.elderSparks).toBeLessThanOrEqual(16);
  p.crucible!.score.durationMs--;
  expect(verifiedCompetition(p,content,at+7*PATH_DAY)).toBe(false);
});
it("checks independent Daily Chest payouts over 512 character seeds",()=>{
  const counts={dust:0,stones:0,sparks:0};
  for(let seed=1;seed<=512;seed++){
    const p=newProfile(seed);
    orders(p,at,3,1);
    expect(chest(p).ok).toBe(true);
    const drop=p.special!.chest!;
    expect([drop.gold,drop.scrap]).toEqual([100,2]);
    for (const key of ["dust","stones","sparks"] as const) counts[key]+=Number(drop[key]>0);
  }
  expect(Math.abs(counts.dust/512-.5)).toBeLessThan(.08);
  expect(Math.abs(counts.stones/512-.2)).toBeLessThan(.06);
  expect(Math.abs(counts.sparks/512-.1)).toBeLessThan(.05);
});
