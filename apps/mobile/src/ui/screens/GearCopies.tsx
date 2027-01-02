import { useRef, useState } from "react";
import type { SlotId } from "@emberbound/shared-types";
import { findInstance, isItemLocked, previewSalvage, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { isEquippedDuplicate, type ItemGroup } from "../gearModel";
import { MenuPages } from "../components/Common";
import { TemperGear } from "../components/TemperGear";
import { RuneControls } from "./Runestones";

/** Bound the DOM for large duplicate inventories while exposing every exact copy. */
export function CopyControls({ profile, slot, group, selectedInstance, onSelect, onSalvage, bulkIds, onToggleSalvage, initiallyExpanded = false }: {
  profile: Profile; slot: SlotId; group: ItemGroup; selectedInstance: number | undefined; onSelect: (id: number) => void; onSalvage: (id: number) => void; bulkIds: Set<number>; onToggleSalvage: (id: number) => void;
  initiallyExpanded?: boolean;
}) {
  const pageSize = 4;
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [page, setPage] = useState(() => Math.max(0, Math.floor(group.ids.indexOf(selectedInstance ?? -1) / pageSize)));
  const [saving, setSaving] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const working = useRef(false);
  const currentPage = Math.min(page, Math.max(0, Math.ceil(group.ids.length / pageSize) - 1));
  const equippedItem = findInstance(profile, profile.equipment[slot] ?? 0);
  const copies = group.ids.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const changeLock = async (id: number) => {
    if (working.current) return;
    working.current = true; setSaving(id); setError(""); setNotice("");
    const locked = !isItemLocked(profile, id);
    try {
      const result = await session.setItemLock(id, locked);
      if (result.ok) setNotice(`Copy #${id} ${locked ? "locked" : "unlocked"} and saved.`);
      else setError(result.error);
    } finally { working.current = false; setSaving(null); }
  };
  return <details className="gear-copies" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>Manage copies · {group.ids.length.toLocaleString()} {group.item.name}</summary>
    {expanded && <section className="stack" aria-label="Item copies" aria-busy={saving !== null}>
      <p className="small muted">Lock to keep · Select to salvage</p>
      <MenuPages page={currentPage} pages={Math.ceil(group.ids.length / pageSize)} onChange={next => { if (!working.current) setPage(next); }} noun="copies" />
      {copies.map(id => {
        const instance = findInstance(profile, id)!;
        const locked = isItemLocked(profile, id);
        const equipped = profile.equipment[slot] === id, queued = profile.pending?.equipment?.[slot] === id;
        return <div className={`gear-copy ${selectedInstance === id ? "selected" : ""}`} data-instance-id={id} key={id}>
          <div className="gear-copy-status"><strong>Copy #{id}</strong>
            {equipped && <span className="tag">Equipped</span>}{queued && <span className="tag queued">Queued</span>}
            {instance.isNew && <span className="tag new">NEW</span>}<span className={`tag ${locked ? "locked" : ""}`}>{locked ? "Locked" : "Unlocked"}</span>
          </div>
          {isEquippedDuplicate(instance, equippedItem) && <div className="small muted">Duplicate of equipped item · same stats and effects</div>}
          {instance.awakened && <strong className="gold">Awakened · +15% base stats, at least +1 each</strong>}
          {(instance.awakened||instance.ancientOrder||!!instance.runes?.length) && <small>Protected from salvage and fusion.</small>}
          <RuneControls profile={profile} copy={instance}/>
          <TemperGear profile={profile} copy={instance} />
          <label className="bulk-salvage-choice">
            <input type="checkbox" checked={bulkIds.has(id)} disabled={saving !== null || (!bulkIds.has(id) && !previewSalvage(profile, session.content, id).ok)} aria-label={`Select for salvage copy #${id}`} onChange={() => onToggleSalvage(id)} />
            <span>Select for bulk salvage</span>
          </label>
          <div className="gear-copy-actions">
            <button className="btn" disabled={saving !== null} aria-label={`Select copy #${id}`} aria-pressed={selectedInstance === id} onClick={() => onSelect(id)}>Select this copy</button>
            <button className="btn" disabled={saving !== null} aria-label={`${locked ? "Unlock" : "Lock"} copy #${id}`} aria-pressed={locked} onClick={() => void changeLock(id)}>
              {saving === id ? "Saving…" : locked ? "Unlock copy" : "Lock copy"}
            </button>
            <button className="btn" disabled={saving !== null || !previewSalvage(profile, session.content, id).ok} aria-label={`Review salvage copy #${id}`} onClick={() => onSalvage(id)}>Review salvage</button>
          </div>
          {Object.values(profile.savedLoadouts ?? {}).some(outfit => outfit[slot] === id) && <div className="small">Protected by a saved loadout.</div>}
          {locked && <div className="small">Protected from Forge and salvage. Can still be equipped.</div>}
        </div>;
      })}
      {notice && <p className="small" role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    </section>}
  </details>;
}
