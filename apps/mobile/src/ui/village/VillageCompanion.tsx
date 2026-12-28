import { memo, useEffect, useState } from "react";
import type { Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { equippedStyle } from "../components/Collection";
import { companionCues, type Reaction } from "./companionCues";
import { lanternSpirits, tonicArt } from "./lanternArt";
import "../../styles/village-shops.css";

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

export function VillageCompanion({ profile }: { profile: Profile }) {
  const id = equippedStyle(profile, "familiar")?.id;
  if (!id || !isSpirit(id)) return null;
  return <LanternSprite id={id} />;
}

export function AdventureCompanion({ profile }: { profile: Profile }) {
  const id = equippedStyle(profile, "familiar")?.id;
  const [reaction, setReaction] = useState<Reaction | null>(null);
  useEffect(() => {
    if (!id || !isSpirit(id)) return;
    const read = companionCues(setReaction);
    return session.onFrame(frame => {
      if (!document.hidden) read(frame);
    });
  }, [id]);
  if (!id || !isSpirit(id)) return null;
  return <span className="trail-companion" data-reaction={reaction} aria-hidden="true"
    onAnimationEnd={event => { if (event.target === event.currentTarget) setReaction(null); }}>
    <LanternSprite id={id} />
  </span>;
}
