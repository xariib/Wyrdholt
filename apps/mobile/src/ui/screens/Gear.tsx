import { CopyControls } from "./GearCopies";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { InventorySheet, type InventorySelection } from "./Inventory";
import { ForgeSheet } from "./Forge";
import { SalvageConfirmation, BulkSalvageConfirmation } from "./Salvage";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ItemDef, SlotId } from "@emberbound/shared-types";
import { applyPendingBuild, canUseItem, cloneProfile, findInstance, isFightActive, isItemLocked, previewSalvage, previewBulkSalvage, type BulkSalvageReceipt, type Profile, type SalvageReceipt } from "@emberbound/game-core";
import { session } from "../../game/session";
import { MenuPages, Sheet, type SheetPosition } from "../components/Common";
import { inventoryPage } from "../inventoryModel";
import { EmptySlotIcon, ItemIcon, SpriteImage } from "../components/icons";
import { EquipmentComparison } from "../components/EquipmentComparison";
import { ItemCard, ItemPreviewButton } from "../components/ItemInspection";
import { buildSummary, classInventory, filterGearGroups, groupsForSlot, pickInstance, slotViews, type GearFilters, type ItemGroup } from "../gearModel";
import { SLOT_LABELS, number, pct, rarityColor, rate } from "../format";

export interface GearFocus {
  slot: SlotId;
  baseId?: string;
  instanceId?: number;
}

