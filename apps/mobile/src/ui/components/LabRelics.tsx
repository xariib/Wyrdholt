import { RELICS, RELIC_IDS, RUNES, RUNE_IDS, RUNEWORDS, runeword, socketCapacity,
  type LabBuild, type Profile, type RelicId, type RuneId } from "@emberbound/game-core";
import type { ItemInstance, ItemDef, SlotId } from "@emberbound/shared-types";
import { SLOT_LABELS } from "../format";
import { LoreIcon, RELIC_OFFSET, WORD_OFFSET } from "./LoreArt";

type Plan={source:Profile;build:LabBuild;change:(patch:LabBuild)=>void};

export function TrialRelic({source,build,change}:Plan){
  const cls=build.classId??source.character.activeClassId;
  const relic=build.relic===undefined?source.relics?.active[cls]:build.relic;
  return <div>
    <div className="lab-row">
      {relic&&<LoreIcon index={RELIC_OFFSET+RELIC_IDS.indexOf(relic)}/>}
      <span>Relic</span>
      <select aria-label="Ancient Relic" value={relic??""} onChange={event=>change({relic:(event.target.value||null) as RelicId|null})}>
        <option value="">None</option>
        {RELIC_IDS.map(id=><option key={id} value={id}>
          {RELICS[id].name}{source.relics?.owned.includes(id)?"":" · Preview"}
        </option>)}
      </select>
    </div>
    {relic&&<small>{RELICS[relic].effect}</small>}
  </div>;
}

export function TrialRunes({item,copy,slot,awakened,build,change}:Plan&{
  item:ItemDef;copy?:ItemInstance;slot:SlotId;awakened:boolean;
}){
  const capacity=socketCapacity(item,awakened?{awakened:true}:undefined);
  if(!capacity)return null;
  const chosen=build.runes?.[slot]??copy?.runes??[];
  const word=runeword(chosen);
  const title=SLOT_LABELS[slot];
  const set=(runes:RuneId[])=>change({runes:{...build.runes,[slot]:runes}});
  return <details className="lab-sockets">
    <summary aria-label={title+" sockets"}>Runes · {chosen.length}/{capacity}
      {chosen.map(id=><LoreIcon key={id} index={RUNE_IDS.indexOf(id)}/>)} {word?.name}
    </summary>
    {capacity===3&&<select aria-label={title+" Runeword"} value={word?.id??""}
      onChange={event=>{
        const entry=RUNEWORDS.find(row=>row.id===event.target.value);
        if(entry)set([...entry.runes]);
        else set([]);
      }}>
      <option value="">Choose a Runeword</option>
      {RUNEWORDS.map(row=><option value={row.id} key={row.id}>{row.name}</option>)}
    </select>}
    {word&&<p><LoreIcon index={WORD_OFFSET+RUNEWORDS.indexOf(word)}/> {word.effect}</p>}
    <div className="lab-rune-grid">
      {RUNE_IDS.map(id=>{
        const on=chosen.includes(id);
        return <button key={id} aria-label={title+" · "+RUNES[id].name} aria-pressed={on}
          disabled={!on&&chosen.length>=capacity} onClick={()=>set(on?chosen.filter(r=>r!==id):[...chosen,id])}>
          <LoreIcon index={RUNE_IDS.indexOf(id)}/>{RUNES[id].name}
        </button>;
      })}
    </div>
    {chosen.map(id=><p key={id}><b>{RUNES[id].name}</b> · {RUNES[id].effect}</p>)}
    {chosen.length>0&&<button className="btn block" onClick={()=>set([])}>Clear sockets</button>}
  </details>;
}
