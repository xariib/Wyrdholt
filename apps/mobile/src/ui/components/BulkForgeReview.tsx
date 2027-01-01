import { useMemo, useState } from "react";
import { SLOT_ORDER } from "@emberbound/shared-types";
import type { ForgeBatch, ForgeSelection } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";
import { session } from "../../game/session";
import { rarityColor, SLOT_LABELS } from "../format";
import { EmptySlotIcon, ItemIcon } from "./icons";
import { InspectableItem } from "./ItemInspection";

interface BulkForgeProps {
  batch: ForgeBatch;
  classId: string;
  onSelect: (selection: ForgeSelection) => void;
  disabled: boolean;
}

export function BulkForgeReview({ batch, classId, onSelect, disabled }: BulkForgeProps) {
  const { content } = session;
  const [detailOpen, setDetailOpen] = useState(false);
  const { shortage, steps, leftovers } = batch;
  const ready = steps.length > 0;
  const remaining = Object.values(leftovers).reduce((sum, count) => sum + count, 0);
  const missing = shortage ? shortage.required - shortage.available : 0;
  const material = shortage && `${content.rarity(shortage.rarity).name} ${SLOT_LABELS[shortage.slot]}`;
  const outputs = useMemo(() => {
    const consumed = new Set(steps.flatMap(step => step.consumedIds));
    const counts = new Map<string, number>();
    for (const step of steps) {
      if (!consumed.has(step.outputInstanceId)) counts.set(step.outputBaseId, (counts.get(step.outputBaseId) ?? 0) + 1);
    }
    return Array.from(counts);
  }, [steps]);

  return <section className="bulk-review stack" aria-label="Review bulk Forge">
    <label className="bulk-forge-target">Recipe · All slots
      <select aria-label="Auto forge recipe" disabled={disabled} value={`${batch.selection.mode}/${batch.selection.tier}`}
        onChange={e => {
          const [mode, tier] = e.target.value.split("/");
          if (tier && (mode === "target" || mode === "step")) {
            setDetailOpen(false);
            onSelect({ mode, tier });
          }
        }}>
        <optgroup label="Single tier">{FORGE_V1.rarities.slice(0, -1).map((r, i) =>
          <option value={`step/${r}`} key={r}>{content.rarity(r).name} → {content.rarity(FORGE_V1.rarities[i + 1]!).name}</option>)}</optgroup>
        <optgroup label="All lower tiers">{FORGE_V1.rarities.slice(1).map(r =>
          <option value={`target/${r}`} key={r}>Up to {content.rarity(r).name}</option>)}</optgroup>
      </select>
    </label>
    <div className="bulk-review-heading">
      <h3>{ready ? `${steps.length} fusion${steps.length === 1 ? "" : "s"} ready`
        : !shortage ? batch.reason : shortage.kind === "gold" ? `Need ${missing.toLocaleString()} more Gold`
        : `Need ${missing} more ${missing === 1 ? "copy" : "copies"}`}</h3>
    </div>
    {!ready && shortage && <div className="bulk-recipe">
      <div className="row spread"><strong>{material}</strong>
        <span className="small">{shortage.available.toLocaleString()} / {shortage.required.toLocaleString()}{shortage.kind === "gold" ? " Gold" : " eligible"}</span>
      </div>
      <progress aria-label={shortage.kind === "copies" ? `Eligible ${material} copies` : "Gold toward fusion"} value={shortage.available} max={shortage.required} />
    </div>}
    {ready && <>
      <div className="bulk-cost"><span className="coin" aria-hidden="true" />{batch.gold.toLocaleString()} Gold</div>
      <ul className="bulk-outputs" aria-label="Gear produced and kept">{outputs.map(([id, count]) => {
        const item = content.item(id);
        return <li key={id} title={item.name} aria-label={`${count} × ${item.name}`}>
          <ItemIcon item={item} icon={item.icon} size={38} rarityColor={rarityColor(content, item.rarity)} />
          <b aria-hidden="true">×{count}</b>
        </li>;
      })}</ul>
      <details open={detailOpen} onToggle={e => setDetailOpen(e.currentTarget.open)}>
        <summary>Inputs and results</summary>
        {detailOpen && <ol className="bulk-steps">{steps.map(step => <li key={step.transactionId}>
          <span className="small muted">{step.count} {content.rarity(step.rarity).name} {SLOT_LABELS[step.slot]} · #{step.consumedIds.join(", #")}</span>
          <InspectableItem item={content.item(step.outputBaseId)} />
        </li>)}</ol>}
      </details>
    </>}
    {remaining > 0 && <details>
      <summary>Remaining gear <span className="bulk-count">{remaining.toLocaleString()}</span></summary>
      <table className="bulk-materials" aria-label="Gear left below target by rarity and slot"><thead><tr>
        <th scope="col">Rarity</th>
        {SLOT_ORDER.map(slot => <th scope="col" key={slot} aria-label={SLOT_LABELS[slot]} title={SLOT_LABELS[slot]}>
          <EmptySlotIcon slot={slot} classId={classId} /></th>)}
      </tr></thead><tbody>
        {FORGE_V1.rarities.filter(rarity => SLOT_ORDER.some(slot => leftovers[rarity + " " + slot])).map(rarity => <tr key={rarity}>
          <th scope="row" style={{ color: rarityColor(content, rarity) }}>{content.rarity(rarity).name}</th>
          {SLOT_ORDER.map(slot => <td key={slot}>{leftovers[rarity + " " + slot] ?? "–"}</td>)}
        </tr>)}
      </tbody></table>
      {ready && <p className="small muted">{batch.reason}</p>}
    </details>}
  </section>;
}
