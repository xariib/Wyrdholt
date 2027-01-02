import { RELIC_IDS, RUNE_IDS, RUNES, socketCapacity, type RuneId } from "@emberbound/game-core";
import type { ItemDef, ItemInstance } from "@emberbound/shared-types";
import "../../styles/runestones.css";

export function LoreIcon({ index, large = false }: { index: number; large?: boolean }) {
  const size = large ? 48 : 24;
  return <i className="lore-icon" aria-hidden="true" style={{
    width: size, height: size, backgroundSize: (30 * size) + "px " + size + "px", backgroundPositionX: -index * size,
  }}/>;
}
export const RELIC_OFFSET = RUNE_IDS.length;
export const WORD_OFFSET = RELIC_OFFSET + RELIC_IDS.length;

export function socketLabel(item: ItemDef, copy: ItemInstance) {
  const max = socketCapacity(item, copy);
  if (!max) return "";
  const names = copy.runes?.map(id => RUNES[id].name) ?? [];
  return [names.length + "/" + max + " sockets filled", ...names].join(", ");
}

function dot(rune?: RuneId) {
  return rune ? RUNE_IDS.indexOf(rune)+1 : 0;
}

export function Sockets({ item, copy }: { item: ItemDef; copy: ItemInstance }) {
  const max = socketCapacity(item, copy);
  return max ? <span className="gear-sockets" role="img" aria-label={socketLabel(item,copy)}>
    {Array.from({ length: max }, (_, i) =>
      <i key={i} style={{ backgroundPositionX: -8 * dot(copy.runes?.[i]) }}/>)}
  </span> : null;
}
