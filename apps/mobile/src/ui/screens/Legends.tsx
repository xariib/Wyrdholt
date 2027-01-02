import { useMemo, useRef, useState } from "react";
import { LEGENDS, legendView, legendAt, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { number } from "../format";
import "../../styles/legends.css";

export function LegendSeal({id}:{id:number}){
  return <i className="legend-seal" aria-hidden="true" style={{backgroundPositionX:-24*id}}/>;
}
type Page={id:number;choice:0|1};
function Result({page}:{page:Page}){
  const option=LEGENDS[page.id]!.choices[page.choice];
  return <div className="legend-outcome" role="status">
    <strong>{option.label}</strong>
    <p>{option.story}</p>
    <b>+{option.gold?number(option.gold)+" Gold":number(option.scrap)+" Forge Scrap"}</b>
  </div>;
}

export function Legends({profile,active}:{profile:Profile;active:boolean}){
  const [book,select]=useState<number>();
  const [receipt,remember]=useState<Page>();
  const [busy,saving]=useState(false);
  const [error,warn]=useState("");
  const lock=useRef(false);
  const next=legendView(profile);
  const log=profile.legends?.choices??"";
  const seed=profile.masterSeed;
  const pages=useMemo(()=>{
    const ids=LEGENDS.map(()=>new Set<0|1>());
    for(let i=0;i<log.length;i++)ids[legendAt(seed,i)]!.add(log[i]==="1"?1:0);
    return ids;
  },[log,seed]);
  const id=book??receipt?.id??next.id;
  const story=id===undefined?undefined:LEGENDS[id];
  const choose=async(choice:0|1)=>{
    if(!active||lock.current||next.id===undefined)return;
    saving(true);lock.current=true;warn("");
    try {
      const result=await session.legend({choice,index:next.index});
      if(!result.ok)warn(result.error);
      else remember({id:next.id,choice});
    } catch {warn("Could not save your choice. Try again.");}
    finally {lock.current=false;saving(false);}
  };
  return <section className="legends" aria-label="Legendary Encounters" aria-busy={busy}>
    <div className="legend-head"><h2>Legendary Encounters</h2><strong>{number(next.pending)} waiting</strong></div>
    {error&&<p role="alert">{error}</p>}
    {story&&id!==undefined ? <article>
      <div className="legend-view" aria-hidden="true" style={{backgroundPositionY:(100*id/7)+"%"}}/>
      <h3><LegendSeal id={id}/>{story.name}</h3>
      <p>{story.opening}</p>
      {book!==undefined ? <>
        {[...pages[book]!].map(choice=><Result key={choice} page={{id:book,choice}}/>)}
        <button className="btn block" onClick={()=>select(undefined)}>Close journal</button>
      </> : receipt ? <>
        <Result page={receipt}/>
        <button className="btn block" onClick={()=>remember(undefined)}>{next.pending?"Next encounter":"Done"}</button>
      </> : <>
        {story.choices.map((option,i)=><button className="btn" disabled={!active||busy} key={i} onClick={()=>void choose(i as 0|1)}>
          <span>{option.label}</span><b>+{option.gold?number(option.gold)+" Gold":number(option.scrap)+" Forge Scrap"}</b>
        </button>)}
        <small>Choose one path. This encounter waits until you decide.</small>
      </>}
    </article> : <article>
      <div className="legend-view" aria-hidden="true"/>
      <h3>Listen for the caravan</h3>
      <p>Finish Adventure or Farm battles to find rare stories. Rest time and side battles do not count. Offline discoveries wait here.</p>
    </article>}
    <div className="legend-head"><h3>Field journal</h3>
      <small>{pages.reduce((total,row)=>total+row.size,0)} / 16 endings</small>
    </div>
    <div className="legend-pages">
      {pages.map((row,i)=><button className="btn" aria-label={LEGENDS[i]!.name+" · "+row.size+" of 2 endings"}
        aria-pressed={i===book} key={i} disabled={!row.size||busy} onClick={()=>select(i===book?undefined:i)}>
        <LegendSeal id={i}/><small>{row.size}/2</small>
      </button>)}
    </div>
  </section>;
}
