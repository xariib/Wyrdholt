import { useSyncExternalStore } from "react";
import { legendView, type Profile } from "@emberbound/game-core";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { LegendSeal } from "../screens/Legends";
import "../../styles/menu-destinations.css";

const places = [
  ["library", "The Grand Library"], ["elder", "Elder Arms"],
  ["legends", "Legendary Encounters"], ["village", "Village"],
] as const;
type Place = typeof places[number][0];

export function MenuDestinations({ profile, open }: { profile: Profile; open: (place: Place) => void }) {
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const next = legendView(profile);
  return <div className="destinations" role="group" aria-label="Places" data-quiet={quiet}>
    {places.map(([id, title]) => <button key={id} className="btn menu-encyclopedia"
      data-place={id} onClick={() => open(id)}
      aria-label={id === "legends" && next.pending > 0 ? title + " · " + next.pending + " waiting" : title}>
      <i className="place-view" aria-hidden="true" />
      {id === "legends" && next.pending > 0 &&
        <span className="place-count"><LegendSeal id={next.id ?? 0}/>{next.pending}</span>}
      <b>{title}</b>
    </button>)}
  </div>;
}