export function GearScreen({ profile, focus, onFocusHandled, retryAction }: {
  profile: Profile; focus: GearFocus | "new" | null; onFocusHandled: () => void; retryAction: ReactNode;
}) {
  const [loadoutNotice, setLoadoutNotice] = useState("");
  const loadout = profile.savedLoadouts?.[profile.character.activeClassId];
  const changeLoadout = async (action: "save" | "equip" | "forget") => {
    const result = await session.saveLoadout(action);
    setLoadoutNotice(result.ok ? result.queued ? "Loadout queued for the next fight." : action === "forget" ? "Loadout forgotten." : action === "save" ? "Current equipment saved." : "Loadout equipped." : result.error);
  };
  const [inventory, setInventory] = useState<{ newOnly: boolean; key: number } | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryPage, setSummaryPage] = useState<"Stats" | "Effects" | "Saved loadout">("Stats");
  const content = session.content;
  const [openSlot, setOpenSlot] = useState<SlotId | null>(null);
  const [initialBase, setInitialBase] = useState<string | undefined>(undefined);
  const [initialInstance, setInitialInstance] = useState<number | undefined>(undefined);
  const slots = slotViews(profile, content);
  const className = content.classDef(profile.character.activeClassId).name;
  const summary = summaryOpen ? buildSummary(profile, content) : null;
  const inventoryCount = number(classInventory(profile, content).length);
  const equippedCount = slots.filter(slot => slot.equipped).length;
  const nextDiscovery = content.snapshot.items.filter(item => item.classId === profile.character.activeClassId
    && (item.minFindLevel ?? 0) > profile.character.level).sort((a, b) => a.minFindLevel! - b.minFindLevel!)[0];
  const hasQueuedChanges = !!profile.pending?.activeClassId || Object.keys(profile.pending?.equipment ?? {}).length > 0
    || Object.keys(profile.pending?.talents ?? {}).length > 0;

  useEffect(() => {
    if (!focus) return;
    setForgeOpen(false);
    setSummaryOpen(false);
    if (focus === "new") {
      setOpenSlot(null);
      setInventory(current => ({ newOnly: true, key: (current?.key ?? 0) + 1 }));
    } else {
      setInventory(null);
      setOpenSlot(focus.slot);
      setInitialBase(focus.baseId);
      setInitialInstance(focus.instanceId);
    }
    onFocusHandled();
  }, [focus, onFocusHandled]);

  return (
    <>
      <section className="hero-loadout stack">
        <div className="row spread">
          <h2 style={{ fontSize: 20 }}>Loadout</h2>
          <span className="small muted">{className}</span>
        </div>
        {!inventory && !forgeOpen && !openSlot && retryAction}
        {profile.inventory.instances.some(copy => copy.boundClassId) && <details className="menu-disclosure small">
          <summary>Older encounter gear</summary>
          <p>Shared encounter pieces keep their original stats, traits and locks. Each copy now belongs to the class that earned it when known, or to your active class when the save upgraded.</p>
        </details>}
        <div className="gear-shortcuts">
          <button className="btn gold inventory-entry" aria-label={`Inventory · ${inventoryCount} copies`} onClick={() => setInventory({ newOnly: false, key: 0 })}>Inventory · {inventoryCount}</button>
          <button className="btn" onClick={() => setForgeOpen(true)}>Forge</button>
          <button className="btn" onClick={() => { setSummaryPage("Stats"); setSummaryOpen(true); }}>Build summary</button>
        </div>
        <div className="loadout-overview">
          <span className="small muted">{equippedCount} / {slots.length} slots equipped</span>
          <span className="small muted">Tap a slot to compare</span>
        </div>
        {profile.adventure.zones.ashen_mountains?.cleared && nextDiscovery && <p className="small muted">Next Legendary styles · {SLOT_LABELS[nextDiscovery.slot]} at level {nextDiscovery.minFindLevel}</p>}
        <div className="loadout compact-loadout">
          <div className="equipped-figure" aria-hidden="true">
            <MenuBackdrop scene="armory" />
            <SpriteImage name={content.classDef(profile.character.activeClassId).sprite} profile={profile} portrait />
          </div>
          {slots.map((v) => {
            const item = v.equipped?.item ?? null;
            const name = item?.name ?? "Empty";
            const shortName = name.startsWith(className + "'s ") || name.startsWith(className + "’s ") ? name.slice(className.length + 3) : name;
            return (
              <ItemPreviewButton item={item}
                key={v.slot}
                data-slot={v.slot}
                className="slot-card"
                aria-label={`${SLOT_LABELS[v.slot]}: ${item ? `${content.rarity(item.rarity).name} ${item.name}` : "Empty"}${v.newCount ? ` · ${v.newCount} new` : ""}`}
                onClick={() => {
                  setInitialBase(undefined);
                  setInitialInstance(undefined);
                  setOpenSlot(v.slot);
                }}
              >
                <span className="slot-heading">
                  <span className="slot-label">{SLOT_LABELS[v.slot]}</span>
                  {v.newCount > 0 && <span className="badge-dot">{v.newCount > 99 ? "99+" : v.newCount} NEW</span>}
                </span>
                <span className="slot-item">
                  {item ? <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={32} />
                    : <EmptySlotIcon slot={v.slot} classId={profile.character.activeClassId} />}
                  <span className="item-name">{shortName}</span>
                </span>
                {item?.effect && <span className="slot-effect">{item.effect.name}</span>}
                {v.queued && <span className="queued-slot" title={v.queued.item.name}>Change queued</span>}
                {v.equipped && isItemLocked(profile, v.equipped.instance.id) && <span className="tag locked">Locked</span>}
              </ItemPreviewButton>
            );
          })}
        </div>
      </section>

      {summary && <Sheet label="Build summary" onClose={() => setSummaryOpen(false)}>
        <div className="row spread"><h2>Build summary</h2><button className="btn ghost sheet-close" aria-label="Close build summary" onClick={() => setSummaryOpen(false)}>×</button></div>
      <section className="build-summary stack" aria-label="Build summary">
        <div className="build-summary-heading">
          <span className="small muted">{content.classDef(profile.character.activeClassId).name} · Current loadout</span>
        </div>
        <div className="gear-shortcuts" role="group" aria-label="Build sections">
          {(["Stats", "Effects", "Saved loadout"] as const).map(name => <button key={name} className="btn"
            aria-pressed={summaryPage === name} onClick={() => setSummaryPage(name)}>{name}</button>)}
        </div>
        {summaryPage === "Saved loadout" && <div className="stack">
          <p className="small">{loadout ? Object.values(loadout).map(id => content.item(findInstance(profile,id)!.baseId).name).join(" · ") || "Empty loadout" : "Save the current equipment to protect these copies for this class."}</p>
          <button className="btn" onClick={() => void changeLoadout("save")}>{loadout ? "Replace saved loadout" : "Save current loadout"}</button>
          {loadout && <><button className="btn" onClick={() => void changeLoadout("equip")}>Equip saved loadout</button><button className="btn" onClick={() => void changeLoadout("forget")}>Forget saved loadout</button></>}
          {loadoutNotice && <p role="status">{loadoutNotice}</p>}
        </div>}
        {summaryPage === "Stats" && <><div className="stat-grid">
          <Stat label="Health" value={number(summary.stats.display.hp)} />
          <Stat label="Attack" value={number(summary.stats.display.attack)} />
          <Stat label="Armor" value={number(summary.stats.display.armor)} />
          <Stat label="Attack rate" value={rate(summary.stats.display.attackRateMilli)} />
          <Stat label="Crit" value={pct(summary.stats.display.critBp)} />
          <Stat label="Mastery" value={`M${summary.stats.masteryRank}`} />
        </div>
        {hasQueuedChanges && <p className="build-queue-note small">Showing current equipment. Queued changes apply after this fight.</p>}
        {summary.tags.length > 0 && (
          <div className="build-traits">
            <h3 className="small muted">Gear traits</h3>
            <div className="chips">
              {summary.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}
            </div>
          </div>
        )}
        <p className="small muted">Precision improves critical hits, Tempo improves attack speed and Bulwark adds health and armor.</p></>}
        {summaryPage === "Effects" && <section className="active-effects" aria-label="Active effects">
          <h3>Class effects</h3>
          <ul className="active-effect-list class-effect-list" aria-label="Class effects">
            {summary.classEffects.map(effect => (
              <li key={effect.id} className="active-effect class-effect" data-source="class">
                <strong>{effect.name}</strong>
                <p className="small muted">{effect.description}</p>
              </li>
            ))}
          </ul>
          <h3>Gear effects</h3>
          {summary.activeEffects.length === 0 && <p className="small muted effects-empty">No gear effects equipped yet. Inspect gear in Inventory to find effects for your build.</p>}
          <ul className="active-effect-list" aria-label="Gear effects">
            {summary.activeEffects.map(effect => {
              const item = content.item(effect.baseId);
              return (
                <li key={effect.id} className="active-effect" data-source={effect.source}>
                  <button className="active-effect-source" aria-label={`Inspect ${effect.sourceLabel}`} onClick={() => {
                    setSummaryOpen(false);
                    setInitialBase(effect.baseId);
                    setInitialInstance(undefined);
                    setOpenSlot(effect.slot);
                  }}>
                    <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={36} />
                    <span className="active-effect-title">
                      <strong className="gold">{effect.name}</strong>
                      <span className="small muted">{effect.sourceLabel}</span>
                    </span>
                    <span className="active-effect-open" aria-hidden="true">›</span>
                  </button>
                  <p className="small muted">{effect.description}</p>
                </li>
              );
            })}
          </ul>
        </section>}
      </section>
      </Sheet>}

      {inventory && <InventorySheet key={inventory.key} profile={profile} initiallyNewOnly={inventory.newOnly} retryAction={retryAction}
        onClose={() => setInventory(null)} renderComparison={(focus, selection, back, equipped) =>
        <SlotSheet key={focus.instanceId} profile={profile} slot={focus.slot} initialBaseId={focus.baseId}
          initialInstanceId={focus.instanceId} selection={selection} onClose={back} onEquipped={equipped} />
      } />}
      {forgeOpen && <ForgeSheet profile={profile} onClose={() => setForgeOpen(false)} onCompare={(slot, base, instanceId) => { setForgeOpen(false); setInitialBase(base); setInitialInstance(instanceId); setOpenSlot(slot); }} />}
      {openSlot && (
        <SlotSheet
          key={`${openSlot}-${initialBase ?? ""}-${initialInstance ?? ""}`}
          profile={profile}
          slot={openSlot}
          initialBaseId={initialBase}
          initialInstanceId={initialInstance}
          onClose={() => setOpenSlot(null)}
        />
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="label">{label}</span>
      <span className="value">{value}</span>
    </div>
  );
}

function SlotSheet({ profile, slot, initialBaseId, initialInstanceId, selection, onClose, onEquipped = onClose }: {
  profile: Profile; slot: SlotId; initialBaseId: string | undefined; initialInstanceId: number | undefined;
  selection?: InventorySelection; onClose: () => void; onEquipped?: () => void;
}) {
  const content = session.content;
  const groups = groupsForSlot(profile, content, slot);
  const [filters, setFilters] = useState<GearFilters>({ search: "", rarityId: "", newOnly: false });
  const [page, setPage] = useState(0);
  const listPosition = useRef<SheetPosition | null>(null);
  const visibleGroups = filterGearGroups(groups, filters);
  const pagination = inventoryPage(visibleGroups, page, 6);
  const hasFilters = filters.search.trim() !== "" || filters.rarityId !== "" || filters.newOnly;
  const equipped = groups.find((g) => g.equippedHere) ?? null;
  const [inspection, setInspection] = useState<{ baseId: string; instanceId?: number; fromSlotList: boolean } | null>(
    initialBaseId ? { baseId: initialBaseId, instanceId: initialInstanceId, fromSlotList: !selection } : null,
  );
  const selected = inspection?.baseId;
  const [managingCopies, setManagingCopies] = useState(false);
  const selectedInstance = inspection?.instanceId;
  const [salvage, setSalvage] = useState<SalvageReceipt | null>(null);
  const [localBulkIds, setLocalBulkIds] = useState<Set<number>>(() => new Set());
  const bulkIds = selection?.ids ?? localBulkIds;
  const setBulkIds = selection?.setIds ?? setLocalBulkIds;
  const [bulkQuote, setBulkQuote] = useState<BulkSalvageReceipt | null>(null);
  const [bulkError, setBulkError] = useState("");
  const [salvageNotice, setSalvageNotice] = useState("");
  function goBack() {
    if (bulkQuote) setBulkQuote(null);
    else if (salvage) setSalvage(null);
    else if (managingCopies) setManagingCopies(false);
    else if (inspection?.fromSlotList) setInspection(null);
    else onClose();
  }
  const group = groups.find((g) => g.baseId === selected) ?? null;
  // Forge comparison targets its exact output, even if another copy is worn or queued.
  const candidate = group && selectedInstance !== undefined
    ? group.ids.includes(selectedInstance) ? {
      ...group, ids: [selectedInstance],
      newCount: findInstance(profile, selectedInstance)?.isNew ? 1 : 0,
      equippedHere: profile.equipment[slot] === selectedInstance,
      queuedHere: profile.pending?.equipment?.[slot] === selectedInstance,
    } : null
    : group;

  // Opening a comparison marks those copies reviewed.
  useEffect(() => {
    if (!candidate || candidate.newCount === 0) return;
    const ids = profile.inventory.instances.filter(i => i.baseId === candidate.baseId && i.isNew && (selectedInstance === undefined || i.id === selectedInstance)).map(i => i.id);
    session.dispatch({ type: "markReviewed", instanceIds: ids });
  }, [candidate, profile, selectedInstance]);

  const comparing = candidate && !candidate.equippedHere;
  if (comparing && !managingCopies && !salvage && !bulkQuote) return (
    <Sheet onClose={onClose} onBack={goBack} label="Equipment" className="gear-comparison-sheet" scrollKey={`compare-${selected}-${selectedInstance ?? "group"}`}>
      <div className="row spread">
        <SheetBack label={selection ? "Back to inventory" : "Back to " + SLOT_LABELS[slot]} onBack={goBack} />
        <div className="comparison-title"><h2>Compare {SLOT_LABELS[slot]?.toLowerCase()}</h2><span className="small muted">Applies after any active fight.</span></div>
        <button className="btn ghost sheet-close" aria-label="Close equipment" onClick={onClose}>×</button>
      </div>
      <Compare profile={profile} slot={slot} current={equipped?.item ?? null} candidate={candidate} onDone={onEquipped}
        onCopies={() => setManagingCopies(true)} onOther={() => setInspection(null)} />
    </Sheet>
  );

  return (
    <Sheet onClose={onClose} onBack={goBack} label="Equipment" position={inspection || salvage || bulkQuote ? undefined : listPosition}
      scrollKey={bulkQuote ? "bulk-salvage" : salvage ? `salvage-${salvage.instanceId}` : inspection ? `inspect-${selected}-${selectedInstance ?? "group"}` : `list-${pagination.page}`}>
      <div className="row spread">
        {(inspection || salvage || bulkQuote) && <SheetBack label={salvage || bulkQuote ? "Back to equipment" : managingCopies ? "Back to comparison" : selection ? "Back to inventory" : "Back to " + SLOT_LABELS[slot]} onBack={goBack} />}
        <h2 style={{ fontSize: 22 }}>{managingCopies ? "Manage copies" : SLOT_LABELS[slot]}</h2>
        <button className="btn small ghost sheet-close" aria-label="Close equipment" onClick={onClose}>
          ×
        </button>
      </div>
      {salvageNotice && <p className="small" role="status">{salvageNotice}</p>}
      {bulkQuote ? <BulkSalvageConfirmation profile={profile} quote={bulkQuote} onCancel={() => setBulkQuote(null)} onSaved={receipt => {
        setSalvageNotice(`${receipt.copies.length.toLocaleString()} selected copies salvaged for ${receipt.gold.toLocaleString()} Gold and saved.`);
        setBulkQuote(null); setBulkIds(new Set()); setInspection(null); setManagingCopies(false);
      }} /> : salvage ? <SalvageConfirmation profile={profile} quote={salvage} onCancel={() => setSalvage(null)} onSaved={receipt => {
        setSalvageNotice(`Copy #${receipt.instanceId} salvaged for ${receipt.gold} Gold and saved.`);
        setSalvage(null); setInspection(null); setManagingCopies(false);
      }} /> : <>
      {!managingCopies && (
        <div className="stack">
          <div className="small muted">Equipped: {equipped?.item.name ?? "Nothing"}. Tap an alternative to compare.</div>
          {candidate?.equippedHere && (
            <section aria-label="Equipped item">
              <ItemCard item={candidate.item} />
            </section>
          )}
        </div>
      )}
      {bulkIds.size > 0 && <section className="stack" aria-label="Bulk salvage selection">
        <p className="small">{bulkIds.size.toLocaleString()} copies selected for salvage. Select copies manually in Manage copies; selection stays across pages and item types{selection ? " and slots in Inventory" : " in this slot"}.</p>
        {selection && <p className="small">{selection.hiddenCount.toLocaleString()} selected copies outside current Inventory filters.</p>}
        <button className="btn gold block" disabled={!bulkIds.size} onClick={() => {
          const result = previewBulkSalvage(profile, content, [...bulkIds]);
          if (result.ok) { setBulkQuote(result.bulkSalvage); setBulkError(""); setSalvageNotice(""); }
          else setBulkError(result.error);
        }}>Review selected salvage</button>
        <button className="btn ghost block" disabled={!bulkIds.size} onClick={() => { setBulkIds(new Set()); setBulkError(""); }}>Clear salvage selection</button>
        {bulkError && <p role="alert">{bulkError}</p>}
      </section>}
      {(group ?? equipped) && <CopyControls key={(group ?? equipped)!.baseId} profile={profile} slot={slot}
        group={(group ?? equipped)!} selectedInstance={selectedInstance} initiallyExpanded={managingCopies}
        bulkIds={bulkIds} onToggleSalvage={id => setBulkIds(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; })}
        onSalvage={id => { const quote = previewSalvage(profile, content, id); if (quote.ok) { setSalvageNotice(""); setSalvage(quote.salvage); } }}
        onSelect={id => { setManagingCopies(false); setInspection({ baseId: (group ?? equipped)!.baseId, instanceId: id, fromSlotList: inspection?.fromSlotList ?? true }); }} />}
      <div hidden={!!candidate && !candidate.equippedHere}>
        <div className="gear-filters">
          <label className="gear-search">
            <span>Search gear</span>
            <input type="search" value={filters.search} placeholder="Name, effect or build trait" onChange={(e) => { setPage(0); setFilters({ ...filters, search: e.target.value }); }} />
          </label>
          <label>
            <span>Rarity</span>
            <select aria-label="Rarity" value={filters.rarityId} onChange={(e) => { setPage(0); setFilters({ ...filters, rarityId: e.target.value }); }}>
              <option value="">All rarities</option>
              {content.raritiesByOrder.map((rarity) => <option key={rarity.id} value={rarity.id}>{rarity.name}</option>)}
            </select>
          </label>
          <label className="gear-new-filter">
            <input type="checkbox" checked={filters.newOnly} onChange={(e) => { setPage(0); setFilters({ ...filters, newOnly: e.target.checked }); }} />
            <span>Only NEW</span>
          </label>
          {hasFilters && <button className="btn ghost gear-clear" onClick={() => { setPage(0); setFilters({ search: "", rarityId: "", newOnly: false }); }}>Clear filters</button>}
        </div>
        <div className="small muted gear-result-count" role="status">
          {visibleGroups.length} of {groups.length} item types · {number(visibleGroups.reduce((sum, g) => sum + g.ids.length, 0))} copies
        </div>
      <MenuPages page={pagination.page} pages={pagination.pages} onChange={setPage} />
      <div className="list slot-inventory">
        {pagination.rows.map((g) => (
          <GroupRow key={g.baseId} profile={profile} group={g} selected={g.baseId === selected} onSelect={() => setInspection({ baseId: g.baseId, fromSlotList: true })} />
        ))}
        {groups.length === 0 && <div className="small muted">No items for this slot yet.</div>}
        {groups.length > 0 && visibleGroups.length === 0 && <div className="small muted gear-empty">No gear matches these filters. Clear filters to see all owned items.</div>}
      </div>
      </div>
      {managingCopies && <button className="btn ghost block" onClick={() => { setInspection(null); setManagingCopies(false); }}>Other {(SLOT_LABELS[slot] ?? slot).toLowerCase()}</button>}
      </>}
    </Sheet>
  );
}

