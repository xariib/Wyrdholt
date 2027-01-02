import type { ContentIndex } from "../content";
import { elderSpending } from "../elder/arms";
import { startGearHistory } from "../items/gearHistory";
import { deriveSeed } from "../math/prng";
import { PATH_DAY } from "../paths/paths";
import { counter } from "../paths/catalog";
import type { Profile } from "../profile/types";
import { availableDailyOrders, fieldMissionBoard, FIRST_FIELD_EVENT, plausibleDailyClaims } from "../progression/fieldMissions";
import { SPECIAL_SAVE_SCHEMA_VERSION, ELDER_RESEARCH_SAVE_SCHEMA_VERSION } from "../rules/version";
import { crucibleSparksFor, isCrucibleSubmission, CRUCIBLE_CONTENT, CRUCIBLE_RULES,
  crucibleResetAt, crucibleWeekAt, recordCrucibleBest, verifyCrucible, type CrucibleSubmission } from "./index";

export const SPECIAL_MILESTONES=[[50,2],[150,3],[300,4],[500,5],[750,10]] as const;
const FORTNIGHT=14*PATH_DAY;
const ORDER_POINTS = 10;
const CHEST_ORDERS = 3;
export interface DailyDrop { gold:number; scrap:number; dust:number; stones:number; sparks:number }
export interface SpecialState {
  day:number;
  event:number;
  points:number;
  paid:number;
  dayClaims:number;
  chest?:DailyDrop;
  opened:number;
  chestStones:number;
  chestSparks:number;
  eventSparks:number;
  crucibleSparks:number;
  fullClears:number;
  /** Prior paying runs, needed to verify a local character at first link. */
  priorWeeks:CrucibleSubmission[];
  chestDays:number[];
  priorEvents:{event:number;points:number}[];
}

function dailyDrop(seed:number,day:number):DailyDrop {
  const draw=(name:string)=>deriveSeed(seed,"dailyChest/1/"+day+"/"+name)%100;
  return {gold:100,scrap:2,dust:draw("dust")<50?4:0,stones:draw("stones")<20?2:0,sparks:draw("sparks")<10?2:0};
}

export function specialRewards(p:Profile,at:number) {
  const time=Math.max(at,p.clock.lastSettledWallMs,(p.special?.day??0)*PATH_DAY);
  const event=Math.max(0,Math.floor((time-FIRST_FIELD_EVENT)/FORTNIGHT));
  const day=Math.floor(time/PATH_DAY);
  const prev=p.special;
  const state:SpecialState={
    event,day,dayClaims:prev?.day===day?prev.dayClaims:0,
    ...(prev?.day===day && prev.chest ? {chest:{...prev.chest}} : {}),
    points:prev?.event===event?prev.points:0,paid:prev?.event===event?prev.paid:0,
    priorWeeks:prev?.priorWeeks??[],chestDays:prev?.chestDays??[],
    priorEvents:prev && prev.event!==event && prev.points ? [...prev.priorEvents,{event:prev.event,points:prev.points}] : prev?.priorEvents??[],
    opened:prev?.opened??0,chestStones:prev?.chestStones??0,chestSparks:prev?.chestSparks??0,
    eventSparks:prev?.eventSparks??0,crucibleSparks:prev?.crucibleSparks??0,fullClears:prev?.fullClears??0,
  };
  return {...state,endsAt:FIRST_FIELD_EVENT+(event+1)*FORTNIGHT};
}

function commit(p:Profile,content:ContentIndex,view:ReturnType<typeof specialRewards>,at:number,amount:number) {
  const {endsAt:_,...state}=view;
  startGearHistory(p,content);
  p.schema=Math.max(p.schema,SPECIAL_SAVE_SCHEMA_VERSION);
  p.paths??={revision:1,lastAt:at,waystones:0,wyrdsteel:0,progress:{},shrine:{},misses:0};
  p.special=state;
  p.elderSparks=(p.elderSparks??0)+amount;
}

export function beginSpecials(p:Profile,content:ContentIndex,at:number) {
  if(!p.special)commit(p,content,specialRewards(p,at),at,0);
}

// Called only after the underlying order or daily Path payout was committed.
// The journal marker keeps existing clients' historical payouts byte-identical.
export function creditSpecial(p:Profile,content:ContentIndex,at:number,source:"order"|"path") {
  if (at<FIRST_FIELD_EVENT || (p.special && Math.floor(at/PATH_DAY)<p.special.day)) return;
  const s=specialRewards(p,at);
  if (source==="order") s.dayClaims++;
  s.points+=source==="order"?ORDER_POINTS:5;
  let amount=0;
  while (s.paid<SPECIAL_MILESTONES.length && s.points>=SPECIAL_MILESTONES[s.paid]![0]) {
    amount+=SPECIAL_MILESTONES[s.paid++]![1];
  }
  s.eventSparks+=amount;
  commit(p,content,s,at,amount);
}

/** Preview only. Active, completed orders still have their original 24-hour
 * deadline. Collect just enough of them to reach today's chest threshold.
 * The server replays each regular claim and the opening in one sync batch. */
