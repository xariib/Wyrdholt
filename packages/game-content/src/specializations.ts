import type { MechanicDef, TalentDef, TalentTreeDef } from "@emberbound/shared-types";

type Branch = TalentTreeDef["branches"][number];
type Rule = { [K in MechanicDef["kind"]]: Omit<Extract<MechanicDef,{kind:K}>,"id"> }[MechanicDef["kind"]];
const paths: Record<string,[string,string,Rule][]> = {
  warrior:[
    ["Ironbound","Convert absorbed blows into hammer strikes.",{kind:"ward",startBp:400,every:4,potencyBp:1500,capBp:600}],
    ["Breaker","Fracture one enemy’s armor.",{kind:"armor_pierce",pierceBp:500}],
  ],
  monk:[
    ["Dawn Palm","Store excess healing for your next blow.",{kind:"nth_hit_heal",every:3,potencyBp:3200,cooldownMs:2000}],
    ["Hollow Bell","Alternate light and heavy strikes.",{kind:"nth_hit_extra_damage",every:2,potencyBp:2400,damageType:"physical"}],
  ],
  mage:[
    ["Stormcall","Chain static through a pack.",{kind:"on_hit_echo",chanceBp:1500,potencyBp:3000,damageType:"magic"}],
    ["Frostscript","Chill and shatter a single target.",{kind:"nth_hit_delay",every:4,delayMs:180,cooldownMs:4000}],
  ],
  ranger:[
    ["Deadeye","Focus on one enemy for a precision shot.",{kind:"execute",thresholdBp:2500,bonusBp:1000}],
    ["Trailblazer","Carry momentum to the next enemy.",{kind:"opening_strike",potencyBp:4000,damageType:"physical"}],
  ],
};
const openings: Record<string,string> = {
  Ironbound:"Start with 4% max HP ward. Every fourth attack restores 15% Attack as ward, capped at 6% max HP.",
  Breaker:"Ignore 5% armor on direct hits.", "Dawn Palm":"Heal 32% Attack every third hit, 2s cooldown.",
  "Hollow Bell":"Every second hit adds a strike for 24% Attack.",Stormcall:"15% chance to echo for 30% Attack.",
  Frostscript:"Every fourth hit delays the next basic attack by 0.18s, 4s cooldown.",
  Deadeye:"Direct hits deal 10% more damage below 25% enemy HP.",Trailblazer:"First hit on each surviving target adds 40% Attack.",
};
const signatures: Record<string,string> = {
  Ironbound:"Absorbing damage stores one charge (max 3). Spend three on your next hit for 60% Attack plus Armor, capped at 100% Attack.",
  Breaker:"Every fourth consecutive hit consumes four fractures on this foe for 80% Attack.",
  "Dawn Palm":"Bank half of excess healing up to 35% Attack. Spend the bank on the next surviving target after a basic hit.",
  "Hollow Bell":"Every sixth hit releases resonance for 95% Attack.",
  Stormcall:"Every fourth basic hit discharges 50% Attack to up to two other enemies, or 32% to an isolated target.",
  Frostscript:"Every fifth consecutive hit consumes chill for 85% Attack.",
  Deadeye:"Every fifth consecutive hit adds a precision shot for 110% Attack.",
  Trailblazer:"After a kill, changing targets adds 90% Attack to the new foe.",
};

const conversions:Record<string,[string,string]> = {
  Ironbound:["Hot iron","Instead of saving three charges, consume one with 10% Attack in ward for 28% Attack plus Armor, capped at 48% Attack."],
  Breaker:["Keep the breach","Replace the fourth-hit blow. From the fourth consecutive hit, direct hits on that foe ignore another 35% of remaining armor."],
  "Dawn Palm":["Cupped hands","Release the bank as ward instead of damage. Ward cap at least 4% max HP."],
  "Hollow Bell":["Peal","Replace the sixth-hit release. Every third basic hit deals 95% Attack to all foes if at least two survive. No release on a lone target."],
  Stormcall:["Lightning rod","Focus every fourth discharge on the surviving primary foe for 65% Attack instead of chaining."],
  Frostscript:["Rime","Replace shatter with 50% Attack and a 350ms basic attack delay every fifth consecutive hit, at most once per 4s. Against isolated foes deal 105% instead without delay."],
  Deadeye:["Last light","Replace the fifth-hit precision shot with 80% Attack, or 220% at or below 35% enemy HP."],
  Trailblazer:["Catch breath","Each transfer also restores 2% max HP, 5s cooldown."],
};