function GroupRow({ profile, group, selected, onSelect }: { profile: Profile; group: ItemGroup; selected: boolean; onSelect: () => void }) {
  const content = session.content;
  const color = rarityColor(content, group.item.rarity);
  return (
    <ItemPreviewButton item={group.item} className={`list-item ${selected ? "selected" : ""} ${group.equippedHere ? "equipped" : ""}`} onClick={onSelect}>
      <ItemIcon item={group.item} icon={group.item.icon} rarityColor={color} size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <div className="item-name">
          {group.item.name}
          {group.ids.length > 1 && <span className="faint"> ×{group.ids.length}</span>}
        </div>
        <div className="rarity" style={{ color }}>
          {content.rarity(group.item.rarity).name}
          {group.item.classId ? ` · ${content.classDef(group.item.classId).name} only` : ""}
          {group.item.effect ? ` · ${group.item.effect.name}` : ""}
        </div>
      </span>
      {group.equippedHere && <span className="tag">Equipped</span>}
      {group.queuedHere && <span className="tag queued">Queued</span>}
      {group.ids.some(id => isItemLocked(profile, id)) && <span className="tag locked">{group.ids.filter(id => isItemLocked(profile, id)).length} locked</span>}
      {group.newCount > 0 && <span className="tag new">NEW</span>}
    </ItemPreviewButton>
  );
}


