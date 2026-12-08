import type { ItemDef, SlotId } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon } from "./icons";

interface ForgeRecipeProps {
  slot: SlotId;
  rarity: string;
  outputRarity: string;
  count: number;
  gold: number;
  materials: { id: number; item: ItemDef }[];
  onRemove: (id: number) => void;
}

export function ForgeRecipe({ slot, rarity, outputRarity, count, gold, materials, onRemove }: ForgeRecipeProps) {
  const { content } = session;
  return <section className="forge-recipe" aria-label="Fusion recipe">
    <div className="forge-inputs">
      <div className="row spread small"><strong>{content.rarity(rarity).name} materials</strong>
        <span aria-live="polite" aria-label="Selected materials">{materials.length} / {count}</span></div>
      <div className="forge-sockets">
        {Array.from({ length: count }, (_, index) => {
          const copy = materials[index];
          return copy ? <button type="button" className="forge-socket" key={copy.id} title={`Remove ${copy.item.name} #${copy.id}`}
            aria-label={`Remove ${copy.item.name} #${copy.id}`} onClick={() => onRemove(copy.id)}>
            <ItemIcon item={copy.item} icon={copy.item.icon} rarityColor={rarityColor(content, rarity)} size={36} />
            <span aria-hidden="true">−</span>
          </button> : <span className="forge-socket vacant" key={`empty-${index}`} aria-hidden="true">+</span>;
        })}
      </div>
    </div>
    <b className="forge-arrow" aria-hidden="true">→</b>
    <div className="forge-output">
      <span className="forge-output-frame" title="Item revealed at review" aria-hidden="true"
        style={{ borderColor: rarityColor(content, outputRarity) }}>?</span>
      <strong>{content.rarity(outputRarity).name}</strong><span>{SLOT_LABELS[slot]}</span>
      <span className="bulk-cost"><i className="coin" aria-hidden="true" />{gold.toLocaleString()} Gold</span>
    </div>
  </section>;
}
