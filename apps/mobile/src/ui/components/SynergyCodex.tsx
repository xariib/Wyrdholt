import { useLayoutEffect, useRef, useState } from "react";
import { ASCENSIONS, ASCENSION_COSTS, ELDER_ARMS, ELDER_RESEARCH, RESEARCH, economyAt, elderClock, elderRanks, effectiveElderClock,
  syncPreview, type LabBuild, type Profile, type ElderResearchId } from "@emberbound/game-core";
import type { ElderId, ElderClock } from "@emberbound/shared-types";
import { elderOrder } from "../../art/elderFx";
import { number } from "../format";
import { StudyIcon } from "./StudyIcon";
import { AscensionMark } from "./AscensionMark";
import "../../styles/codex.css";

const entries: {name:string; ids:ElderId[]; research:ElderResearchId; effect:string}[]=[
  {name:"Roots of the Sky",ids:["worldtree","treasure","starfall"],research:"harvestStacks",
    effect:"Defeat an ordinary foe while both blessings and the meteor mark are active. The mark boosts only the bonus. Rare currencies never multiply."},
  {name:"Hunt at Dusk",ids:["eclipse","pack"],research:"moonlitHunt",
    effect:"Time the wolves to arrive during Eclipse Blade. Its damage boost also applies to the pack. Last Howl helps against a lone target."},
  {name:"Shelter in Snow",ids:["winter","guardian"],research:"livingRampart",
    effect:"Frost reduces incoming strikes before the shield absorbs them. The shield carries its remaining strength into the next fight until it expires."},
  {name:"Storm Veins",ids:["blood","storm"],research:"crimsonReach",
    effect:"Lightning hits can restore HP during Bloodreaver. Excess damage beyond the target’s remaining HP gives no extra healing."},
  {name:"Red Horizon",ids:["inferno","eclipse"],research:"rekindling",
    effect:"Overlap the fire with Eclipse Blade to strengthen its ticks. A final tick can land as the fire expires."},
  {name:"Falling Embers",ids:["starfall","inferno"],research:"burningGround",
    effect:"Burning Ground adds a three-second scorch to a meteor strike. Its ticks and Inferno burn independently without triggering new volleys."},
];

type Props={profile:Profile;onLab:(build:LabBuild)=>void;onBack:()=>void};
const span=(ms:number)=>ms<60000 ? ms/1000+"s" : number(Math.floor(ms/60000))+"m"+(ms%60000?" "+(ms%60000)/1000+"s":"");
function emblem(id:ElderId) {
  return <i className="elder-sigil" key={id} aria-hidden="true" style={{
    width:16,height:16,backgroundSize:"160px 16px",backgroundPositionX:-16*elderOrder.indexOf(id),
  }}/>;
}

