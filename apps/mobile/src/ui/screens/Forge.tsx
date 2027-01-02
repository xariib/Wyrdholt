import { useRef, useState, type CSSProperties } from "react";
import { SLOT_ORDER, type ForgeInput, type ForgeMode, type ForgeReceipt, type ItemDef, type SlotId } from "@emberbound/shared-types";
import { cloneProfile, eligibleForgeIds, findInstance, forgeCeiling, forgeGoldCost, fuse, isItemLocked, previewForgeBatch, type ForgeBatch, type ForgeSelection, type Profile } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";
import { session } from "../../game/session";
import { DEV_TOOLS } from "../../platform/device";
import { compactNumber, rarityColor, SLOT_LABELS } from "../format";
import { classInventory, itemBonuses } from "../gearModel";
import { inventoryPage } from "../inventoryModel";
import { BulkForgeReview } from "../components/BulkForgeReview";
import { BrambleRecipe } from "../components/BrambleRecipe";
import { Sheet } from "../components/Common";
import { ForgeRecipe } from "../components/ForgeRecipe";
import { ItemCard, ItemHeading, ItemProperties } from "../components/ItemInspection";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { ItemIcon } from "../components/icons";
import { AncientForge, Wyrdsteel } from "./AncientForge";
import "../../styles/forge-bench.css";

function ForgeItem({ item }: { item: ItemDef }) {
  return <div className="forge-item-summary">
    <ItemHeading item={item} featured />
    <details><summary>Item details</summary><ItemProperties item={item} /></details>
  </div>;
}

function ForgePrice({ price }: { price: string }) {
  return <small className="forge-price"><i className="coin" aria-hidden="true" />{price}<span className="sr-only"> Gold</span></small>;
}

