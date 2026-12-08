import { useMemo, useState } from "react";
import { SLOT_ORDER } from "@emberbound/shared-types";
import type { ForgeBatch } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";
import { session } from "../../game/session";
import { rarityColor, SLOT_LABELS } from "../format";
import { EmptySlotIcon, ItemIcon } from "./icons";
import { InspectableItem } from "./ItemInspection";

export function BulkForgeReview({ batch, classId }: { batch: ForgeBatch; classId: string }) {
  const { content } = session;
  const [detailOpen, setDetailOpen] = useState(false);
  const { shortage, steps, leftovers } = batch;
  const ready = steps.length > 0;
  const remaining = Object.values(leftovers).reduce((sum, count) => sum + count, 0);
  const missing = shortage ? shortage.required - shortage.available : 0;
  const material = shortage && `${content.rarity(shortage.rarity).name} ${SLOT_LABELS[shortage.slot]}`;
  const target = batch.selection.mode === "target" ? batch.selection.tier
    : FORGE_V1.rarities[FORGE_V1.rarities.indexOf(batch.selection.tier) + 1]!;
  const outputs = useMemo(() => {
    const consumed = new Set(steps.flatMap(step => step.consumedIds));
    const counts = new Map<string, number>();
    for (const step of steps) {
      if (!consumed.has(step.outputInstanceId)) counts.set(step.outputBaseId, (counts.get(step.outputBaseId) ?? 0) + 1);
    }
    return Array.from(counts);
  }, [steps]);

  return <section className="bulk-review stack" aria-label="Review bulk Forge">
    <div className="bulk-review-heading">
      <span className="small muted">Bulk Forge · {content.rarity(target).name}</span>
      <h3>{ready ? `${steps.length} fusion${steps.length === 1 ? "" : "s"} ready`
        : !shortage ? batch.reason : shortage.kind === "gold" ? `Need ${missing.toLocaleString()} more Gold`
        : `Need ${missing} more ${missing === 1 ? "copy" : "copies"}`}</h3>
    </div>
    {!ready && shortage && <div className="bulk-recipe">
      <div className="row spread"><strong>{material}</strong>
        <span className="small">{shortage.available.toLocaleString()} / {shortage.required.toLocaleString()}{shortage.kind === "gold" ? " Gold" : " eligible"}</span>
      </div>
      {shortage.kind === "copies" ? <div className="bulk-sockets" role="progressbar"
        aria-label={`Eligible ${material} copies`} aria-valuenow={shortage.available} aria-valuemin={0} aria-valuemax={shortage.required}>
        {Array.from({ length: shortage.required }, (_, i) =>
          <span key={i} className="bulk-socket" data-filled={i < shortage.available} aria-hidden="true">
            {i < shortage.available ? <EmptySlotIcon slot={shortage.slot} classId={classId} /> : "+"}
          </span>)}
      </div> : <progress aria-label="Gold toward fusion" value={shortage.available} max={shortage.required} />}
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
      <details onToggle={e => setDetailOpen(e.currentTarget.open)}>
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
