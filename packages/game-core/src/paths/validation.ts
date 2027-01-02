import { sha256Hex } from "../hash/sha256";
import { canonicalJson } from "../hash/canonical";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { CHALLENGE_SAVE_SCHEMA_VERSION, PATHS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { replayPathBattle, validPathBattleInput } from "./battle";
import { counter, isPathCommand, PATH_IDS, SHRINE_PRICES, type ShrineId } from "./catalog";
import { PATH_DAY, pathUnlocked, pathRows, pathBattleInput, lastPathStep } from "./paths";
import { challengeJournal, secretOpen } from "./journal";
import { challengeProject } from "./studies";
import { slotSpending } from "../library/profile";
import { buriedContentValid, buriedProblem } from "./forge";
import { validShrine } from "./shrine";
import { COMPANION_COST } from "../village/town";
import { RELIC_PRICES, relicSpending } from "../items/relics";

const object = (v:unknown): v is Record<string,unknown> => !!v && typeof v==="object" && !Array.isArray(v);

export function validOwnedShrine(profile:Profile, value:unknown) {
  return !!profile.paths && validShrine(value) && Object.entries(value as Record<string,number>)
    .every(([id,n]) => n <= (profile.paths!.shrine[id as ShrineId] ?? 0));
}

export function pathsStateProblem(profile:Profile, buildProblem:(r:Record<string,unknown>,p:Profile)=>boolean) {
  const state=profile.paths;
  const adventure=profile.adventure?.run;
  if (adventure?.masteryAtStart!==undefined && (!state || adventure.phase!=="fight"
    || !counter(adventure.masteryAtStart,profile.character.masteryXp[profile.character.activeClassId] ?? 0))) return true;
  if (adventure?.shrine!==undefined && (adventure.phase!=="fight" || !validOwnedShrine(profile,adventure.shrine))) return true;
  if (state===undefined) return profile.schema>=PATHS_SAVE_SCHEMA_VERSION;
  if (profile.schema<PATHS_SAVE_SCHEMA_VERSION || !object(state) || !counter(state.lastAt) || !counter(state.revision) || state.revision===0
    || !counter(state.waystones) || !counter(state.wyrdsteel) || !counter(state.misses,19)
    || !validShrine(state.shrine) || !object(state.progress)
    || !Object.keys(state.progress).every(id => PATH_IDS.some(k => k===id))) return true;
  const remains=state.shrineRemainders;
  if (remains!==undefined && (!object(remains) || (remains.xp!==undefined && !counter(remains.xp,9999))
    || (remains.mastery!==undefined && (!object(remains.mastery) || Object.entries(remains.mastery).some(([k,v]) =>
      ![profile.character?.activeClassId,profile.character?.alternateClassId].includes(k) || !counter(v,9999)))))) return true;
  let wins=0, steel=0, stones=0;
  for (const id of PATH_IDS) {
    const p=state.progress[id];
    if (p===undefined) continue;
    if (!object(p) || !pathUnlocked(profile,id) || !counter(p.wins,state.revision)
      || !counter(p.tiers,Math.min(p.wins,5)) || !!p.wins!==!!p.tiers || !counter(p.dailies,state.revision)
      || (p.dailies===0 ? p.paidDay!==-1 : !counter(p.paidDay)) || (id!=="stand" && p.dailies>p.wins)
      || !counter(p.best,id==="stand"?50:id==="vault"?6:0)
      || !Array.isArray(p.deeds) || p.deeds.length>12 || new Set(p.deeds).size!==p.deeds.length
      || p.deeds.some(d=>typeof d!=="string" || !/^[a-zA-Z0-9_]{1,24}$/.test(d))) return true;
    if (p.claimed!==undefined && (profile.schema<CHALLENGE_SAVE_SCHEMA_VERSION || !counter(p.claimed,4095) || !p.claimed
      || challengeJournal(profile,id).some(goal => goal.claimed && !goal.earned))) return true;
    if (p.hidden!==undefined) {
      if (profile.schema<CHALLENGE_SAVE_SCHEMA_VERSION || p.hidden!==true || !p.wins || !secretOpen(id,p)
        || (id==="stand" && p.best<50) || (id==="vault" && p.best<4) || (id==="forge" && p.wins<4)
        || (id==="path" && p.wins<2)) return true;
      stones+=5;
    }
    wins+=p.wins;
    steel+=p.wins+(id==="forge"?p.dailies:0);
    stones+=p.tiers*5+((id==="path" || id==="vault")?10*p.dailies:0);
  }
  const spent=Object.values(state.shrine).reduce((sum,n) => sum+SHRINE_PRICES.slice(0,n).reduce((a,b)=>a+b,0),0);
  // Only subtract a gift already present in the owned collection. A free map
  // waiting behind an active paid map grants no credit until it actually opens.
  const gift = profile.firstDays;
  const paidMaps = (profile.relics?.finds.length ?? 0) + Number(!!profile.relics?.map);
  const awarded = (gift?.companion ? COMPANION_COST : 0) + (gift?.relic ? RELIC_PRICES.relic : 0)
    + (gift?.mapIndex !== undefined && gift.mapIndex < paidMaps ? RELIC_PRICES.map : 0);
  if (wins>state.revision || state.misses>wins || state.wyrdsteel+(profile.ancient?.spent??0)>steel
    || state.waystones+spent+slotSpending(profile)+relicSpending(profile.relics)
      +(profile.town?.companions.length??0)*COMPANION_COST>stones+(profile.special?.chestStones??0)+awarded) return true;
  const receipt=state.receipt;
  if (receipt!==undefined && (!object(receipt) || !PATH_IDS.includes(receipt.id) || !state.progress[receipt.id] ||
    (receipt.dust!==undefined && receipt.dust!==2) || !counter(receipt.stones,receipt.hidden?20:15) || !counter(receipt.steel,2) || !counter(receipt.wave,50) || !counter(receipt.mastery,300)
    || (receipt.hidden!==undefined ? receipt.hidden!==true || !state.progress[receipt.id]?.hidden || !counter(receipt.gold,500) : receipt.gold!==undefined)
    || typeof receipt.first!=="boolean" || typeof receipt.daily!=="boolean"
    || (receipt.item!==undefined && (typeof receipt.item!=="string" || !profile.gearHistory?.includes(receipt.item))))) return true;
  if (buriedProblem(profile,buildProblem)) return true;
  const r=state.active;
  if (r===undefined) return false;
  if (!object(r) || !isPathCommand({action:"start",revision:0,id:r.id,difficulty:r.difficulty,room:r.room,curses:r.curses,
      ...(r.hidden!==undefined && {hidden:r.hidden})})
    || (r.hidden && (profile.schema<CHALLENGE_SAVE_SCHEMA_VERSION || !secretOpen(r.id,state.progress[r.id])))
    || (state.progress[r.id]?.tiers ?? -1)<r.difficulty || !counter(r.step,lastPathStep(r)-1)
    || !counter(r.maxHp) || !counter(r.hp,r.maxHp) || (r.step>0 && !r.hp)
    || !counter(r.attack,16000) || !counter(r.armor,32000)
    || (r.defeated!==undefined && (r.defeated!==true || !!r.fight))
    || (!r.defeated && !r.fight && r.id!=="path" && (r.id!=="stand" || !r.step || r.step%3!==0))
    || !Array.isArray(r.visited) || r.visited.length!==(r.id==="path"?r.step+Number(!!r.fight || !!r.defeated):0)
    || r.visited.some((id,i)=>!pathRows(r)[i]?.some(n=>n.id===id))
    || (r.visited.includes("ford") && !r.visited.includes("briar") && !r.visited.includes("thicket"))) return true;
  const c=r.checkpoint;
  if (c!==undefined && (!object(c) || r.id!=="stand" || !counter(c.step,r.step) || c.step!==Math.floor(r.step/5)*5 || !c.step
    || !counter(c.maxHp) || !counter(c.hp,c.maxHp) || !c.hp || !counter(c.attack,r.attack) || !counter(c.armor,r.armor))) return true;
  const f=r.fight;
  const expected=f && pathBattleInput(r,0,r.visited[r.step]);
  return f!==undefined && (!object(f) || !counter(f.at,state.lastAt) || !validPathBattleInput(f.input) || !object(f.record)
    || !object(f.record.encounter) || f.input.seed!==f.record.seed || f.input.difficulty!==r.difficulty
    || f.input.stage!==expected?.stage || f.input.role!==expected.role || f.input.vitalityBp!==undefined
    || ((f.input.path!==undefined || r.hidden) && (f.input.path!==r.id || profile.schema<CHALLENGE_SAVE_SCHEMA_VERSION))
    || f.input.attackBp!==r.attack || f.input.armorBp!==r.armor || f.input.curses?.join()!==r.curses.join()
    || typeof f.record.rulesVersion!=="string" || !f.record.rulesVersion.startsWith("emberbound-rules/paths/")
    || f.record.encounter.zoneId!=="greenfields" || f.record.encounter.stageIndex!==f.input.stage-1
    || f.input.hp100!==f.record.startHp100 || buildProblem(f.record,profile)
    || Object.keys(f.record.build.research ?? {}).some(id => challengeProject(id) && challengeProject(id)!==f.input.path)
    || !validFingerprint(f.record,f.input));
}

function validFingerprint(record:import("@emberbound/shared-types").FightRecord, input:unknown) {
  const match=/^emberbound-rules\/paths\/1\/([0-9a-f]{64})\/(.+)$/.exec(record.rulesVersion);
  return !!match && match[1]===sha256Hex(canonicalJson([{...record,rulesVersion:match[2]},input]));
}

// First enrollment has no prior cursor. Bound UTC grants to character lifetime and
// require an actual, compatible fight before importing its pinned combat record.
export function pathsContentValid(p:Profile, content:ContentIndex, now:number) {
  if (!p.paths) return true;
  if (p.library && p.library.updatedAtMs>now+60_000) return false;
  if (p.paths.lastAt>now+60_000 || p.paths.lastAt<p.createdAtWallMs) return false;
  const day=Math.floor(now/PATH_DAY);
  if (Object.values(p.paths.progress).some(v => v.paidDay>day || v.dailies>day-Math.floor(p.createdAtWallMs/PATH_DAY)+1)) return false;
  if (!buriedContentValid(p,content)) return false;
  const f=p.paths.active?.fight;
  if (!f) return true;
  if (f.at>now+60_000 || f.at<p.createdAtWallMs) return false;
  try { replayPathBattle(content,f.record,f.input,false); return true; }
  catch { return false; }
}
