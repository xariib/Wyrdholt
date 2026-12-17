// node --import tsx tools/sim/build-catalog.mjs
import {writeFileSync} from "node:fs";
import {CONTENT as catalog} from "@emberbound/game-content";
import {ContentIndex,TALENT_TIER_LEVELS,CLAN_GOALS,CHESTS,clanStock,eventStock} from "@emberbound/game-core";
const content=new ContentIndex(catalog);
const lines=["# Wyrdholt build and rewards catalog","",catalog.contentVersion+" · Rebuild with `node --import tsx tools/sim/build-catalog.mjs`.","","## Set thresholds","",
"One piece grants its base stats. Two matching pieces activate the traits of every matching piece worn. Four add the first effect. Six retain all of those benefits and add the last two effects. Standalones activate immediately and count toward no threshold. Mixed rarities count equally.",""];
function table(head,rows) {
  lines.push("| "+head.join(" | ")+" |","|"+head.map(()=>"---").join("|")+"|",...rows.map(row=>"| "+row.map(v=>String(v??"").replaceAll("|"," / ")).join(" | ")+" |"),"");
}
const describe=e=>e?"**"+e.name+"** · "+e.description:"—";
table(["Set","Four","Six","Complete talent"],catalog.gearSets.map(s=>[s.name,...[s.four,s.six,s.complete].map(describe)]));
lines.push("## Equipment and sources","","Attack rate is in thousandths per second and crit uses basis points. The Level column gives minimum encounter level for ordinary rolls. A character gate, if present, follows a slash. Promotions indicate the prerequisite base item. Signature targeting shows the initial chance, soft threshold, increase per roll and guaranteed roll, then repeat chance and guarantee. Use the in-game source panel for current progress.","",
"Normal and elite victories bank eligible combat time. Each full minute rolls 1% for the zone encounter. Each timely win before 90 seconds grants one locked reward from the ten entries for that class and zone. Each entry has 10% conditional odds, including repeats. The Vault rolls once for the rewarded leader on victory. One lead per UTC day and the existing daily three Gold rewards apply. An unsuccessful lead still uses the entry. Each Vault piece has 7.5% unconditional odds per qualifying win. A daily Hunt or Rift grants its scheduled entry-class reward on the first eligible victory. Rotation and claim status appear on the item.","");
const source=i=>{
  if(i.promotionBase)return "Promote "+i.promotionBase;
  if(i.dungeonId)return "Briar Vault";
  if(i.uniqueZoneId){const z=content.zone(i.uniqueZoneId);return z.name+" · "+z.uniqueEncounter.name;}
  if(i.signature){
    const s=i.signature;
    return s.source+" ≥ "+s.minTier+" · "+s.baseBp/100+"%, "+s.softAfter+", +"+s.riseBp/100+"%, "+s.hardAt+" · "+s.repeatBaseBp/100+"%, "+s.repeatHardAt;
  }
  if(i.huntId){const h=content.hunts.get(i.huntId);return (h.rift?"Rift · ":"Hunt · ")+h.boss.name;}
  return "Ordinary pool";
};
for(const [heading,filter] of [
  ["Set pieces",i=>i.gearSetId],
  ["Vault",i=>i.dungeonId],
  ["Adventure encounters",i=>i.uniqueZoneId],
  ["Hunts, Rifts and signature targets",i=>i.huntId||i.signature],
]){
  const items=catalog.items.filter(filter);
  lines.push("### "+heading+" · "+items.length,"");
  table(["Class / slot","Piece and ID","Rarity / level","Stats","Trait","Source"],items.map(i=>[i.classId+" / "+i.slot,i.name+" · `"+i.id+"`",i.rarity+" "+i.minEncounterLevel+(i.minFindLevel?"/"+i.minFindLevel:""),Object.entries(i.stats).map(([k,v])=>v+" "+k).join(", "),describe(i.effect),source(i)]));
}
lines.push("## Combat paths","","Counters and banks belong to one hero and clear at fight start. Only basic attacks advance hit counters. Consecutive hits reset on switching targets. Direct attacks use the normal damage, armor and critical hit rules. Ward sources share one pool up to the largest cap. Class effects resolve first, then equipment in slot order and set thresholds. One release never rolls a new basic attack. Fork rows cost one point for either choice. The separate first-Hunt point buys one utility.","");
for(const t of catalog.talentTrees)for(const path of t.branches){
  lines.push("### "+t.classId+" · "+path.name,"");
  table(["Level","Skill","Alternative"],[...path.nodes.map((n,i)=>[TALENT_TIER_LEVELS[i],describe(n),describe(n.alternative)]),["Hunt",...path.hunt.map(describe)]]);
}
lines.push("## Clan missions","","Monday at 00:00 UTC. Earn 5, then 7, then 8 contribution and two Tokens for each completed tier. Routes use the greater completed tier.","");
table(["Mission","Activity","Goals","Alternate"],CLAN_GOALS.map(g=>[g.name,g.label,g.goals.join(" / "),g.alternate?g.alternate.label+" "+g.alternate.goals.join(" / "):"—"]));
table(["Chest","Score per active member","Tokens","Gold","Scrap"],CHESTS.map((c,i)=>[i+1,c.target,c.tokens,c.gold,c.scrap]));
lines.push("## Rotation schedules","","Seasons rotate every fourteen days from 7 December 2026 UTC. Add the corresponding permanent relic for 48 Seals once per theme and ten tonic wins for 12 Seals per purchase. Each clan column covers eight Monday windows. The first cycle starts on week index 0, Monday 29 December 1969 UTC. Supplies reset weekly, collections once per ID. The archive follows the preceding theme in each cycle. No archive item grants stats.","");
for(const [label,lists] of [["Vigil Seals",[0,1,2].map(eventStock)],["Clan Tokens",[0,8,16,24].map(clanStock)]]){
  table([label,...lists.map((_,i)=>"Rotation "+(i+1))],lists[0].map((o,i)=>[o.costs.join(" / "),...lists.map(list=>list[i].name+" · "+list[i].id)]));
}
writeFileSync("docs/reports/BUILD_REWARDS_CATALOG.md",lines.join("\n"));