export function dailyChestPlan(p: Profile, at: number, board = fieldMissionBoard(p, at)) {
  const view = specialRewards(p, at);
  const needed = Math.max(0, CHEST_ORDERS - view.dayClaims);
  const pending = board.orders.filter(o => o.daily && !o.claimed && o.progress === o.target &&
    o.issuedAt <= at && at < o.expiresAt);
  const ready = !view.chest && pending.length >= needed && view.day === Math.floor(at / PATH_DAY) &&
    at >= FIRST_FIELD_EVENT;
  const batch = ready ? pending.sort((a,b) => a.expiresAt - b.expiresAt || a.issuedAt - b.issuedAt)
    .slice(0, needed) : [];
  const orderIds = batch.map(o => o.id);
  const gold = batch.reduce((sum, o) => sum + o.reward, 0);
  const points = batch.length * ORDER_POINTS;
  const sparks = SPECIAL_MILESTONES.slice(view.paid)
    .reduce((sum, [gate, n]) => sum + (view.points + points >= gate ? n : 0), 0);
  const completed = Math.min(CHEST_ORDERS, view.dayClaims + pending.length);
  return { view, ready, completed, orderIds, gold, points, sparks };
}

export function openDailyChest(p:Profile,content:ContentIndex,day:number,at:number) {
  const s=specialRewards(p,at);
  if (s.day!==day || day!==Math.floor(at/PATH_DAY) || s.dayClaims<CHEST_ORDERS || s.chest || !p.paths) return "Daily Chest unavailable.";
  const drop=dailyDrop(p.masterSeed,day);
  if (![p.gold+drop.gold,(p.forgeScrap??0)+drop.scrap,(p.aetherDust??0)+drop.dust].every(Number.isSafeInteger))
    return "Wallet full.";
  p.gold+=drop.gold;
  p.forgeScrap=(p.forgeScrap??0)+drop.scrap;
  if (drop.dust) p.aetherDust=(p.aetherDust??0)+drop.dust;
  p.paths.waystones+=drop.stones;
  s.chest=drop;
  s.chestDays=[...s.chestDays,day];
  s.chestStones+=drop.stones;
  s.chestSparks+=drop.sparks;
  s.opened++;
  commit(p,content,s,at,drop.sparks);
}

export const validSubmission=isCrucibleSubmission;

export function submitCrucible(p:Profile,content:ContentIndex,input:CrucibleSubmission,at:number) {
  if (!validSubmission(input) || !Number.isSafeInteger(at) || at<p.createdAtWallMs) return "Invalid attempt.";
  let result;
  try { result=recordCrucibleBest(content,at,p.crucible,input); }
  catch { return "Check your Crucible week and choices."; }
  if (!result.improved) return;
  const view=specialRewards(p,at);
  if (p.crucible && p.crucible.submission.week!==input.week && crucibleSparksFor(p.crucible.score)) {
    view.priorWeeks=[...view.priorWeeks,p.crucible.submission];
  }
  view.crucibleSparks+=result.sparks;
  if (result.best.score.completed===50 && (p.crucible?.submission.week!==input.week || p.crucible.score.completed<50)) view.fullClears++;
  p.crucible=result.best;
  commit(p,content,view,at,result.sparks);
}

