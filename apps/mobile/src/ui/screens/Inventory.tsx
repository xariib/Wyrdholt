import { LootRules } from "./LootRules";
import { SheetBack } from "../components/MenuArt";
import { itemBonuses } from "../gearModel";
import { useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { SLOT_ORDER, type SlotId } from "@emberbound/shared-types";
import { previewBulkSalvage, previewSalvage, type BulkSalvageReceipt, type Profile, type SalvageReceipt } from "@emberbound/game-core";
import { session } from "../../game/session";
import { sceneryFile, zoneScenery } from "../../art/scenery";
import { MenuPages, Modal, Sheet, type SheetPosition } from "../components/Common";
import { InspectableItem, ItemChanges, ItemHeading } from "../components/ItemInspection";
import { SetCrest } from "../components/SetCrest";
import { GameSymbol } from "../components/GameSymbol";
import { SourceActions } from "../components/GearSources";
import { FindSources } from "../collection/FindSources";
import { SpriteImage } from "../components/icons";
import { number, SLOT_LABELS } from "../format";
import { EMPTY_INVENTORY_FILTERS, filterInventoryGroups, inventoryGroups, inventoryPage, inventorySelectionCounts, inventorySets, setCoverage, type InventoryFilters, type InventoryGroup } from "../inventoryModel";
import type { GearFocus } from "./Gear";
import { CopyControls } from "./GearCopies";
import { BulkSalvageConfirmation, SalvageConfirmation } from "./Salvage";
import "../../styles/inventory-sets.css";

export interface InventorySelection {
  ids: Set<number>;
  setIds: Dispatch<SetStateAction<Set<number>>>;
  hiddenCount: number;
}

/** Selection belongs to the overview, independently of filters, pages and comparison. */
export function InventorySheet({ profile, onClose, initiallyNewOnly, initialComparison, retryAction, renderComparison }: {
  profile: Profile; onClose: () => void; initiallyNewOnly: boolean; retryAction: ReactNode;
  initialComparison?: GearFocus | undefined;
  renderComparison: (focus: GearFocus, selection: InventorySelection, back: () => void, equipped: () => void) => ReactNode;
}) {
  const content = session.content;
  const classId = profile.character.activeClassId;
  const sets = useMemo(() => inventorySets(content, classId), [content, classId]);
  const [stored, setFilters] = useState<InventoryFilters>({ ...EMPTY_INVENTORY_FILTERS, newOnly: initiallyNewOnly });
  const selectedSet = sets.find(set => set.id === stored.setId);
  // A queued class switch can settle while the inventory is open.
  const filters = selectedSet || !stored.setId ? stored : { ...stored, setId: "" };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(0);
  const listPosition = useRef<SheetPosition | null>(null);
  const copiesPosition = useRef<SheetPosition | null>(null);
  const [manage, setManage] = useState<{ baseId: string; instanceId?: number } | null>(null);
  const [comparison, setComparison] = useState<GearFocus | null>(initialComparison ?? null);
  const [ids, setIds] = useState<Set<number>>(() => new Set());
  const [bulkQuote, setBulkQuote] = useState<BulkSalvageReceipt | null>(null);
  const [singleQuote, setSingleQuote] = useState<SalvageReceipt | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  // Session can mutate the same Profile during markReviewed/equip. Read it on each
  // coarse UI update so NEW/protection/hidden counts never use a stale identity cache.
  const groups = inventoryGroups(profile, content);
  const visible = filterInventoryGroups(groups, filters);
  const [duplicates, setDuplicates] = useState(true);
  const [keepVariants, setKeepVariants] = useState(true);
  const variant = new Map(profile.inventory.instances.map(i => [i.id, i.baseId + "/" + itemBonuses(i)]));
  const matchingIds = visible.flatMap(group => {
    const eligible = group.copies.filter(c => c.salvageEligible).map(c => c.id);
    if (!duplicates && !(keepVariants && group.item.effect)) return eligible;
    const selected = new Set(eligible);
    const all = groups.find(g => g.baseId === group.baseId)!;
    const kept = new Set(all.ids.filter(id => !selected.has(id)).map(id => variant.get(id)));
    return eligible.filter(id => {
      const key = variant.get(id);
      if (kept.has(key)) return true;
      kept.add(key);
      return false;
    });
  });
  const pagination = inventoryPage(visible, page, 6);
  const counts = inventorySelectionCounts(ids, visible);
  const copyCount = visible.reduce((sum, group) => sum + group.ids.length, 0);
  const managed = visible.find(group => group.baseId === manage?.baseId);
  const hero = content.classDef(profile.character.activeClassId);
  const hasFilters = filters.search.trim() !== "" || !!filters.slot || !!filters.rarityId || filters.newOnly || !!filters.salvage || !!selectedSet;
  const changeFilters = (next: InventoryFilters) => { setFilters(next); setPage(0); };
  const toggle = (id: number) => {
    setIds(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
    setError("");
  };
  // Swap the sheet, retaining this component's exact selection/filter state. Existing
  // comparison alone marks the targeted copy reviewed; browsing/selection never does.
  if (comparison) return renderComparison(comparison, { ids, setIds, hiddenCount: counts.hidden }, () => setComparison(null), () => {
    setComparison(null);
    if (initiallyNewOnly || filters.newOnly) setManage(null);
  });
  function goBack() {
    if (bulkQuote) setBulkQuote(null);
    else if (singleQuote) setSingleQuote(null);
    else if (managed) setManage(null);
    else onClose();
  }

  const filterControls = (
      <div className="gear-filters inventory-toolbar">
        <label className="gear-search">
          <input type="search" aria-label="Search inventory" value={filters.search} placeholder="Name, effect or trait" onChange={e => changeFilters({ ...filters, search: e.target.value })} />
        </label>
        <label><select aria-label="Slot" value={filters.slot} onChange={e => changeFilters({ ...filters, slot: e.target.value as InventoryFilters["slot"] })}>
          <option value="">All slots</option>
          {SLOT_ORDER.map(slot => <option key={slot} value={slot}>{SLOT_LABELS[slot]}</option>)}
        </select></label>
      </div>
  );
  const advancedFilters = <div className="gear-filters">
        <label><span>Rarity</span><select aria-label="Rarity" value={filters.rarityId} onChange={e => changeFilters({ ...filters, rarityId: e.target.value })}>
          <option value="">All rarities</option>
          {content.raritiesByOrder.map(rarity => <option key={rarity.id} value={rarity.id}>{rarity.name}</option>)}
        </select></label>
        <label><span>Salvage eligibility</span><select aria-label="Salvage eligibility" value={filters.salvage} onChange={e => changeFilters({ ...filters, salvage: e.target.value as InventoryFilters["salvage"] })}>
          <option value="">All copies</option><option value="eligible">Eligible copies</option><option value="protected">Protected / ineligible copies</option>
        </select></label>
        <label className="gear-new-filter"><input type="checkbox" checked={filters.newOnly} onChange={e => changeFilters({ ...filters, newOnly: e.target.checked })} /><span>Only NEW</span></label>
        {hasFilters && <button className="btn ghost gear-clear" onClick={() => changeFilters({ ...EMPTY_INVENTORY_FILTERS })}>Clear filters</button>}
      </div>;

  const title = initiallyNewOnly ? "Review new gear" : "Gear inventory";
  return <Sheet label="Gear inventory" className="inventory-sheet" onClose={onClose} onBack={goBack} position={bulkQuote || singleQuote ? undefined : managed ? copiesPosition : listPosition}
    scrollKey={bulkQuote ? "bulk" : singleQuote ? "single" : managed?.baseId ?? `page-${pagination.page}`}>
    <div className="row spread">
      {(managed || bulkQuote || singleQuote) && <SheetBack label={singleQuote ? "Back to copies" : "Back to inventory"} onBack={goBack} />}
      {managed || bulkQuote || singleQuote ? <h2>{title}</h2> :
        <figure className="gear-appearance" aria-label="Current outfit">
          <img className="outfit-scenery pixelated" alt="" src={`${import.meta.env.BASE_URL}${sceneryFile(zoneScenery(content.zone(profile.adventure.zoneId)))}`} />
          <figcaption><h2>{title}</h2><span>{hero.name} · Lv. {profile.character.level}</span></figcaption>
          <SpriteImage name={hero.sprite} profile={profile} portrait />
        </figure>}
      <button className="btn small ghost sheet-close" aria-label="Close inventory" onClick={onClose}>×</button>
    </div>
    {notice && <p className="small" role="status">{notice}</p>}
    {bulkQuote ? <BulkSalvageConfirmation profile={profile} quote={bulkQuote} onCancel={() => setBulkQuote(null)} onSaved={receipt => {
      setNotice(`${receipt.copies.length.toLocaleString()} selected copies salvaged for ${receipt.gold.toLocaleString()} Gold and ${receipt.scrap} Forge Scrap and saved.`);
      setBulkQuote(null); setIds(new Set()); setError("");
    }} /> : singleQuote ? <SalvageConfirmation profile={profile} quote={singleQuote} onCancel={() => setSingleQuote(null)} onSaved={receipt => {
      setNotice(`Copy #${receipt.instanceId} salvaged for ${receipt.gold} Gold and saved.`);
      // Keep even consumed selected IDs: a later batch must reject stale selections.
      setSingleQuote(null);
    }} /> : <>
      {retryAction}
      {filterControls}
      <div className="inventory-options">
        <select className="inventory-set-picker" aria-label="Gear set" value={filters.setId}
          onChange={event => changeFilters({ ...filters, setId: event.target.value })}>
          <option value="">All sets</option>
          {sets.map(set => <option key={set.id} value={set.id}>{set.name}</option>)}
        </select>
        <details className="inventory-filters-disclosure menu-disclosure" open={filtersOpen} onToggle={e => setFiltersOpen(e.currentTarget.open)}>
          <summary>More filters{hasFilters && <span className="inventory-filter-mark"><span className="sr-only"> · Active</span></span>}</summary>
          {advancedFilters}
        </details>
        {!managed && <LootRules profile={profile} />}
      </div>
      {selectedSet && !managed && <SetOverview key={classId + selectedSet.id} set={selectedSet} groups={groups}
        profile={profile} filters={filters} onSlot={slot => changeFilters({ ...filters, slot })} />}
      {ids.size > 0 && <section className="stack inventory-selection" aria-label="Inventory salvage selection">
        <p className="small" role="status">{number(counts.total)} copies selected for salvage · {number(counts.hidden)} outside current filters.</p>
        <div className="gear-copy-actions">
          <button className="btn gold" disabled={!ids.size} onClick={() => {
            const result = previewBulkSalvage(profile, content, [...ids]);
            if (result.ok) { setBulkQuote(result.bulkSalvage); setError(""); setNotice(""); }
            else setError(result.error);
          }}>Review selected salvage</button>
          <button className="btn ghost" disabled={!ids.size} onClick={() => { setIds(new Set()); setError(""); }}>Clear selection</button>
        </div>
      </section>}
      {error && <p role="alert">{error}</p>}
      <div className="small muted gear-result-count" role="status">
        {hasFilters ? `${visible.length} of ${groups.length} item types` : `${groups.length} ${groups.length === 1 ? "type" : "types"}`}
        {" · "}{number(copyCount)} {hasFilters && "matching "}{copyCount === 1 ? "copy" : "copies"}
      </div>
      {managed && <section className="inventory-managed stack" aria-label="Manage inventory copies">
        <InventoryItem group={managed} />
        <button className="btn ghost" onClick={() => setManage(null)}>Back to inventory list</button>
        <p className="small muted">Compare to mark this group reviewed.</p>
        <CopyControls key={`${managed.baseId}-${JSON.stringify(filters)}`} profile={profile} slot={managed.item.slot} group={managed}
          initiallyExpanded selectedInstance={manage?.instanceId} bulkIds={ids} onToggleSalvage={toggle}
          onSelect={id => {
            setManage({ baseId: managed.baseId, instanceId: id });
            setComparison({ slot: managed.item.slot, baseId: managed.baseId, instanceId: id });
          }}
          onSalvage={id => { const quote = previewSalvage(profile, content, id); if (quote.ok) { setSingleQuote(quote.salvage); setNotice(""); } }} />
      </section>}
      {manage && !managed && <p className="small muted">This item has no copies matching the current filters. Your selection is kept.</p>}
      {!managed && <>
        <MenuPages page={pagination.page} pages={pagination.pages} onChange={setPage} />
        <div className="list inventory-list" aria-label="Inventory item types">
          {pagination.rows.map(group => {
            const slot = group.item.slot;
            const copy = group.copies.find(({ id, isNew }) => isNew && id !== profile.equipment[slot] && id !== profile.pending?.equipment?.[slot])
              ?? group.copies.find(({ id }) => id !== profile.equipment[slot] && id !== profile.pending?.equipment?.[slot]) ?? group.copies[0];
            return <section className="inventory-item stack" key={group.baseId} data-base-id={group.baseId}>
              {!!group.awakenedCount&&<strong className="gold">✦ {group.awakenedCount} Awakened</strong>}
              <InventoryItem group={group} />
              <div className={copy ? "gear-copy-actions" : "stack"}>
                {copy && <button className="btn" aria-label={`Compare ${group.item.name}`}
                  onClick={() => setComparison({ slot, baseId: group.baseId, instanceId: copy.id })}>Compare</button>}
                <button className="btn" aria-label={`Manage copies of ${group.item.name}`} onClick={() => setManage({ baseId: group.baseId })}>Copies · {number(group.ids.length)}</button>
              </div>
            </section>;
          })}
        </div>
        {!visible.length && <p className="small muted gear-empty">{selectedSet && !groups.some(g => g.item.gearSetId === selectedSet.id)
          ? "Tap a missing slot to see where to find it."
          : groups.length ? "No gear matches these filters. Selection kept." : "Find your first gear in Adventure."}</p>}
      </>}
      <div className="stack inventory-bulk-actions">
        <label><input type="checkbox" checked={duplicates} onChange={e => setDuplicates(e.target.checked)} /> Duplicates only</label>
        <label><input type="checkbox" checked={keepVariants} onChange={e => setKeepVariants(e.target.checked)} /> Keep one of each effect variant</label>
        <button className="btn" disabled={!matchingIds.length} onClick={() => {
          const quote = previewBulkSalvage(profile, content, matchingIds);
          if (quote.ok) { setBulkQuote(quote.bulkSalvage); setError(""); }
          else setError(quote.error);
        }}>Salvage All Matching ({number(matchingIds.length)})</button>
      </div>
    </>}
  </Sheet>;
}

function SetOverview({ set, groups, profile, filters, onSlot }: {
  set: ReturnType<typeof inventorySets>[number]; groups: InventoryGroup[]; profile: Profile;
  filters: InventoryFilters; onSlot: (slot: SlotId | "") => void;
}) {
  const [sourceId, showSource] = useState("");
  const source = set.pieces.find(item => item.id === sourceId);
  const slots = setCoverage(groups, set.id);
  const owned = slots.filter(row => row.owned).length;
  const worn = slots.filter(row => row.worn).length;
  return <section className="inventory-set" aria-label={set.name + " set progress"}>
    <div className="row spread">
      <strong className="symbol-row"><SetCrest id={set.id} />{set.name}</strong>
      <span role="status">{owned}/6 owned · {worn} worn</span>
    </div>
    <div className="inventory-set-slots">
      {slots.map(row => {
        const { slot } = row;
        const status = row.worn ? (row.queued ? "Worn + queued" : "Worn") : row.queued ? "Queued" : row.owned ? "Owned" : "Missing";
        const variants = set.pieces.filter(piece => piece.slot === slot);
        const target = variants.find(piece => piece.rarity === filters.rarityId) ?? variants[0];
        return <button key={slot} type="button" data-owned={row.owned} disabled={!row.owned && !target}
          aria-pressed={row.owned ? filters.slot === slot : undefined} aria-haspopup={!row.owned ? "dialog" : undefined}
          aria-label={SLOT_LABELS[slot] + " · " + status + (row.owned ? " · Filter slot" : " · Where to find")}
          onClick={() => row.owned ? onSlot(filters.slot === slot ? "" : slot) : showSource(target!.id)}>
          <GameSymbol name={slot} />
          <span>{SLOT_LABELS[slot]}<small>{status}</small></span>
        </button>;
      })}
    </div>
    {source && <Modal label="Where to find" onClose={() => showSource("")}>
      <div className="row spread">
        <h2>{set.name} · {SLOT_LABELS[source.slot]}</h2>
        <button className="btn" onClick={() => showSource("")}>Done</button>
      </div>
      <ItemHeading item={source} />
      {set.pieces.some(item => item.slot === source.slot && item.id !== source.id) &&
        <select className="inventory-set-picker" aria-label="Piece rarity" value={source.id} onChange={event => showSource(event.target.value)}>
          {set.pieces.filter(item => item.slot === source.slot).map(item =>
            <option key={item.id} value={item.id}>{session.content.rarity(item.rarity).name}</option>)}
        </select>}
      <SourceActions profile={profile} item={source} onLeave={() => showSource("")} />
      <FindSources key={source.id} item={source} profile={profile} />
    </Modal>}
  </section>;
}

function InventoryItem({ group }: { group: InventoryGroup }) {
  const duplicates = group.copies.filter(copy => copy.equippedDuplicate).length;
  return <>
    <InspectableItem item={group.item}>
      <p className="small muted">{number(group.eligibleCount)} salvage eligible</p>
      <ItemChanges current={group.equippedItem} item={group.item} />
    </InspectableItem>
    {group.ids.length !== group.totalCount && <div className="small muted">{number(group.ids.length)} / {number(group.totalCount)} copies</div>}
    <div className="chips">
      {group.newCount > 0 && <span className="tag new">{number(group.newCount)} NEW{group.ids.length !== group.totalCount && " matching"}</span>}
      {group.lockedCount > 0 && <span className="tag locked">{number(group.lockedCount)} locked</span>}
      {group.equippedHere && <span className="tag">Equipped</span>}
      {duplicates > 0 && <span className="tag" title="Same stats and effects as your equipped item">{number(duplicates)} {duplicates === 1 ? "duplicate" : "duplicates"} of equipped</span>}
      {group.queuedHere && <span className="tag queued">Queued</span>}
    </div>
  </>;
}
