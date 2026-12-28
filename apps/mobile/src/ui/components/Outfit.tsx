import { useState } from "react";
import { SLOT_ORDER, type SlotId } from "@emberbound/shared-types";
import { applyPendingBuild, cloneProfile, findInstance, heroStatsFor, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { classInventory, slotViews } from "../gearModel";
import { SLOT_LABELS, pct, rate } from "../format";
import { activeEffectDetails } from "../activeEffects";
import { Sheet, Modal } from "./Common";
import { InspectableItem } from "./ItemInspection";
import { outfitSetCounts, SetTrack } from "./EquipmentSets";
import { WhereToFind } from "./GearSources";

// Use both contour and pigment so mixed outfits remain legible without colour.
const crests: Record<string, [string,string,string]> = {
  precision: ["Critical hits", "#f7ca78", "M12 2v5m0 10v5M2 12h5m10 0h5M12 5a7 7 0 1 1 0 14 7 7 0 1 1 0-14M12 11v2"],
  tempo: ["Attack speed", "#76dace", "M4 5l7 7-7 7m9-14 7 7-7 7"],
  bulwark: ["Defense", "#b3cef0", "M4 4h16v8l-8 9-8-9zM12 5v15"],
  stillbell: ["Healing", "#9eddaf", "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"],
  glassfire: ["Ward & fire", "#d9adff", "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"],
  anvilwatch: ["Armor & Bleed", "#ff9478", "M3 5h18l-3 6h-3v5l4 3H5l4-3v-5H6zM9 11h6"],
  thornrunner: ["Poison", "#c5dc7a", "M4 20 17 7M7 17Q1 5 21 3q-2 19-14 14z"],
};

export function SetCrest({ id }: { id: string }) {
  const crest = crests[id];
  if (!crest) return null;
  return <svg className="set-crest" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke={crest[1]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d={crest[2]} />
  </svg>;
}

export function Outfit({profile,counts}: {profile: Profile; counts: Map<string,number>}) {
  const {content} = session;
  const [selected,select] = useState("");
  const set = content.gearSets.get(selected);
  const count = counts.get(selected) ?? 0;
  const slots = set ? slotViews(profile,content) : [];
  const owned = classInventory(profile,content);
  const traits = slots.filter(s => s.equipped?.item.gearSetId === selected);
  const pending = set && profile.pending ? cloneProfile(profile) : null;
  if (pending) applyPendingBuild(pending,content);
  if (!counts.size) return null;
  return <div className="outfit-links" aria-label="Worn sets">
    {[...counts].map(([id,n]) => {
      const def = content.gearSets.get(id)!;
      const link = n%2 && owned.map(i=>content.item(i.baseId)).find(item=>item.gearSetId===id &&
        content.items.get(findInstance(profile,profile.equipment[item.slot]??-1)?.baseId??"")?.gearSetId!==id);
      return <button key={id} onClick={() => select(id)}>
        <span className="symbol-row"><SetCrest id={id} /><b>{def.name} {n}/6</b></span>
        <span>{[2,4,6].map(t => <i key={t} data-lit={n>=t}>{n>=t ? "✓" : "○"}{t} </i>)}</span>
        {!!link && <small>◇ {SLOT_LABELS[link.slot]} can unlock {n+1}/6</small>}
      </button>;
    })}
    {set && <Sheet label={set.name} onClose={() => select("")}>
      <div className="row spread"><h2>{set.name} · Worn {count}/6</h2><button className="btn" onClick={()=>select("")}>Done</button></div>
      <p className="symbol-row"><SetCrest id={selected} />{crests[selected]?.[0]}</p>
      {pending && <p>After queue · {outfitSetCounts(pending,content).get(selected) ?? 0}/6</p>}
      <p>{count < 6 ? (count % 2 ? 1 : 2) + " more for " + (count < 2 ? "linked traits" : count < 4 ? set.four.name : set.six.name + " + " + set.complete.name) : "Full set active"}</p>
      <SetTrack set={set} count={count} expanded />
      {count >= 2 && <p>Active traits · {traits.map(s=>s.equipped!.item.effect?.name).join(" · ")}</p>}
      {slots.map(({slot,equipped,queued}) => {
        const worn = equipped?.item.gearSetId === selected;
        const waiting = queued?.item.gearSetId === selected;
        const copies = owned.map(i=>content.item(i.baseId)).filter(i=>i.slot===slot && i.gearSetId===selected);
        const fallback = content.snapshot.items.find(i=>i.slot===slot && i.gearSetId===selected && i.classId===profile.character.activeClassId);
        const item = worn ? equipped.item : waiting ? queued.item : copies[0] ?? fallback;
        return item && <section key={slot}>
          <b className="small gold">{SLOT_LABELS[slot]} · {worn ? "✓ Worn" : copies.length ? "Owned" : "Missing"}{waiting && " · Queued"}</b>
          <InspectableItem item={item}/>
        </section>;
      })}
    </Sheet>}
  </div>;
}

export function ResolvedSwap({profile,equipment,slot}: {profile: Profile; equipment: Profile["equipment"]; slot: SlotId}) {
  const [open,show] = useState(false);
  const {content} = session;
  const next = {...profile,equipment};
  const item = content.item(findInstance(profile,equipment[slot]!)!.baseId);
  const effects = (p:Profile) => {
    const all = activeEffectDetails(p,content).map(e=>({key:e.slot + "/" + e.baseId, ...e}));
    const linked = [...outfitSetCounts(p,content)].flatMap(([id,n]) => {
      const set = content.gearSets.get(id)!;
      return (n===6 ? [set.four,set.six,set.complete] : n>=4 ? [set.four] : []).map(e=>({...e,key:id + "/" + e.name}));
    });
    return [...all,...linked];
  };
  const before = effects(profile), after = effects(next);
  const groups = [
    {label:"Gained", rows:after.filter(a=>!before.some(b=>b.key===a.key))},
    {label:"Lost", rows:before.filter(a=>!after.some(b=>b.key===a.key))},
    {label:"Kept", rows:before.filter(a=>after.some(b=>b.key===a.key))},
  ];
  const stats = [profile,next].map(p => heroStatsFor(p,content).display);
  return <div className="row spread">
    <button className="btn" onClick={()=>show(true)}>Build changes</button><WhereToFind item={item}/>
    {open && <Modal label="Build changes" onClose={()=>show(false)}>
      <h2>After equip</h2>
      <div className="small">{stats.map((s,i)=><p key={i}>{i ? "Preview" : "Before"} · {s.hp} HP · {s.attack} ATK · {s.armor} Armor · {rate(s.attackRateMilli)} · {pct(s.critBp)} crit</p>)}</div>
      {groups.map(g=><section key={g.label}><h3>{g.label}</h3>{g.rows.map(row=><details key={row.key}><summary>{row.name}</summary><p>{row.description}</p></details>)}</section>)}
      <button className="btn" onClick={()=>show(false)}>Done</button>
    </Modal>}
  </div>;
}
