import { WhereToFind } from "./GearSources";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ItemDef } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { registerBackAction } from "../../platform/backNavigation";
import { gearDifferences, statRows } from "../gearModel";
import { rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon } from "./icons";
import { uniqueGearSource } from "./UniqueEncounter";
import { outfitSetCounts, SetTrack } from "./EquipmentSets";
import { SpecialName, specialLabel, specialMark } from "./SpecialMark";

function itemColor(item: ItemDef): CSSProperties {
  return { "--item-rarity": rarityColor(session.content, item.rarity), "--item-ink": `var(--w-${item.rarity}, #f4bada)` } as CSSProperties;
}

export function ItemHeading({ item, showEffect = false, featured = false, outfit, showType = true }: { item: ItemDef; showEffect?: boolean; featured?: boolean; outfit?: ReactNode; showType?: boolean }) {
  const content = session.content;
  const icon = <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={featured ? 64 : 40} />;
  const mark = showType && specialMark(item);
  return <span className="inspect-heading" style={itemColor(item)}>
    {outfit ? <span className="comparison-art">{icon}{outfit}</span> : icon}
    <span>
      <strong className="inspect-name">{item.name}</strong>
      {showType && <span className="inspect-type">{content.rarity(item.rarity).name} · {SLOT_LABELS[item.slot]}{item.classId && ` · ${content.classDef(item.classId).name}`}</span>}
      {mark ? (mark.kind !== "Power" || showEffect) && <SpecialName item={item} detailed showEffect={showEffect} />
        : showEffect && item.effect && <span className="inspect-effect-name">{item.gearSetId ? "2-piece trait · " : ""}{item.effect.name}</span>}
    </span>
  </span>;
}

export function ItemProperties({ item, setCount }: { item: ItemDef; setCount?: number }) {
  const uniqueSource = item.uniqueEncounterId && uniqueGearSource(item.uniqueEncounterId);
  const set = item.gearSetId && session.content.gearSets.get(item.gearSetId);
  const profile = session.profile;
  return <div className="inspect-properties">
    <ul className="inspect-stats" aria-label="Item stats">
      {statRows(null, item).map(stat =>
        <li key={stat.key}><b>{stat.candidate > 0 && "+"}{stat.format(stat.candidate)}</b> {stat.label}</li>)}
    </ul>
    {item.effect ? <div className="inspect-effect">
      <strong>{set ? "2-piece trait · " : ""}{item.effect.name}</strong>
      <p>{item.effect.description}</p>
    </div> : <span className="small muted">No special effect</span>}
    {set && <SetTrack set={set} count={setCount ?? (profile && profile.character.activeClassId === item.classId ? outfitSetCounts(profile, session.content).get(set.id) ?? 0 : 0)} />}
    <WhereToFind item={item}/>
    {uniqueSource && <p className="small">Exclusive gear · {uniqueSource.uniqueEncounter!.name} in {uniqueSource.name}</p>}
    {(item.signature || item.huntId) && <p className="small">Source · {session.content.soloBosses.get(item.signature?.source ?? item.huntId!)?.name ?? session.content.zones.get(item.signature?.source ?? "")?.name}
      {item.signature && " · " + (session.content.zones.has(item.signature.source) ? "Elite " : "Tier ") + item.signature.minTier + "+"}</p>}
    {item.tags.length > 0 && <div className="inspect-traits" aria-label="Gear traits">{item.tags.join(" · ")}</div>}
  </div>;
}

export function ItemCard({ item }: { item: ItemDef }) {
  return <div className="inspect-card" style={itemColor(item)}>
    <ItemHeading item={item} featured />
    <ItemProperties item={item} />
  </div>;
}

export function ItemChanges({ current, item }: { current: ItemDef | null; item: ItemDef }) {
  const { stats, gainedEffect, lostEffect } = gearDifferences(current, item);
  const revisedEffect = gainedEffect && lostEffect && gainedEffect.name === lostEffect.name;
  const showGroups = stats.length > 0 || (!revisedEffect && (gainedEffect || lostEffect));
  return <section className="inspect-changes small" aria-label="Differences from equipped gear">
    <div className="muted">Currently equipped · <b>{current?.name ?? "Empty slot"}</b></div>
    {showGroups && <div className="swap-changes">
      {(["Gains", "Losses"] as const).map(title => {
        const gain = title === "Gains";
        const rows = stats.filter(stat => gain ? stat.delta > 0 : stat.delta < 0);
        const effect = !revisedEffect && (gain ? gainedEffect : lostEffect);
        return <section key={title} aria-label={title} className={gain ? "swap-gains" : "swap-losses"}>
          <h3>{title}</h3>
          {rows.length || effect ? <ul>
            {rows.map(stat => <li key={stat.key}><b>{stat.value}</b> {stat.label}
              <small>{stat.before} → {stat.after}</small>
            </li>)}
            {effect && <li className="swap-effect">
              <span>Effect</span>
              <strong>{effect.name}</strong>
              <p>{effect.description}</p>
            </li>}
          </ul> : <span className="muted">None</span>}
        </section>;
      })}
    </div>}
    {revisedEffect && <div className="swap-revision">
      <h3>{gainedEffect.name} changes</h3>
      <p><b>Equipped</b> · {lostEffect.description}</p>
      <p><b>With this item</b> · {gainedEffect.description}</p>
    </div>}
    {!showGroups && !revisedEffect && <strong>Same stats and effects</strong>}
    {stats.length > 0 && item.effect && !gainedEffect && <span className="muted">Keeps {item.effect.name}</span>}
  </section>;
}

