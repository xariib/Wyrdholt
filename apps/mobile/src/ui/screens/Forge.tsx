import { BulkForgeReview } from "../components/BulkForgeReview";
import { ForgeRecipe } from "../components/ForgeRecipe";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { useRef, useState, type CSSProperties } from "react";
import { SLOT_ORDER, type ForgeInput, type ForgeMode, type ForgeReceipt, type SlotId } from "@emberbound/shared-types";
import { cloneProfile, fuse, previewForgeBatch, type ForgeBatch, eligibleForgeIds, forgeCeiling, findInstance, isItemLocked, type Profile } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";
import { session } from "../../game/session";
import { DEV_TOOLS } from "../../platform/device";
import { MenuPages, Sheet } from "../components/Common";
import { inventoryPage } from "../inventoryModel";
import { ItemCard, ItemPreviewButton } from "../components/ItemInspection";
import { ItemIcon } from "../components/icons";
import { rarityColor, SLOT_LABELS } from "../format";
import { classInventory } from "../gearModel";

export function ForgeSheet({ profile, onClose, onCompare }: { profile: Profile; onClose: () => void; onCompare: (slot: SlotId, base: string, instanceId: number) => void }) {
  const content = session.content;
  const [slotFilter, setSlotFilter] = useState<SlotId | "">(""), [rarityFilter, setRarityFilter] = useState("");
  const [inspect, setInspect] = useState<string | null>(null);
  const [ids, setIds] = useState<number[]>([]), [mode, setMode] = useState<ForgeMode>("configured");
  const [confirmation, setConfirmation] = useState<ForgeInput | null>(null), [receipt, setReceipt] = useState<ForgeReceipt | null>(null);
  const [batch, setBatch] = useState<ForgeBatch | null>(null);
  const [target, setTarget] = useState("uncommon");
  const [batchResult, setBatchResult] = useState("");
  const [error, setError] = useState(""); const working = useRef(false);
  const [page, setPage] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const cap = forgeCeiling(profile, FORGE_V1, DEV_TOOLS);
  const valid = new Set(eligibleForgeIds(profile, content, slotFilter, rarityFilter));
  const selected = ids.filter(id => valid.has(id));
  const firstCopy = selected.length ? findInstance(profile, selected[0]!) : undefined;
  const anchor = firstCopy && content.item(firstCopy.baseId);
  const classItems = classInventory(profile, content);
  const groups = new Map<string, number[]>();
  const totals = new Map<string, number>();
  for (const item of classItems) {
    if (!valid.has(item.id)) continue;
    const def = content.item(item.baseId);
    if (!FORGE_V1.recipes[def.rarity] || (anchor && (def.slot !== anchor.slot || def.rarity !== anchor.rarity))) continue;
    const key = def.slot + "/" + def.rarity;
    totals.set(key, (totals.get(key) ?? 0) + 1);
    const group = groups.get(item.baseId) ?? []; group.push(item.id); groups.set(item.baseId, group);
  }
  const ready = (base: string) => {
    const item = content.item(base), cost = FORGE_V1.recipes[item.rarity]!;
    return (totals.get(item.slot + "/" + item.rarity) ?? 0) >= cost.count
      && FORGE_V1.rarities.indexOf(item.rarity) < cap && profile.gold >= cost.gold;
  };
  const rows = [...groups].sort(([a], [b]) => Number(ready(b)) - Number(ready(a)) || content.item(a).name.localeCompare(content.item(b).name));
  const suggested = anchor ?? (rows[0] && content.item(rows[0][0]));
  const slot = slotFilter || suggested?.slot || "weapon", rarity = rarityFilter || suggested?.rarity || "common";
  const recipe = FORGE_V1.recipes[rarity], index = FORGE_V1.rarities.indexOf(rarity);
  const lockedCount = classItems.filter(i => isItemLocked(profile, i.id)
    && content.item(i.baseId).slot === slot && content.item(i.baseId).rarity === rarity).length;
  const guaranteed = FORGE_V1.rarities[index + 1];
  const critical = (recipe?.criticalBp ?? 0) > 0 && index + 2 <= cap ? FORGE_V1.rarities[index + 2] : undefined;
  const discovery = content.snapshot.items.find(item => item.slot === slot && item.classId === profile.character.activeClassId
    && (item.rarity === guaranteed || item.rarity === critical) && (item.minFindLevel ?? 0) > profile.character.level);
  const gate = FORGE_V1.gates.find(g => FORGE_V1.rarities.indexOf(g.maxRarity) >= index + 1);
  const unlocked = !!recipe && cap >= index + 1;
  const browsing = !anchor && totals.size > 1;
  const pagination = inventoryPage(rows, page, 12);
  const reset = () => { setIds([]); setConfirmation(null); setReceipt(null); setError(""); setPage(0); setInspect(null); };
  const close = () => { if (!working.current) onClose(); };
  const back = () => {
    if (working.current) return;
    if (batch) setBatch(null);
    else if (confirmation) setConfirmation(null);
    else if (receipt) reset();
    else if (inspect) setInspect(null);
    else close();
  };
  const forge = async () => {
    if (!confirmation || working.current) return;
    working.current = true; setSubmitting(true); setError("");
    try { const result = await session.forge(confirmation); if (result.ok && result.forge) { setReceipt(result.forge); setConfirmation(null); setIds([]); } else if (!result.ok) setError(result.error); }
    finally { working.current = false; setSubmitting(false); }
  };
  const assembled: ForgeInput | null = unlocked && selected.length === recipe?.count && profile.gold >= recipe.gold ? {
    transactionId: profile.forge?.nextTransactionId ?? 1, configVersion: FORGE_V1.version, slot, rarity,
    instanceIds: selected, mode, consumeLastEffects: true
  } : null;
  const input = confirmation ?? assembled;
  const preview = input && fuse(cloneProfile(profile), content, FORGE_V1, input, DEV_TOOLS);
  const rarityName = (id: string) => content.rarity(id).name;
  return <Sheet className="forge-sheet" label="Forge" onClose={close} onBack={back} scrollKey={batch ? "bulk" : receipt ? "result" : confirmation ? "confirm" : inspect ?? (anchor ? "recipe" : "workbench")}>
    <div className="row spread forge-heading">
      {(batch || receipt || confirmation || inspect) && <SheetBack label="Back to Forge materials" onBack={back} />}
      <h2>Forge</h2><span className="forge-balance" aria-label={`${profile.gold.toLocaleString()} Gold available`}><i className="coin" aria-hidden="true" />{profile.gold.toLocaleString()}</span>
      <button className="btn ghost sheet-close" aria-label="Close Forge" onClick={close}>×</button></div>
    {batch ? <div className="stack"><BulkForgeReview batch={batch} classId={profile.character.activeClassId} />
      {batch.steps.length > 0 && <button className="btn primary" disabled={submitting} onClick={async () => { if (working.current) return; working.current = true; setSubmitting(true); try { const r = await session.bulkForge(batch); if (r.ok) { setBatchResult(batch.steps.length + (batch.steps.length === 1 ? " fusion saved." : " fusions saved.")); setBatch(null); } else setError(r.error); } finally {working.current = false; setSubmitting(false);} }}>Confirm batch</button>}
      <button className="btn" disabled={submitting} onClick={() => setBatch(null)}>Back to Forge</button>{error && <p role="alert">{error}</p>}</div> : receipt ? <div className="stack forge-result" data-critical={receipt.critical} data-testid="forge-result">
      <div className="slot-label">{receipt.critical ? "CRITICAL FUSION" : "FUSION COMPLETE"}</div>
      <ItemCard item={content.item(receipt.outputBaseId)} />
      <p className="small muted">{receipt.count} items consumed · {receipt.gold.toLocaleString()} Gold spent</p>
      <button className="btn gold block" onClick={() => onCompare(receipt.slot, receipt.outputBaseId, receipt.outputInstanceId)}>Compare result</button>
      <button className="btn block" onClick={reset}>Forge again</button>
    </div> : confirmation ? <div className="stack" data-testid="forge-confirmation">
      <div className="row spread"><h3>Confirm fusion</h3><strong className="bulk-cost"><span className="coin" aria-hidden="true" />{FORGE_V1.recipes[confirmation.rarity]!.gold.toLocaleString()} Gold</strong></div>
      {preview && (preview.ok ? <ItemCard item={content.item(preview.forge.outputBaseId)} /> : <p role="alert">{preview.error}</p>)}
      <details className="forge-consumed"><summary>Consumes {confirmation.instanceIds.length} {rarityName(confirmation.rarity)} copies</summary>
        <ul className="forge-materials">{confirmation.instanceIds.map(id => { const i = findInstance(profile, id); return <li key={id}>{i ? content.item(i.baseId).name : "Consumed / unavailable"} <span className="faint">#{id}</span>{isItemLocked(profile, id) && <span className="tag locked">Locked · protected from Forge</span>}</li>; })}</ul>
      </details>
      {preview?.ok && preview.lostEffects && <p className="small" role="note">This uses your last copy of {preview.lostEffects.join(", ")}.</p>}
      <p className="small">Forging permanently consumes these items.</p>
      {!profile.forge && <p className="small muted">After your first fusion, use this build or a newer one to reopen your adventure.</p>}
      {mode !== "configured" && <div className="tag">DEV: Force {mode}</div>}
      {error && <p role="alert">{error}</p>}
      <button className="btn gold block" data-testid="forge-submit" disabled={submitting || !preview?.ok} onClick={() => void forge()}>{submitting ? "Saving fusion…" : "FORGE"}</button>
      <button className="btn ghost block" disabled={submitting} onClick={() => setConfirmation(null)}>Change materials</button>
    </div> : inspect ? <div className="stack"><ItemCard item={content.item(inspect)} /><button className="btn" onClick={() => setInspect(null)}>Back to equipment</button></div> : <div className="forge-workbench">
      {browsing ? <section className="forge-intro">
        <MenuBackdrop scene="armory" />
        <h3>Choose equipment</h3><p>Tap a spare piece to start a fusion.</p>
      </section> : recipe ? <>
        <ForgeRecipe slot={slot} classId={profile.character.activeClassId} rarity={rarity} outputRarity={guaranteed!} count={recipe.count} gold={recipe.gold}
          output={preview?.ok ? content.item(preview.forge.outputBaseId) : undefined}
          materials={selected.map(id => ({ id, item: content.item(findInstance(profile, id)!.baseId) }))}
          onRemove={id => setIds(selected.filter(copy => copy !== id))} />
        {critical && <span className="small gold">{recipe.criticalBp / 100}% chance of {rarityName(critical)}</span>}
        {!unlocked && <p className="forge-notice" role="status">{gate ? `Forge unlocks this tier after clearing ${content.zone(gate.zoneId).name}.` : "This Forge tier is unavailable."}</p>}
        {unlocked && profile.gold < recipe.gold && <p className="forge-notice" role="status">Need {(recipe.gold - profile.gold).toLocaleString()} more Gold.</p>}
        <button className="btn gold block forge-review" data-testid="forge-review" disabled={!assembled}
          onClick={() => { setError(""); setConfirmation(assembled); }}>Review fusion</button>
      </> : <p className="forge-notice">Mythic is the highest Forge rarity.</p>}

      <section className="forge-bag" aria-label="Forge equipment">
        <div className="forge-bag-heading"><h3>Equipment</h3>
          {recipe && <button className="btn" aria-label={`Forge All ${rarityName(rarity)} → ${rarityName(guaranteed!)}`} onClick={() => {
            setError(""); setBatch(previewForgeBatch(profile, content, FORGE_V1, { mode: "step", tier: rarity }, DEV_TOOLS));
          }}>Forge all {rarityName(rarity)}</button>}
        </div>
        <div className="forge-controls">
          <select aria-label="Forge slot" value={slotFilter} onChange={e => { reset(); setSlotFilter(e.target.value as SlotId | ""); }}>
            <option value="">All slots</option>{SLOT_ORDER.map(s => <option key={s} value={s}>{SLOT_LABELS[s]}</option>)}
          </select>
          <select aria-label="Forge rarity" value={rarityFilter} onChange={e => { reset(); setRarityFilter(e.target.value); }}>
            <option value="">All rarities</option>{FORGE_V1.rarities.map(r => <option key={r} value={r}>{rarityName(r)}</option>)}
          </select>
        </div>
        {selected.length > 0 && <div className="forge-selection"><span>Matching {rarityName(rarity)} {SLOT_LABELS[slot]}</span>
          <button type="button" onClick={reset}>Clear selection</button></div>}
        <MenuPages page={pagination.page} pages={pagination.pages} onChange={p => { setInspect(null); setPage(p); }} noun="materials" />
        <div className="forge-items forge-picker">{pagination.rows.map(([base, copies]) => {
          const item = content.item(base), itemRecipe = FORGE_V1.recipes[item.rarity]!;
          const spare = copies.filter(id => !selected.includes(id));
          const used = copies.length - spare.length;
          const full = selected.length >= itemRecipe.count || !spare.length;
          const add = (count: number) => { setIds([...selected, ...spare.slice(0, count)]); setInspect(null); setPage(0); };
          return <div className="forge-pick" key={base} data-selected={used > 0}
            style={{ "--tile-rarity": rarityColor(content, item.rarity) } as CSSProperties}>
            <ItemPreviewButton item={item} className="forge-pick-add" aria-label={`Add ${item.name}`} disabled={full} onClick={() => add(1)}>
              <span className="forge-tile-art">
                <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={48} />
                {used > 0 ? <b className="forge-tile-mark">✓ {used}</b> : ready(base) && <b className="forge-tile-mark" aria-label="Fusion available">↑</b>}
              </span>
              <strong>{item.name}</strong><small>×{spare.length.toLocaleString()} spare</small>
            </ItemPreviewButton>
            <div className="forge-tile-actions">
              <button type="button" aria-label={`Fill with ${item.name}`} disabled={full} onClick={() => add(itemRecipe.count - selected.length)}>Fill</button>
              <button type="button" aria-label={`Inspect ${item.name}`} aria-haspopup="dialog"
                onClick={() => setInspect(base)}>ⓘ</button>
            </div>
          </div>;
        })}</div>
        {!rows.length && <p className="forge-empty">{slotFilter || rarityFilter ? "No spare gear matches these filters." : "Your spare equipment will appear here."}</p>}
        {lockedCount > 0 && <p className="small" data-testid="forge-locked-count">{lockedCount} locked {lockedCount === 1 ? "copy" : "copies"} excluded for this slot and rarity.</p>}
      </section>
      {discovery && <p className="small muted">Legendary Precision, Tempo and Bulwark pieces for this slot enter the Forge at character level {discovery.minFindLevel}.</p>}
      <section className="forge-bulk" aria-label="Bulk Forge">
        <label className="bulk-forge-target">Target rarity<select value={target} onChange={e => setTarget(e.target.value)}>{FORGE_V1.rarities.slice(1).map(r => <option key={r} value={r}>{rarityName(r)}</option>)}</select></label>
        <button className="btn" onClick={() => { setError(""); setBatch(previewForgeBatch(profile, content, FORGE_V1, { mode: "target", tier: target }, DEV_TOOLS)); }}>Forge Up To {rarityName(target)}</button>
      </section>
      {!!profile.forgeScrap && <button className="btn" onClick={async () => {
        const r = await session.exchangeScrap(profile.forgeScrap!);
        setBatchResult(r.ok ? "Scrap exchanged." : r.error);
      }}>Exchange {profile.forgeScrap} Forge Scrap for {profile.forgeScrap} Gold</button>}
      {batchResult && <p role="status">{batchResult}</p>}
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
