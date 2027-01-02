import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { startGearHistory } from "../items/gearHistory";
import { beginBestiary } from "../bestiary/knowledge";
import { classProject } from "./classes";
import { generalProject } from "./general";
import { TOWN_SAVE_SCHEMA_VERSION } from "../rules/version";
import { challengeProject, studiedChallenges } from "../paths/studies";
import { CHALLENGE_SAVE_SCHEMA_VERSION } from "../rules/version";
import { pinElder } from "../elder/arms";
import { elderProject } from "../elder/research";
import { ELDER_RESEARCH_SAVE_SCHEMA_VERSION, LIBRARY_SAVE_SCHEMA_VERSION } from "../rules/version";
import { pinResearch,validOwnedResearch } from "./bonuses";
import {
  createLibrary, researchCommand, advanceLibrary, validLibrary, LIBRARY_SLOTS,
  type LibraryProgress, type LibraryWallet, type ResearchCommand,
} from "./research";

export function libraryProgress(profile:Profile):LibraryProgress {
  const zones=profile.adventure.zones;
  const masteryXp: Record<string, number> = {};
  for (const cls of [profile.character?.activeClassId, profile.character?.alternateClassId]) {
    if (cls && profile.character?.masteryXp?.[cls] !== undefined) masteryXp[cls] = profile.character.masteryXp[cls]!;
  }
  return { masteryXp, challenges: studiedChallenges(profile.paths?.progress),
    ...(profile.bestiary && { surveyed: profile.bestiary.surveyed }),
    ...(profile.elder && { elderArms: profile.elder.order }), greenfieldsStage:Math.max(0,(zones.greenfields?.bestStage??1)-1),
    cleared:Object.keys(zones).filter(id=>zones[id]!.cleared) };
}

function balances(p:Profile):LibraryWallet {
  return { gold:p.gold,waystones:p.paths?.waystones??0,dust:p.aetherDust??0 };
}

// Research has an independent wall clock. Do not feed resources earned at a
// future battle boundary into a project that was waiting for funds earlier.
export function settleLibrary(p:Profile, at:number):void {
  const state=p.library;
  if (!state || at<state.updatedAtMs) return;
  const wallet=balances(p);
  const completed=state.history.length;
  const run=p.adventure.run;
  const alreadyPinned=run?.research;
  pinResearch(p);
  const error=advanceLibrary(state,wallet,at,()=>pinElder(p));
  if (error) throw Error(error);
  if (run && !alreadyPinned && completed===state.history.length) delete run.research;
  p.gold=wallet.gold;
}

export function playResearch(p:Profile,content:ContentIndex,command:ResearchCommand,at:number) {
  if (at<p.createdAtWallMs || at<(p.paths?.lastAt??0) || !Number.isSafeInteger(at)) return "Check the device clock.";
  const state=p.library??createLibrary(at);
  const wallet=balances(p);
  const run=p.adventure.run;
  const alreadyPinned=run?.research;
  const completed=state.history.length;
  pinResearch(p);
  const error=researchCommand(state,wallet,libraryProgress(p),command,at,()=>pinElder(p));
  if (run && !alreadyPinned && completed===state.history.length) delete run.research;
  if (error) return error;
  if ("id" in command && classProject(command.id)) beginBestiary(p, content);
  if ("id" in command && generalProject(command.id)) p.schema=Math.max(p.schema,TOWN_SAVE_SCHEMA_VERSION);
  if ("id" in command && challengeProject(command.id)) p.schema = Math.max(p.schema, CHALLENGE_SAVE_SCHEMA_VERSION);
  startGearHistory(p,content);
  const studiesArm = "id" in command && elderProject(command.id);
  p.schema=Math.max(p.schema,studiesArm ? ELDER_RESEARCH_SAVE_SCHEMA_VERSION : LIBRARY_SAVE_SCHEMA_VERSION);
  p.library=state;
  p.gold=wallet.gold;
  p.aetherDust=wallet.dust;
  const paths=p.paths??={revision:1,lastAt:at,waystones:0,wyrdsteel:0,progress:{},shrine:{},misses:0};
  if (paths.waystones!==wallet.waystones) {
    paths.waystones=wallet.waystones;
    paths.revision++;
    paths.lastAt=at;
  }
}

export function libraryProblem(p:Profile) {
  const run=p.adventure?.run;
  if (run?.research!==undefined && (run.phase!=="fight" || !validOwnedResearch(p,run.research,{
    classId: p.character?.activeClassId, masteryXp: run.masteryAtStart ?? p.character?.masteryXp?.[p.character.activeClassId] ?? 0,
  }))) return true;
  if (p.library===undefined) return p.schema===ELDER_RESEARCH_SAVE_SCHEMA_VERSION || p.schema===LIBRARY_SAVE_SCHEMA_VERSION || (p.aetherDust!==undefined &&
    (!p.special || !Number.isSafeInteger(p.aetherDust) || p.aetherDust<0 || p.aetherDust>4*p.special.opened));
  if (p.schema<LIBRARY_SAVE_SCHEMA_VERSION || !p.paths || !Number.isSafeInteger(p.aetherDust)
    || p.aetherDust!<0 || !validLibrary(p.library,libraryProgress(p)) || !p.library.slots.length
    || p.library.updatedAtMs<p.createdAtWallMs || p.library.history.some(row=>row.atMs<p.createdAtWallMs)) return true;
  if (!p.bestiary && (
    Object.keys(p.library.levels).some(classProject) || p.library.favorites.some(classProject) ||
    p.library.slots.some(s => s.queue.some(classProject) || (s.job && classProject(s.job.id)) || (s.repeat && classProject(s.repeat)))
  )) return true;
  if (p.schema < ELDER_RESEARCH_SAVE_SCHEMA_VERSION && (
    Object.keys(p.library.levels).some(elderProject) || p.library.favorites.some(elderProject) ||
    p.library.slots.some(s => s.queue.some(elderProject) || (s.job && elderProject(s.job.id)) || (s.repeat && elderProject(s.repeat)))
  )) return true;
  if (p.schema < CHALLENGE_SAVE_SCHEMA_VERSION && (
    Object.keys(p.library.levels).some(challengeProject) || p.library.favorites.some(challengeProject) ||
    p.library.slots.some(s => s.queue.some(challengeProject) || (s.job && challengeProject(s.job.id)) || (s.repeat && challengeProject(s.repeat)))
  )) return true;
  if (p.schema < TOWN_SAVE_SCHEMA_VERSION && (
    Object.keys(p.library.levels).some(generalProject) || p.library.favorites.some(generalProject) ||
    p.library.slots.some(s => s.queue.some(generalProject) || (s.job && generalProject(s.job.id)) || (s.repeat && generalProject(s.repeat)))
  )) return true;
  return false;
}
export function slotSpending(p:Profile) {
  return LIBRARY_SLOTS.slice(0,p.library?.slots?.length??0).reduce((sum,s)=>sum+s.waystones,0);
}

export const DUST_AWARDS={path:2,hunt:3,unique:4,weekly:5} as const;
export function grantDust(p:Profile, source:keyof typeof DUST_AWARDS) {
  if (!p.library) return 0;
  const amount=DUST_AWARDS[source];
  if (!Number.isSafeInteger((p.aetherDust??0)+amount)) return 0;
  p.aetherDust=(p.aetherDust??0)+amount;
  return amount;
}