export function specialProblem(p:Profile) {
  const s=p.special;
  if (s===undefined) return (p.schema>=SPECIAL_SAVE_SCHEMA_VERSION && p.schema<=ELDER_RESEARCH_SAVE_SCHEMA_VERSION) || p.crucible!==undefined || p.elderSparks!==undefined;
  if (p.schema<SPECIAL_SAVE_SCHEMA_VERSION || !s || !p.paths || !counter(s.day) || !counter(s.event)
    || s.event!==Math.max(0,Math.floor((s.day*PATH_DAY-FIRST_FIELD_EVENT)/FORTNIGHT))
    || !counter(s.opened,Math.floor((p.fieldMissions?.totalDailyClaims??0)/3))
    || !counter(s.dayClaims,10) || !counter(s.points,1200) || s.points%5
    || s.paid!==SPECIAL_MILESTONES.filter(([n])=>s.points>=n).length
    || !counter(s.chestStones,s.opened*2) || !counter(s.chestSparks,s.opened*2)
    || !counter(s.eventSparks,24*(s.event+1)) || !counter(s.crucibleSparks)
    || !counter(s.fullClears,Math.floor(s.crucibleSparks/8))
    || !counter(p.elderSparks) || p.elderSparks+elderSpending(p)!==s.chestSparks+s.crucibleSparks+s.eventSparks
      + ((p.firstDays?.days?.length ?? 0) >= 7 ? 10 : 0)) return true;
  const days=s.day-Math.floor(p.createdAtWallMs/PATH_DAY)+1;
  if (!Array.isArray(s.chestDays) || s.chestDays.length!==s.opened || s.opened>days
    || s.chestDays.some((d,i)=>!counter(d,s.day) || d<Math.floor(p.createdAtWallMs/PATH_DAY) || (i>0 && d<=s.chestDays[i-1]!))
    || !!s.chest!==(s.chestDays.at(-1)===s.day) || !Array.isArray(s.priorEvents)
    || s.priorEvents.length>s.event || s.priorEvents.some((e,i)=>!e || !counter(e.event,s.event-1) ||
      !counter(e.points,1120) || !e.points || e.points%5 || (i>0 && e.event<=s.priorEvents[i-1]!.event))
    || !Array.isArray(s.priorWeeks) || s.priorWeeks.length>Math.ceil(days/7)) return true;
  const eventTotal=(points:number)=>SPECIAL_MILESTONES.reduce((n,[gate,amount])=>n+(points>=gate?amount:0),0);
  const claims=p.fieldMissions?.totalDailyClaims??0;
  const dailyPaths=Object.values(p.paths.progress??{}).reduce((n,v)=>n+(v?.dailies??0),0);
  if (s.priorEvents.reduce((n,e)=>n+eventTotal(e.points),eventTotal(s.points))!==s.eventSparks
    || s.priorEvents.reduce((n,e)=>n+e.points,s.points)>10*claims+5*dailyPaths
    || s.dayClaims>claims || s.dayClaims*10>s.points) return true;
  if (s.chest!==undefined) {
    const expected=dailyDrop(p.masterSeed,s.day);
    if (!s.chest || s.dayClaims<3 || !s.opened || Object.keys(s.chest).length!==5
      || (Object.keys(expected) as (keyof DailyDrop)[]).some(k=>s.chest![k]!==expected[k])) return true;
  }
  if (p.crucible===undefined) return s.crucibleSparks!==0 || !!s.priorWeeks.length;
  const b=p.crucible;
  return !b || b.contentVersion!==CRUCIBLE_CONTENT || b.rulesVersion!==CRUCIBLE_RULES || !validSubmission(b.submission)
    || !b.score || !counter(b.score.completed,50) || !counter(b.score.durationMs) || !counter(b.score.enemyHp100)
    || s.priorWeeks.some((run,i)=>!validSubmission(run) || run.week<crucibleWeekAt(p.createdAtWallMs) ||
      run.week>=b.submission.week || (i>0 && run.week<=s.priorWeeks[i-1]!.week))
    || s.crucibleSparks<crucibleSparksFor(b.score)+s.priorWeeks.length
    || s.crucibleSparks>8*s.priorWeeks.length+crucibleSparksFor(b.score)
    || s.fullClears>s.priorWeeks.length+Number(b.score.completed===50);
}

// Fortnights start on a weekly reset, so no daily order can cross into one
// from an earlier event. Allow all four daily Path payouts even on a partial day.
function possiblePoints(created: number, through: number, event: number, points: number) {
  const start = FIRST_FIELD_EVENT + event * FORTNIGHT;
  const from = Math.max(created, start);
  const end = Math.min(through, start + FORTNIGHT - 1);
  if (end < from) return points === 0;
  const days = Math.floor(end / PATH_DAY) - Math.floor(from / PATH_DAY) + 1;
  return points <= availableDailyOrders(from, end) * 10 + days * 4 * 5;
}

/** Initial enrollment must meet the same replay test as a submitted attempt.
 * A prior week's result is eligible only for that historical week. */
export function verifiedCompetition(p:Profile,content:ContentIndex,now:number) {
  const through = now + 60_000;
  if (!plausibleDailyClaims(p, through)) return false;
  if (p.special) {
    const s = p.special;
    const end = Math.min(through, (s.day + 1) * PATH_DAY - 1);
    if (s.day > Math.floor(through / PATH_DAY)
      || !possiblePoints(p.createdAtWallMs, end, s.event, s.points)
      || s.priorEvents.some(e => !possiblePoints(p.createdAtWallMs, end, e.event, e.points))) return false;
    let sparks=0, stones=0, dust=0;
    for (const day of p.special.chestDays) {
      if (availableDailyOrders(p.createdAtWallMs, Math.min(end, (day + 1) * PATH_DAY - 1)) < 3) return false;
      const drop=dailyDrop(p.masterSeed,day);
      sparks+=drop.sparks;
      stones+=drop.stones;
      dust+=drop.dust;
    }
    // Until the first Library slot opens, no other Dust source or sink exists.
    if (!p.library && (p.aetherDust ?? 0) !== dust) return false;
    if (p.special.chestSparks!==sparks || p.special.chestStones!==stones) return false;
  }
  const best=p.crucible;
  if (!best) return true;
  if (best.submission.week>crucibleWeekAt(now) || best.submission.week<crucibleWeekAt(p.createdAtWallMs)) return false;
  try {
    const {score}=verifyCrucible(content,crucibleResetAt(best.submission.week)-1,best.submission);
    let total=crucibleSparksFor(score), clears=Number(score.completed===50);
    for(const run of p.special!.priorWeeks) {
      const previous=verifyCrucible(content,crucibleResetAt(run.week)-1,run);
      total+=crucibleSparksFor(previous.score);
      clears+=Number(previous.score.completed===50);
    }
    return total===p.special!.crucibleSparks && clears===p.special!.fullClears && score.completed===best.score.completed && score.durationMs===best.score.durationMs && score.enemyHp100===best.score.enemyHp100;
  } catch { return false; }
}
