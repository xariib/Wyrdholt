import type { SoloBossDef } from "@emberbound/shared-types";
import { zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { MenuBackdrop } from "./MenuArt";
import { SpriteImage } from "./icons";

export function HuntPortrait({ boss, selected, status, badge, onSelect }: {
  boss: SoloBossDef; selected: boolean; status?: string; badge?: string; onSelect: () => void;
}) {
  return <button type="button" className="hunt-portrait quarry-heading" aria-pressed={selected}
    aria-label={status ? boss.name + ", " + status : boss.name} onClick={onSelect}>
    <MenuBackdrop scene={zoneScenery(session.content.zone(boss.unlockZoneId))} />
    <span className="hunt-figure" aria-hidden="true"><SpriteImage name={boss.sprite} portrait /></span>
    <strong>{boss.name}</strong>{badge && <span className="hunt-check" aria-hidden="true">{badge}</span>}
  </button>;
}
