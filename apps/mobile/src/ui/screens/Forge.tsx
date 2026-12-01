import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { useRef, useState } from "react";
import { SLOT_ORDER, type ForgeInput, type ForgeMode, type ForgeReceipt, type SlotId } from "@emberbound/shared-types";
import { cloneProfile, fuse, previewForgeBatch, type ForgeBatch, eligibleForgeIds, forgeCeiling, findInstance, isItemLocked, type Profile } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";
import { session } from "../../game/session";
import { DEV_TOOLS } from "../../platform/device";
import { MenuPages, Sheet } from "../components/Common";
import { inventoryPage } from "../inventoryModel";
import { InspectableItem, ItemCard } from "../components/ItemInspection";
import { SLOT_LABELS } from "../format";
import { classInventory } from "../gearModel";

export function ForgeSheet({ profile, onClose, onCompare }: { profile: Profile; onClose: () => void; onCompare: (slot: SlotId, base: string, instanceId: number) => void }) {
  const content = session.content;
  const [slot, setSlot] = useState<SlotId>("weapon"), [rarity, setRarity] = useState("common");
  const [ids, setIds] = useState<number[]>([]), [mode, setMode] = useState<ForgeMode>("configured");
  const [confirmation, setConfirmation] = useState<ForgeInput | null>(null), [receipt, setReceipt] = useState<ForgeReceipt | null>(null);
  const [batch, setBatch] = useState<ForgeBatch | null>(null);
  const [target, setTarget] = useState("uncommon");
  const [batchResult, setBatchResult] = useState("");
  const [error, setError] = useState(""); const working = useRef(false);
  const [page, setPage] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const recipe = FORGE_V1.recipes[rarity], index = FORGE_V1.rarities.indexOf(rarity), cap = forgeCeiling(profile, FORGE_V1, DEV_TOOLS);
  const classItems = classInventory(profile, content), classIds = new Set(classItems.map(i => i.id));
  const eligible = eligibleForgeIds(profile, content, slot, rarity).filter(id => classIds.has(id)), valid = new Set(eligible);
  const selected = ids.filter(id => valid.has(id));
  const lockedCount = classItems.filter(i => isItemLocked(profile, i.id)
    && content.item(i.baseId).slot === slot && content.item(i.baseId).rarity === rarity).length;
  const groups = new Map<string, number[]>();
  for (const item of classItems) {
    if (!valid.has(item.id)) continue;
    const group = groups.get(item.baseId) ?? []; group.push(item.id); groups.set(item.baseId, group);
  }
  const guaranteed = FORGE_V1.rarities[index + 1];
  const critical = (recipe?.criticalBp ?? 0) > 0 && index + 2 <= cap ? FORGE_V1.rarities[index + 2] : undefined;
  const discovery = content.snapshot.items.find(item => item.slot === slot && item.classId === profile.character.activeClassId
    && (item.rarity === guaranteed || item.rarity === critical) && (item.minFindLevel ?? 0) > profile.character.level);
  const gate = FORGE_V1.gates.find(g => FORGE_V1.rarities.indexOf(g.maxRarity) >= index + 1);
  const unlocked = !!recipe && cap >= index + 1;
  const pagination = inventoryPage([...groups], page, 6);
  const reset = () => { setIds([]); setConfirmation(null); setReceipt(null); setError(""); setPage(0); };
  const close = () => { if (!working.current) onClose(); };
  const back = () => {
    if (working.current) return;
    if (batch) setBatch(null);
    else if (confirmation) setConfirmation(null);
    else if (receipt) reset();
    else close();
  };
  const forge = async () => {
    if (!confirmation || working.current) return;
    working.current = true; setSubmitting(true); setError("");
    try { const result = await session.forge(confirmation); if (result.ok && result.forge) { setReceipt(result.forge); setConfirmation(null); setIds([]); } else if (!result.ok) setError(result.error); }
    finally { working.current = false; setSubmitting(false); }
  };
  const preview = confirmation && fuse(cloneProfile(profile), content, FORGE_V1, confirmation, DEV_TOOLS);
  const rarityName = (id: string) => content.rarity(id).name;
  return <Sheet label="Forge" onClose={close} onBack={back} scrollKey={batch ? "bulk" : receipt ? "result" : confirmation ? "confirm" : `${slot}-${rarity}`}>
    <div className="row spread forge-heading"><MenuBackdrop scene="armory" />
      {(batch || receipt || confirmation) && <SheetBack label="Back to Forge materials" onBack={back} />}
      <h2>Forge</h2><button className="btn ghost sheet-close" aria-label="Close Forge" onClick={close}>×</button></div>
    {batch ? <div className="stack"><h3>Review bulk Forge</h3>
      <p>{batch.steps.length} fusions · {batch.gold.toLocaleString()} Gold</p>
      {Object.entries(batch.steps.reduce<Record<string, number>>((totals, r) => { const name = r.count + " " + rarityName(r.rarity) + " " + SLOT_LABELS[r.slot] + " → " + rarityName(r.outputRarity) + " " + SLOT_LABELS[r.slot]; totals[name] = (totals[name] ?? 0) + 1; return totals; }, {})).map(([label, count]) => <div key={label}>{count} × {label}</div>)}
      <details><summary>Inputs and results</summary>{batch.steps.map(r => <div key={r.transactionId}>#{r.consumedIds.join(", #")} → <InspectableItem item={content.item(r.outputBaseId)} /></div>)}</details>
      <p>Ordinary gear rolls a named item and its fixed effects. Signature pieces keep their effect. Higher tiers are processed first, then slots in Loadout order.</p>
      <p>Left below target · {Object.entries(batch.leftovers).map(([label,n]) => n + " " + label).join(", ") || "none"}</p><p>{batch.reason}</p>
      <button className="btn primary" disabled={!batch.steps.length || submitting} onClick={async () => { if (working.current) return; working.current = true; setSubmitting(true); try { const r = await session.bulkForge(batch); if (r.ok) { setBatchResult(batch.steps.length + " fusions saved."); setBatch(null); } else setError(r.error); } finally {working.current = false; setSubmitting(false);} }}>Confirm batch</button>
      <button className="btn" disabled={submitting} onClick={() => setBatch(null)}>Back to Forge</button>{error && <p role="alert">{error}</p>}</div> : receipt ? <div className="stack forge-result" data-critical={receipt.critical} data-testid="forge-result">
      <div className="slot-label">{receipt.critical ? "CRITICAL FUSION" : "FUSION COMPLETE"}</div>
      <ItemCard item={content.item(receipt.outputBaseId)} />
      <p className="small muted">{receipt.count} items consumed · {receipt.gold.toLocaleString()} Gold spent</p>
      <button className="btn gold block" onClick={() => onCompare(receipt.slot, receipt.outputBaseId, receipt.outputInstanceId)}>Compare result</button>
      <button className="btn block" onClick={reset}>Forge again</button>
    </div> : confirmation ? <div className="stack" data-testid="forge-confirmation">
      <h3>Confirm fusion</h3><p>Consume {confirmation.instanceIds.length} {rarityName(confirmation.rarity)} {SLOT_LABELS[confirmation.slot]} items:</p>
      <ul className="forge-materials">{confirmation.instanceIds.map(id => { const i = findInstance(profile, id); return <li key={id}>{i ? content.item(i.baseId).name : "Consumed / unavailable"} <span className="faint">#{id}</span>{isItemLocked(profile, id) && <span className="tag locked">Locked · protected from Forge</span>}</li>; })}</ul>
      <strong>Cost: {recipe!.gold.toLocaleString()} Gold</strong><strong>Guaranteed: {rarityName(guaranteed!)} {SLOT_LABELS[slot]}</strong>
      {critical && <span>Possible critical: {rarityName(critical)} {SLOT_LABELS[slot]}</span>}
      {preview && (preview.ok ? <ItemCard item={content.item(preview.forge.outputBaseId)} /> : <p role="alert">{preview.error}</p>)}
      <p className="small">Fusion always succeeds. These selected items will be permanently consumed.</p>
      {!profile.forge && <p className="small muted">After your first fusion, use this build or a newer one to reopen your adventure.</p>}
      {mode !== "configured" && <div className="tag">DEV: Force {mode}</div>}
      {error && <p role="alert">{error}</p>}
      <button className="btn gold block" data-testid="forge-submit" disabled={submitting || !preview?.ok} onClick={() => void forge()}>{submitting ? "Saving fusion…" : "FORGE"}</button>
      <button className="btn ghost block" disabled={submitting} onClick={() => setConfirmation(null)}>Change materials</button>
    </div> : <div className="stack">
      <p className="small muted">Fuse equipment into one higher-rarity item. Fusion always succeeds.</p>
      <div className="forge-controls"><label>Equipment slot<select aria-label="Forge slot" value={slot} onChange={e => { reset(); setSlot(e.target.value as SlotId); }}>{SLOT_ORDER.map(s => <option key={s} value={s}>{SLOT_LABELS[s]}</option>)}</select></label>
      <label>Source rarity<select aria-label="Forge rarity" value={rarity} onChange={e => { reset(); setRarity(e.target.value); }}>{FORGE_V1.rarities.map(r => <option key={r} value={r}>{rarityName(r)}</option>)}</select></label></div>
      {!!profile.forgeScrap && <button className="btn" onClick={async () => {
        const r = await session.exchangeScrap(profile.forgeScrap!);
        setBatchResult(r.ok ? "Scrap exchanged." : r.error);
      }}>Exchange {profile.forgeScrap} Forge Scrap for {profile.forgeScrap} Gold</button>}
      {batchResult && <p role="status">{batchResult}</p>}
      {!recipe ? <p>Mythic is the highest Forge rarity.</p> : <>
      {discovery && <p className="small muted">Legendary Precision, Tempo and Bulwark pieces for this slot enter the Forge at character level {discovery.minFindLevel}.</p>}
      <div className="forge-promise"><strong>Guaranteed: {rarityName(guaranteed!)} {SLOT_LABELS[slot]}</strong>{critical && <span>Critical bonus: {rarityName(critical)} ({recipe.criticalBp / 100}% chance)</span>}<span>{recipe.count} {rarityName(rarity)} items + {recipe.gold.toLocaleString()} Gold</span></div>
      {!unlocked && <p role="status">{gate ? `Forge unlocks this tier after clearing ${content.zone(gate.zoneId).name}.` : "This Forge tier is unavailable."}</p>}
      <div className="row spread"><strong>Selected: {selected.length} / {recipe.count}</strong><span>Gold: {profile.gold.toLocaleString()}</span></div>
      <details className="menu-disclosure"><summary>About Forge materials</summary><p className="small muted">Locked, equipped, queued and saved-loadout items are protected from Forge. Unlock a copy in Gear to use it as a material. Each ordinary result rolls a named item with fixed properties.</p></details>
      {lockedCount > 0 && <p className="small" data-testid="forge-locked-count">{lockedCount} locked {lockedCount === 1 ? "copy" : "copies"} excluded for this slot and rarity.</p>}
      <button className="btn gold block" data-testid="forge-review" disabled={!unlocked || selected.length !== recipe.count || profile.gold < recipe.gold} onClick={() => { setError(""); setConfirmation({ transactionId: profile.forge?.nextTransactionId ?? 1, configVersion: FORGE_V1.version, slot, rarity, instanceIds: selected, mode }); }}>Review fusion</button>
      <MenuPages page={pagination.page} pages={pagination.pages} onChange={setPage} noun="materials" />
      <div className="forge-items">{pagination.rows.map(([base, copies]) => { const item = content.item(base), chosen = copies.filter(id => selected.includes(id)); return <div className="forge-item" key={base}>
        <InspectableItem item={item} />
        <div className="small">{copies.length} available · {chosen.length} selected</div>
        <div className="row"><button className="btn" aria-label={`Remove ${item.name}`} disabled={!chosen.length} onClick={() => setIds(selected.filter(id => id !== chosen[chosen.length - 1]))}>−</button>
        <button className="btn" aria-label={`Add ${item.name}`} disabled={selected.length >= recipe.count || chosen.length === copies.length} onClick={() => setIds([...selected, copies.find(id => !selected.includes(id))!])}>+</button>
        <button className="btn" disabled={selected.length >= recipe.count || chosen.length === copies.length} onClick={() => setIds([...selected, ...copies.filter(id => !selected.includes(id)).slice(0, recipe.count - selected.length)])}>Select up to {recipe.count}</button></div>
      </div>; })}</div>
      {!eligible.length && <p>No eligible {rarityName(rarity)} {SLOT_LABELS[slot]} items.</p>}
      {profile.gold < recipe.gold && <p role="status">Not enough Gold.</p>}
      </>}
      <section className="stack" aria-label="Bulk Forge">
        {recipe && <button className="btn" onClick={() => {setError(""); setBatch(previewForgeBatch(profile, content, FORGE_V1, {mode:"step",tier:rarity}, DEV_TOOLS));}}>Forge All {rarityName(rarity)} → {rarityName(guaranteed!)}</button>}
        <label className="bulk-forge-target">Target rarity<select value={target} onChange={e => setTarget(e.target.value)}>{FORGE_V1.rarities.slice(1).map(r => <option key={r} value={r}>{rarityName(r)}</option>)}</select></label>
        <button className="btn" onClick={() => {setError(""); setBatch(previewForgeBatch(profile, content, FORGE_V1, {mode:"target",tier:target}, DEV_TOOLS));}}>Forge Up To {rarityName(target)}</button>
      </section>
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
  </Sheet>;
}
