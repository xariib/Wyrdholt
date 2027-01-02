import type { RelicId, RuneId } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { deriveSeed, Prng } from "../math/prng";
import { PATH_IDS, PATHS, type PathId } from "../paths/catalog";
import { pathUnlocked } from "../paths/paths";
import type { Profile } from "../profile/types";
import { RELIC_SAVE_SCHEMA_VERSION } from "../rules/version";
import { socketCapacity } from "./awakening";
import { canUseItem, findInstance } from "./inventory";
import { isRelic, isRune, RUNE_IDS, RUNEWORDS, runeword, validRunes } from "./runestones";
import { pinRelicGear, validRelicPin, validSavedRelics } from "./relicGear";

export const RELIC_PRICES = { relic:150, compass:25, map:15, mapGold:50000 } as const;

export interface TreasureMap {
  id: PathId;
  /** Only routes actually open when the map was bought participate in its draw. */
  open: PathId[];
  wins: number;
  target?: RuneId;
}
export interface RelicState {
  owned: RelicId[];
  active: Partial<Record<string,RelicId>>;
  compass?: true;
  finds: RuneId[];
  words: string[];
  map?: TreasureMap;
  /** At most 24 completed searches. A victory can fund a single map only. */
  history: TreasureMap[];
}

export type RelicOrder = { revision:number; classId:string } & (
  | { action:"buy"; id:RelicId }
  | { action:"equip"; id:RelicId|null }
  | { action:"compass"|"claim" }
  | { action:"map"; target?:RuneId }
  | { action:"socket"|"unsocket"; copyId:number; rune:RuneId }
);

const object = (v:unknown): v is Record<string,unknown> => !!v && typeof v==="object" && !Array.isArray(v);
const count = (v:unknown): v is number => typeof v==="number" && Number.isSafeInteger(v) && v>=0;
const fail = (error:string) => ({ok:false as const,error});

export function isRelicOrder(v:unknown): v is RelicOrder {
  if (!object(v) || !count(v.revision) || typeof v.classId!=="string" ||
    !["warrior","mage","ranger","monk"].includes(v.classId)) return false;
  const n=Object.keys(v).length;
  switch (v.action) {
    case "buy": return n===4 && isRelic(v.id);
    case "equip": return n===4 && (v.id===null || isRelic(v.id));
    case "claim": case "compass": return n===3;
    case "map": return v.target===undefined ? n===3 : n===4 && isRune(v.target);
    case "socket": case "unsocket": return n===5 && count(v.copyId) && v.copyId>0 && isRune(v.rune);
    default: return false;
  }
}

export function availableRunes(p:Profile, id:RuneId) {
  const owned = p.relics?.finds.filter(r=>r===id).length ?? 0;
  return owned - p.inventory.instances.reduce((n,copy)=>n+Number(!!copy.runes?.includes(id)),0);
}

/** Draw from the least numerous types. Each cycle of eight finds has no
 * duplicates, even if a Compass owner picks all of their targets manually. */
function targets(finds:readonly RuneId[]):RuneId[] {
  if (finds.length >= RUNE_IDS.length * 3) return [];
  const taken = finds.slice(finds.length - finds.length % RUNE_IDS.length);
  return RUNE_IDS.filter(id=>!taken.includes(id));
}
export function mapTargets(p:Profile) { return targets(p.relics?.finds ?? []); }

function draw<T>(p:Profile, label:string, index:number, options:T[]):T {
  return options[new Prng(deriveSeed(p.masterSeed,"treasure/1/"+label+"/"+index)).nextInt(options.length)]!;
}

export function mapQuest(p:Profile) {
  const m = p.relics?.map;
  if (!m) return;
  const ready = (p.paths?.progress[m.id]?.wins ?? 0) > m.wins;
  return { id:m.id, ready, ...(m.target && { target:m.target }), hint:ready ? "The cache is open. Collect your Runestone."
    : "Win " + PATHS[m.id].name + " on any difficulty." };
}

/** Free and purchased maps use exactly the same draw and victory baseline. */
export function prepareTreasureMap(p:Profile, s:RelicState, target?:RuneId) {
  const open = PATH_IDS.filter(id => pathUnlocked(p,id));
  const id = draw(p,"route",s.finds.length,open);
  s.map = {id,open,wins:p.paths!.progress[id]?.wins??0,...(target && {target})};
}

