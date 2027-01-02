import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { villageLevel } from "./index";
import { styleFor } from "../progression/stock";
import { TOWN_SAVE_SCHEMA_VERSION } from "../rules/version";
import { ensureWorldProgress } from "../adventure/legends";
import { canDiscoverItem, createInstance } from "../items/inventory";
import { deriveSeed, Prng } from "../math/prng";
import { PATH_DAY } from "../paths/paths";

export const BUILDINGS = {
  blacksmith: {name:"Blacksmith",effect:"+2 Forge Scrap per market bundle"},
  marketplace: {name:"Marketplace",effect:"−3% Gold on market and merchant offers"},
  tavern: {name:"Tavern",effect:"+2 Forge Scrap per new expedition"},
  cartographer: {name:"Cartographer",effect:"10 fewer victories per new expedition"},
  shrine: {name:"Shrine",effect:"−4% Gold on Expedition Supplies"},
} as const;
export type BuildingId = keyof typeof BUILDINGS;
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const BUILD_COSTS = [50000,150000,500000,1500000,5000000] as const;
export const COMPANIONS = {
  moonfox:"Moonfox", emberWolf:"Ember Wolf", tinyTreant:"Tiny Treant", frostOwl:"Frost Owl",
  crystalBeetle:"Crystal Beetle", shadowLynx:"Shadow Lynx", goldenHare:"Golden Hare",
  ancientDragonling:"Ancient Dragonling", mushroomSprite:"Mushroom Sprite", stormRaven:"Storm Raven",
  lanternDeer:"Lantern Deer", starbornWisp:"Starborn Wisp",
} as const;
export type CompanionId = keyof typeof COMPANIONS;
export const COMPANION_IDS = Object.keys(COMPANIONS) as CompanionId[];
export const COMPANION_COST = 75;
export interface TownState {
  levels: Partial<Record<BuildingId,number>>;
  companions: CompanionId[];
  active?: CompanionId;
  market?: { day:number; sold:number };
  expedition?: { start:number; target:number; scrap:number };
}
export interface TownOffer { index:number; price:number; itemId?:string; scrap?:number; sold:boolean }
export type TownOrder = { revision:number; classId:string } & (
  | {action:"build";id:BuildingId}
  | {action:"buyPet";id:CompanionId}
  | {action:"equipPet";id:CompanionId|null}
  | {action:"trade";day:number;index:number;price:number;itemId?:string}
  | {action:"supplies";price:number}
  | {action:"collect"}
);
const count = (n:unknown):n is number => typeof n==="number" && Number.isSafeInteger(n) && n>=0;
const record = (v:unknown):v is Record<string,unknown> => !!v && typeof v==="object" && !Array.isArray(v);
const known = (list:readonly string[],id:unknown) => typeof id==="string" && list.includes(id);
const weekendDay = (day:number)=> [5,6,0].includes((day+4)%7);
const fail = (error:string)=>({ok:false as const,error});

export function isTownOrder(v:unknown):v is TownOrder {
  if (!record(v)||!count(v.revision)||!known(["warrior","mage","ranger","monk"],v.classId)) return false;
  const n=Object.keys(v).length;
  switch(v.action) {
    case "build": return n===4 && known(BUILDING_IDS,v.id);
    case "buyPet": return n===4 && known(COMPANION_IDS,v.id);
    case "equipPet": return n===4 && (v.id===null || known(COMPANION_IDS,v.id));
    case "supplies": return n===4 && count(v.price);
    case "collect": return n===3;
    case "trade": return count(v.day) && count(v.index) && v.index<6 && count(v.price)
      && (v.itemId===undefined?n===6:n===7 && typeof v.itemId==="string" && v.itemId.length<=128);
    default: return false;
  }
}

// Slots are shared across classes. Reading the market consumes no Adventure RNG.
export function townView(p:Profile,content:ContentIndex,now:number) {
  const day=Math.floor(now/PATH_DAY), weekend=weekendDay(day);
  const stage=villageLevel(p), cls=p.character.activeClassId;
  const levels=p.town?.levels, studies=p.library?.levels;
  const rank=(id:BuildingId)=>levels?.[id]??0;
  const discount=3*rank("marketplace")+2*(studies?.villageTrade??0);
  const price=(base:number,off=discount)=>Math.floor(base*(4+stage)*(100-off)/400);
  const taken=p.town?.market?.day===day?p.town.market.sold:0;
  const rng=new Prng(deriveSeed(p.masterSeed,"town/market/1/"+day));
  const candidates=[...content.items.values()].filter(item=>item.rarity!=="mythic" &&
    canDiscoverItem(item,cls,p.character.level)).sort((a,b)=>a.id<b.id?-1:a.id===b.id?0:1);
  const offers:TownOffer[]=[];
  for(let index=0;index<(weekend?6:4);index++){
    const sold=!!(taken&(1<<index));
    if(index===3 || index===5 || !candidates.length) {
      const amount=(index===5?40:18)+rng.nextInt(8);
      offers.push({index,sold,price:price(amount*(index===5?90:120)),scrap:amount+2*rank("blacksmith")});
      continue;
    }
    const preferred=index===4?"legendary":index===2?"epic":index===1?"rare":"uncommon";
    const choices=candidates.filter(item=>item.rarity===preferred);
    const pool=choices.length?choices:candidates;
    const picked=pool[rng.nextInt(pool.length)]!;
    candidates.splice(candidates.indexOf(picked),1);
    const base=picked.rarity==="legendary"?50000:picked.rarity==="epic"?16000:picked.rarity==="rare"?4500:1200;
    offers.push({index,sold,price:price(index===4?base*3/4:base),itemId:picked.id});
  }
  const trip=p.town?.expedition;
  const wins=trip?Math.min(trip.target,Math.max(0,p.stats.victories-trip.start)):0;
  const stockPreview={target:100-10*rank("cartographer"),
    scrap:40+4*stage+2*rank("tavern")+2*(studies?.expeditionStores??0)};
  return {day,weekend,offers,stockPrice:price(2500,4*rank("shrine")),stockPreview,
    ...(trip && {supplies:{wins,target:trip.target,scrap:trip.scrap,ready:wins===trip.target}})};
}