/** Hover and keyboard focus preview the catalog entry. Only activation runs the button's action. */
export function ItemPreviewButton({ item, children, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { item: ItemDef | null }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const hoverDismissed = useRef(false);
  const id = useId();
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const button = anchor.current;
    const tip = tooltip.current;
    if (!open || !button || !tip) return;
    const position = () => {
      tip.style.maxHeight = "";
      const rect = button.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      const margin = 8;
      let x = rect.left;
      let y = rect.top;
      if (rect.right + width <= window.innerWidth - margin) x = rect.right;
      else if (rect.left - width >= margin) x = rect.left - width;
      else {
        const above = rect.top - margin;
        const below = window.innerHeight - rect.bottom - margin;
        const showBelow = below >= height || below >= above;
        const available = Math.max(0, showBelow ? below : above);
        tip.style.maxHeight = `${available}px`;
        y = showBelow ? rect.bottom : rect.top - Math.min(available, height);
      }
      tip.style.left = `${Math.max(margin, Math.min(x, window.innerWidth - width - margin))}px`;
      tip.style.top = `${Math.max(margin, Math.min(y, window.innerHeight - tip.offsetHeight - margin))}px`;
    };
    const dismiss = () => setOpen(false);
    const outside = (event: Event) => {
      if (event.target instanceof Node && !button.contains(event.target) && !tip.contains(event.target)) dismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      hoverDismissed.current = true;
      dismiss();
    };
    position();
    // The tooltip is portaled outside the scrolling sheet so its edges stay visible.
    document.addEventListener("scroll", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("pointerover", outside);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", position);
    return () => {
      document.removeEventListener("scroll", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("pointerover", outside);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", position);
    };
  }, [open, item]);

  return <button type="button" {...props} ref={anchor} aria-describedby={open && item ? id : undefined}
    onPointerEnter={() => { hoverDismissed.current = false; }}
    onPointerMove={e => {
      // Closing a sheet can put a different item under a stationary pointer.
      if (!open && !hoverDismissed.current && item && e.pointerType !== "touch" && !e.buttons && matchMedia("(any-hover: hover)").matches) setOpen(true);
    }}
    onPointerLeave={() => setOpen(false)}
    onFocus={e => { if (item && e.currentTarget.matches(":focus-visible")) setOpen(true); }}
    onBlur={() => setOpen(false)}
    onClick={e => { hoverDismissed.current = true; setOpen(false); onClick?.(e); }}>
    {children}
    {open && item && createPortal(<div id={id} ref={tooltip} className="item-tooltip" role="tooltip" onClick={e => e.stopPropagation()}>
      <ItemCard item={item} />
    </div>, document.body)}
  </button>;
}

/** A tap pins the same information in the list, keeping the copy and its NEW state intact. */
export function InspectableItem({ item, children }: { item: ItemDef; children?: ReactNode }) {
  const set = item.gearSetId && session.content.gearSets.get(item.gearSetId);
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    return registerBackAction(() => {
      if (!card.current?.getClientRects().length) return false;
      setExpanded(false);
      return true;
    }, card.current?.closest('[role="dialog"]') ? 10 : 0);
  }, [expanded]);
  return <div ref={card} className={expanded ? "inspect-entry inspect-card" : "inspect-entry"} style={itemColor(item)}>
    <ItemPreviewButton className="inspect-trigger" item={expanded ? null : item}
      aria-label={`Inspect ${item.name}`} aria-expanded={expanded} aria-controls={id}
      aria-description={set ? set.name + " set piece" : specialLabel(item)}
      onClick={() => setExpanded(!expanded)}>
      <ItemHeading item={item} showEffect={!expanded} />
      <span className="inspect-chevron" aria-hidden="true">⌄</span>
    </ItemPreviewButton>
    <div id={id} hidden={!expanded}>
      {expanded && <><ItemProperties item={item} />{children}</>}
    </div>
  </div>;
}
