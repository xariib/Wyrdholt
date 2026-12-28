import { useState, useRef } from "react";
import type { ItemDef } from "@emberbound/shared-types";
import { canWearDesign, type Profile } from "@emberbound/game-core";
import { bareAppearance, equippedAppearance, GEAR_SLOTS, gearSkin, isHeroClass } from "../../art/gearSkins";
import { sceneryFile, zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { Modal } from "../components/Common";
import { EquippedSprite } from "../components/icons";

/** Preview one slot. Only an explicit confirmation saves a cosmetic override. */
export function TryOn({ profile, item }: { profile: Profile; item: ItemDef }) {
  const [view, setView] = useState<"before" | "after">();
  const [message, report] = useState("");
  const [saving, busy] = useState(false);
  const pending = useRef(false);
  const cls = item.classId ?? profile.character.activeClassId;
  if (!isHeroClass(cls)) return null;
  const trigger = <button className="btn small" aria-haspopup="dialog" onClick={() => {report("");setView("after");}}>Try on</button>;
  if (!view) return trigger;
  const { content } = session;
  const active = cls === profile.character.activeClassId;
  const current = active ? equippedAppearance(profile, content) : bareAppearance(cls);
  const piece = gearSkin(item, cls);
  const worn = current.slots[item.slot]?.id === piece.id;
  const override = profile.outfits?.[cls]?.[item.slot] ?? null;
  const original = active && override === item.id
    ? equippedAppearance({...profile, outfits:undefined}, content).slots[item.slot] : undefined;
  const slots = { ...current.slots };
  if (view === "after") slots[item.slot] = piece;
  else if (original) slots[item.slot] = original;
  else if (worn) delete slots[item.slot];
  const appearance = { classId: cls, slots, key: cls + ":" + GEAR_SLOTS.map(slot => slots[slot]?.id ?? "-").join("|") };
  const zone = content.zone(item.uniqueZoneId ?? profile.adventure.zoneId);
  const close = () => {if (!pending.current) setView(undefined);};
  const unlocked = active && canWearDesign(profile,content,cls,item.slot,item.id);
  async function save(to:string|null) {
    if (pending.current) return;
    pending.current = true;
    busy(true);
    try {
      const result = await session.appearance({classId:cls,slot:item.slot,from:override,to});
      report(result.ok ? to ? "Look saved." : "Equipment look restored." : result.error);
      if (result.ok) setView(to ? "after" : "before");
    } finally {pending.current = false; busy(false);}
  }
  const before = original ? "Equipment" : worn ? "Without item" : active ? "Current" : "Base outfit";
  const hero = content.classDef(cls).name;
  return <>{trigger}<Modal label="Appearance preview" onClose={close}>
    <div className="row spread"><h2>{hero}</h2><button className="btn" onClick={close}>Done</button></div>
    <div className="book-fitting" role="img" aria-label={hero + " · " + (view === "after" ? item.name : before)}>
      <img className="outfit-scenery pixelated" alt="" src={import.meta.env.BASE_URL + sceneryFile(zoneScenery(zone))} />
      <EquippedSprite name={cls} appearance={appearance} portrait={false} className="book-hero" />
    </div>
    <div className="book-actions" role="group" aria-label="Compare appearance">
      <button className="btn" aria-pressed={view === "before"} onClick={() => setView("before")}>{before}</button>
      <button className="btn" aria-pressed={view === "after"} onClick={() => setView("after")}>With item</button>
    </div>
    <strong>{item.name}</strong>
    <small>{unlocked ? "Free · Cosmetic only" : active ? "Find this design to unlock it." : "Switch class to use this look."}
      {active && !current.slots[item.slot] ? " Visible when this slot is equipped." : ""}</small>
    {unlocked && override !== item.id && <button className="btn gold" disabled={saving || view !== "after"} onClick={()=>void save(item.id)}>Use this look</button>}
    {active && override && <button className="btn" disabled={saving} onClick={()=>void save(null)}>Restore equipment look</button>}
    {message && <small role="status">{message}</small>}
  </Modal></>;
}
