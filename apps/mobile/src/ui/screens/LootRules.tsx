import { useState } from "react";
import { forgeGoldCost, previewLootCleanup, type LootAction, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { number } from "../format";

export function LootRules({ profile }: { profile: Profile }) {
  const content = session.content;
  const config = content.snapshot.forgeConfig!;
  const [quote, setQuote] = useState<ReturnType<typeof previewLootCleanup> | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function change(rarity: string, action: LootAction) {
    setSaving(true);
    setQuote(null);
    const result = await session.saveLootRule({ type: "setLootRule", rarity, action });
    setMessage(result.ok ? "Loot rule saved." : result.error);
    setSaving(false);
  }
  async function confirm() {
    if (!quote) return;
    setSaving(true);
    const result = await session.saveLootRule({ type: "applyLootCleanup", key: quote.key });
    setMessage(result.ok ? `Cleanup saved. Salvaged ${number(quote.salvaged)} · Merged ${number(quote.materials)} into ${number(quote.merges)}.` : result.error);
    setQuote(null);
    setSaving(false);
  }
  return <details className="menu-disclosure loot-rules">
    <summary>Loot rules</summary>
    <p className="small muted">New drops · Includes offline loot · Keep turns a rule off.</p>
    <div className="loot-rule-list">{content.raritiesByOrder.map(rarity => {
      const recipe = config.recipes[rarity.id];
      const action = profile.lootRules?.[rarity.id]?.action ?? "keep";
      return <div key={rarity.id}>
        <label><span><i style={{ backgroundColor: rarity.color }} />{rarity.name}</span>
          <select aria-label={rarity.name + " loot rule"} disabled={saving} value={action}
            onChange={event => void change(rarity.id, event.target.value as LootAction)}>
            <option value="keep">Keep</option><option value="salvage">Auto-salvage</option>
            {recipe && <option value="merge">Auto-merge</option>}
          </select>
        </label>
        {action === "merge" && recipe && <small>{recipe.count} of one slot · {number(forgeGoldCost(profile, recipe.gold))} Gold per merge</small>}
      </div>;
    })}</div>
    <details className="guide-note small"><summary>Rewards &amp; protected gear</summary>
      <p>Salvage grants Gold and Forge Scrap. Merge uses unlocked recipes and keeps the result.</p>
      <p>Protected gear includes equipped, queued, saved, locked and crafted items, plus special rewards.</p>
    </details>
    <button className="btn block" disabled={saving || !profile.lootRules} onClick={() => {
      const next = previewLootCleanup(profile, content);
      setQuote(next.salvaged || next.merges ? next : null);
      setMessage(next.salvaged || next.merges ? "" : "No eligible copies for these rules.");
    }}>Preview inventory cleanup</button>
    {quote && <section className="stack" aria-label="Inventory cleanup preview">
      <strong>{content.classDef(profile.character.activeClassId).name} inventory</strong>
      <span>Salvage {number(quote.salvaged)} · +{number(quote.earned)} Gold · +{number(quote.scrap)} Scrap</span>
      <span>Merge {number(quote.materials)} into {number(quote.merges)} · {number(quote.spent)} Gold cost</span>
      <div className="gear-copy-actions"><button className="btn gold" disabled={saving} onClick={() => void confirm()}>Confirm cleanup</button>
        <button className="btn ghost" onClick={() => setQuote(null)}>Cancel</button></div>
    </section>}
    {message && <p className="small" role="status">{message}</p>}
  </details>;
}
