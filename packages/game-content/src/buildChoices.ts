import type { GearSetDef, ItemDef, MechanicDef } from "@emberbound/shared-types";

// Only the new catalog uses these interactions. Prior record hashes keep the old rules.
export function buildChoices(item:ItemDef):ItemDef {
  if (!item.effect) return item;
  const extend = (text:string,mechanic:MechanicDef):ItemDef => ({...item,effect:{...item.effect!,
    description:item.effect!.description+" "+text,mechanics:[...item.effect!.mechanics,mechanic]}});
  if (item.gearSetId==="tempo") {
    const m=item.effect.mechanics[0];
    if(item.slot==="weapon" && m?.kind==="nth_hit_haste") return {...item,effect:{...item.effect,
      description:"Defeating an enemy with a basic hit gives "+m.hasteBp/100+"% attack speed for "+m.durationMs/1000+"s. No cooldown.",
      mechanics:[{kind:"basic_finish",id:m.id,haste:{potencyBp:m.hasteBp,durationMs:m.durationMs},cooldownMs:0}]}};
    if(item.slot==="boots" && m?.kind==="nth_attack_splash") return {...item,effect:{...item.effect,
      description:"Every fifth attack strikes up to two other enemies for "+m.potencyBp/100+"% Attack.",
      mechanics:[{kind:"nth_attack_split",id:m.id,damageType:m.damageType,potencyBp:m.potencyBp,every:m.every,targets:2,appliesDots:0}]}};
  }
  switch (item.id) {
    case "unique_greenfields_monk_clover":
      return extend("With ward, every sixth consecutive hit on the same surviving foe adds 195% Attack.",
        {id:item.id+"_pulse",kind:"nth_hit_extra_damage",every:6,consecutive:true,requiresWard:true,potencyBp:19500,damageType:"physical"});
    case "unique_greenfields_warrior_thorn":
      return extend("Every eighth consecutive hit on the same surviving foe adds 120% Attack if one of your damage stacks remains.",
        {id:item.id+"_tear",kind:"nth_hit_extra_damage",every:8,consecutive:true,requiresOwnDotStacks:1,potencyBp:12000,damageType:"physical"});
    case "unique_greenfields_mage_husk":
      return {...item,effect:{...item.effect,description:"Every fifth consecutive basic hit on a surviving foe spends up to 38% Attack in ward. Spend any to strike for 74% Attack plus the ward spent.",
        mechanics:item.effect.mechanics.map(m=>m.kind==="nth_hit_extra_damage"?{...m,consecutive:true,potencyBp:7400}:m)}};
    default:return item;
  }
}

export function tunedSet(set:GearSetDef):GearSetDef {
  if (set.id==="tempo") return {...set,
    four:{...set.four, description:"Changing basic targets grants 12% attack speed for 2s. The first target does not count.",
      mechanics:[{id:"set_count_in",kind:"new_target_haste",hasteBp:1200,durationMs:2000}]},
    six:{...set.six, description:"Every third attack echoes into another living enemy for 25% Attack.",
      mechanics:[{id:"set_overtone",kind:"nth_attack_split",targets:1,every:3,potencyBp:2500,damageType:"magic",appliesDots:0}]},
    complete:{...set.complete, description:"Every sixth attack sends a shockwave to up to two other enemies for 70% Attack each.",
      mechanics:[{id:"set_final_measure",kind:"nth_attack_split",targets:2,every:6,potencyBp:7000,damageType:"magic",appliesDots:0}]}};
  if (set.id==="anvilwatch") return {...set, complete:{...set.complete,
    description:"Every fourth basic hit adds 60% Attack against a foe taking damage over time. The same attack hits up to two other enemies for 35% Attack.",
    mechanics:[...set.complete.mechanics,{kind:"nth_attack_split",id:"set_flying_iron",every:4,targets:2,potencyBp:3500,damageType:"physical",appliesDots:0}]}};
  if (set.id==="glassfire") return {...set,complete:{...set.complete,
    description:"Every fourth attack deals magic damage to all enemies for 35% Attack, or 75% when two or more survive.",
    mechanics:[{kind:"nth_attack_splash",id:"set_kiln_bloom",every:4,potencyBp:3500,packBp:7500,damageType:"magic"}]}};
  if (set.id==="thornrunner") return {...set,complete:{...set.complete,
    description:"Every third attack strikes up to two other enemies for 50% Attack and applies class damage over time.",
    mechanics:[{kind:"nth_attack_split",id:"set_greenflight",every:3,targets:2,potencyBp:5000,damageType:"physical",appliesDots:1}]}};
  return set;
}