export function specialize(tree: TalentTreeDef): TalentTreeDef {
  const branches: Branch[] = [...tree.branches,...paths[tree.classId]!.map(([name,description])=>({name,description,nodes:[]}))];
  return {...tree, branches:branches.map((branch,index) => {
    const prefix = tree.classId + "_path" + index + "_";
    const damageType = tree.classId==="mage" ? "magic" : "physical";
    const make = (key:string,name:string,description:string,rule:Rule):TalentDef => ({
      id:prefix+key,name,description,mechanic:{...rule,id:"talent_"+prefix+key},
    });
    const extra = (key:string,name:string,every:number,power:number) =>
      make(key,name,`Every ${every} basic hits, strike for ${power}% Attack.`,{kind:"nth_hit_extra_damage",every,potencyBp:power*100,damageType});
    const old = branch.nodes;
    const start = paths[tree.classId]![index-2];
    const nodes = [
      old[0] ?? make("1",branch.name,openings[branch.name]!,start![2]),
      start ? make("2",branch.name+" · Release",signatures[branch.name]!,{kind:"path_release",path:branch.name})
        : extra("2",branch.name+" · Reprise",6,15),
      old[1] ?? make("3","Steady breath","Critical hits heal 15% Attack, 5s cooldown.",{kind:"critical_heal",potencyBp:1500,cooldownMs:5000}),
      extra("4","Driving blow",5,15),
      old[2] ?? make("5","Second beat","Every fifth hit grants 8% haste for 2s.",{kind:"nth_hit_haste",every:5,hasteBp:800,durationMs:2000,statusId:prefix+"rush"}),
      make("6","Cover","Reduce one incoming basic hit by 8% every 8s.",{kind:"periodic_guard",reductionBp:800,cooldownMs:8000}),
      make("7","Cut short","Deal 4% more direct damage below 25% enemy HP.",{kind:"execute",thresholdBp:2500,bonusBp:400}),
      make("8","Crossfire","Every sixth attack strikes another enemy for 28% Attack.",{kind:"nth_attack_split",targets:1,every:6,potencyBp:2800,damageType,appliesDots:0}),
      make("9","Trail rhythm","Changing targets grants 5% haste for 1s.",{kind:"new_target_haste",hasteBp:500,durationMs:1000}),
      old[3] ?? make("10","Turn the tide","After health damage, counter for 30% Attack every 3s.",{kind:"on_damaged_retaliate",chanceBp:10000,potencyBp:3000,damageType,cooldownMs:3000,appliesDots:0}),
      old[4] ?? make("11","Splinter","Direct hits ignore 8% armor.",{kind:"armor_pierce",pierceBp:800}),
      old[5] ?? make("12","Gather","Every fifth hit restores 18% Attack, 4s cooldown.",{kind:"nth_hit_heal",every:5,potencyBp:1800,cooldownMs:4000}),
      make("13","Opening edge","First strike on a surviving target adds 10% Attack.",{kind:"opening_strike",potencyBp:1000,damageType}),
      old[6] ?? make("14",branch.name+" · Crescendo","Every sixth hit deals 45% Attack to all enemies.",{kind:"nth_attack_splash",every:6,potencyBp:4500,damageType}),
    ];
    nodes[3]!.alternative = make("4b","Field dressing","Every fifth hit heals 18% Attack, 5s cooldown.",{kind:"nth_hit_heal",every:5,potencyBp:1800,cooldownMs:5000});
    nodes[7]!.alternative = make("8b","Hold ground","Gain 3% max HP ward at battle start.",{kind:"ward",startBp:300,capBp:300,every:1,potencyBp:0});
    if (start) {
      const [name,description] = conversions[branch.name]!;
      if (branch.name==="Trailblazer") nodes[7]=make("8","Tailwind","Changing targets also gives 12% haste for 2s.",{kind:"new_target_haste",hasteBp:1200,durationMs:2000});
      if (branch.name==="Deadeye") nodes[7]=make("8","Pinpoint","Direct shots ignore another 15% armor.",{kind:"armor_pierce",pierceBp:1500});
      nodes[7]!.alternative = make("8b",name,description,{kind:"path_release",path:branch.name,alternate:true});
    }
    nodes[11] = {...nodes[11]!,alternative:extra("12b","Deep cut",4,24)};
    const hunt = [make("hunt1",branch.name+" · Pursuit","Changing targets grants 6% haste for 2s.",{kind:"new_target_haste",hasteBp:600,durationMs:2000}),
      make("hunt2",branch.name+" · Shelter","Open with 2% max HP ward.",{kind:"ward",startBp:200,capBp:200,every:1,potencyBp:0})];
    const utilities:Rule[] = [
      {kind:"critical_heal",potencyBp:1000,cooldownMs:4000},
      {kind:"nth_hit_delay",every:5,delayMs:110,cooldownMs:5000},
      {kind:"nth_hit_heal",every:4,potencyBp:1200,cooldownMs:4000},
      {kind:"new_target_haste",hasteBp:800,durationMs:2000},
    ];
    hunt[0]=make("hunt1",branch.name+" · Pursuit",["Critical hits heal 10% Attack, 4s cooldown.","Every fifth hit delays the next attack by 110ms, 5s cooldown.","Every fourth hit heals 12% Attack, 4s cooldown.","Changing targets grants 8% haste for 2s."][index]!,utilities[index]!);
    return {...branch,nodes,hunt,legacy:old.map(n=>n.id)};
  })};
}
