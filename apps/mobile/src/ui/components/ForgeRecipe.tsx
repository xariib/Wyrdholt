import type { SlotId, ItemDef } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { rarityColor, SLOT_LABELS } from "../format";
import { EmptySlotIcon, ItemIcon } from "./icons";
import { MenuBackdrop } from "./MenuArt";

interface ForgeRecipeProps {
  slot: SlotId;
  classId: string;
  rarity: string;
  outputRarity: string;
  output?: ItemDef;
  count: number;
  gold: number;
  materials: { id: number; item: ItemDef }[];
  onRemove: (id: number) => void;
}

export function ForgeRecipe({ slot, classId, rarity, outputRarity, output, count, gold, materials, onRemove }: ForgeRecipeProps) {
  const { content } = session;
  const complete = materials.length === count;
  return <section className="forge-recipe" aria-label="Fusion recipe" data-complete={complete}>
    <div className="forge-output">
      <MenuBackdrop scene="armory" />
      <span className="forge-output-frame" style={{ borderColor: rarityColor(content, output?.rarity ?? outputRarity) }}>
        {output ? <ItemIcon item={output} icon={output.icon} rarityColor={rarityColor(content, output.rarity)} size={58} />
          : <EmptySlotIcon slot={slot} classId={classId} />}
      </span>
      <div>
        <span className="slot-label">Fusion result</span>
        <h3>{output?.name ?? `${content.rarity(outputRarity).name} ${SLOT_LABELS[slot]}`}</h3>
        {output && <span className="forge-output-type">{content.rarity(output.rarity).name} · {SLOT_LABELS[slot]}</span>}
        <span className="bulk-cost"><i className="coin" aria-hidden="true" />{gold.toLocaleString()} Gold</span>
      </div>
    </div>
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
  </section>;
}
