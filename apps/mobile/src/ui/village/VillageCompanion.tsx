import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { COMPANION_IDS, type CompanionId, type Profile } from "@emberbound/game-core";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { session } from "../../game/session";
import { equippedStyle } from "../components/Collection";
import { companionCues, type Reaction } from "./companionCues";
import { lanternSpirits, tonicArt } from "./lanternArt";
import "../../styles/village-shops.css";
import "../../styles/companions.css";

export type SpiritId = keyof typeof lanternSpirits;

export function isSpirit(id: string): id is SpiritId {
  return Object.prototype.hasOwnProperty.call(lanternSpirits, id);
}

export const LanternSprite = memo(function LanternSprite({ id }: { id: SpiritId | "tonic" }) {
  const spirit = id === "tonic" ? undefined : lanternSpirits[id];
  return <svg className="lantern-sprite" viewBox="0 0 20 20" shapeRendering="crispEdges"
    data-motion={spirit?.motion} data-spirit={id} aria-hidden="true">
    {(spirit?.art ?? tonicArt).map(({ ink, color, path }) =>
      <path fill={color} d={path} key={ink} data-ink={ink} />)}
  </svg>;
});

// Eight held poses per companion, with the feet aligned on row 28.
const pace = [150, 160, 185, 160, 120, 165, 155, 130, 165, 145, 185, 145];
export const TrailSprite = memo(function TrailSprite({ id, still }: { id: CompanionId; still?: boolean }) {
  const row = COMPANION_IDS.indexOf(id);
  if (row < 0) return null;
  return <span aria-hidden="true" className="trail-sprite" data-companion={id} data-still={still}
    style={{ backgroundPositionY: (row * 100 / (COMPANION_IDS.length - 1)) + "%", animationDuration: pace[row]! * 8 + "ms" }} />;
});

export function VillageCompanion({ profile }: { profile: Profile }) {
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  if (profile.town?.active) return <TrailSprite id={profile.town.active} still={quiet} />;
  const id = equippedStyle(profile, "familiar")?.id;
  if (!id || !isSpirit(id)) return null;
  return <LanternSprite id={id} />;
}

export function AdventureCompanion({ profile }: { profile: Profile }) {
  const active = profile.town?.active;
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const id = equippedStyle(profile, "familiar")?.id;
  const [reaction, setReaction] = useState<Reaction | null>(null);
  useEffect(() => {
    if (quiet || (!active && (!id || !isSpirit(id)))) return;
    const read = companionCues(setReaction);
    return session.onFrame(frame => {
      if (!document.hidden) read(frame);
    });
  }, [id, active, quiet]);
  const sprite = active ? <TrailSprite id={active} still={quiet} /> : id && isSpirit(id) ? <LanternSprite id={id} /> : null;
  if (!sprite) return null;
  return <span className="trail-companion" data-reaction={quiet ? null : reaction} data-trail={active} aria-hidden="true"
    onAnimationEnd={event => { if (event.target === event.currentTarget) setReaction(null); }}>
    {sprite}
  </span>;
}