export function relicQuote(p:Profile, content:ContentIndex, order:RelicOrder) {
  if (!isRelicOrder(order)) return fail("Invalid relic order.");
  if (!p.paths || !p.gearHistory) return fail("Earn Waystones in the Four Paths first.");
  if (p.paths.revision!==order.revision || !count(order.revision+1)) return fail("Your wallet changed. Check this order.");
  if (p.pending?.activeClassId || p.character.activeClassId!==order.classId) return fail("Check your active class.");
  const s = p.relics;
  let waystones=0,gold=0;
  switch (order.action) {
    case "buy":
      if (s?.owned.includes(order.id)) return fail("You already own this relic.");
      waystones=RELIC_PRICES.relic;
      break;
    case "equip":
      if (order.id && !s?.owned.includes(order.id)) return fail("Acquire this relic first.");
      if ((s?.active[order.classId] ?? null)===order.id) return fail("This relic selection is already active.");
      break;
    case "compass":
      if (s?.compass) return fail("Your Enchanted Compass is permanent.");
      if ((s?.finds.length ?? 0) + Number(!!s?.map)>=23 || !PATH_IDS.some(id=>pathUnlocked(p,id)))
        return fail("No future map needs a Compass.");
      waystones=RELIC_PRICES.compass;
      break;
    case "map":
      if (s?.map) return fail("Finish the current Treasure Map first.");
      if (!PATH_IDS.some(id=>pathUnlocked(p,id))) return fail("Unlock a Challenge first.");
      if (!mapTargets(p).length) return fail("You own every Runestone.");
      if (order.target && (!s?.compass || !mapTargets(p).includes(order.target)))
        return fail("Use a Compass to choose a missing stone in this set.");
      waystones=RELIC_PRICES.map;
      gold=RELIC_PRICES.mapGold;
      break;
    case "claim":
      if (!mapQuest(p)?.ready) return fail("Complete the marked Challenge first.");
      break;
    case "socket":
    case "unsocket": {
      const copy=findInstance(p,order.copyId);
      const item=copy && content.items.get(copy.baseId);
      if (!item || !copy || !socketCapacity(item,copy)) return fail("Choose Legendary, Mythic or Awakened gear.");
      if (order.action==="unsocket") {
        if (!copy.runes?.includes(order.rune)) return fail("That stone is no longer set here.");
        break;
      }
      if (!canUseItem(item,order.classId,copy)) return fail("Choose gear for the active class.");
      if ((copy.runes?.length ?? 0)>=socketCapacity(item,copy)) return fail("No empty socket on this copy.");
      if (copy.runes?.includes(order.rune)) return fail("Use different stones on the same item.");
      if (!availableRunes(p,order.rune)) return fail("Find a free stone or remove one from another copy first.");
      break;
    }
  }
  if (p.paths.waystones<waystones) return fail("Not enough Waystones.");
  if (p.gold<gold) return fail("Not enough Gold.");
  return {ok:true as const,waystones,gold};
}

export function playRelic(p:Profile, content:ContentIndex, order:RelicOrder, at:number) {
  const quote=relicQuote(p,content,order);
  if (!quote.ok) return quote;
  const wallet=p.paths!;
  if (!count(at) || at<wallet.lastAt || at<p.createdAtWallMs) return fail("Check the device clock.");
  const s:RelicState=p.relics ??= { owned:[],active:{},finds:[],history:[],words:[] };
  switch (order.action) {
    case "buy": s.owned.push(order.id); break;
    case "equip":
      pinRelicGear(p);
      if (order.id) s.active[order.classId]=order.id;
      else delete s.active[order.classId];
      break;
    case "compass": s.compass=true; break;
    case "map": {
      prepareTreasureMap(p,s,order.target);
      break;
    }
    case "claim": {
      const m=s.map!;
      s.finds.push(m.target ?? draw(p,"rune",s.finds.length,mapTargets(p)));
      s.history.push(m);
      delete s.map;
      if (p.firstDays?.mapIndex === s.history.length) prepareTreasureMap(p,s);
      break;
    }
    case "socket":
    case "unsocket": {
      const copy=findInstance(p,order.copyId)!;
      if (Object.values(p.equipment).includes(copy.id)) pinRelicGear(p);
      const runes=order.action==="socket" ? [...copy.runes??[],order.rune] : copy.runes!.filter(id=>id!==order.rune);
      if (runes.length) copy.runes=runes;
      else delete copy.runes;
      const word=runeword(runes);
      if (word && !s.words.includes(word.id)) s.words.push(word.id);
      break;
    }
  }
  p.gold-=quote.gold;
  wallet.waystones-=quote.waystones;
  wallet.revision++;
  wallet.lastAt=at;
  p.schema=Math.max(p.schema,RELIC_SAVE_SCHEMA_VERSION);
  return {ok:true as const,queued:false};
}

