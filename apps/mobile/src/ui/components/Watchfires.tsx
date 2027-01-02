import { RESOLVE_TRAINING, resolveRank, roadRates } from "@emberbound/game-core";
import { useState } from "react";
import type { ZoneDef } from "@emberbound/shared-types";
import type { Profile } from "@emberbound/game-core";
import { Modal } from "./Common";
import { MasteryIcon } from "./icons";
import { number } from "../format";
import "./watchfires.css";

const ranks=["Ashbound · +15% attack speed","Ironbound · +5 armor","Flamebound · +20% HP","Guardian"];
export function Watchfires({zone,profile,quiet,journey}:{zone:ZoneDef;profile:Profile;quiet:boolean;journey:number|undefined}){
  const [open,setOpen]=useState(false);
  const fires=zone.watchfires;
  if(!fires) return null;
  const z=profile.adventure.zones[zone.id];
  const count=z?.cleared?4:Math.floor((z?.milestone??0)/5);
  const next=fires[count];
  const aid=z?.resolve;
  const relief=resolveRank(aid)===5 && aid?.practice===RESOLVE_TRAINING ? 2 : 0;
  const rates=roadRates(zone,profile.character.level);
  const guard=zone.bossGuardBp?.[profile.character.activeClassId];
  return <>
    <button className="fire-line" onClick={()=>setOpen(true)} aria-label={"Watchfires · "+zone.name+" · "+count+" of 4"}>
      <i className="ember-bowl" data-quiet={quiet}/><b>Watchfires</b>
      <span className="fire-steps">{fires.map((f,i)=><i key={f.stage} data-lit={i<count}/>)}</span>
      <span>{next?"Stage "+next.stage+" · Lv "+(next.level-(aid?.stage===next.stage?relief:0)):"All lit"} ›</span>
    </button>
    {open && <Modal label="Watchfires" onClose={()=>setOpen(false)} className="stack watch-sheet">
      <div className="row"><i className="ember-bowl" data-quiet={quiet}/><h2>{zone.name}</h2><button className="btn fire-close" aria-label="Close Watchfires" onClick={()=>setOpen(false)}>×</button></div>
      <p className="small">Push to light each fire once. Keep rewards on defeat.</p>
      {fires.map((fire,i)=>{
        const level=fire.level-(aid?.stage===fire.stage?relief:0);
        const missing=Math.max(0,level-profile.character.level);
        const damage=missing*fire.pressureBp/100;
        const hp=missing*(fire.hpPressureBp??0)/100;
        return <div key={fire.stage} className="watch-row" data-current={i===count}>
          <strong>{fire.stage}</strong>
          <div><b>{ranks[i]}</b><span>{i<count?"Lit":damage?"Lv "+level+" · DMG +"+damage+"%"+(hp?" · HP +"+hp+"%":""):"Ready · Lv "+level}</span>
          <span className="row"><i aria-label="Gold" className="coin"/>{number(fire.gold)} <MasteryIcon/>{number(fire.mastery)} Mastery</span></div>
        </div>;
      })}
      {aid && <div className="small gold">Stage {aid.stage} · Resolve {resolveRank(aid)}/5 · {aid.defeats} defeats · {number(aid.practice)}/{number(RESOLVE_TRAINING)} clears · {relief ? "Trained · target −2 levels" : "Rank 5 and full training lower the target by 2 levels"}</div>}
      <p className="small">Levels lower enemy power. Traits affect the lead foe in Push.</p>
      {guard && <span className="small">Class guard · −{guard/100}% boss damage</span>}
      {rates && <span className="small gold">Road bonus · ×{rates.xp / 10000} XP · ×{rates.mastery / 10000} Mastery</span>}
      {journey && <span className="small gold">Journey · {journey/100}% stage &amp; cache XP · Lv 25–39</span>}
      <button className="btn" onClick={()=>setOpen(false)}>Back to Adventure</button>
    </Modal>}
  </>;
}
