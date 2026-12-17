import type { ItemDef } from "@emberbound/shared-types";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gearDifferences, statRows } from "../gearModel";
import { ItemHeading } from "./ItemInspection";
import { session } from "../../game/session";
import { Modal } from "./Common";

export function EquipmentComparison({ queued, current, item, currentOutfit, newOutfit, setChanges, currentTraitActive = true, newTraitActive = true }: {
  queued?: boolean; current: ItemDef | null; item: ItemDef; currentOutfit: ReactNode; newOutfit: ReactNode; setChanges?: ReactNode; currentTraitActive?: boolean; newTraitActive?: boolean;
}) {
  const { stats, gainedEffect, lostEffect } = gearDifferences(current, item);
  const revised = gainedEffect && gainedEffect.name === lostEffect?.name;
  const [reading, setReading] = useState(false);
  const effects = gainedEffect || lostEffect ? [
    { label: !currentTraitActive ? "Unlinked trait" : revised ? "Current effect" : "Effect lost", effect: current?.effect },
    { label: !newTraitActive ? "Requires 2 pieces" : revised ? "Updated effect" : "Effect gained", effect: item.effect },
  ] : item.effect ? [{ label: newTraitActive ? "Effect kept" : "Requires 2 pieces", effect: item.effect }] : [];
  const space = useRef<HTMLDivElement>(null);
  const comparison = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const frame = space.current!, content = comparison.current!;
    // Long names, effect text and device insets can combine even at the same viewport size.
    // Scale only the comparison when needed. The header and touch targets retain their size.
    const fit = () => {
      const ratio = Math.min(1, frame.clientHeight / Math.max(1, content.offsetHeight));
      content.style.transform = ratio < 1 ? `scale(${ratio})` : "";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);
  return <><div ref={space} className="comparison-space"><section ref={comparison} className="equipment-comparison" aria-label="Differences from equipped gear">
    <div className="comparison-numbers">
      <div className="comparison-items">
        <div><span className="comparison-label">{queued ? "After queue" : "Equipped"}{current && ` · ${session.content.rarity(current.rarity).name}`}</span>
          {current ? <ItemHeading item={current} outfit={currentOutfit} showType={false} /> : <><span className="comparison-art">{currentOutfit}</span><strong>Empty slot</strong></>}
        </div>
        <div><span className="comparison-label">Comparing · {session.content.rarity(item.rarity).name}</span><ItemHeading item={item} outfit={newOutfit} showType={false} /></div>
      </div>
      <table aria-label="Item stat comparison">
        <colgroup><col /><col className="comparison-change" /><col /></colgroup>
        <thead className="sr-only"><tr><th scope="col">Equipped · {current?.name ?? "Empty slot"}</th><th scope="col">Change</th><th scope="col">Comparing · {item.name}</th></tr></thead>
        <tbody>{statRows(current, item).map(row => {
          const change = stats.find(stat => stat.key === row.key);
          return <tr key={row.key}>
            <td>{row.format(row.current)}</td>
            <th scope="row">{row.label}
              {change ? <strong className={change.delta > 0 ? "comparison-gain" : "comparison-loss"}>{change.value}</strong>
                : <small>No change</small>}
            </th>
            <td>{row.format(row.candidate)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <div className="comparison-notes">
      {effects.length > 0 && <div className={`comparison-effects${effects.length === 1 ? " kept" : ""}`}>
        {effects.map(({ label, effect }) => <section key={label} aria-label={label}>
          {effect ? <button type="button" aria-haspopup="dialog" onClick={() => setReading(true)}>
            <span>{label} ›</span><strong>{effect.name}</strong>
          </button> : <><h3>{label}</h3><p>None</p></>}
        </section>)}
      </div>}
      {setChanges}
    </div>
  </section></div>
  {reading && <Modal label="Compare effects" onClose={() => setReading(false)}>
    <h2>Compare effects</h2>
    {effects.map(({ label, effect }) => <section key={label} aria-label={label}>
      <div className="small gold">{label}</div><h3>{effect?.name ?? "None"}</h3>
      {effect && <p>{effect.description}</p>}
    </section>)}
    <button className="btn block" onClick={() => setReading(false)}>Done</button>
  </Modal>}</>;
}
