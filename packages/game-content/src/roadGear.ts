import { SLOT_ORDER, type ContentSnapshot, type GearSetDef, type ItemDef, type ItemEffectDef,
  type MechanicDef, type SlotId, type StatBlock, type WeaponForm } from "@emberbound/shared-types";

type Rule = MechanicDef extends infer M ? M extends MechanicDef ? Omit<M,"id"> : never : never;
type Piece = { name:string; stats:StatBlock; trait:string; detail:string; rule:Rule; form?:WeaponForm };
const classes = ["warrior","mage","ranger","monk"] as const;
type Weapons = Record<typeof classes[number], Piece>;
type Armor = Record<Exclude<SlotId,"weapon">,Piece>;
const effect = (id:string,name:string,description:string,rule:Rule):ItemEffectDef =>
  ({name,description,mechanics:[{...rule,id} as MechanicDef]});
const piece = (name:string,stats:StatBlock,trait:string,detail:string,rule:Rule,form?:WeaponForm):Piece =>
  ({name,stats,trait,detail,rule,...(form && {form})});

// The campaign builder owns versioning and archives the preceding snapshot.
// Never backfill the other region's items into an earlier release or replay.
function append(prior:ContentSnapshot, zone:string, label:string, level:number, set:GearSetDef,
  weapons:Weapons, armor:Armor):ContentSnapshot {
  if (prior.gearSets?.some(s=>s.id===set.id)) throw new Error("Duplicate set: "+set.id);
  const items = [...prior.items];
  for (const classId of classes) for (const slot of SLOT_ORDER) {
    const p = slot==="weapon" ? weapons[classId] : armor[slot];
    const id = set.id+"_"+slot+"_"+classId;
    items.push({id,name:p.name,slot,classId,roadZoneId:zone,gearSetId:set.id,rarity:"epic",icon:slot,
      minEncounterLevel:level,stats:{...p.stats},tags:[label,set.name],
      effect:effect(id,p.trait,p.detail,p.rule),...(p.form && {weaponForm:p.form})} satisfies ItemDef);
  }
  return {...prior,items,gearSets:[...prior.gearSets??[],set]};
}

/** A short haste window rewards fast attack sequences and changing targets. */
export function withMoonveilRegalia(prior:ContentSnapshot):ContentSnapshot {
  const set:GearSetDef = {
    id:"moonveil",name:"Moonveil Regalia",
    four:effect("moonveil_four","Waxing Moon","Every fourth hit grants 9% attack speed for 2s.",
      {kind:"nth_hit_haste",every:4,statusId:"waxing_moon",hasteBp:900,durationMs:2000}),
    six:effect("moonveil_six","Tidepool","Every fifth attack deals 15% Attack as magic damage to each enemy, or 25% each against groups.",
      {kind:"nth_attack_splash",every:5,potencyBp:1500,packBp:2500,damageType:"magic"}),
    complete:effect("moonveil_full","Moonwake","While Waxing Moon is active, every third hit adds 34% Attack as magic damage.",
      {kind:"nth_hit_extra_damage",every:3,potencyBp:3400,requiresStatus:"waxing_moon",damageType:"magic"}),
  };
  return append(prior,"moonveil_marsh","Moonveil Marsh",18,set,{
    warrior:piece("Sickle of the Mere",{attack:14,critBp:200},"High Water",
      "Every fourth hit against a foe taking damage over time adds 27% Attack as physical damage.",
      {kind:"nth_hit_extra_damage",every:4,potencyBp:2700,requiresTargetDot:true,damageType:"physical"},"axe"),
    mage:piece("Reedlight",{attack:13,critBp:280},"Will-o'-Wisp",
      "Every fourth hit while warded adds 31% Attack as magic damage.",
      {kind:"nth_hit_extra_damage",every:4,potencyBp:3100,requiresWard:true,damageType:"magic"},"wand"),
    ranger:piece("Heronwing",{attack:13,attackRateMilli:54},"Reed Flight",
      "Every third attack strikes a second enemy for 38% Attack as physical damage.",
      {kind:"nth_attack_split",every:3,targets:1,potencyBp:3800,appliesDots:0,damageType:"physical"}),
    monk:piece("Stillwater Bindings",{attack:12,attackRateMilli:68},"Rippling Palm",
      "Every third hit during Flow adds 29% Attack as physical damage.",
      {kind:"nth_hit_extra_damage",every:3,potencyBp:2900,requiresStatus:"flow",damageType:"physical"}),
  },{
    head:piece("Mothwing Hood",{hp:32,armor:6,critBp:340},"Dusk Sight","Direct hits ignore 5% armor.",
      {kind:"armor_pierce",pierceBp:500}),
    chest:piece("Moonlit Surcoat",{hp:60,armor:12,attack:3},"Marsh Mist",
      "Start with 4% max HP as ward. Every sixth attack restores 3% Attack up to 6% max HP.",
      {kind:"ward",startBp:400,every:6,potencyBp:300,capBp:600}),
    gloves:piece("Rushweave Cuffs",{attack:6,attackRateMilli:165,critBp:570},"Slipstream",
      "Critical hits delay the enemy's next attack by 250ms. 4s cooldown.",
      {kind:"critical_delay",delayMs:250,cooldownMs:4000}),
    boots:piece("Wader's Steps",{hp:24,armor:5,attackRateMilli:125},"Crosscurrent",
      "Changing targets restores 1% max HP and grants 8% attack speed for 2s. 4s cooldown.",
      {kind:"new_target_haste",healMaxHpBp:100,hasteBp:800,durationMs:2000,cooldownMs:4000}),
    ring:piece("Lunar Pearl",{attack:7,hp:14,critBp:570},"Silver Dew",
      "Critical hits heal 8% Attack. 3s cooldown.",{kind:"critical_heal",potencyBp:800,cooldownMs:3000}),
  });
}

