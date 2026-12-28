import { useState } from "react";
import type { ItemDef } from "@emberbound/shared-types";
import type { Profile } from "@emberbound/game-core";
import { bareAppearance, equippedAppearance, GEAR_SLOTS, gearSkin, isHeroClass } from "../../art/gearSkins";
import { sceneryFile, zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { Modal } from "../components/Common";
import { EquippedSprite } from "../components/icons";

/** Compare one slot against the current outfit. No commands or simulated ownership. */
export function TryOn({ profile, item }: { profile: Profile; item: ItemDef }) {
  const [view, setView] = useState<"before" | "after">();
  const cls = item.classId ?? profile.character.activeClassId;
  if (!isHeroClass(cls)) return null;
  const trigger = <button className="btn small" aria-haspopup="dialog" onClick={() => setView("after")}>Try on</button>;
  if (!view) return trigger;
  const { content } = session;
  const active = cls === profile.character.activeClassId;
  const current = active ? equippedAppearance(profile, content) : bareAppearance(cls);
  const piece = gearSkin(item, cls);
  const worn = current.slots[item.slot]?.id === piece.id;
  const slots = { ...current.slots };
  if (view === "after") slots[item.slot] = piece;
  else if (worn) delete slots[item.slot];
  const appearance = { classId: cls, slots, key: cls + ":" + GEAR_SLOTS.map(slot => slots[slot]?.id ?? "-").join("|") };
  const zone = content.zone(item.uniqueZoneId ?? profile.adventure.zoneId);
  const close = () => setView(undefined);
  const before = worn ? "Without item" : active ? "Current" : "Base outfit";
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
    <small>Preview only · Gear and stats stay unchanged.{active && !worn && current.slots[item.slot] ? " Some pieces share a look." : ""}</small>
  </Modal></>;
}
