// node --import tsx tools/sim/long-road-bosses.mjs [seeds] [level] [rank] [catalog|current] [Resolve rank]
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { playerFor,start } from "../fixtures/veteran.mjs";
const current=new core.ContentIndex(CONTENT);
const [n=100,l=27,m=18,version,aid=0]=process.argv.slice(2);
const c=version && version!=="current"?current.forFightVersion(version):current;
const zones=["cinder_spire","frostveil_peaks","sunken_kingdom","hollow_realm","worldtree"];
if(!Number.isInteger(+aid)||+aid<0||+aid>5)throw Error("Invalid Resolve rank");
console.log(c.snapshot.contentVersion,n,l,m,aid,zones);
for(const cls of ["warrior","mage","ranger","monk"]){
  const grid=[];
  for(let branch=0;branch<4;branch++){
    const p=playerFor(core,c,cls,4001,{level:+l,rank:+m,rarity:"legendary",branch});
    grid.push(zones.map(zoneId=>{
      if(+aid) Object.assign(p.adventure.zones[zoneId],{unlocked:true,bestStage:20,resolve:{version:1,stage:20,defeats:3*aid,practice:0}});
      let wins=0,damage=0,hp=0;
      for(let seed=1;seed<=+n;seed++){
        p.masterSeed=seed;
        const f=core.prepareFight(p,c,{zoneId,mode:"push",stageIndex:19,runIndex:1,hp100:null},{recordEvents:false,contentTimeMs:start});
        if(f.summary.outcome==="victory")wins++;
        damage+=f.summary.enemies.reduce((s,e)=>s+Math.max(0,e.hp100),0);
        hp+=f.setup.enemies.reduce((s,e)=>s+e.maxHp100,0);
      }
      return wins+"/"+Math.round(damage*100/hp);
    }).join(" "));
  }
  console.log(cls,grid);
}