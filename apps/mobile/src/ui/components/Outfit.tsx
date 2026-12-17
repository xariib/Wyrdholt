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

const roles: Record<string,string> = {
  precision:"◎ Critical hits", tempo:"» Attack speed", bulwark:"⬟ Defense", stillbell:"✚ Healing",
  glassfire:"✦ Ward & fire", anvilwatch:"⚒ Armor & Bleed", thornrunner:"❧ Poison"
};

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
        <span><b>{def.name} {n}/6</b> · {roles[id]}</span>
        <span>{[2,4,6].map(t => <i key={t} data-lit={n>=t}>{n>=t ? "✓" : "○"}{t} </i>)}</span>
        {!!link && <small>◇ {SLOT_LABELS[link.slot]} can unlock {n+1}/6</small>}
        {n>=2 && <small>{n} traits{n>=4 && " · " + def.four.name}{n===6 && " · " + def.six.name + " + " + def.complete.name}</small>}
      </button>;
    })}
    {set && <Sheet label={set.name} onClose={() => select("")}>
      <div className="row spread"><h2>{set.name} · Worn {count}/6</h2><button className="btn" onClick={()=>select("")}>Done</button></div>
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
