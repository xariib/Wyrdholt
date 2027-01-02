import {
  PATH_IDS, PATHS, PATH_CURSES, PATH_DIFFICULTIES, WORKSHOPS, CURSE_DETAILS,
  type LabRequest, type Difficulty, type PathId, type PathCurse,
} from "@emberbound/game-core";
import { Treasure } from "./FieldMissionBoard";

type Target=NonNullable<LabRequest["challenge"]>;
const labels:Record<PathCurse,string>={frailty:"Frailty",silence:"Silence",fury:"Fury",ironhide:"Ironhide",swarm:"Swarm",bloodMoon:"Blood Moon"};
const icons={path:"compass",stand:"blade",forge:"hammer",vault:"chest"} as const;

export function TrialOptions(){
  return <optgroup label="Challenge finals">
    {PATH_IDS.map(id=><option key={id} value={"path/"+id}>{PATHS[id].name}</option>)}
  </optgroup>;
}
export function TrialIcon({id}:{id:PathId}){
  return <Treasure token={icons[id]} size={24}/>;
}
export function TrialDifficulty({target,change}:{target:Target;change:(next:Target)=>void}){
  return <select value={target.difficulty} aria-label="Challenge difficulty"
    onChange={event=>change({...target,difficulty:Number(event.target.value) as Difficulty})}>
    {PATH_DIFFICULTIES.map((name,index)=><option value={index} key={name}>{name}</option>)}
  </select>;
}

export function TrialSettings({target,change}:{target:Target;change:(next:Target)=>void}){
  const curses=target.curses??[];
  const eligible=target.id!=="vault"||curses.length>=4;
  return <div className="lab-card">
    <small>Final fight · Full health · No route boons or rewards</small>
    {target.id==="path"&&!target.hidden&&<div className="lab-buttons">
      {(["wolf","boar"] as const).map(id=><button key={id} aria-pressed={(target.guardian??"wolf")===id}
        onClick={()=>change({...target,guardian:id})}>{id==="wolf"?"Briarhowl":"Flinttusk"}</button>)}
    </div>}
    {target.id==="forge"&&!target.hidden&&<select aria-label="Workshop" value={target.room??0}
      onChange={event=>change({...target,room:Number(event.target.value) as 0|1|2})}>
      {WORKSHOPS.map((name,i)=><option key={name} value={i}>{name}</option>)}
    </select>}
    {target.id==="vault"&&<div className="lab-curses">
      {PATH_CURSES.map(id=>{
        const chosen=curses.includes(id);
        const next=chosen?curses.filter(key=>key!==id):[...curses,id];
        return <button aria-pressed={chosen} key={id}
          onClick={()=>change({...target,curses:next,hidden:target.hidden&&next.length>=4})}>
          {labels[id]}<small>{CURSE_DETAILS[id]}</small>
        </button>;
      })}
    </div>}
    <button disabled={!eligible} aria-pressed={!!target.hidden} onClick={()=>change({
      id:target.id,difficulty:target.difficulty,hidden:!target.hidden,...(target.id==="vault"&&{curses}),
    })}>
      Hidden route · {!eligible?"Choose 4 curses":target.hidden?"On":"Off"}
    </button>
  </div>;
}
