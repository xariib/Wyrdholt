import type { ItemDef } from "@emberbound/shared-types";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gearDifferences, statRows } from "../gearModel";
import { ItemHeading } from "./ItemInspection";
import { session } from "../../game/session";

function ComparisonEffect({ label, effect }: { label: string; effect: ItemDef["effect"] }) {
  return <section aria-label={label}>
    <h3>{label}</h3>
    {effect ? <><strong>{effect.name}</strong><p>{effect.description}</p></> : <p>None</p>}
  </section>;
}

export function EquipmentComparison({ current, item, currentOutfit, newOutfit, setChanges, currentTraitActive = true, newTraitActive = true }: {
  current: ItemDef | null; item: ItemDef; currentOutfit: ReactNode; newOutfit: ReactNode; setChanges?: ReactNode; currentTraitActive?: boolean; newTraitActive?: boolean;
}) {
  const { stats, gainedEffect, lostEffect } = gearDifferences(current, item);
  const revised = gainedEffect && gainedEffect.name === lostEffect?.name;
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
  return <div ref={space} className="comparison-space"><section ref={comparison} className="equipment-comparison" aria-label="Differences from equipped gear">
    <div className="comparison-numbers">
      <div className="comparison-items">
        <div><span className="comparison-label">Equipped{current && ` · ${session.content.rarity(current.rarity).name}`}</span>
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
    {gainedEffect || lostEffect ? <div className="comparison-effects">
      <ComparisonEffect label={!currentTraitActive ? "Unlinked trait" : revised ? "Current effect" : "Effect lost"} effect={current?.effect} />
      <ComparisonEffect label={!newTraitActive ? "Requires 2 pieces" : revised ? "Updated effect" : "Effect gained"} effect={item.effect} />
    </div> : item.effect && <div className="comparison-effects kept"><ComparisonEffect label={newTraitActive ? "Effect kept" : "Requires 2 pieces"} effect={item.effect} /></div>}
    {setChanges}
  </section></div>;
}
