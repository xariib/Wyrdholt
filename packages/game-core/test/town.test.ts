import { describe, it, expect } from "vitest";
import { applyCommand, BUILDING_IDS, COMPANION_IDS, PATH_DAY, parseSave, serializeSave,
  startGearHistory, startRun, settleOffline, townView, type Profile, type TownOrder } from "../src";
import { content, newProfile, setLevel } from "./helpers";

const friday=Date.UTC(2027,0,1);
function funded(){
  const p=newProfile(71,"warrior");
  p.gold=36_200_000;
  p.clock.lastSettledWallMs=friday;
  p.schema=13;
  p.adventure.zones.greenfields!.bestStage=20;
  startGearHistory(p,content);
  p.paths={revision:2700,waystones:900,wyrdsteel:0,misses:1,shrine:{},lastAt:friday,
    progress:{path:{wins:600,dailies:175,tiers:1,best:0,paidDay:friday/PATH_DAY-1,deeds:[]}}};
  return p;
}
type Fields<T> = T extends unknown ? Omit<T,"revision"|"classId"> : never;
function send(p:Profile,action:Fields<TownOrder>,at=friday,revision=p.paths?.revision??0){
  return applyCommand(p,content,{type:"town",input:{...action,revision,classId:p.character.activeClassId}},{contentTimeMs:at});
}
function restore(p:Profile){
  const read=parseSave(serializeSave(p,p.clock.lastSettledWallMs));
  if(!read.ok)throw Error(read.reason);
  return read.profile;
}
describe("Village construction and trade",()=>{
  it("uses a separate, repeatable daily draw for four classes at all UTC boundaries",()=>{
    for(const cls of ["warrior","mage","monk","ranger"])for(let seed=1;seed<=100;seed++){
      const p=newProfile(seed,cls,cls==="mage"?"monk":"mage");
      const before=serializeSave(p,0);
      const view=(ms:number)=>townView(p,content,friday+ms);
      expect(view(-1).offers).toHaveLength(4);
      const a=view(0);
      expect(a).toEqual(view(PATH_DAY-1));
      expect(a.offers).toHaveLength(6);
      expect(view(3*PATH_DAY-1).offers).toHaveLength(6);
      expect(view(3*PATH_DAY).offers).toHaveLength(4);
      const ids=a.offers.flatMap(x=>x.itemId?[x.itemId]:[]);
      expect(new Set(ids).size).toBe(4);
      for(const id of ids){
        const i=content.item(id);
        expect(i.ancient||i.uniqueEncounterId||i.pathId||i.signature||i.huntId||i.rarity==="mythic").toBeFalsy();
      }
      expect(serializeSave(p,0)).toBe(before);
    }
  });
  it("migrates a new character on first trade, rejects stale, repeated and forged offers",()=>{
    const p=newProfile();
    p.gold=200000;
    const {day,offers}=townView(p,content,friday);
    const {price,index,itemId}=offers[0]!;
    const quote={action:"trade" as const,price,index,itemId,day};
    expect(send(p,{...quote,price:1}).ok).toBe(false);
    expect(send(p,{...quote,itemId:offers[1]!.itemId}).ok).toBe(false);
    expect(send(p,quote,friday+PATH_DAY).ok).toBe(false);
    expect(send(p,quote).ok).toBe(true);
    const copy=restore(p);
    expect(copy.gold).toBe(200000-price);
    expect(townView(copy,content,friday).offers[index]!.sold).toBe(true);
    expect(send(copy,quote).ok).toBe(false);
    expect(send(copy,quote,friday,0).ok).toBe(false);
    expect(townView(copy,content,friday+PATH_DAY).offers[index]!.sold).toBe(false);
    expect(send(copy,{action:"build",id:"shrine"},friday-1).ok).toBe(false);
  });
  it("spends exactly 36 million Gold, caps all five buildings and preserves purchased expedition terms",()=>{
    const p=funded();
    const start=townView(p,content,friday);
    expect(send(p,{action:"supplies",price:start.stockPrice}).ok).toBe(true);
    for(const id of BUILDING_IDS){
      for(let i=0;i<5;i++)expect(send(p,{action:"build",id}).ok).toBe(true);
      expect(send(p,{action:"build",id}).ok).toBe(false);
    }
    const copy=restore(p);
    expect(copy.gold).toBe(200000-start.stockPrice);
    const now=townView(copy,content,friday);
    expect(now.stockPreview).toEqual({target:50,scrap:50});
    expect(now.supplies).toMatchObject({target:100,scrap:40,ready:false});
    expect(now.stockPrice).toBe(2000);
    expect(now.offers[3]!.scrap).toBe(start.offers[3]!.scrap!+10);
    expect(send(copy,{action:"collect"}).ok).toBe(false);
    copy.stats.victories+=100;
    expect(send(copy,{action:"collect"}).ok).toBe(true);
    expect(send(copy,{action:"collect"}).ok).toBe(false);
    expect(copy.forgeScrap).toBe(40);
    copy.adventure.zones.greenfields!.cleared=true;
    expect(townView(copy,content,friday).stockPrice).toBe(2500);
  });
  it("accounts for all twelve adoptions and leaves Farm outcomes unchanged",()=>{
    const p=funded();
    setLevel(p,40);
    function rewards(source:Profile){
      const temp=restore(source);
      startRun(temp,content,"greenfields","farm",0);
      return settleOffline(temp,content,friday+150000);
    }
    const normal=rewards(p);
    for(const id of COMPANION_IDS){
      expect(send(p,{action:"buyPet",id}).ok).toBe(true);
      expect(send(p,{action:"buyPet",id}).ok).toBe(false);
      expect(send(p,{action:"equipPet",id}).ok).toBe(true);
      expect(rewards(p)).toEqual(normal);
    }
    expect(restore(p).paths!.waystones).toBe(0);
    expect(send(p,{action:"equipPet",id:null}).ok).toBe(true);
    p.town!.companions.push("moonfox");
    expect(parseSave(serializeSave(p,friday)).ok).toBe(false);
  });
});