export function playTown(p:Profile,content:ContentIndex,input:TownOrder,now:number) {
  if(!isTownOrder(input)) return fail("Invalid Village order.");
  if(!count(now)||now<Math.max(p.createdAtWallMs,p.paths?.lastAt??0)) return fail("Check the device clock.");
  if(input.revision!==(p.paths?.revision??0)||!count(input.revision+1)) return fail("Wallet changed. Review your order.");
  if(input.classId!==p.character.activeClassId||p.pending?.activeClassId) return fail("Check your active class.");
  const t=p.town??{levels:{},companions:[]} as TownState;
  let gold=0,stones=0,scrap=0;
  let apply:()=>void;
  switch(input.action){
    case "build":{
      const level=t.levels[input.id]??0;
      if(level>=BUILD_COSTS.length) return fail("This building is complete.");
      gold=BUILD_COSTS[level]!;
      apply=()=>{t.levels[input.id]=level+1;};
      break;
    }
    case "buyPet":
      if(t.companions.includes(input.id))return fail("This companion has already joined.");
      stones=COMPANION_COST;
      apply=()=>{t.companions.push(input.id);};
      break;
    case "equipPet":
      if(input.id&&!t.companions.includes(input.id))return fail("Unlock this companion first.");
      if((t.active??null)===input.id) return fail("Already selected.");
      apply=()=>{
        if(!input.id) {delete t.active;return;}
        t.active=input.id;
        if(p.fieldMissions?.wearing) p.fieldMissions.wearing=p.fieldMissions.wearing.filter(id=>styleFor(id)?.style!=="familiar");
      };
      break;
    case "trade":{
      const {offers,day}=townView(p,content,now);
      const offer=offers[input.index];
      if(!offer||offer.sold||input.day!==day||offer.price!==input.price||offer.itemId!==input.itemId)
        return fail("Offer changed or sold. Check today's market.");
      gold=offer.price;
      scrap=offer.scrap??0;
      if(offer.itemId&&(!count(p.stats.itemsFound+1)||!count(p.inventory.nextInstanceId+1))) return fail("Inventory full.");
      apply=()=>{
        if(offer.itemId){createInstance(p,offer.itemId,{isNew:true});p.stats.itemsFound++;}
        if(t.market?.day!==day)t.market={day,sold:0};
        t.market.sold|=1<<offer.index;
      };
      break;
    }
    case "supplies":{
      const {stockPrice,stockPreview}=townView(p,content,now);
      if(t.expedition||stockPrice!==input.price)return fail("Check your supplies.");
      gold=stockPrice;
      apply=()=>{t.expedition={...stockPreview,start:p.stats.victories};};
      break;
    }
    case "collect":{
      const {supplies}=townView(p,content,now);
      if(!supplies?.ready)return fail("No expedition ready.");
      scrap=supplies.scrap;
      apply=()=>{delete t.expedition;};
      break;
    }
  }
  if(p.gold<gold)return fail("Not enough Gold.");
  if((p.paths?.waystones??0)<stones)return fail("Not enough Waystones.");
  if(!count((p.forgeScrap??0)+scrap))return fail("Forge Scrap full.");
  ensureWorldProgress(p,content);
  p.town=t;
  apply();
  p.gold-=gold;
  if(scrap)p.forgeScrap=(p.forgeScrap??0)+scrap;
  p.paths!.waystones-=stones;
  p.paths!.revision++;
  p.paths!.lastAt=now;
  p.schema=Math.max(p.schema,TOWN_SAVE_SCHEMA_VERSION);
  return {ok:true as const,queued:false};
}

export function townProblem(p:Profile):boolean {
  const town=p.town;
  if(town===undefined)return false;
  if(!record(town)||!p.paths||!p.gearHistory||p.schema<TOWN_SAVE_SCHEMA_VERSION||
    !record(town.levels)||!Array.isArray(town.companions)||
    !Object.entries(town.levels).every(([id,n])=>known(BUILDING_IDS,id)&&count(n)&&n>=1&&n<=5)||
    town.companions.length>COMPANION_IDS.length||new Set(town.companions).size!==town.companions.length||
    !town.companions.every(id=>known(COMPANION_IDS,id))||
    (town.active!==undefined&&(!town.companions.includes(town.active)||
      !Array.isArray(p.fieldMissions?.wearing??[])||p.fieldMissions?.wearing?.some(id=>styleFor(id)?.style==="familiar")))) return true;
  const {market,expedition}=town;
  if(market!==undefined&&(!record(market)||!count(market.day)||
    market.day>Math.floor(p.paths.lastAt/PATH_DAY)||market.day<Math.floor(p.createdAtWallMs/PATH_DAY)||
    !count(market.sold)||market.sold<1||market.sold>(weekendDay(market.day)?63:15)))return true;
  if(expedition!==undefined){
    if(!record(expedition)||!count(expedition.start)||expedition.start>p.stats.victories||
      !count(expedition.target)||expedition.target%10||expedition.target>100||
      expedition.target<100-10*(town.levels.cartographer??0)||
      !count(expedition.scrap)||expedition.scrap%2||expedition.scrap<40||
      expedition.scrap>40+4*villageLevel(p)+2*(town.levels.tavern??0)+2*(p.library?.levels.expeditionStores??0)) return true;
  }
  return false;
}