function Compare({ profile, slot, current, candidate, onDone, onCopies, onOther }: {
  profile: Profile; slot: SlotId; current: ItemDef | null; candidate: ItemGroup;
  onDone: () => void; onCopies: () => void; onOther: () => void;
}) {
  const inFight = isFightActive(profile);
  const classId = (inFight ? profile.pending?.activeClassId : undefined) ?? profile.character.activeClassId;
  const instance = findInstance(profile, pickInstance(profile, candidate, slot));
  const requiresClass = candidate.item.classId ?? instance?.boundClassId;
  const canEquip = canUseItem(candidate.item, classId, instance);
  const hero = profile.character.activeClassId;
  let previewProfile = profile;
  if (canEquip && (profile.pending?.activeClassId || profile.pending?.equipment)) {
    previewProfile = cloneProfile(profile);
    applyPendingBuild(previewProfile, session.content);
  }
  const preview = canEquip ? { ...previewProfile.equipment, [slot]: pickInstance(profile, candidate, slot) } : undefined;
  return (
    <>
      <EquipmentComparison current={current} item={candidate.item}
        currentOutfit={<SpriteImage name={hero} profile={profile} className="compare-portrait" />}
        newOutfit={preview && <SpriteImage name={classId} profile={previewProfile} equipment={preview} className="compare-portrait" />} />
      <div className="comparison-actions">
        <button className="btn" aria-label={`Other ${SLOT_LABELS[slot]?.toLowerCase()}`} onClick={onOther}>Other gear</button>
        <button className="btn" aria-label="Manage copies" onClick={onCopies}>Copies</button>
        <button
          className="btn gold equip-cta"
          aria-label={canEquip && !candidate.queuedHere ? `Equip ${candidate.item.name}` : undefined}
          disabled={candidate.queuedHere || !canEquip}
          onClick={() => {
            const result = session.dispatch({ type: "equip", slot, instanceId: pickInstance(profile, candidate, slot) });
            if (result.ok) onDone();
          }}
        >
          {candidate.queuedHere ? "Queued" : canEquip ? "Equip" : requiresClass ? `Requires ${session.content.classDef(requiresClass).name}` : "Adapts after this fight"}
        </button>
      </div>
    </>
  );
}
