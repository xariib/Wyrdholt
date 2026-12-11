import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { ItemDef } from "@emberbound/shared-types";
import type { CombatRenderer } from "../../render/CombatRenderer";
import { session, type AdventureReward } from "../../game/session";
import { ItemIcon } from "./icons";
import { rarityColor } from "../format";

type Flight = { id: number; kind: "gold" | "xp" | "gear"; style: CSSProperties; item?: ItemDef };

export function AdventureLoot({ renderer }: { renderer: RefObject<CombatRenderer | null> }) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const sequence = useRef(0);
  useEffect(() => {
    let pending = 0;
    const clear = () => { cancelAnimationFrame(pending); setFlights([]); };
    document.addEventListener("visibilitychange", clear);
    function launch(reward: AdventureReward, [x, y]: [number, number]) {
      const batch: Flight[] = [];
      function add(kind: Flight["kind"], item?: ItemDef) {
        const target = document.querySelector<HTMLElement>(`[data-loot-target="${kind}"]`)?.getBoundingClientRect();
        if (!target?.width) return;
        const dx = Math.round(target.left + target.width / 2) - x;
        const dy = Math.round(target.top + target.height / 2) - y;
        const style = { left: x, top: y, "--dx": dx + "px", "--dy": dy + "px",
          "--arc": (batch.length % 2 ? 18 : -16) + "px", animationDelay: batch.length * 38 + "ms" } as CSSProperties;
        batch.push({ id: ++sequence.current, kind, style, item });
      }
      if (reward.gold > 0) add("gold");
      if (reward.xp > 0) add("xp");
      for (const item of reward.items.slice(0, 3)) add("gear", item);
      if (batch.length) setFlights(previous => [...previous, ...batch].slice(-12));
    }
    const unsubscribe = session.onAdventureReward(reward => {
      if (document.hidden) return;
      const from = renderer.current?.rewardOrigin(reward.fight);
      if (!from) return;
      // Capture the defeated actor now. Measure the counters after React paints the awarded balances.
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => launch(reward, from));
    });
    return () => { unsubscribe(); cancelAnimationFrame(pending); document.removeEventListener("visibilitychange", clear); };
  }, [renderer]);
  return flights.length ? createPortal(<div className="loot-flights" aria-hidden="true">
    {flights.map(f => <span key={f.id} className={`loot-flight loot-${f.kind}`} style={f.style}
      onAnimationEnd={() => setFlights(previous => previous.filter(other => other.id !== f.id))}>
      {f.item ? <ItemIcon item={f.item} icon={f.item.icon} rarityColor={rarityColor(session.content, f.item.rarity)} size={22} /> : <i />}
    </span>)}
  </div>, document.body) : null;
}
