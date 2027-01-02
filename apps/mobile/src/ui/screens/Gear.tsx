import { specialLabel } from "../components/SpecialMark";
import { Outfit, ResolvedSwap } from "../components/Outfit";
import { CopyControls } from "./GearCopies";
import { Runestones } from "./Runestones";
import { LoreIcon, Sockets, socketLabel } from "../components/LoreArt";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { InventorySheet, type InventorySelection } from "./Inventory";
import { ForgeSheet } from "../components/ForgeEntry";
import { SalvageConfirmation, BulkSalvageConfirmation } from "./Salvage";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ItemDef, SlotId } from "@emberbound/shared-types";
import { applyPendingBuild, canUseItem, cloneProfile, findInstance, isFightActive, isItemLocked, previewSalvage, previewBulkSalvage, type BulkSalvageReceipt, type Profile, type SalvageReceipt } from "@emberbound/game-core";
import { session } from "../../game/session";
import { MenuPages, Sheet, type SheetPosition } from "../components/Common";
import { inventoryPage } from "../inventoryModel";
import { outfitThread } from "../components/Collection";
import { EmptySlotIcon, ItemIcon, NavIcon, SpriteImage } from "../components/icons";
import { AbilityIcon } from "../components/AbilityIcon";
import { EquipmentComparison } from "../components/EquipmentComparison";
import { BuildLoadouts } from "../components/BuildLoadouts";
import { GameSymbol } from "../components/GameSymbol";
import { outfitSetCounts, SetComparison, SetTrack } from "../components/EquipmentSets";
import { ItemCard, ItemPreviewButton } from "../components/ItemInspection";
import { buildSummary, classInventory, filterGearGroups, groupsForSlot, pickInstance, slotViews, type GearFilters, type ItemGroup } from "../gearModel";
import { SLOT_LABELS, number, pct, rarityColor, rate } from "../format";

export interface GearFocus {
  slot: SlotId;
  baseId?: string;
  instanceId?: number;
  viaInventory?: boolean;
}

// Snap the idle atlas to whole device pixels where it fits. Keep the
// existing footprint in tight spaces between two scales.
function ArmoryPortrait({ profile }: { profile: Profile }) {
  const figure = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = figure.current!;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const limit = Math.min(width, height * 1.04, 320);
      const step = 128 / window.devicePixelRatio;
      const size = Math.floor(limit / step) * step;
      if (size >= limit * .83) node.style.setProperty("--idle-size", size + "px");
      else node.style.removeProperty("--idle-size");
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={figure} className="equipped-figure" aria-hidden="true">
    <MenuBackdrop scene="armory" />
    <SpriteImage name={session.content.classDef(profile.character.activeClassId).sprite} profile={profile} thread={outfitThread(profile)} portrait />
  </div>;
}