export function relicSpending(s?:RelicState) {
  return s ? s.owned.length*RELIC_PRICES.relic + Number(!!s.compass)*RELIC_PRICES.compass
    + (s.finds.length+Number(!!s.map))*RELIC_PRICES.map : 0;
}

/** Re-evaluate the independent draws, all paid targets and the victories
 * supporting each search. Current route availability may have increased. */
function validMaps(p:Profile, s:RelicState) {
  const prior:Partial<Record<PathId,number>>={};
  const open=PATH_IDS.filter(id=>pathUnlocked(p,id));
  const history=s.map ? [...s.history,s.map] : s.history;
  let previous=0;
  for (let i=0;i<history.length;i++) {
    const m=history[i]!;
    if (!object(m) || !count(m.wins) || !Array.isArray(m.open) || !m.open.length || m.open.length>open.length
      || m.open.length<previous || m.open.some((key,j)=>key!==open[j]) || m.id!==draw(p,"route",i,m.open)
      || m.wins < (prior[m.id]??0) || m.wins+Number(i<s.history.length)>(p.paths?.progress?.[m.id]?.wins??0)) return false;
    previous=m.open.length;
    prior[m.id]=m.wins+1;
    const pool=targets(s.finds.slice(0,i));
    if (!pool.length || (m.target!==undefined && (!s.compass || !pool.includes(m.target)))) return false;
    if (i<s.history.length && s.finds[i] !== (m.target??draw(p,"rune",i,pool))) return false;
  }
  return true;
}

export function relicProblem(p:Profile):boolean {
  const s=p.relics;
  if (s===undefined) return p.schema===RELIC_SAVE_SCHEMA_VERSION || !!p.adventure?.run?.relicGear ||
    p.inventory.instances.some(i=>i.runes!==undefined);
  if (p.schema<RELIC_SAVE_SCHEMA_VERSION || !p.paths || !object(s) || !object(s.active)
    || !Array.isArray(s.owned) || s.owned.length>8 || new Set(s.owned).size!==s.owned.length || !s.owned.every(isRelic)
    || Object.entries(s.active).some(([cls,id])=>![p.character.activeClassId,p.character.alternateClassId].includes(cls)
      || !isRelic(id) || !s.owned.includes(id))
    || (s.compass!==undefined && s.compass!==true) || !Array.isArray(s.finds) || s.finds.length>24 || !s.finds.every(isRune)
    || !Array.isArray(s.history) || s.history.length!==s.finds.length || (s.map!==undefined && !object(s.map)) || !validMaps(p,s)
    || !Array.isArray(s.words) || s.words.length>12 || new Set(s.words).size!==s.words.length || !relicSpending(s)
    || s.words.some(id=>!RUNEWORDS.some(w=>w.id===id && w.runes.every(r=>s.finds.includes(r))))) return true;
  const remaining=new Map<RuneId,number>();
  for (const id of s.finds) remaining.set(id,(remaining.get(id)??0)+1);
  for (const copy of p.inventory.instances) {
    if (copy.runes===undefined) continue;
    if (!validRunes(copy.runes,copy.awakened?3:2) || !copy.runes.length) return true;
    for (const id of copy.runes) {
      const count=remaining.get(id);
      if (!count) return true;
      remaining.set(id,count-1);
    }
    const word=runeword(copy.runes);
    if (word && !s.words.includes(word.id)) return true;
  }
  return !validRelicPin(p);
}

export function relicContentValid(p:Profile, content:ContentIndex) {
  if (relicProblem(p)) return false;
  if (!p.relics) return true;
  return p.inventory.instances.every(copy=>{
    if (!copy.runes) return true;
    const def=content.items.get(copy.baseId);
    return !!def && copy.runes.length<=socketCapacity(def,copy);
  }) && validRelicPin(p,content)
    && Object.entries(p.loadoutBuilds??{}).every(([key,settings])=>validSavedRelics(p,p.savedLoadouts?.[key]??{},settings,content));
}
