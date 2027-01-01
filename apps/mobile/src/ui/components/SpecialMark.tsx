import type { ItemDef } from "@emberbound/shared-types";
import { specialMark } from "./specialGear";
import "../../styles/special-marks.css";

export { specialMark };

export function specialLabel(item: ItemDef) {
  const mark = specialMark(item);
  return mark ? mark.kind + " · " + mark.name : undefined;
}

export function SpecialName({ item, detailed, showEffect }: { item: ItemDef; detailed?: boolean; showEffect?: boolean }) {
  const mark = specialMark(item);
  if (!mark) return null;
  const effect = showEffect && mark.kind !== "Power" && item.effect?.name;
  // Avoid repeating a source already in the item title or power name.
  const source = effect && (item.name.includes(mark.name) || effect.includes(mark.name)) ? "" : mark.name;
  return <span className="special-name" style={{ color:mark.color }}>
    {detailed && mark.kind !== "Power" && mark.kind + " · "}{source}
    {effect && <span className="inspect-effect-name">{source && " · "}{effect}</span>}
  </span>;
}

/** Pointed silver enamel distinguishes provenance from the square brass set crest. */
export function SpecialMark({ item }: { item: ItemDef }) {
  const mark = specialMark(item);
  if (!mark) return null;
  const label = mark.kind + " · " + mark.name;
  return <svg className="special-mark" viewBox="0 0 20 22" role="img" aria-label={label} focusable="false">
    <title>{label}</title>
    <path fill="#0b0e18" d="M0 0h20v14l-4 5-6 3-6-3-4-5z"/>
    <path fill="#8c9aad" d="M1 1h18v12l-4 5-5 2-5-2-4-5z"/>
    <path fill="#edf6fb" d="M1 1h17l-2 2H3v9l3 5-5-4z"/>
    <path fill="#111928" d="M3 3h14v10l-3 3-4 2-4-2-3-3z"/>
    <path className="special-symbol" transform="translate(4 4)" fill={mark.color} fillRule="evenodd" d={mark.path}/>
  </svg>;
}
