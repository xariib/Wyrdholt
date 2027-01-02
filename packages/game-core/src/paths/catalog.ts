import { PATH_CURSES, type PathBattleInput, type PathCurse } from "./battle";
import { SHRINE, type ShrineId } from "./shrine";
import { isDelve } from "./forgotten";
export { SHRINE, type ShrineId };
export { previewShrineMastery } from "./shrine";

export const PATHS = {
  path: { name: "The Wandering Path", stage: 2, daily: "5–10 Waystones", goal: "Follow the trail to a guardian. Recover 20% HP after each win." },
  stand: { name: "The Last Stand", stage: 4, daily: "Mastery at wave 5", goal: "Survive 50 waves. Choose a boon every third wave. Retry from each fifth." },
  forge: { name: "The Forgotten Forge", stage: 10, daily: "Gear + 1 Wyrdsteel", goal: "Choose a workshop and defeat its guardian. Your first win guarantees gear." },
  vault: { name: "The Cursed Vault", stage: 15, daily: "5–10 Waystones", goal: "Each curse adds a Waystone, up to 10. Three open a second chamber." },
} as const;
export type PathId = keyof typeof PATHS;
export const PATH_IDS = Object.keys(PATHS) as PathId[];
export type Difficulty = PathBattleInput["difficulty"];
export const PATH_DIFFICULTIES = ["Normal", "Veteran", "Elite", "Nightmare", "Mythic"] as const;
export const STEEL_CHANCES = [2, 5, 10, 15, 25] as const;
export const WORKSHOPS = ["The Anvil", "The Furnace", "The Foundry"] as const;
export const SHRINE_PRICES = [10, 20, 35, 50, 75, 100, 140, 180, 230, 300];
export const CURSE_DETAILS: Record<PathCurse,string> = {
  frailty: "−20% maximum HP", silence: "No class mechanics", fury: "+25% enemy damage",
  ironhide: "+25 enemy armor", swarm: "Three foes, +25% HP", bloodMoon: "+20% enemy attack speed",
};
export const PATH_ROWS = [
  [{ id:"stag", kind:"combat", label:"Stag trail" },{ id:"briar", kind:"elite", label:"Briar den" }],
  [{ id:"oak", kind:"shrine", label:"Oak altar · +20% attack" },{ id:"raven", kind:"shrine", label:"Raven altar · +35% armor" },{ id:"raid", kind:"combat", label:"Raiding party" }],
  [{ id:"stream", kind:"combat", label:"Stream bank" },{ id:"thicket", kind:"elite", label:"Thicket" }],
  [{ id:"moss", kind:"camp", label:"Moss camp · heal 40%" },{ id:"wardens", kind:"elite", label:"Wardens" }],
  [{ id:"ford", kind:"secret", label:"Hidden ford · +10% attack" },{ id:"ridge", kind:"combat", label:"Ridge fight" }],
  [{ id:"hearth", kind:"camp", label:"Hearth · heal 40%" },{ id:"sentinels", kind:"elite", label:"Sentinels" }],
  [{ id:"wolf", kind:"boss", label:"Briarhowl · heals" },{ id:"boar", kind:"boss", label:"Flinttusk · guards" }],
] as const;
export const STAND_BOONS = { attack:"+10% attack", armor:"+20% armor", heal:"Heal 40% HP" };
export type PathCommand = { revision:number } & (
  | import("./forge").BuriedAction
  | { action:"start"; id: PathId; difficulty: Difficulty; room: 0|1|2; curses: PathCurse[]; hidden?: true }
  | { action:"claimJournal"; id: PathId }
  | { action:"choose"; choice:string }
  | { action:"finish"|"leave"|"retry" }
  | { action:"invest"; upgrade: ShrineId }
);

export const counter = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= max;
export const validCurses = (v:unknown): v is PathCurse[] => Array.isArray(v)
  && v.length <= 6 && new Set(v).size === v.length && v.every(c => PATH_CURSES.includes(c));

export function isPathCommand(value: unknown): value is PathCommand {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const c = value as PathCommand;
  const n = Object.keys(c).length;
  if (!counter(c.revision)) return false;
  switch(c.action) {
    case "start": return (c.hidden === undefined ? n===6 : c.hidden===true && n===7)
      && PATH_IDS.includes(c.id) && counter(c.difficulty,4)
      && counter(c.room,c.id==="forge"?2:0) && validCurses(c.curses)
      && (c.id==="vault" ? !c.hidden || c.curses.length>=4 : !c.curses.length);
    case "claimJournal": return n===3 && PATH_IDS.includes(c.id);
    case "delve": return (c.id===undefined ? n===3 : n===4 && isDelve(c.id)) && counter(c.route,1);
    case "leaveDelve": case "resolveDelve": return n===2;
    case "choose": return n===3 && typeof c.choice==="string" && /^[a-z]{2,12}$/.test(c.choice);
    case "invest": return n===3 && typeof c.upgrade==="string" && Object.hasOwn(SHRINE,c.upgrade);
    case "finish": case "leave": case "retry": return n===2;
    default: return false;
  }
}
