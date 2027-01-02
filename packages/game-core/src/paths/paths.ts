import type { FightRecord } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { startGearHistory } from "../items/gearHistory";
import { canDiscoverItem, createInstance } from "../items/inventory";
import { grantDust } from "../library/profile";
import { deriveSeed } from "../math/prng";
import type { Profile } from "../profile/types";
import { grantRewards } from "../progression/rewards";
import { recordFieldWork } from "../progression/fieldMissions";
import { CHALLENGE_SAVE_SCHEMA_VERSION, PATHS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { claimJournal, secretOpen } from "./journal";
import { challengeRanks } from "./studies";
import { preparePathBattle, replayPathBattle, type PathBattleInput, type PathCurse } from "./battle";
import { isPathCommand, PATHS, PATH_ROWS, SHRINE_PRICES, SHRINE, STAND_BOONS, STEEL_CHANCES,
  type Difficulty, type PathCommand, type PathId, type ShrineId } from "./catalog";
import { pinShrine, shrineMastery } from "./shrine";
import { changeDelve, type BuriedState } from "./forge";
import { grantThornbound } from "./thornbound";

export const PATH_DAY = 86_400_000;
export interface PathProgress {
  /** One bit per paid Journal entry. Absent on pre-Journal saves. */
  claimed?: number;
  hidden?: true;
  wins: number;
  /** Number of consecutive difficulties conquered, Normal first. */
  tiers: number;
  paidDay: number;
  dailies: number;
  best: number;
  deeds: string[];
}
interface Camp {
  step: number;
  hp: number;
  maxHp: number;
  attack: number;
  armor: number;
}
export interface PathRun extends Camp {
  hidden?: true;
  id: PathId;
  difficulty: Difficulty;
  room: 0|1|2;
  curses: PathCurse[];
  visited: string[];
  checkpoint?: Camp;
  defeated?: true;
  fight?: { at: number; record: FightRecord; input: PathBattleInput };
}
export interface PathReceipt {
  hidden?: true;
  gold?: number;
  id: PathId;
  wave: number;
  daily: boolean;
  dust?: number;
  first: boolean;
  stones: number;
  steel: number;
  mastery: number;
  item?: string;
}
export interface PathsState {
  buried?: BuriedState;
  shrineRemainders?: { xp?: number; mastery?: Partial<Record<string, number>> };
  lastAt: number;
  revision: number;
  waystones: number;
  wyrdsteel: number;
  misses: number;
  progress: Partial<Record<PathId, PathProgress>>;
  shrine: Partial<Record<ShrineId,number>>;
  active?: PathRun;
  receipt?: PathReceipt;
}

export function pathUnlocked(profile: Profile, id: PathId) {
  const zone = profile.adventure.zones.greenfields;
  return !!zone && (zone.cleared || zone.bestStage > PATHS[id].stage);
}
const SECRET_ROWS = [...PATH_ROWS.slice(0, -1), [{ id:"widow", kind:"boss", label:"Needle Widow · web" }]] as const;
export function pathRows(run: Pick<PathRun, "hidden">): readonly (readonly {id:string;kind:string;label:string}[])[] {
  return run.hidden ? SECRET_ROWS : PATH_ROWS;
}
export function pathChoices(run: PathRun) {
  const row = pathRows(run)[run.step] ?? [];
  return row.filter(n => n.kind !== "secret" || run.visited.includes("briar") || run.visited.includes("thicket"));
}

export function lastPathStep(run: Pick<PathRun, "id" | "hidden" | "curses">) {
  return { path:7, stand:50, forge:run.hidden ? 2 : 1, vault:run.hidden ? 3 : run.curses.length>=3 ? 2 : 1 }[run.id];
}

/** Route controls the formation. The Lab calls this with the last step and full HP. */
export function pathBattleInput(run: PathRun, seed: number, node?: string): PathBattleInput {
  let stage: number;
  let role: PathBattleInput["role"];
  const wave = run.step + 1;
  switch (run.id) {
    case "path":
      stage = [1,1,2,2,2,3,3][run.step]!;
      role = node==="boar" || node==="wolf" || node==="widow" ? node : pathChoices(run).some(n => n.id===node && n.kind==="elite") ? "elite" : "normal";
      break;
    case "stand":
      stage = 2 + Math.floor(run.step * 17 / 49);
      role = wave%10===0 ? run.hidden ? "gaoler" : "boss" : wave%5===0 ? "elite" : "normal";
      break;
    case "forge":
      stage = run.step ? 10 : run.room===2 ? 9 : 8;
      role = run.step ? "ashbinder" : (["wolf","boar","boss"] as const)[run.room];
      break;
    case "vault":
      stage = 12 + run.step * 2;
      role = run.step === 2 ? "reflection" : run.step ? "elite" : "boss";
      break;
  }
  return { path:run.id, seed, stage, role, hp100:run.hp || null, difficulty:run.difficulty, attackBp:run.attack, armorBp:run.armor, curses:run.curses };
}

// Losses, cancellations and checkpoint retries cannot advance the reward stream.
function roll(profile: Profile, run: PathRun, wins: number, label: string) {
  return deriveSeed(profile.masterSeed, ["paths",1,run.id,wins,label].join("/"));
}
function engage(profile: Profile, content: ContentIndex, run: PathRun, wins: number, now: number, node?: string) {
  const seed = roll(profile,run,wins,"fight/"+run.step+"/"+(node ?? run.room));
  const input = pathBattleInput(run,seed,node);
  if (!run.hidden && !challengeRanks(run.id, profile.library?.levels)) delete input.path;
  const fight = preparePathBattle(profile,content,input,false);
  run.fight = { at:now, record:fight.record, input:fight.pathInput };
}

function forgeGear(profile:Profile, content:ContentIndex, classId:string, room:number, seed:number) {
  const groups = [["weapon"],["head","chest","gloves","boots"],["ring"]];
  const pool = content.snapshot.items.filter(item => groups[room]!.includes(item.slot)
    && canDiscoverItem(item,classId,profile.character.level)
    && ["common","uncommon","rare"].includes(item.rarity));
  const rare = pool.filter(i => i.rarity==="rare");
  const choices = rare.length ? rare : pool;
  const item = choices[seed%choices.length];
  if (!item) return;
  createInstance(profile,item.id,{ isNew:true });
  profile.stats.itemsFound++;
  return item.id;
}

/** Quote a completed Vault at this UTC day, without accessing the loot stream. */
export function vaultPayout(profile: Profile, day: number, difficulty: Difficulty, curses: readonly PathCurse[], hidden: boolean) {
  const progress = profile.paths?.progress.vault;
  const daily = day > (progress?.paidDay ?? -1);
  const first = (progress?.tiers ?? 0) === difficulty;
  const extra = (first ? 5 : 0) + (hidden && !progress?.hidden ? 5 : 0);
  return {
    daily, stones: extra + (daily ? vaultStones(curses) : 0),
    steel: steelChance(difficulty, curses.length, profile.paths?.misses ?? 0),
  };
}
const vaultStones = (curses: readonly PathCurse[]) => Math.min(10, 5 + curses.length);
const steelChance = (difficulty: Difficulty, bonus: number, misses: number) =>
  misses === 19 ? 100 : STEEL_CHANCES[difficulty]! + bonus;

function credit(profile: Profile, content: ContentIndex, state: PathsState, run: PathRun,
  progress: PathProgress, classId: string, now:number, complete:boolean, wisdom = 0, research = 0) {
  const day = Math.floor(now/PATH_DAY);
  const daily = day > progress.paidDay;
  const first = complete && progress.tiers===run.difficulty;
  const reward: PathReceipt = { id:run.id, wave:run.step, daily, first, stones:first?5:0, steel:0, mastery:0 };
  const earned = (id:string) => { if (!progress.deeds.includes(id)) progress.deeds.push(id); };
  if (daily) {
    const dust=grantDust(profile,"path");
    if (dust) reward.dust=dust;
    progress.paidDay = day;
    progress.dailies++;
    if (run.id==="stand") {
      const before = profile.character.masteryXp[classId] ?? 0;
      const farm = profile.adventure.run;
      if (farm?.phase==="fight" && classId===profile.character.activeClassId) farm.masteryAtStart ??= before;
      grantRewards(profile,content,{ xp:0,gold:0,mastery:shrineMastery(profile,classId,50*(1+run.difficulty),wisdom,research) },classId);
      reward.mastery = (profile.character.masteryXp[classId] ?? 0)-before;
    }
    if (run.id==="path") reward.stones += 5 + roll(profile,run,day,"daily")%6;
    if (run.id==="vault") reward.stones += vaultStones(run.curses);
    if (run.id==="forge") reward.steel++;
  }
  const wins = progress.wins;
  if (complete) {
    if (run.hidden) {
      reward.hidden = true;
      reward.gold = Math.min(Number.MAX_SAFE_INTEGER - profile.gold, 100 * (run.difficulty + 1));
      profile.gold += reward.gold;
      if (!progress.hidden) reward.stones += 5;
      progress.hidden = true;
    }
    if (first) progress.tiers++;
    progress.wins++;
    if (run.id==="path") {
      for (const id of ["boar","wolf","ford","raid","sentinels"]) if (run.visited.includes(id)) earned(id);
    }
    if (run.id==="forge") {
      earned("room"+run.room);
      earned(classId);
      if (daily || roll(profile,run,wins,"bonus")%10===0) {
        const gear = forgeGear(profile,content,classId,run.room,roll(profile,run,daily?day:wins,daily?"dailyGear":"extraGear"));
        if (gear) reward.item = gear;
      }
    }
    if (run.id==="vault") {
      for (const curse of run.curses) earned(curse);
      progress.best = Math.max(progress.best,run.curses.length);
    }
    if (run.id==="stand") {
      const gear = grantThornbound(profile,content,roll(profile,run,wins,"thorn"),classId);
      if (gear) reward.item = gear;
    }
    const bonus = run.id==="vault" ? run.curses.length : 0;
    const chance = steelChance(run.difficulty,bonus,state.misses);
    if (chance===100 || roll(profile,run,wins,"steel")%100 < chance) {
      reward.steel++;
      state.misses=0;
    } else state.misses++;
    if (content.snapshot.previousChallengeCatalog) recordFieldWork(profile,now,"challenge",1,2);
  }
  state.waystones += reward.stones;
  state.wyrdsteel += reward.steel;
  state.receipt = reward;
}

function heal(run: PathRun, percent: number) {
  run.hp = Math.min(run.maxHp,run.hp + Math.floor(run.maxHp*percent/100));
}

function settle(profile: Profile, content: ContentIndex, state: PathsState, run: PathRun, p: PathProgress, now: number) {
  const f = run.fight;
  if (!f) return "No battle to settle.";
  const fight = replayPathBattle(content,f.record,f.input,false);
  if (now - f.at < fight.summary.durationMs) return "Still fighting.";
  delete run.fight;
  if (fight.summary.outcome!=="victory") {
    run.defeated=true;
    return;
  }
  run.hp=fight.summary.hero.hp100;
  run.maxHp=fight.hero.maxHp100;
  run.step++;
  if (run.id==="path") heal(run,20);
  if (run.id==="stand") p.best=Math.max(p.best,run.step);
  const last = lastPathStep(run);
  if (run.step===last) {
    credit(profile,content,state,run,p,f.record.build.classId,now,true,f.record.build.shrine?.wisdom,f.record.build.research?.mastery);
    delete state.active;
    return;
  }
  if (run.id==="stand") {
    if (run.step%5===0) {
      run.checkpoint={ step:run.step,hp:run.hp,maxHp:run.maxHp,attack:run.attack,armor:run.armor };
      if (Math.floor(now/PATH_DAY)>p.paidDay) credit(profile,content,state,run,p,f.record.build.classId,now,false,f.record.build.shrine?.wisdom,f.record.build.research?.mastery);
    }
    if (run.step%3===0) return;
  }
  if (run.id!=="path") engage(profile,content,run,p.wins,now);
}

function change(profile: Profile, content: ContentIndex, s: PathsState, c: PathCommand, now: number) {
  const run = s.active;
  if (c.action==="delve" || c.action==="resolveDelve" || c.action==="leaveDelve") return changeDelve(profile,content,s,c,now);
  if (c.action==="claimJournal") return claimJournal(profile,c.id);
  if (c.action==="invest") {
    const rank = s.shrine[c.upgrade] ?? 0;
    if (rank>=SHRINE[c.upgrade][3]) return "Fully blessed.";
    const cost=SHRINE_PRICES[rank]!;
    if (s.waystones<cost) return "Not enough Waystones.";
    pinShrine(profile);
    s.waystones-=cost;
    s.shrine[c.upgrade]=rank+1;
    return;
  }
  if (c.action==="start") {
    if (run || s.buried?.fight || !pathUnlocked(profile,c.id)) return "Path unavailable.";
    const p=s.progress[c.id] ?? { wins:0,tiers:0,dailies:0,paidDay:-1,best:0,deeds:[] };
    if (p.tiers<c.difficulty) return "Clear the previous difficulty first.";
    if (c.hidden && !secretOpen(c.id,p)) return "Discover this hidden route first.";
    s.progress[c.id]=p;
    const next:PathRun = { id:c.id, difficulty:c.difficulty, step:0, visited:[], hp:0, maxHp:0,
      attack:0,armor:0,room:c.room,curses:[...c.curses], ...(c.hidden && { hidden:true }) };
    if (c.id!=="path") engage(profile,content,next,p.wins,now);
    s.active=next;
    delete s.receipt;
    return;
  }
  if (!run) return "No active Path.";
  const p=s.progress[run.id]!;
  if (c.action==="leave") { delete s.active; return; }
  if (c.action==="finish") return settle(profile,content,s,run,p,now);
  if (c.action==="retry") {
    if (!run.defeated || !run.checkpoint) return "No checkpoint.";
    Object.assign(run,run.checkpoint);
    delete run.defeated;
    if (run.step%3) engage(profile,content,run,p.wins,now);
    return;
  }
  if (c.action!=="choose" || run.defeated || run.fight) return "No choice here.";
  if (run.id==="stand" && Object.hasOwn(STAND_BOONS,c.choice)) {
    if (c.choice==="attack") run.attack+=1000;
    if (c.choice==="armor") run.armor+=2000;
    if (c.choice==="heal") heal(run,40);
    engage(profile,content,run,p.wins,now);
    return;
  }
  const node=pathChoices(run).find(n => n.id===c.choice);
  if (run.id!=="path" || !node) return "Choose a connected trail.";
  if (node.kind==="shrine" || node.kind==="camp" || node.kind==="secret") {
    if (node.kind==="camp") heal(run,40);
    else if (node.id==="raven") run.armor+=3500;
    else run.attack+=node.id==="ford" ? 1000 : 2000;
    run.step++;
  } else engage(profile,content,run,p.wins,now,node.id);
  run.visited.push(node.id);
}

export function pathCommand(profile:Profile,content:ContentIndex,c:PathCommand,now:number) {
  if (!isPathCommand(c) || !Number.isSafeInteger(now) || now<profile.createdAtWallMs) return "Invalid Path action.";
  const state:PathsState = profile.paths ?? { lastAt:now, revision:0, waystones:0, wyrdsteel:0, progress:{}, shrine:{}, misses:0 };
  if (now<state.lastAt) return "Check the device clock.";
  if (state.revision!==c.revision) return "This Path has changed.";
  const error = change(profile,content,state,c,now);
  if (error) return error;
  startGearHistory(profile,content);
  const expanded = c.action==="claimJournal" || (c.action==="start" && c.hidden);
  profile.schema=Math.max(profile.schema,expanded ? CHALLENGE_SAVE_SCHEMA_VERSION : PATHS_SAVE_SCHEMA_VERSION);
  state.lastAt=now;
  state.revision++;
  profile.paths=state;
}
