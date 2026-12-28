import { useState, useRef } from "react";
import type { ItemInstance, Tempering } from "@emberbound/shared-types";
import { heroStatsFor, plannedTempering, temperingOptions, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { Modal } from "./Common";
import { ItemIcon } from "./icons";
import { rarityColor } from "../format";
import "../../styles/workshop.css";

const names:Record<Tempering,string> = {
  ember:"Ember",oak:"Oak",legend:"Quickened",legend_ember:"Ember + Quickened",legend_oak:"Oak + Quickened",vitality:"Vitality"
};
function technique(stats:ReturnType<typeof heroStatsFor>) {
  for (const [i,m] of stats.mechanics.entries()) {
    if (stats.mechanicSources[i]!=="class") continue;
    if (m.id==="retaliation" && m.kind==="on_damaged_retaliate")
      return "Retaliation · "+m.chanceBp/100+"% chance at "+m.potencyBp/100+"% ATK · "+m.cooldownMs/1000+"s cooldown";
    if (m.id==="arcane_ward" && m.kind==="ward")
      return "Ward · "+m.potencyBp/100+"% ATK every "+m.every+" hits · "+m.capBp/100+"% HP cap";
    if (m.id==="split_arrow" && m.kind==="nth_attack_split")
      return "Split Arrow · "+m.targets+" extra "+(m.targets===1?"target":"targets")+" at "+m.potencyBp/100+"% ATK "+(m.every===1?"each hit":"every "+m.every+" hits");
    if (m.id==="restoring_rhythm" && m.kind==="nth_hit_heal")
      return "Rhythm · Heal "+m.potencyBp/100+"% ATK every "+m.every+" hits · "+m.cooldownMs/1000+"s cooldown";
  }
  return "Unlock the technique at Mastery 5.";
}
export function effectLabel(copy?:ItemInstance) {
  return copy?.tempering ? names[copy.tempering] : "";
}
function totals(profile:Profile,copy:ItemInstance,choice:Tempering|null) {
  const item=session.content.item(copy.baseId);
  const draft={...copy};
  if (choice) draft.tempering=choice;
  else delete draft.tempering;
  const view={...profile,equipment:{...profile.equipment,[item.slot]:copy.id},inventory:{...profile.inventory,
    instances:profile.inventory.instances.map(i=>i.id===copy.id?draft:i)}};
  return heroStatsFor(view,session.content);
}

export function TemperGear({profile, copy}:{profile:Profile; copy:ItemInstance}) {
  const item=session.content.item(copy.baseId);
  const choices=temperingOptions(item);
  const from=plannedTempering(profile,copy);
  const [edit,setEdit]=useState<{from:Tempering|null; to:Tempering|null}>();
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const working=useRef(false);
  const [busy,setBusy]=useState(false);
  if (!choices.length) return null;
  const label=from ? names[from] : "Modify";
  const active=Object.values(profile.savedLoadouts??{}).filter(outfit=>outfit[item.slot]===copy.id).length;
  const trigger=<>
    <button className="btn block" aria-label={"Modify copy #"+copy.id} onClick={()=>{
      setError(""); setNotice(""); setEdit({from,to:from});
    }}>{label}{from!==(copy.tempering??null)?" · Queued":""}</button>
    {notice && <small role="status">{notice}</small>}
  </>;
  if (!edit) return trigger;
  const close=()=>{if(!working.current)setEdit(undefined);};
  const {to}=edit;
  const before=totals(profile,copy,edit.from), after=totals(profile,copy,to);
  const chest=item.slot==="chest";
  const quick=!!to?.startsWith("legend");
  const rune=to?.endsWith("oak")?"oak":to?.endsWith("ember")?"ember":null;
  const choose=(value:Tempering|null)=>setEdit({...edit,to:value});
  const toggle=(r:"ember"|"oak"|null,power:boolean)=>choose(power?(r==="oak"?"legend_oak":r?"legend_ember":"legend"):r);
  const commit=async()=>{
    if(working.current)return;
    working.current=true;setBusy(true);
    try {
      const result=await session.temper({id:copy.id,baseId:copy.baseId,from:edit.from,to});
      if(!result.ok){setError(result.error);return;}
      setNotice(result.queued?"Saved for next fight.":"Saved.");
      setEdit(undefined);
    } finally {working.current=false;setBusy(false);}
  };
  return <>{trigger}<Modal label="Modify gear" className="workshop" onClose={close}>
    <div className="row spread">
      <ItemIcon item={item} icon={item.icon} size={44} rarityColor={rarityColor(session.content,item.rarity)} />
      <strong>{item.name} · #{copy.id}</strong>
      <button className="btn" disabled={busy} onClick={close}>Back</button>
    </div>
    {chest ? <>
      <div className="workshop-picks" role="group" aria-label="Chest rune">
        <button className="btn" aria-pressed={!rune} onClick={()=>toggle(null,quick)}>Empty</button>
        <button className="btn" aria-pressed={rune==="ember"} onClick={()=>toggle("ember",quick)}>Ember<small>+2% ATK</small></button>
        <button className="btn" aria-pressed={rune==="oak"} onClick={()=>toggle("oak",quick)}>Oak<small>+3% HP</small></button>
      </div>
      {choices.includes("legend") && <>
        <button className="btn" aria-pressed={quick} onClick={()=>toggle(rune,!quick)}>Quickened · {quick?"On":"Off"}</button>
        <span className="small">{technique(before)!==technique(after) && <>{technique(before)} →<br /></>}{technique(after)}</span>
      </>}
    </> : <button className="btn" aria-pressed={!!to} onClick={()=>choose(to?null:"vitality")}>Vitality · −2 Attack · +15 Health</button>}
    <div className="workshop-preview" aria-label="If equipped">
      <small>If equipped</small>
      <span>Attack <b>{before.attack100/100} → {after.attack100/100}</b></span>
      <span>Health <b>{before.maxHp100/100} → {after.maxHp100/100}</b></span>
    </div>
    {active>0 && <strong>{active} saved {active===1?"build uses":"builds use"} this copy.</strong>}
    <small>Free to switch or remove. Modified copies stay protected. Changes apply from the next fight.</small>
    {error && <span role="alert">{error}</span>}
    <button className="btn gold" disabled={busy||to===edit.from||from!==edit.from||!!profile.pending?.activeClassId}
      onClick={()=>void commit()}>{busy?"Saving…":to?"Apply to copy #"+copy.id:"Remove effects"}</button>
  </Modal></>;
}
