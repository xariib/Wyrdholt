import { outfitSetCounts } from "./EquipmentSets";
import { effectLabel } from "./TemperGear";
import { useState } from "react";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { findInstance, LOADOUT_SLOTS, loadoutKey, validLoadoutName, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { rarityColor, SLOT_LABELS } from "../format";
import { EmptySlotIcon, ItemIcon } from "./icons";

export function BuildLoadouts({ profile }: { profile: Profile }) {
  const [slot, setSlot] = useState(1);
  const cls = profile.character.activeClassId;
  return <section aria-label="Saved builds" className="stack">
    <label className="build-loadout-field">Build slot
      <select value={slot} onChange={e => setSlot(Number(e.target.value))}>
        {LOADOUT_SLOTS.map(s => {
          const key = loadoutKey(cls, s);
          return <option key={s} value={s}>{s} · {profile.loadoutBuilds?.[key]?.name ?? (profile.savedLoadouts?.[key] ? "Saved equipment" : "Empty")}</option>;
        })}
      </select>
    </label>
    <LoadoutEditor key={loadoutKey(cls, slot)} profile={profile} slot={slot} />
  </section>;
}

function LoadoutEditor({ profile, slot }: { profile: Profile; slot: number }) {
  const cls = profile.character.activeClassId;
  const key = loadoutKey(cls, slot);
  const outfit = profile.savedLoadouts?.[key];
  const settings = profile.loadoutBuilds?.[key];
  const [name, setName] = useState(settings?.name ?? `Loadout ${slot}`);
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);
  const change = async (action: "save" | "equip" | "forget") => {
    setWorking(true);
    try {
      const result = await session.saveLoadout(action, slot, action === "save" ? name.trim() : undefined);
      setNotice(result.ok ? result.queued ? "Loadout queued for the next fight." : action === "forget" ? "Slot cleared." : action === "save" ? "Build saved." : "Loadout equipped." : result.error);
    } finally { setWorking(false); }
  };
  return <div className="stack" aria-busy={working}>
    {outfit && <div className="saved-outfit-strip" aria-label="Saved equipment">{SLOT_ORDER.map(s => {
      const copy = findInstance(profile, outfit[s] ?? 0);
      const item = copy && session.content.item(copy.baseId);
      const label = [SLOT_LABELS[s], item?.name ?? "Empty", copy && "#" + copy.id, effectLabel(copy)].filter(Boolean).join(" · ");
      return <span key={s} role="img" aria-label={label} title={label}>{item
        ? <ItemIcon item={item} icon={item.icon} size={32} rarityColor={rarityColor(session.content, item.rarity)} />
        : <EmptySlotIcon slot={s} classId={cls} />}</span>;
    })}</div>}
    {outfit && <span className="small gold">{[...outfitSetCounts(profile,session.content,outfit)].map(([id,n])=>session.content.gearSets.get(id)?.name+" "+n+"/6").join(" · ") || "No linked sets"}</span>}
    {outfit && <p className="small muted">{settings ? [
      `${settings.talentIds.filter(id => !id.includes("_stat_")).length} skills`,
      `${settings.talentIds.filter(id => id.includes("_stat_")).length} stat ranks`,
      settings.riftArt ? session.content.riftArts.get(settings.riftArt.id)?.name + " " + settings.riftArt.rank : "No Rift Art",
    ].join(" · ") : "Legacy equipment loadout"}</p>}
    <label className="build-loadout-field">Build name<input maxLength={24} value={name} onChange={e => setName(e.target.value)} /></label>
    <p className="small muted">Saves skills, stat ranks, Rift Art and exact gear copies. Builds follow changes to those copies and protect them from Forge and salvage.</p>
    <button className="btn gold" disabled={working || !validLoadoutName(name.trim())} onClick={() => void change("save")}>{outfit ? "Replace saved loadout" : "Save current loadout"}</button>
    {outfit && <div className="gear-shortcuts">
      <button className="btn" disabled={working} onClick={() => void change("equip")}>Equip saved loadout</button>
      <button className="btn ghost" disabled={working} onClick={() => void change("forget")}>Forget saved loadout</button>
    </div>}
    {notice && <p className="small" role="status">{notice}</p>}
  </div>;
}