export function SynergyCodex({profile,onLab,onBack}:Props){
  const [index,show]=useState(0);
  const [section,open]=useState<"effect"|"study"|"ascend">();
  const detail = useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (section) detail.current?.scrollIntoView({block:"nearest"});
  },[section]);
  const toggle=(choice:typeof section)=>open(section===choice?undefined:choice);
  const entry=entries[index]!;
  const known=(ids:ElderId[])=>ids.every(id=>profile.elder?.owned[id]);
  const arms:NonNullable<LabBuild["arms"]>={};
  const owned=profile.elder?.owned??{};
  const clocks:ElderClock[]=entry.ids.map(id=>{
    arms[id]={enabled:true};
    const c=elderClock(id,owned);
    const study=elderRanks(profile,id);
    if(study.some(Boolean))c.study=study;
    return c;
  });
  const result=syncPreview(clocks);
  const reward=economyAt(clocks,result.firstMs!);
  const project=entry.research;
  const rank=profile.library?.levels[project]??0;
  const {name,effect}=RESEARCH[project];
  const tryStudy=()=>onLab({arms,align:true,research:{[project]:Math.min(5,rank+1)}});
  const tryAscension=()=>onLab({align:true,arms:Object.fromEntries(entry.ids.map(id=>
    [id,{enabled:true,ascension:Math.min(ASCENSION_COSTS.length,1+(owned[id]?.ascension??0))}]))});
  return <section className="synergy" aria-label="Synergy Codex">
    <div className="codex-cover">
      <button className="codex-back" aria-label="Back to Elder Arms" onClick={onBack}>‹ Arms</button>
      <h2>Synergy Codex</h2>
      <small>{entries.filter(e=>known(e.ids)).length} / {entries.length} discovered</small>
    </div>
    <div className="codex-pages" role="group" aria-label="Combinations">
      {entries.map((e,i)=><button key={e.name} aria-pressed={i===index} onClick={()=>{show(i);open(undefined);}}>
        <span>{e.ids.map(emblem)}</span>
        {known(e.ids)?e.name:"Clue "+(i+1)}
      </button>)}
    </div>
    <div className="elder-card">
      <div className="elder-line"><strong>{entry.name}</strong><small>{known(entry.ids)?"Discovered":"Preview"}</small></div>
      {clocks.map(effectiveElderClock).map(c=><div key={c.id} className="codex-arm">
        {emblem(c.id)}<b>{ELDER_ARMS[c.id].name}</b>
        <span>{c.durationMs ? c.durationMs/1000+"s" : "Burst"} / {c.periodMs/1000}s</span>
      </div>)}

      {!index && <p className="codex-yield">At full overlap · ×{reward.xp/10000} XP &amp; Mastery · ×{reward.loot/10000} ordinary loot
        {reward.goldBp ? " · +"+reward.goldBp/100+"% stage Gold" : ""}
        {reward.discoveryBp ? " · +"+reward.discoveryBp/100+" points before the loot roll" : ""}</p>}
      <small>Shared start · First together in {span(result.firstMs!)}
        {clocks.every(c=>c.durationMs>0) && " · "+span(result.overlapMs)+" overlap in 15m"}</small>
      <button className="elder-main" onClick={()=>onLab({arms,align:true})}>Try in Build Lab</button>
      <div className="codex-tabs" role="group" aria-label="Combination details">
        <button aria-expanded={section==="effect"} onClick={()=>toggle("effect")}>How it works</button>
        <button aria-expanded={section==="study"} onClick={()=>toggle("study")} aria-label={name+" · "+rank+"/5"}>
          <StudyIcon id={project} small/>Study {rank}/5
        </button>
        <button aria-expanded={section==="ascend"} onClick={()=>toggle("ascend")} aria-label="Elder Ascension">
          <AscensionMark id={entry.ids[0]!}/>Ascend
        </button>
      </div>
      {section && <div ref={detail} className="codex-detail">
      {section==="effect" && <p>{entry.effect}</p>}
      {section==="study" && <div>
        <b>{name} · {rank}/5</b>
        <p>{effect} per level</p>
        <button onClick={tryStudy}>Try level {Math.min(5,rank+1)} in Build Lab</button>
        <small>Study at the Grand Library after unlocking the Arm.</small>
      </div>}
      {section==="ascend" && <div>
        <b>Elder Ascension</b>
        {entry.ids.map(id=><div className="codex-crown" key={id}>
          <AscensionMark id={id}/>
          <div><b>{ASCENSIONS[id].name} · {owned[id]?.ascension??0}/{ASCENSION_COSTS.length}</b>
            <small>{ELDER_ARMS[id].name} · Per rank</small>
            <p>{ASCENSIONS[id].effect}</p>
          </div>
        </div>)}
        <button onClick={tryAscension}>Try one more rank each in Build Lab</button>
        <small>Unlock all ten Arms to ascend. Maxed Arms stay at rank {ASCENSION_COSTS.length}.</small>
      </div>}
      </div>}
    </div>
  </section>;
}
