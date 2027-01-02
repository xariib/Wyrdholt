import type { ContentIndex } from "../content";
import { startGearHistory } from "../items/gearHistory";
import { deriveSeed, Prng } from "../math/prng";
import type { Profile } from "../profile/types";
import { LEGEND_SAVE_SCHEMA_VERSION } from "../rules/version";

function tale(name:string, opening:string, trade:string, gold:number, first:string, craft:string, scrap:number, second:string) {
  return {name, opening, choices:[
    {label:trade,gold,scrap:0,story:first},
    {label:craft,gold:0,scrap,story:second},
  ] as const};
}
export const LEGENDS=[
  tale("The Golden Caravan","Lanterns bob above a ford where no road crosses. A peddler offers a fare for the last wagon.",
    "Guide the horses",1800,"Your footprints fill with gold dust. At dawn the river is back, and the ford is gone.",
    "Mend the axle",12,"The peddler gives you the old pin. Its black iron bends in your palm like wax."),
  tale("The Sleeping Giant","A low hill stirs in its sleep. Beneath its elbow, a bell tolls in an empty steeple.",
    "Silence the bell",1200,"You catch the clapper in your cloak. A grateful sexton presses a purse into your hand.",
    "Lift the chain",22,"You ease a broken link away from the giant’s neck. It sleeps a little easier."),
  tale("The Starfall","A star breaks open in a snowy hollow. A cartographer kneels in the blue smoke with a blank chart.",
    "Chart the crater",1650,"The new ink follows a stream of fire under the hills. The cartographer pays double.",
    "Cool the fragments",18,"Even under ice the splinters glow. Brann finds a single white spark at the heart of each."),
  tale("The Wandering Blacksmith","A smith with a pack of tools walks beside you. She needs a hand before the metal cools.",
    "Work the bellows",1000,"You take turns at the fire. She sells the finished blades and splits the takings.",
    "Sort the offcuts",26,"Three sharp taps reveal the sound of good iron. She lets you keep every piece that rings."),
  tale("The Lost Adventurer","A scout circles the same three pines. On the fourth pass she notices you watching.",
    "Lead her home",2000,"The scout ties a thread to your belt. It unspools all the way to the tavern, where her company awaits.",
    "Break the snare",14,"You pry a cold iron nail from each trunk. The scout walks straight through the mist."),
  tale("The Crimson Moon","At moonrise the old watchtower casts two shadows. A thin voice asks for a light.",
    "Light the beacon",1550,"The second shadow becomes a stair. A keeper descends to settle a century of wages.",
    "Unbar the tower",19,"The voice rises from a lantern behind the gate. You free it and carry the ancient bolts away."),
  tale("The Ancient Door","A stone door stands alone on the moor. Rain runs up its face. Two worn handles wait at different heights.",
    "Turn the high latch",2100,"A dry hand reaches out, drops a heavy purse into yours and bolts the door from within.",
    "Pull the low ring",15,"Iron petals unfold around the lock. You collect them before the door sinks into the grass."),
  tale("The Spirit Migration","Pale deer drift between the birches. The smallest stops at a broken fence, its antlers tangled in wire.",
    "Find the crossing",1450,"You show the herd a gap by the stream. When the last hoof lifts, a line of silver marks the path.",
    "Cut a passage",21,"The fence falls away. A doe bends her head and leaves the wire braided into a bright loop."),
] as const;

export interface LegendLedger {
  combatMs:number;
  /** One binary choice per resolved arrival. The unclaimed FIFO is derived without allocating it. */
  choices:string;
}
export interface LegendChoice {index:number;choice:0|1}
const HOUR=3600000;
const SPACING=12*HOUR;

// Independent jitter around fixed centres guarantees gaps within 8–16 hours.
// Only the two neighbouring centres could overlap the current combat time.
export function legendArrival(seed:number,index:number) {
  if(!Number.isSafeInteger(index)||index<0||index>=Math.floor(Number.MAX_SAFE_INTEGER/SPACING))throw Error("Invalid encounter index.");
  return (index+1)*SPACING+new Prng(deriveSeed(seed,"legend/v1/time/"+index)).nextInt(4*HOUR+1)-2*HOUR;
}
export function legendCount(seed:number,ms:number) {
  const centre=Math.floor((ms+2*HOUR)/SPACING);
  if(!centre)return 0;
  return centre-Number(ms<legendArrival(seed,centre-1));
}
// Each group of eight has one of each story. This stream never touches combat or gear rolls.
export function legendAt(seed:number,index:number) {
  const rng=new Prng(deriveSeed(seed,"legend/v1/order/"+Math.floor(index/LEGENDS.length)));
  const ids=LEGENDS.map((_,i)=>i);
  for(let i=ids.length-1;i>0;i--){
    const j=rng.nextInt(i+1);
    [ids[i],ids[j]]=[ids[j]!,ids[i]!];
  }
  return ids[index%ids.length]!;
}
export function legendView(p:Profile){
  const progress=p.legends;
  const index=progress?.choices.length??0;
  const pending=legendCount(p.masterSeed,progress?.combatMs??0)-index;
  const id=pending ? legendAt(p.masterSeed,index) : undefined;
  return {index,pending,id,story:id===undefined ? undefined : LEGENDS[id]};
}
export function ensureWorldProgress(p:Profile,content:ContentIndex){
  startGearHistory(p,content);
  p.paths??={revision:1,lastAt:p.createdAtWallMs,waystones:0,wyrdsteel:0,progress:{},shrine:{},misses:0};
}
export function creditLegend(p:Profile,content:ContentIndex,durationMs:number){
  if(!p.legends){
    ensureWorldProgress(p,content);
    p.schema=Math.max(p.schema,LEGEND_SAVE_SCHEMA_VERSION);
    p.legends={combatMs:0,choices:""};
  }
  p.legends.combatMs+=durationMs;
}
export function isLegendChoice(value:unknown):value is LegendChoice {
  const c=value as LegendChoice;
  return !!c && typeof c==="object"&&!Array.isArray(c)&&Object.keys(c).length===2 &&
    Number.isSafeInteger(c.index)&&c.index>=0&&(c.choice===0||c.choice===1);
}
export function resolveLegend(p:Profile,input:LegendChoice){
  const {index,story}=legendView(p);
  if(!p.legends||!story||!isLegendChoice(input)||input.index!==index)return "This encounter has already ended.";
  const {gold,scrap}=story.choices[input.choice];
  if(!Number.isSafeInteger(p.gold+gold)||!Number.isSafeInteger((p.forgeScrap??0)+scrap))return "Make room in your wallet first.";
  p.gold+=gold;
  if(scrap)p.forgeScrap=(p.forgeScrap??0)+scrap;
  p.legends.choices+=String(input.choice);
}
export function legendProblem(p:Profile){
  const s=p.legends;
  if(s===undefined)return p.schema===LEGEND_SAVE_SCHEMA_VERSION;
  return !s||p.schema<LEGEND_SAVE_SCHEMA_VERSION||!p.paths||!p.clock||!Number.isSafeInteger(s.combatMs)||
    s.combatMs<0||s.combatMs>p.clock.simulatedMs||typeof s.choices!=="string"||
    /[^01]/.test(s.choices)||s.choices.length>legendCount(p.masterSeed,s.combatMs);
}
