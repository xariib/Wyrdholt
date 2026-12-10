import type { CSSProperties } from "react";
import type { ItemDef } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon } from "./icons";

interface ForgeRecipeProps {
  materials: { id: number; item: ItemDef }[];
  required: number;
  outputRarity: string;
  output?: ItemDef;
  onInspect: (item: ItemDef) => void;
}

export function ForgeRecipe({ materials, required, outputRarity, output, onInspect }: ForgeRecipeProps) {
  const { content } = session;
  const material = materials.at(-1)!.item;
  const other = materials.find(copy => copy.item.id !== material.id)?.item;
  const sourceColor = rarityColor(content, material.rarity);
  const resultColor = rarityColor(content, output?.rarity ?? outputRarity);
  const result = <>
    <span className="forge-glyph" style={{ "--metal": resultColor } as CSSProperties}>
      {output ? <ItemIcon item={output} icon={output.icon} rarityColor={resultColor} size={56} />
        : <span className="forge-unknown" aria-hidden="true">?</span>}
    </span>
    <strong>{output?.name ?? `${content.rarity(outputRarity).name} ${SLOT_LABELS[material.slot]}`}</strong>
  </>;
  return <section className="forge-equation" aria-label="Fusion recipe">
    <button className="forge-piece" type="button" onClick={() => onInspect(material)} aria-label={`Inspect material ${material.name}`}>
      <span className="forge-glyph" style={{ "--metal": sourceColor } as CSSProperties}>
        {other && <span className="forge-underlay" aria-hidden="true"><ItemIcon item={other} icon={other.icon} rarityColor={sourceColor} size={40} /></span>}
        <ItemIcon item={material} icon={material.icon} rarityColor={sourceColor} size={56} />
      </span>
      <strong>{material.name}</strong>
    </button>
    <div className="forge-link">
      <span aria-live="polite" aria-label="Selected materials">{materials.length} / {required}</span>
      <i aria-hidden="true" />
    </div>
    {output ? <button className="forge-piece forge-output" onClick={() => onInspect(output)} aria-label={`Inspect ${output.name}`}>{result}</button>
      : <div className="forge-piece forge-output">{result}</div>}
  </section>;
}
