// Match three equal party members through all waves, then measure the daily reward window.
import {CONTENT} from "@emberbound/game-content";
import {ContentIndex,createProfile,createInstance,partySnapshot,runPartyDungeon} from "@emberbound/game-core";
const content=new ContentIndex(CONTENT);
for(const level of [10,22,40]) {
  const members=["mage","ranger","monk"].map((cls,i)=>{
    const p=createProfile(content,{name:"Test",activeClassId:cls,alternateClassId:"warrior",nowWallMs:0,masterSeed:i+1});
    p.character.level=level;p.character.xp=content.levelTotals[level-1];
    p.character.masteryXp[cls]=content.masteryTotals(content.classDef(cls).masteryTrackId)[level/2-1];
    p.adventure.zones.greenfields.cleared=true;
    const set=["glassfire","thornrunner","stillbell"][i];
    for(const item of CONTENT.items.filter(item=>item.gearSetId===set && !item.promotionBase))
      p.equipment[item.slot]=createInstance(p,item.id,{isNew:false}).id;
    return partySnapshot(content,"hero"+i,1,p);
  });
  const wins=[];
  for(let seed=4001;seed<=4100;seed++){
    const run=runPartyDungeon(content,"briar_vault",members,seed);
    if(run.won)wins.push(run.fights.reduce((s,f)=>s+f.summary.durationMs,0));
  }
  console.log(level,wins.length,wins.sort((a,b)=>a-b)[Math.floor(wins.length/2)]);
}