/** Armor powers the counterstroke. Ward and guard alternate with enemy attacks. */
export function withIronrootBastion(prior:ContentSnapshot):ContentSnapshot {
  const set:GearSetDef = {
    id:"ironroot",name:"Ironroot Bastion",
    four:effect("ironroot_four","Sapwood","Start with 5% max HP as ward. Every fifth attack restores 4% Attack up to 7% max HP.",
      {kind:"ward",startBp:500,every:5,potencyBp:400,capBp:700}),
    six:effect("ironroot_six","Heart Ring","Reduce an incoming strike by 18%. 4s cooldown.",
      {kind:"periodic_guard",reductionBp:1800,cooldownMs:4000}),
    complete:effect("ironroot_full","Timberfall","Every fourth hit adds 18% Attack plus 30% Armor as physical damage, capped at 38% Attack.",
      {kind:"nth_hit_extra_damage",every:4,damageType:"physical",potencyBp:1800,armorBonus:{potencyBp:3000,attackCapBp:2000}}),
  };
  return append(prior,"ironroot_pass","Ironroot Pass",21,set,{
    warrior:piece("Bellwood Maul",{attack:14,armor:4},"Knell",
      "After taking strike damage, return 24% Attack as physical damage. 3s cooldown.",
      {kind:"on_damaged_retaliate",chanceBp:10000,potencyBp:2400,cooldownMs:3000,damageType:"physical",appliesDots:0},"mace"),
    mage:piece("Heartwood Crook",{attack:14,hp:21},"Ember Bark",
      "Every fifth hit against a foe taking damage over time adds 31% Attack as magic damage.",
      {kind:"nth_hit_extra_damage",every:5,potencyBp:3100,requiresTargetDot:true,damageType:"magic"}),
    ranger:piece("Splitbark Arbalest",{attack:14,critBp:235},"Burr Bolt",
      "Critical hits delay the enemy's next attack by 310ms. 4s cooldown.",
      {kind:"critical_delay",delayMs:310,cooldownMs:4000},"crossbow"),
    monk:piece("Pilgrim's Bough",{attack:13,attackRateMilli:60},"Deep Roots",
      "Every sixth hit heals 9% Attack. 3s cooldown.",{kind:"nth_hit_heal",every:6,potencyBp:900,cooldownMs:3000},"quarterstaff"),
  },{
    head:piece("Grafted Sallet",{hp:39,armor:8,critBp:260},"Branch Hook",
      "Every fifth hit delays the enemy's next attack by 190ms. 4s cooldown.",
      {kind:"nth_hit_delay",every:5,delayMs:190,cooldownMs:4000}),
    chest:piece("Rivetbark Plate",{hp:71,armor:15,attack:2},"Resin Seal",
      "Restore 4% max HP once when reduced to 40% HP.",{kind:"health_threshold",thresholdBp:4000,healBp:400}),
    gloves:piece("Ringmail Grips",{attack:6,armor:5,attackRateMilli:150,critBp:300},"Hard Grain",
      "Direct hits ignore 6% armor.",{kind:"armor_pierce",pierceBp:600}),
    boots:piece("Rootbound Treads",{hp:32,armor:7,attackRateMilli:94},"Firm Footing",
      "At 50% HP, gain 10% attack speed for 3s. 10s cooldown.",
      {kind:"wounded_haste",thresholdBp:5000,hasteBp:1000,durationMs:3000,cooldownMs:10000}),
    ring:piece("Amberheart",{attack:7,hp:23,critBp:410},"Pitch Drop",
      "Every fifth hit at or below 60% HP heals 8% Attack. 3s cooldown.",
      {kind:"nth_hit_heal",every:5,requiresHpBelowBp:6000,potencyBp:800,cooldownMs:3000}),
  });
}
