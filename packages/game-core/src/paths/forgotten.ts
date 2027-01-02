import type { DamageType, EnemyArchetypeDef, StageDef, ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { EnemyInit } from "../encounter/budget";
import { applyBp, mulDivRound } from "../math/fixed";
import type { Profile } from "../profile/types";
import { villageVisit } from "../village";

export const DELVE_IDS = ["forgotten_watch","silent_kiln","drowned_lanterns","broken_crown",
  "white_silence","city_below","mirror_kingdom","first_root"] as const;
export type DelveId = typeof DELVE_IDS[number];
type Story = readonly [title:string,text:string];
type Trail = {name:string; hazard:string; phase:string; tell:string};
interface Delve {
  id: DelveId;
  name: string;
  zoneId: Parameters<typeof villageVisit>[2];
  keeper: string;
  objective: string;
  token: string;
  scout: string;
  guard: string;
  boss: string;
  damage: readonly [DamageType,DamageType,DamageType];
  /** Boss level, HP, then DPS in hundredths. The paths use independent formations. */
  budget: readonly [number,number,number];
  routes: readonly [Trail,Trail];
  pages: readonly [Story,Story,Story,Story,Story];
}

const trail=(name:string,hazard:string,phase:string,tell:string): Trail=>({name,hazard,phase,tell});
const P="physical", M="magic";

/** Each pair of routes intersects one Tavern homecoming and the letter at the
 * local Beacon. Reading a page does not consume an item or advance the quest. */
export const DELVES = {
  forgotten_watch: {
    id:"forgotten_watch", name:"The Forgotten Watch", zoneId:"darkwood", keeper:"Nessa",
    objective:"Win the Gloamweaver Hunt", token:"Green Watch Pennant",
    scout:"Wood Runner", guard:"Cairn Sentry", boss:"The Sixth Warden", damage:[M,P,P], budget:[17,5350,1710],
    routes:[
      trail("Silk Road","Quick volleys","Silver snare","A runner heals the Warden at 6s and 12s. Every third enemy strike can snare you for 0.6s."),
      trail("Warden’s Walk","Armored patrols","Sixth bell","A sentry heals the Warden at 8s. Every second enemy strike can snare you for 0.4s."),
    ],
    pages:[
      ["Six knots","The hart on Brann’s lantern steps through Nessa’s open shutters. By morning, the knot in her sleeve has grown six long threads."],
      ["The flour cart","A wheel turns in its silver sling. Beneath the dry canvas, a baker has drawn six names in the flour."],
      ["A watch kept","On each cairn lies a spare pair of gloves. Nessa slips her hand into the smallest. A warm hand closes around it."],
      ["Relief","The Warden takes off her helm. Her sister puts it on and ties a green pennant above the gate. “My watch,” says Nessa."],
      ["The seventh thread","There is a seventh name under the flour. The baker points to a line of small bootprints crossing the pass."],
    ],
  },
  silent_kiln: {
    id:"silent_kiln", name:"The Silent Kiln", zoneId:"ashen_mountains", keeper:"Orri",
    objective:"Defeat the Ashen King at tier 1", token:"Tuning Bell",
    scout:"Clapper Bat", guard:"Kiln Bearer", boss:"The Bellmaker", damage:[M,P,M], budget:[23,10500,2620],
    routes:[
      trail("Bell throat","Magic crossfire","Cracked note","Every third strike rings for three ticks. An eruption at 60% HP hits for double damage after 2s."),
      trail("Mould room","Heavy bronze","Deep note","Every fourth strike rings for four ticks. An eruption at 35% HP hits for triple damage after 3s."),
    ],
    pages:[
      ["The missing note","Orri has cut a thin slice off the king’s bronze. He hears a voice through it, asking for a child’s shoe size."],
      ["A nest of leather","The rafters are full of boots. One pair has been cut down twice. Its owner is walking barefoot towards the marsh."],
      ["Three names","The clay mould bears the names of three apprentices. The last has pressed a little wooden hart beside hers."],
      ["The tuning bell","The Bellmaker gives Orri a bell no larger than a plum. In the village tower its clear note brings the children in for supper."],
      ["Fare due","Inside the clapper is a curled reed. Orri unrolls it. Someone has booked passage for six wardens and a baker."],
    ],
  },
  drowned_lanterns: {
    id:"drowned_lanterns", name:"The Drowned Lanterns", zoneId:"wisp_fen", keeper:"Vesna",
    objective:"Clear Wisp Fen three times", token:"Ferry Lamp",
    scout:"Reed Moth", guard:"Mire Diver", boss:"The Nameless Ferryman", damage:[M,P,M], budget:[28,16900,3260],
    routes:[
      trail("Starboard reeds","Reed swarms","Ebb","A wave hits for 180% after 2s at 70% HP. The Ferryman restores 12% HP on a strike below half health."),
      trail("Mooring posts","Diving guards","Flood","The Ferryman restores 8% HP on a strike below 70%. At 40% a wave hits for 250% after 3s."),
    ],
    pages:[
      ["A lamp below","Vesna holds her reed lantern over the water. Another rises to meet it. Both flames lean towards the submerged landing."],
      ["The toll","The Ferryman’s slate is crowded with names. The letters shine faintly. A wet thumb has rubbed one name away."],
      ["The missing oar","A child’s oar floats beneath the bridge. Its handle bears the same hart as the baker’s cart."],
      ["A name returned","Vesna says the name on the oar. The Ferryman smiles and steps ashore. His lamp remains on the village bridge for the next crossing."],
      ["Seventh passenger","In the morning the baker’s hat rests on the dry seat. Under it lies a bronze spoon with a royal crest."],
    ],
  },
  broken_crown: {
    id:"broken_crown", name:"The Broken Crown", zoneId:"cinder_spire", keeper:"Tove",
    objective:"Find Bell Keeper gear", token:"Copper Crown",
    scout:"Copper Rat", guard:"Ash Herald", boss:"The Exiled Prince", damage:[P,M,P], budget:[32,23900,3850],
    routes:[
      trail("Kitchen stair","Copper swarms","Royal service","The Prince guards physical damage first, changing every 4s. Every third strike hits for double after a 1s wind-up."),
      trail("Banquet hall","Arcane heralds","Last toast","The Prince guards magic first, changing every 3s. Every fourth strike hits for 250% after a 1s wind-up."),
    ],
    pages:[
      ["An extra place","Tove places the bronze spoon beside a seventh bowl. A small crown appears on the dark surface of the stew."],
      ["Twelve spoons","A dozen travellers have left their spoons standing upright in the ash. A carved hart is keeping watch over an empty pot."],
      ["No throne","The Prince’s throne is gone. From its timbers someone has made a long table, worn smooth at one end by a baker’s hands."],
      ["Copper and tin","Tove lifts the copper crown over the tavern door. Each guest adds a strip of tin to it. Now every visitor can hear the chime."],
      ["The cold bowl","The last traveller asks to take his share outside. Snow has gathered in the bowl before he reaches the door."],
    ],
  },
  white_silence: {
    id:"white_silence", name:"The White Silence", zoneId:"frostveil_peaks", keeper:"Runa",
    objective:"Find Aurora Stag gear", token:"Silver Star",
    scout:"Snow Fox", guard:"Ice Keeper", boss:"The Pale Huntress", damage:[P,P,M], budget:[35,29200,4560],
    routes:[
      trail("Fox tracks","Fast pack","White bow","Every third shot charges for 0.8s. At half HP a mantle adds 55 armor for 4s, then strikes for 160%."),
      trail("Tenth cairn","Ice plate","Still bow","Every fourth shot charges for 1.2s. At 35% HP a mantle adds 90 armor for 3s, then strikes for double."),
    ],
    pages:[
      ["Two stars","Runa fits her brother’s star together. A second star slips out from between the halves, too cold to touch."],
      ["The blue light","The tracks vanish in drifting snow. Above the ridge, a lantern on a pole draws a blue line through the storm."],
      ["Below the cairn","A fox uncovers a bundle of letters. Each one is addressed to a different house on the same drowned street."],
      ["The hunter’s mark","The Huntress sets the silver star above the village arch. Runa watches its reflection settle in the well below."],
      ["Low tide","For one breath the well is empty. A ladder reaches down to a door. Someone has left a pair of dry boots on its step."],
    ],
  },
  city_below: {
    id:"city_below", name:"The City Below", zoneId:"sunken_kingdom", keeper:"Tor",
    objective:"Find Pearl Nautilus gear", token:"Spiral Horn",
    scout:"Tide Eel", guard:"Shell Knight", boss:"The Sleeping Leviathan", damage:[P,P,P], budget:[37,34400,5020],
    routes:[
      trail("Lamp street","Eel shoals","Slow breath","Its shell halves damage for 2s every 7s. At 60% HP a wave strikes for double after 2s."),
      trail("Palace lock","Shell armor","Deep breath","Its shell blocks 35% for 4s every 9s. At 30% HP a wave strikes for 280% after 3s."),
    ],
    pages:[
      ["Post beneath the sea","Tor drops the bundle into his net. The current pulls him down until the lamps look like a necklace laid out at his feet."],
      ["Dry doorstep","The baker’s boots stand outside the last house. Inside, a kettle is singing. Someone has mended the child’s little shoes."],
      ["Under the lock","A giant sleeper cradles the city. Each breath draws water through the palace lock and sets the street lamps swaying."],
      ["The spiral horn","Tor hangs a shell beside the village waterfall. Its spiral catches every name spoken on the drowned street."],
      ["A borrowed voice","At dusk a girl calls her father home. A second voice answers in perfect time, from the glassmaker’s shuttered room."],
    ],
  },
  mirror_kingdom: {
    id:"mirror_kingdom", name:"The Mirror Kingdom", zoneId:"hollow_realm", keeper:"Edda",
    objective:"Find Vesper Moth gear", token:"Gilt Mirror",
    scout:"Glasswing", guard:"Hollow Herald", boss:"The Other Self", damage:[M,P,M], budget:[39,39300,5440],
    routes:[
      trail("East pane","Glass swarms","Borrowed face","Your double copies your damage type and attack rhythm. It guards your damage type first, changing every 3s."),
      trail("West pane","Heavy heralds","Back of the glass","Your double copies your damage type and attack rhythm. It guards the opposite type first, changing every 5s."),
    ],
    pages:[
      ["The wrong side","Edda lifts the gilt shard. In it the tavern door opens the wrong way. Beyond the door you see yourself coming home."],
      ["A voice kept","The glass has kept the girl’s call for so long that the words have worn away. Only the sound of her breath remains."],
      ["The other road","Your double holds up a floury hand. On the other side of the glass a baker has taken your place at the gate."],
      ["A true reflection","Edda fits the last piece into the mirror by the village well. For the first time, both sides show the same road."],
      ["One fine thread","A line of gold runs through the silver backing. Edda pulls it free and winds it round Ylva’s little seed."],
    ],
  },
  first_root: {
    id:"first_root", name:"The First Root", zoneId:"worldtree", keeper:"Ylva",
    objective:"Find Golden Hare gear", token:"First Seed",
    scout:"Rootling", guard:"Bark Sentinel", boss:"The Architect", damage:[M,P,M], budget:[40,48600,5575],
    routes:[
      trail("Thread of gold","Restless roots","The first binding","A Rootling wakes at 8s. Living allies shield the Architect at half HP. Alternating guards break at 25%, releasing a double hit after 2s."),
      trail("Thread of ash","Bark sentinels","The last binding","A Rootling wakes at 6s. Living allies shield the Architect at 60% HP. Alternating guards break at 30%, releasing a triple hit after 3s."),
    ],
    pages:[
      ["The gate plan","Ylva lays a creased drawing on the hearth. The roots on the paper are roads. Every line ends at a gate in the village."],
      ["A father’s coat","A wooden peg stands by the first root. It holds a coat with a floury cuff. The lantern below it is still warm."],
      ["The last toll","The Architect has kept a ledger of every crossing. Ylva finds her father’s name. On the next line, in a child’s hand, is her own."],
      ["The First Seed","Ylva plants the First Seed beside the hearth. Its roots lift an old paving stone. Underneath, six wardens have signed the plan."],
      ["The road home","The baker takes his coat from the peg. His daughter carries the light. Behind them, one by one, the lamps turn towards the forest to guide the next traveller."],
    ],
  },
} as const satisfies Record<DelveId,Delve>;

export function isDelve(id:unknown):id is DelveId {
  return typeof id==="string" && Object.hasOwn(DELVES,id);
}

export function delveTokens(p:Profile): DelveId[] {
  return DELVE_IDS.filter(id=>p.paths?.buried?.forgotten?.[id]?.includes(10));
}

const types = ["scout","guard","boss"] as const;
const idFor = (id:DelveId, i:number)=>id+"_"+types[i];
const foes: Record<string,EnemyArchetypeDef>={};
const maps = new Map<DelveId,[ZoneDef,ZoneDef]>();

// The scouts carry more of the damage budget, guards more HP. Two paths
// through the same region share a boss budget but differ in party composition.
const formations = [
  ["00","01","000","10","001","00","100","010","011","2"],
  ["1","10","11","01","110","11","101","11","111","2"],
] as const;
const hp = [2350,2700,3250,3600,5200,4150,4700,5500,7000,10000] as const;
const dps = [5100,5350,5600,5900,7600,6800,7200,7850,8850,10000] as const;

function region(def:Delve, route:0|1):ZoneDef {
  const [level,life,power]=def.budget;
  const stages=formations[route].map((formation,index):StageDef=>{
    const lead = index===9 && def.id==="forgotten_watch" ? (route ? "21" : "20")
      : index===9 && def.id==="first_root" ? "210" : formation;
    return {
      index,level:level-Math.floor((9-index)/2),
      hpBudget:applyBp(life,hp[index]!),dpsBudget100:applyBp(power,dps[index]!),
      role:index===9 ? "boss" : index===4 || index===8 ? "elite" : "normal",
      enemies:[...lead].map(n=>idFor(def.id,Number(n))),
    };
  });
  return {id:def.id,background:def.id,name:def.name,description:def.routes[route].name,
    implemented:true,order:0,stages,unlocks:[],trailStageIndex:0,lootTableId:"",bossLootTableId:"",
    stageRewards:{xpBase:0,xpPerLevel:0,goldBase:0,goldPerLevel:0,masteryBase10:0,masteryPerLevel10:0},
    firstClearGold:0,cache:{xp:0,gold:0,mastery:0,rolls:0}};
}

for (const [regionIndex,id] of DELVE_IDS.entries()) {
  const def=DELVES[id];
  for (const [index,type] of types.entries()) {
    const key=idFor(id,index);
    foes[key]={
      id:key,sprite:key,name:def[type],damageType:def.damage[index]!,
      hpWeight:[4,8,36][index]!,damageWeight:[5,4,20][index]!,
      armor:[6,32,20][index]!+regionIndex*[4,10,7][index]!,
      attackRateMilli:[1430,720,930][index]!+regionIndex*20,
    };
  }
  maps.set(id,[region(def,0),region(def,1)]);
}

export function delveZone(id:DelveId,route:0|1) {
  return maps.get(id)![route];
}
export const delveEnemy = (id:string)=>foes[id]!;

export function forgottenProgress(p:Profile,content:ContentIndex,id:DelveId) {
  const def=DELVES[id];
  const previous=DELVE_IDS[DELVE_IDS.indexOf(id)-1];
  const ready=previous ? p.paths?.buried?.forgotten?.[previous]?.includes(10) : p.paths?.buried?.cleared.includes(10);
  const clue=!ready ? "Complete either route in " + (previous ? DELVES[previous].name : "The Buried Forge") + "."
    : !p.adventure.zones[def.zoneId]?.cleared ? "Light the " + content.zone(def.zoneId).name + " Beacon."
    : !villageVisit(p,content,def.zoneId).complete ? def.objective + " to bring " + def.keeper + " home." : "";
  const cleared:readonly [number,number] = p.paths?.buried?.forgotten?.[id] ?? [0,0];
  const collected=cleared.includes(10);
  const seen=[!clue,cleared[0]>=5,cleared[1]>=5,collected,cleared.every(n=>n===10)];
  const next=maps.get(id)!.map((zone,i)=>{
    const stage=zone.stages[cleared[i]!];
    if (!stage) return;
    return { level:stage.level,role:stage.role,names:stage.enemies.map(key=>foes[key]!.name) };
  });
  const stories:Story[]=def.pages.filter((_,i)=>seen[i]);
  return {clue,cleared,collected,next,stories};
}

/** Combine existing deterministic encounter primitives. No loot roll, world
 * event or new global timer can affect these gates or their immutable records. */
export function forgottenBoss(id:DelveId, route:0|1, enemies:EnemyInit[], hero:{damageType:DamageType;attackRateMilli:number}) {
  const lead=enemies[0]!;
  switch (id) {
    case "forgotten_watch":
      lead.behavior={kind:"web",every:route?2:3,delayMs:route?400:600};
      enemies[1]!.rootHeal={bossId:lead.archetypeId,telegraphMs:1500,pulseTimesMs:route?[8000]:[6000,12000],healBp:route?1400:800};
      break;
    case "silent_kiln":
      lead.behavior={kind:"knell",every:route?4:3,ticks:route?4:3,tickMs:650,tickBp:1600};
      lead.drakeEruption={thresholdBp:route?3500:6000,telegraphMs:route?3000:2000,hitBp:route?30000:20000};
      break;
    case "drowned_lanterns":
      lead.behavior={kind:"rekindle",thresholdBp:route?7000:5000,healBp:route?800:1200};
      lead.tidalSurge={thresholdBp:route?4000:7000,telegraphMs:route?3000:2000,hitBp:route?25000:18000};
      break;
    case "broken_crown":
      lead.behavior={kind:"charge",every:route?4:3,windupMs:1000,hitBp:route?25000:20000};
      lead.mirrorGuard={periodMs:route?3000:4000,reductionBp:2200,first:route?M:P};
      break;
    case "white_silence":
      lead.behavior={kind:"charge",every:route?4:3,windupMs:route?1200:800,hitBp:route?20000:16500};
      lead.frostMantle={thresholdBp:route?3500:5000,telegraphMs:route?3000:4000,hitBp:route?20000:16000,armor:route?90:55};
      break;
    case "city_below":
      lead.behavior={kind:"shell",cycleMs:route?9000:7000,closedMs:route?4000:2000,reductionBp:route?3500:5000};
      lead.tidalSurge={thresholdBp:route?3000:6000,telegraphMs:route?3000:2000,hitBp:route?28000:20000};
      break;
    case "mirror_kingdom":
      lead.damageType=hero.damageType;
      lead.hitDamage100=mulDivRound(lead.hitDamage100,lead.attackRateMilli,hero.attackRateMilli);
      lead.attackRateMilli=hero.attackRateMilli;
      lead.mirrorGuard={periodMs:route?5000:3000,reductionBp:3000,
        first:route?(hero.damageType===M?P:M):hero.damageType};
      break;
    case "first_root":
      lead.cocoon={hatchMs:route?6000:8000,tellMs:2000,hpBp:route?1800:2200,thresholdBp:route?6000:5000};
      lead.mirrorGuard={periodMs:4000,reductionBp:2500,first:route?P:M,
        lastRoot:{thresholdBp:route?3000:2500,telegraphMs:route?3000:2000,hitBp:route?30000:20000}};
      break;
  }
}
