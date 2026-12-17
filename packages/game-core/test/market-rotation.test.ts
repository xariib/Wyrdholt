import {expect,it} from "vitest";
import {FIRST_FIELD_EVENT as start,eventStock,fieldMissionBoard,parseSave,serializeSave,upgradeClassGearIfSafe,wardrobe} from "@emberbound/game-core";
import {fieldCommand,recordFieldWork,validFieldState} from "../src/progression/fieldMissions";
import {content,newProfile} from "./helpers";

it("carries a live balance, resets earning and stock, blocks duplicate, stale and incorrect prices",()=>{
  const p=newProfile(), now=start+8*86400000;
  for(const work of ["channel","supply","salvage","challenge","hunt","rift"] as const) recordFieldWork(p,now,work,100);
  expect(fieldMissionBoard(p,now).claimableSeals).toBe(768);
  expect(fieldCommand(p,{type:"claimFieldRewards",event:0,earned:0},now)).toBeUndefined();
  const buy={type:"buyFieldOffer",event:0,purchases:0,offer:"purse",price:12} as const;
  expect(fieldCommand(p,{...buy,price:1},now)).toBeTruthy();
  expect(fieldCommand(p,buy,now)).toBeUndefined();
  expect(fieldCommand(p,buy,now)).toBeTruthy();
  expect(fieldCommand(p,{...buy,purchases:1},now)).toBeTruthy();
  p.clock.lastSettledWallMs=now;
  delete p.fieldMissions!.carry;
  p.contentVersion=content.snapshot.previousChallengeCatalog!.contentVersion;
  upgradeClassGearIfSafe(p,content);upgradeClassGearIfSafe(p,content);
  expect(p.fieldMissions).toMatchObject({seals:756,purchases:1});
  const next=start+14*86400000;
  expect(fieldCommand(p,{...buy,purchases:1,price:20},next)).toBeTruthy();
  expect(fieldMissionBoard(p,next)).toMatchObject({earnedSeals:0,state:{seals:756,purchases:0}});
  expect(fieldCommand(p,{...buy,event:1},next)).toBeUndefined();
  expect(fieldCommand(p,buy,now)).toBeTruthy();
  expect(parseSave(serializeSave(p,next)).ok).toBe(true);
  expect(fieldMissionBoard(p,now).state.seals).toBe(744);
  delete p.fieldMissions!.carry;
  expect(fieldMissionBoard(p,next+14*86400000).state.seals).toBe(0);
});
it("all cosmetics equip, persist and come off independently",()=>{
  const p=newProfile();
  const now=start+50*86400000;
  p.fieldMissions=fieldMissionBoard(p,now).state;
  p.fieldMissions.collection=wardrobe.map(o=>o.id);
  for(const {id} of wardrobe) for(const equip of [true,false]){
    expect(fieldCommand(p,{type:"wearStyle",id,equip},now)).toBeUndefined();
    expect(p.fieldMissions.wearing?.includes(id)).toBe(equip);
    expect(parseSave(serializeSave(p,now)).ok).toBe(true);
  }
  expect(validFieldState({...p.fieldMissions,collection:["fake"]})).toBe(false);
  for(let i=0;i<8;i++)expect(eventStock(i)).toHaveLength(10);
  expect(fieldCommand(p,{type:"buyFieldOffer",offer:"smith",purchases:0,event:3,price:16},now)).toBeTruthy();
});