export function ForgeSheet({ profile, onClose, onCompare }: { profile: Profile; onClose: () => void; onCompare: (slot: SlotId, base: string, instanceId: number) => void }) {
  const { content } = session;
  const [slotFilter, setSlotFilter] = useState<SlotId | "">("");
  const [rarityFilter, setRarityFilter] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [inspect, setInspect] = useState<ItemDef | null>(null);
  const [ids, setIds] = useState<number[]>([]);
  const [mode, setMode] = useState<ForgeMode>("configured");
  const [confirmation, setConfirmation] = useState<ForgeInput | null>(null);
  const [receipt, setReceipt] = useState<ForgeReceipt | null>(null);
  const [batch, setBatch] = useState<ForgeBatch | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [materialPage, setMaterialPage] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [ancient, openAncient] = useState(false);
  const working = useRef(false);

  if (ancient) return <AncientForge profile={profile} onClose={() => openAncient(false)}/>;

  const cap = forgeCeiling(profile, FORGE_V1, DEV_TOOLS);
  function recipeFor(rarity: string) {
    const base = FORGE_V1.recipes[rarity];
    return base && { ...base, gold: forgeGoldCost(profile, base.gold) };
  }
  const valid = new Set(eligibleForgeIds(profile, content, slotFilter, rarityFilter));
  const selected = ids.filter(id => valid.has(id));
  const materials = selected.map(id => ({ id, item: content.item(findInstance(profile, id)!.baseId) }));
  const material = materials.at(-1)?.item;
  const groups = new Map<string, number[]>(), totals = new Map<string, number>();
  for (const copy of profile.inventory.instances) {
    if (!valid.has(copy.id)) continue;
    const def = content.item(copy.baseId);
    if (!FORGE_V1.recipes[def.rarity] || (material && (def.slot !== material.slot || def.rarity !== material.rarity))) continue;
    const key = def.slot + "/" + def.rarity;
    totals.set(key, (totals.get(key) ?? 0) + 1);
    const group = groups.get(copy.baseId) ?? [];
    group.push(copy.id);
    groups.set(copy.baseId, group);
  }

  // Only offer the shortcut for a single stack of plain copies. Never pick
  // a modified piece or the final copy of a trait for the player.
  const stacks = [...groups].map(([base, copies]) => {
    const item = content.item(base);
    const cost = recipeFor(item.rarity)!;
    const tier = FORGE_V1.rarities.indexOf(item.rarity);
    const eligible = totals.get(item.slot + "/" + item.rarity)!;
    const shortage = cost.count - eligible;
    const available = shortage <= 0 && tier < cap && profile.gold >= cost.gold;
    const quick = !material && available && copies.length >= cost.count + (item.effect ? 1 : 0)
      && copies.slice(0, cost.count).every(id => itemBonuses(findInstance(profile, id)!) === "{}");
    return { item, copies, available, quick, cost, tier, eligible, shortage };
  });
  const rows = stacks.sort((a, b) => Number(b.quick) - Number(a.quick) || Number(b.available) - Number(a.available)
    || a.item.name.localeCompare(b.item.name));
  const suggested = material ?? rows[0]?.item;
  const slot = slotFilter || suggested?.slot || "weapon", rarity = rarityFilter || suggested?.rarity || "common";
  const recipe = recipeFor(rarity), index = FORGE_V1.rarities.indexOf(rarity);
  const nextRarity = FORGE_V1.rarities[index + 1];
  const unlocked = !!recipe && cap > index;
  const gate = FORGE_V1.gates.find(g => FORGE_V1.rarities.indexOf(g.maxRarity) >= index + 1);
  const gateText = gate ? `Clear ${content.zone(gate.zoneId).name} to unlock this tier.` : "This Forge tier is unavailable.";
  const rarityName = (id: string) => content.rarity(id).name;
  const pagination = inventoryPage(rows, material ? materialPage : page, 25);
  const changePage = material ? setMaterialPage : setPage;
  const filterLabel = [slotFilter && SLOT_LABELS[slotFilter], rarityFilter && rarityName(rarityFilter)].filter(Boolean).join(" · ") || "Filter";
  const lockedCount = filtersOpen ? classInventory(profile, content).filter(copy => {
    const item = content.item(copy.baseId);
    return isItemLocked(profile, copy.id) && (!slotFilter || item.slot === slotFilter) && (!rarityFilter || item.rarity === rarityFilter);
  }).length : 0;
  const discovery = filtersOpen && content.snapshot.items.find(item => item.slot === slot && item.classId === profile.character.activeClassId
    && item.rarity === nextRarity && (item.minFindLevel ?? 0) > profile.character.level);
  const spareIds = (base: string) => (groups.get(base) ?? []).filter(id => !selected.includes(id));
  const fillCopies = material && recipe ? spareIds(material.id).slice(0, recipe.count - selected.length) : [];
  const missing = recipe ? recipe.count - (totals.get(slot + "/" + rarity) ?? 0) : 0;
  const buildInput = (item: ItemDef, instanceIds: number[]): ForgeInput => ({
    transactionId: profile.forge?.nextTransactionId ?? 1, configVersion: FORGE_V1.version, slot: item.slot, rarity: item.rarity,
    instanceIds, mode, consumeLastEffects: true
  });
  const assembled = material && unlocked && selected.length === recipe?.count && profile.gold >= recipe.gold
    ? buildInput(material, selected) : null;
  const input = confirmation ?? assembled;
  const preview = input && fuse(cloneProfile(profile), content, FORGE_V1, input, DEV_TOOLS);

  function reset() {
    setIds([]); setMaterialPage(0); setEditing(false); setInspect(null);
    setConfirmation(null); setReceipt(null); setError(""); setMessage("");
  }
  function add(copies: number[]) {
    setIds([...selected, ...copies]); setFiltersOpen(false); setMessage("");
    if (!material) setMaterialPage(0);
  }
  const close = () => { if (!working.current) onClose(); };
  function back() {
    if (working.current) return;
    if (inspect) setInspect(null);
    else if (editing) setEditing(false);
    else if (batch) setBatch(null);
    else if (confirmation) setConfirmation(null);
    else if (receipt) reset();
    else if (filtersOpen) setFiltersOpen(false);
    else if (material) reset();
    else close();
  }
  function reviewBatch(selection: ForgeSelection) {
    setError(""); setMessage(""); setFiltersOpen(false);
    setBatch(previewForgeBatch(profile, content, FORGE_V1, selection, DEV_TOOLS));
  }
  async function submit() {
    if (working.current || (!confirmation && !batch)) return;
    working.current = true; setSubmitting(true); setError("");
    try {
      if (batch) {
        const result = await session.bulkForge(batch);
        if (!result.ok) { setError(result.error); return; }
        reset(); setBatch(null);
        setMessage(batch.steps.length + (batch.steps.length === 1 ? " fusion saved." : " fusions saved."));
      } else if (confirmation) {
        const result = await session.forge(confirmation);
        if (!result.ok) { setError(result.error); return; }
        if (result.forge) {
          setReceipt(result.forge); setIds([]); setConfirmation(null);
        }
      }
    } finally { working.current = false; setSubmitting(false); }
  }

  const workbench = !inspect && !editing && !batch && !confirmation && !receipt;
  const title = inspect ? "Equipment" : editing ? "Materials" : batch ? "Auto forge" : confirmation ? "Confirm fusion"
    : receipt ? (receipt.critical ? "Critical fusion" : "Fusion complete") : "Forge";
  const scrollKey = workbench ? (material ? "recipe" : "equipment") : title;
  const emptyText = !recipe ? "Mythic is the highest Forge rarity."
    : !rows.length ? (!unlocked ? gateText : slotFilter || rarityFilter ? "No spare gear matches these filters." : "Spare gear from Adventure appears here.")
    : !unlocked ? gateText : "Match slot and rarity to fill a bar.";
  let recipeHint = "";
  if (material && recipe) {
    if (!unlocked) recipeHint = gateText;
    else if (missing > 0) recipeHint = `Need ${missing} more ${rarityName(rarity)} ${SLOT_LABELS[slot]} ${missing === 1 ? "copy" : "copies"}.`;
    else if (profile.gold < recipe.gold) recipeHint = `Need ${(recipe.gold - profile.gold).toLocaleString()} more Gold.`;
    else if (!fillCopies.length && selected.length < recipe.count) recipeHint = `Select ${recipe.count - selected.length} more.`;
  }
  return <Sheet className="forge-sheet" label="Forge" onClose={close} onBack={back} scrollKey={scrollKey}>
    <div className="forge-hearth" data-browsing={workbench && !material}>
      <MenuBackdrop scene="armory" />
      <header className="forge-title">
        {(!workbench || material) && <SheetBack label="Back to Forge" onBack={back} />}
        <h2>{title}</h2>
        {workbench && !material && <button className="ancient-gate" onClick={() => openAncient(true)}>
          <Wyrdsteel/>Ancient Forge
        </button>}
        {(workbench || confirmation || batch) && <span className="forge-balance" aria-label={`${profile.gold.toLocaleString()} Gold available`}><i className="coin" aria-hidden="true" />{compactNumber(profile.gold)}</span>}
        <button className="forge-close" aria-label="Close Forge" onClick={close}>×</button>
      </header>
      {workbench && (material && recipe && nextRarity
        ? <ForgeRecipe materials={materials} required={recipe.count} outputRarity={nextRarity}
            output={preview?.ok ? content.item(preview.forge.outputBaseId) : undefined} onInspect={setInspect} />
        : <p className="forge-prompt">{emptyText}</p>)}
    </div>

    {inspect && <div className="forge-page"><ItemCard item={inspect} /></div>}
    {!inspect && editing && <div className="forge-page">
      <ul className="forge-edit-list">{materials.map(({ id, item }) => <li key={id}>
        <button className="forge-edit-item" aria-label={`Inspect ${item.name} #${id}`} onClick={() => setInspect(item)}>
          <ItemIcon item={item} icon={item.icon} size={40} rarityColor={rarityColor(content, item.rarity)} />
          <span>{item.name} <small>#{id}</small></span>
        </button>
        <button className="forge-remove" aria-label={`Remove ${item.name} #${id}`} onClick={() => {
          setIds(selected.filter(copy => copy !== id));
          if (selected.length === 1) setEditing(false);
        }}>−</button>
      </li>)}</ul>
      <button className="forge-text-action" onClick={reset}>Clear selection</button>
    </div>}

    {batch && <div className="forge-page">
      <BulkForgeReview batch={batch} classId={profile.character.activeClassId} onSelect={reviewBatch} disabled={submitting} />
      {error && <p role="alert">{error}</p>}
      {batch.steps.length > 0 && <button className="btn gold" disabled={submitting} onClick={() => void submit()}>Confirm batch</button>}
    </div>}

    {receipt && <div className="forge-page forge-result" data-critical={receipt.critical} data-testid="forge-result">
      <ForgeItem item={content.item(receipt.outputBaseId)} />
      <p className="small muted">{receipt.count} items consumed · {receipt.gold.toLocaleString()} Gold spent</p>
      <button className="btn gold" onClick={() => onCompare(receipt.slot, receipt.outputBaseId, receipt.outputInstanceId)}>Compare result</button>
      <button className="forge-text-action" onClick={reset}>Forge again</button>
    </div>}

    {confirmation && <div className="forge-page" data-testid="forge-confirmation">
      {preview && (preview.ok ? <ForgeItem item={content.item(preview.forge.outputBaseId)} /> : <p role="alert">{preview.error}</p>)}
      <details className="forge-consumed"><summary>Permanently consumes {confirmation.instanceIds.length} {rarityName(confirmation.rarity)} copies
        {material && materials.every(piece => piece.item.id === material.id) && <strong>{material.name}</strong>}
      </summary>
        <ul className="forge-materials">{confirmation.instanceIds.map(id => {
          const copy = findInstance(profile, id);
          return <li key={id}>{copy ? content.item(copy.baseId).name : "Unavailable"} <span className="faint">#{id}</span>
            {isItemLocked(profile, id) && <span className="tag locked">Locked</span>}</li>;
        })}</ul>
      </details>
      {preview?.ok && preview.lostEffects && <p className="small" role="note">This uses your last copy of {preview.lostEffects.join(", ")}.</p>}
      {!profile.forge && <p className="small muted">After your first fusion, use this build or a newer one to reopen your adventure.</p>}
      {mode !== "configured" && <span className="small">DEV · Force {mode}</span>}
      {error && <p role="alert">{error}</p>}
      <button className="btn gold" data-testid="forge-submit" disabled={submitting || !preview?.ok} onClick={() => void submit()}>
        {submitting ? "Saving fusion…" : `Forge · ${recipeFor(confirmation.rarity)!.gold.toLocaleString()} Gold`}
      </button>
      <button className="forge-text-action" disabled={submitting} onClick={() => setConfirmation(null)}>Change materials</button>
    </div>}

    {workbench && <div className="forge-workbench">
      {recipeHint && <p className="forge-hint" role="status">{recipeHint}</p>}
      {pagination.pages > 1 && <nav aria-label="Material pages" className="forge-paging">
          <button aria-label="Previous materials" disabled={!pagination.page} onClick={() => changePage(pagination.page - 1)}>‹</button>
          <small>{pagination.page + 1}/{pagination.pages}</small>
          <button aria-label="Next materials" disabled={pagination.page + 1 === pagination.pages} onClick={() => changePage(pagination.page + 1)}>›</button>
      </nav>}

      <div className="forge-items" role="group" aria-label="Spare equipment">{pagination.rows.map(({ item, copies, available, quick, cost, tier, eligible, shortage }) => {
        const base = item.id, spare = spareIds(base);
        const used = copies.length - spare.length;
        const action = material ? used ? `${used} chosen` : selected.length === cost.count ? "Full" : "+ Add"
          : tier >= cap ? "Locked" : shortage > 0 ? `Need ${shortage} more`
          : !available ? "Low gold" : spare.length < cost.count ? "Mix" : "Select";
        const price = cost.gold.toLocaleString();
        const output = rarityName(FORGE_V1.rarities[tier + 1]!);
        const description = `${rarityName(item.rarity)} ${SLOT_LABELS[item.slot]} · ${spare.length.toLocaleString()} spare · `
          + `${eligible.toLocaleString()} eligible across this slot and rarity · ${cost.count} required for ${output} · `
          + `${available && !material ? "Fusion available" : action} · ${price} Gold`;
        return <div key={base} className="forge-stack" style={{ "--metal": rarityColor(content, item.rarity) } as CSSProperties}>
          <button type="button" className="forge-pick" data-selected={used > 0}
            aria-label={`Add ${item.name}`} aria-describedby={`forge-copy-${base}`} title={`${item.name} · ${description}`}
            disabled={!spare.length || selected.length >= cost.count} onClick={() => add([spare[0]!])}>
            <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={40} />
            <span className="forge-stack-name">{item.name}
              <small className="forge-progress">
                <b>×{compactNumber(spare.length)}</b>
                {material ? rarityName(item.rarity) :
                  <span className="forge-meter" aria-hidden="true" style={{ "--step": `${100 / cost.count}%` } as CSSProperties}>
                    <i style={{ width: `${Math.min(1, eligible / cost.count) * 100}%` }} />
                  </span>}
                <span>→ {output}</span>
              </small>
            </span>
            {!quick && <span className="forge-stack-status" data-ready={available}>
              {!material && tier < cap && shortage > 0 ? `${eligible} / ${cost.count}` : action}
              {!material && tier < cap && <ForgePrice price={price} />}
            </span>}
            <span className="sr-only" id={`forge-copy-${base}`}>{description}</span>
          </button>
          {quick && <button className="forge-quick" aria-label={`Review ${cost.count} × ${item.name} for ${price} Gold`}
            onClick={() => {
              const inputs = copies.slice(0, cost.count);
              add(inputs);
              setError("");
              setConfirmation(buildInput(item, inputs));
            }}>Review ×{cost.count}<ForgePrice price={price} /></button>}
        </div>;
      })}</div>
      {!!profile.forgeScrap && <button className="forge-text-action" onClick={async () => {
        const result = await session.exchangeScrap(profile.forgeScrap!);
        setMessage(result.ok ? "Scrap exchanged." : result.error);
      }}>Exchange {profile.forgeScrap} Scrap for {profile.forgeScrap} Gold</button>}
      {message && <p role="status" className="small">{message}</p>}
      {DEV_TOOLS && <details className="forge-dev"><summary>DEV · Forge testing</summary><div className="stack">
        <label>Outcome<select aria-label="Forge DEV outcome" value={mode} onChange={e => setMode(e.target.value as ForgeMode)}><option value="configured">Use Configured Chance</option><option value="normal">Force Normal</option><option value="critical">Force Critical</option></select></label>
        <button className="btn" onClick={() => session.dispatch({ type: "devForge", action: "unlock" })}>Unlock Forge for testing</button>
        <button className="btn" onClick={() => session.dispatch({ type: "devForge", action: "gold" })}>Grant 50,000 Gold</button>
        <button className="btn" onClick={() => session.dispatch({ type: "devForge", action: "emptyGold" })}>Set test Gold to zero</button>
        {FORGE_V1.rarities.slice(0, 4).map(r => <button className="btn" key={r} onClick={() => session.dispatch({ type: "devForge", action: "grant", slot, rarity: r })}>Grant {FORGE_V1.recipes[r]!.count} {rarityName(r)} {SLOT_LABELS[slot]}</button>)}
        <button className="btn" onClick={() => session.dispatch({ type: "devForge", action: "grant", slot, rarity, count: 2000 })}>Grant 2,000 test copies</button>
        <button className="btn" onClick={() => { reset(); session.dispatch({ type: "devForge", action: "reset" }); }}>Reset Forge test materials</button>
        <p className="small muted">Test grants spoil progression testing. Reset removes only these granted materials; locked, equipped and queued items remain protected. Outcomes still use core resolution.</p>
      </div></details>}
    </div>}
    {workbench && <footer className="forge-dock">
      {filtersOpen && <div id="forge-filters" className="forge-controls">
        <label>Slot<select aria-label="Forge slot" value={slotFilter} onChange={e => { reset(); setPage(0); setSlotFilter(e.target.value as SlotId | ""); }}>
          <option value="">All slots</option>{SLOT_ORDER.map(s => <option key={s} value={s}>{SLOT_LABELS[s]}</option>)}
        </select></label>
        <label>Rarity<select aria-label="Forge rarity" value={rarityFilter} onChange={e => { reset(); setPage(0); setRarityFilter(e.target.value); }}>
          <option value="">All rarities</option>{FORGE_V1.rarities.map(r => <option key={r} value={r}>{rarityName(r)}</option>)}
        </select></label>
        {lockedCount > 0 && <p data-testid="forge-locked-count">{lockedCount} locked {lockedCount === 1 ? "copy" : "copies"} excluded.</p>}
        {discovery && <p>Legendary build gear for this slot enters the Forge at level {discovery.minFindLevel}.</p>}
      </div>}
      <div className="forge-toolbar">
        {material && recipe ? <>
          <button className="forge-secondary" onClick={() => setEditing(true)} aria-label="Edit materials">Materials</button>
          {selected.length === recipe.count
            ? <button className="btn gold" data-testid="forge-review" disabled={!assembled} onClick={() => { setError(""); setConfirmation(assembled); }}>Review · {recipe.gold.toLocaleString()} Gold</button>
            : fillCopies.length > 0 && <button className="btn" aria-label={`Fill with ${material.name}`} onClick={() => add(fillCopies)}>Fill copies</button>}
        </> : <>
          <button className="forge-secondary" aria-label="Filter equipment" aria-expanded={filtersOpen} aria-controls="forge-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
            <span aria-hidden="true" className="forge-filter-glyph" />{filterLabel}
          </button>
          <BrambleRecipe key={profile.character.activeClassId} profile={profile} compare={(base,id)=>onCompare("ring",base,id)} />
          <button className="btn" onClick={() => reviewBatch(recipe ? { mode: "step", tier: rarity } : { mode: "target", tier: rarity })}>Auto forge</button>
        </>}
      </div>
    </footer>}
  </Sheet>;
}