export function GearScreen({ onLab, profile, slots, focus, onFocusHandled, retryAction }: {
  onLab:()=>void; profile: Profile; slots: ReturnType<typeof slotViews>; focus: GearFocus | "new" | "inventory" | null; onFocusHandled: () => void; retryAction: ReactNode;
}) {
  const [inventory, setInventory] = useState<{ newOnly: boolean; key: number; compare?: GearFocus } | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [loreOpen, setLoreOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryPage, setSummaryPage] = useState<"Stats" | "Effects" | "Loadouts">("Stats");
  const [expandedEffect, setExpandedEffect] = useState<string>();
  const content = session.content;
  const [openSlot, setOpenSlot] = useState<SlotId | null>(null);
  const [initialGroup, setInitialGroup] = useState<number>();
  const [initialBase, setInitialBase] = useState<string | undefined>(undefined);
  const [initialInstance, setInitialInstance] = useState<number | undefined>(undefined);
  const alerts = slots.filter(v => v.candidates.length);
  const setCounts = outfitSetCounts(profile, content.forFightVersion(profile.contentVersion));
  const className = content.classDef(profile.character.activeClassId).name;
  const summary = summaryOpen ? buildSummary(profile, content) : null;
  const inventoryCount = number(classInventory(profile, content).length);
  const equippedCount = slots.filter(slot => slot.equipped).length;
  const nextDiscovery = content.snapshot.items.filter(item => item.classId === profile.character.activeClassId
    && (item.minFindLevel ?? 0) > profile.character.level).sort((a, b) => a.minFindLevel! - b.minFindLevel!)[0];
  const hasQueuedChanges = !!profile.pending?.activeClassId || Object.keys(profile.pending?.equipment ?? {}).length > 0
    || Object.keys(profile.pending?.talents ?? {}).length > 0 || Object.keys(profile.pending?.tempering ?? {}).length > 0;

  useEffect(() => {
    if (!focus) return;
    setForgeOpen(false);
    setLoreOpen(false);
    setSummaryOpen(false);
    if (typeof focus === "string" || focus.viaInventory) {
      setOpenSlot(null);
      setInventory(current => ({
        key: (current?.key ?? 0) + 1,
        newOnly: focus === "new",
        ...(typeof focus !== "string" && { compare: focus }),
      }));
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
      <section className="hero-loadout stack" aria-label="Loadout">
        <div className="gear-shortcuts armory-links">
          <button className="btn gold inventory-entry" aria-label={`Inventory · ${inventoryCount} copies`} onClick={() => setInventory({ newOnly: false, key: 0 })}>
            <NavIcon name="gear" />Inventory
          </button>
          <button className="btn" onClick={() => setForgeOpen(true)}><NavIcon name="forge" />Forge</button>
          <button className="btn" aria-label="Build summary" onClick={() => { setSummaryPage("Stats"); setSummaryOpen(true); }}><NavIcon name="stats" />Build</button>
        </div>
        {alerts.length > 0 && <div className="gear-alerts" aria-label="Unseen higher rarity">
          {alerts.map(({slot, candidates}) => {
            const copy = candidates[0]!, item = content.item(copy.baseId);
            return <button key={slot} className="btn" aria-label={`Compare unseen higher rarity ${SLOT_LABELS[slot]} · ${item.name}`}
              onClick={() => { setOpenSlot(slot); setInitialBase(item.id); setInitialInstance(undefined); setInitialGroup(copy.id); }}>
              <ItemIcon item={item} icon={item.icon} size={26} rarityColor={rarityColor(content,item.rarity)} />
              ↑ {SLOT_LABELS[slot]}
            </button>;
          })}
        </div>}
        <div className="loadout-overview">
          <span className="small muted symbol-row"><GameSymbol name="gear" />{equippedCount}/{slots.length}<span className="sr-only"> equipped</span></span>
          <button type="button" className="btn armory-lab" onClick={onLab}><i className="lab-scales" aria-hidden="true"/>Build Lab</button>
          <button type="button" className="btn armory-lab" onClick={()=>setLoreOpen(true)}><LoreIcon index={7}/>Runes &amp; Relics</button>
          {profile.adventure.zones.ashen_mountains?.cleared && nextDiscovery &&
            <span className="small gold">Lv {nextDiscovery.minFindLevel} · Legendary {SLOT_LABELS[nextDiscovery.slot]}</span>}
        </div>
        <Outfit profile={profile} counts={setCounts}/>
        <div className="loadout compact-loadout">
          <ArmoryPortrait profile={profile} />
          {slots.map((v) => {
            const item = v.equipped?.item ?? null;
            const name = item?.name ?? "Empty";
            const awakened=v.equipped?.instance.awakened;
            const set = item?.gearSetId && content.gearSets.get(item.gearSetId);
            const locked = v.equipped && isItemLocked(profile, v.equipped.instance.id);
            const shortName = awakened ? name.replace(/^Awakened /,"") : name.startsWith(className + "'s ") || name.startsWith(className + "’s ") ? name.slice(className.length + 3) : name;
            return (
              <ItemPreviewButton item={item}
                key={v.slot}
                data-slot={v.slot}
                aria-description={item && v.equipped ? [specialLabel(item),socketLabel(item,v.equipped.instance)].filter(Boolean).join(" · ") || undefined : undefined}
                title="Tap to compare"
                className={`slot-card${v.candidates.length ? " fresh-rarity" : ""}`}
                aria-label={`${SLOT_LABELS[v.slot]}${v.candidates.length ? " · unseen higher rarity" : ""}: ${item ? `${content.rarity(item.rarity).name} ${item.name}` : "Empty"}${v.newCount ? ` · ${v.newCount} new` : ""}${locked ? " · Locked" : ""}${set ? ` · ${set.name} set · ${setCounts.get(set.id) ?? 0}/6` : ""}`}
                onClick={() => {
                  setInitialBase(undefined);
                  setInitialInstance(undefined);
                  setOpenSlot(v.slot);
                }}
              >
                <span className="slot-item">
                  {item && v.equipped ? <span className="socket-gear">
                    <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={32} />
                    <Sockets item={item} copy={v.equipped.instance}/>
                  </span>
                    : <EmptySlotIcon slot={v.slot} classId={profile.character.activeClassId} />}
                  <span className="item-name">{awakened?"✦ ":""}{shortName}</span>
                </span>
                <span className="slot-heading">
                  <span className="slot-label symbol-row" title={SLOT_LABELS[v.slot]}>
                    {v.candidates.length > 0 && "↑ "}<GameSymbol name={v.slot} />{!item?.effect && SLOT_LABELS[v.slot]}
                  </span>
                  {item?.effect && <span className="slot-effect">{set
                    ? <span className="worn-mark" title={set.name} aria-hidden="true">
                        Set
                        {[2,4,6].map(tier => <i key={tier} data-active={(setCounts.get(set.id) ?? 0) >= tier} />)}
                      </span>
                    : item.effect.name}</span>}
                  {locked && <span className="tag locked" title="Locked"><NavIcon name="lock" /></span>}
                  {v.newCount > 0 && <span className="badge-dot">{v.newCount > 99 ? "99+" : v.newCount} NEW</span>}
                </span>
                {v.queued && <span className="queued-slot" title={v.queued.item.name}>Change queued</span>}
              </ItemPreviewButton>
            );
          })}
        </div>
      </section>

      {summary && <Sheet label="Build summary" onClose={() => setSummaryOpen(false)}>
        <div className="row spread"><h2>Build summary</h2><button className="btn ghost sheet-close" aria-label="Close build summary" onClick={() => setSummaryOpen(false)}>×</button></div>
      <section className="build-summary stack" aria-label="Build summary">
        <div className="gear-shortcuts" role="group" aria-label="Build sections">
          {(["Stats", "Effects", "Loadouts"] as const).map(name => <button key={name} className="btn"
            aria-pressed={summaryPage === name} onClick={() => setSummaryPage(name)}>{name}</button>)}
        </div>
        {summaryPage === "Loadouts" && <BuildLoadouts profile={profile} />}
        {summaryPage === "Stats" && <><div className="stat-grid">
          <Stat label="Health" value={number(summary.stats.display.hp)} />
          <Stat label="Attack" value={number(summary.stats.display.attack)} />
          <Stat label="Armor" value={number(summary.stats.display.armor)} />
          <Stat label="Attack rate" value={rate(summary.stats.display.attackRateMilli)} />
          <Stat label="Crit" value={pct(summary.stats.display.critBp)} />
          <Stat label="Mastery" value={String(summary.stats.masteryRank)} />
        </div>
        {hasQueuedChanges && <p className="build-queue-note small">Showing current equipment. Queued changes apply after this fight.</p>}
        <details className="build-traits menu-disclosure">
          <summary>Gear traits{summary.tags.length ? ` · ${summary.tags.length}` : ""}</summary>
          {summary.tags.length > 0 && (
            <div className="chips">
              {summary.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}
            </div>
          )}
          <p className="small muted">Precision boosts crits. Tempo speeds up attacks. Bulwark adds health and armor.</p>
        </details></>}
        {summaryPage === "Effects" && <section className="active-effects" aria-label="Active effects">
          {setCounts.size > 0 && <section aria-label="Equipped sets"><h3>Equipped sets</h3>
            {[...setCounts].map(([id, count]) => <SetTrack key={id} set={content.gearSets.get(id)!} count={count} />)}
          </section>}
          <h3>Class effects</h3>
          <ul className="active-effect-list class-effect-list" aria-label="Class effects">
            {summary.classEffects.map(effect => (
              <li key={effect.id} className="class-effect" data-source="class" data-expanded={expandedEffect === effect.id}>
                <details open={expandedEffect === effect.id} onToggle={event => {
                  if (event.currentTarget.open) setExpandedEffect(effect.id);
                  else setExpandedEffect(id => id === effect.id ? undefined : id);
                }}>
                  <summary><AbilityIcon id={effect.id} /><strong>{effect.name}</strong></summary>
                  <p className="small">{effect.description}</p>
                </details>
              </li>
            ))}
          </ul>
          <h3>Gear effects</h3>
          {summary.activeEffects.length === 0 && <p className="small muted effects-empty">No gear effects equipped yet.</p>}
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
                </li>
              );
            })}
          </ul>
        </section>}
      </section>
      </Sheet>}

      {inventory && <InventorySheet key={inventory.key} profile={profile} initiallyNewOnly={inventory.newOnly} retryAction={retryAction}
        initialComparison={inventory.compare}
        onClose={() => setInventory(null)} renderComparison={(focus, selection, back, equipped) =>
        <SlotSheet key={focus.instanceId} profile={profile} slot={focus.slot} initialBaseId={focus.baseId}
          initialInstanceId={focus.instanceId} selection={selection} onClose={back} onEquipped={equipped} />
      } />}
      {forgeOpen && <ForgeSheet profile={profile} onClose={() => setForgeOpen(false)} onCompare={(slot, base, instanceId) => { setForgeOpen(false); setInitialBase(base); setInitialInstance(instanceId); setOpenSlot(slot); }} />}
      {loreOpen && <Runestones profile={profile} onClose={() => setLoreOpen(false)} />}
      {openSlot && (
        <SlotSheet
          key={`${openSlot}-${initialBase ?? ""}-${initialInstance ?? ""}`}
          profile={profile}
          slot={openSlot}
          initialBaseId={initialBase}
          initialInstanceId={initialInstance}
          initialGroup={initialGroup} onClose={() => { setOpenSlot(null); setInitialGroup(undefined); }}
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

function SlotSheet({ profile, slot, initialGroup, initialBaseId, initialInstanceId, selection, onClose, onEquipped = onClose }: {
  profile: Profile; slot: SlotId; initialGroup?: number; initialBaseId: string | undefined; initialInstanceId: number | undefined;
  selection?: InventorySelection; onClose: () => void; onEquipped?: () => void;
}) {
  const content = session.content;
  const fresh = new Set(slotViews(profile, content).find(v => v.slot === slot)!.candidates.map(i => i.id));
  const highlighted = (g: ItemGroup) => g.ids.some(id => fresh.has(id));
  const groups = groupsForSlot(profile, content, slot).sort((a,b) => Number(highlighted(b)) - Number(highlighted(a)));
  const [filters, setFilters] = useState<GearFilters>({ search: "", rarityId: "", newOnly: false });
  const [page, setPage] = useState(0);
  const listPosition = useRef<SheetPosition | null>(null);
  const visibleGroups = filterGearGroups(groups, filters);
  const pagination = inventoryPage(visibleGroups, page, 6);
  const hasFilters = filters.search.trim() !== "" || filters.rarityId !== "" || filters.newOnly;
  const equipped = groups.find((g) => g.equippedHere) ?? null;
  const [inspection, setInspection] = useState<{ baseId: string; groupId?: number; instanceId?: number; fromSlotList: boolean } | null>(
    initialBaseId ? { groupId: initialGroup, baseId: initialBaseId, instanceId: initialInstanceId, fromSlotList: !selection } : null,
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
  const anchor = selectedInstance ?? inspection?.groupId;
  const group = groups.find(g => g.baseId === selected && (anchor === undefined || g.ids.includes(anchor))) ?? null;
  // Forge comparison targets its exact output, even if another copy is worn or queued.
  const candidate = group && selectedInstance !== undefined
    ? group.ids.includes(selectedInstance) ? {
      ...group, ids: [selectedInstance],
      newCount: findInstance(profile, selectedInstance)?.isNew ? 1 : 0,
      equippedHere: profile.equipment[slot] === selectedInstance,
      queuedHere: profile.pending?.equipment?.[slot] === selectedInstance,
    } : null
    : group;

  // Freeze the displayed group on entry. Drops arriving while the sheet stays open remain NEW.
  const review = useRef<HTMLDivElement>(null);
  const acknowledged = useRef<typeof inspection>(null);
  useEffect(() => {
    const element = review.current;
    if (!inspection || !element || !candidate || acknowledged.current === inspection) return;
    const represented = new Set(candidate.ids);
    const ids = profile.inventory.instances.filter(i => i.isNew && represented.has(i.id)).map(i => i.id);
    const check = () => {
      if (document.hidden || !element.isConnected || acknowledged.current === inspection) return;
      const rect = element.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight || !rect.width) return;
      const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (!element.contains(top)) return;
      acknowledged.current = inspection;
      if (ids.length) session.dispatch({ type: "markReviewed", instanceIds: ids });
    };
    const observer = new IntersectionObserver(check);
    observer.observe(element);
    document.addEventListener("visibilitychange", check);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", check); };
  }, [inspection]);

  const comparing = candidate && !candidate.equippedHere;
  if (comparing && !managingCopies && !salvage && !bulkQuote) return (
    <Sheet onClose={onClose} onBack={goBack} label="Equipment" className="gear-comparison-sheet" scrollKey={`compare-${selected}-${selectedInstance ?? "group"}`}>
      <div className="row spread">
        <SheetBack label={selection ? "Back to inventory" : "Back to " + SLOT_LABELS[slot]} onBack={goBack} />
        <div ref={review} className="comparison-title"><h2>Compare {SLOT_LABELS[slot]?.toLowerCase()}</h2><span className="small muted">Applies after any active fight.</span></div>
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
          <div className="small muted">Equipped · {equipped?.item.name ?? "Nothing"}</div>
          {candidate?.equippedHere && (
            <section ref={review} aria-label="Equipped item">
              <ItemCard item={candidate.item} />
            </section>
          )}
        </div>
      )}
      {bulkIds.size > 0 && <section className="stack" aria-label="Bulk salvage selection">
        <p className="small">{bulkIds.size.toLocaleString()} selected · Manage copies to edit</p>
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
            <input type="search" aria-label="Search gear" value={filters.search} placeholder="Name, effect or trait" onChange={(e) => { setPage(0); setFilters({ ...filters, search: e.target.value }); }} />
          </label>
          <label>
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
          <GroupRow fresh={highlighted(g)} key={g.ids[0]} profile={profile} group={g} selected={g.baseId === selected} onSelect={() => setInspection({ baseId: g.baseId, groupId: g.ids[0], fromSlotList: true })} />
        ))}
        {groups.length === 0 && <div className="small muted">No items for this slot yet.</div>}
        {groups.length > 0 && visibleGroups.length === 0 && <div className="small muted gear-empty">No gear matches these filters.</div>}
      </div>
      </div>
      {managingCopies && <button className="btn ghost block" onClick={() => { setInspection(null); setManagingCopies(false); }}>Other {(SLOT_LABELS[slot] ?? slot).toLowerCase()}</button>}
      </>}
    </Sheet>
  );
}

function GroupRow({ profile, group, fresh, selected, onSelect }: { fresh: boolean; profile: Profile; group: ItemGroup; selected: boolean; onSelect: () => void }) {
  const content = session.content;
  const color = rarityColor(content, group.item.rarity);
  return (
    <ItemPreviewButton item={group.item} className={`list-item ${fresh ? "fresh-rarity" : ""} ${selected ? "selected" : ""} ${group.equippedHere ? "equipped" : ""}`} onClick={onSelect}>
      <ItemIcon item={group.item} icon={group.item.icon} rarityColor={color} size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <div className="item-name">
          {fresh && <span aria-label="Unseen higher rarity">↑ </span>}{group.item.name}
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

  let previewProfile = profile;
  if (canEquip && profile.pending) {
    previewProfile = cloneProfile(profile);
    applyPendingBuild(previewProfile, session.content);
  }
  const preview = canEquip ? { ...previewProfile.equipment, [slot]: pickInstance(profile, candidate, slot) } : undefined;
  if (previewProfile !== profile) {
    const queued = findInstance(previewProfile, previewProfile.equipment[slot] ?? 0);
    current = queued ? session.content.item(queued.baseId) : null;
  }
  const before = outfitSetCounts(previewProfile, session.content);
  const after = preview ? outfitSetCounts(previewProfile, session.content, preview) : before;
  return (
    <>
      <EquipmentComparison queued={previewProfile !== profile} current={current} item={candidate.item}
        currentTraitActive={!current?.gearSetId || (before.get(current.gearSetId) ?? 0) >= 2}
        newTraitActive={!candidate.item.gearSetId || (after.get(candidate.item.gearSetId) ?? 0) >= 2}
        setChanges={<SetComparison content={session.content} before={before} after={after} />}
        currentOutfit={<SpriteImage name={previewProfile.character.activeClassId} profile={previewProfile} className="compare-portrait" />}
        newOutfit={preview && <SpriteImage name={classId} profile={previewProfile} equipment={preview} className="compare-portrait" />} />
      {preview && <ResolvedSwap profile={previewProfile} equipment={preview} slot={slot}/>}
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
