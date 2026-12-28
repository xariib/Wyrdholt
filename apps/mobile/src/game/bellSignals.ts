import type { CombatEvent, UniqueEnemyBehavior } from "@emberbound/shared-types";

// Count actual swings, never projected wall-clock intervals. A hit delay can
// move the next strike and cleanses can remove the burn before the first tick.
export function bellSignals(rule: UniqueEnemyBehavior | undefined) {
  if (rule?.kind !== "knell") return;
  let blows = 0, remaining = 0;
  const { every, ticks } = rule;
  return (e: CombatEvent) => {
    if (e.type === "attack" && e.src === "e0") {
      blows = (blows + 1) % every;
      if (blows === every - 1) return { kind: "warning", blows, every } as const;
      if (blows && !remaining) return { kind: "swing", blows, every } as const;
    }
    if (e.type === "death" && e.actor === "e0") return { kind: "fall" } as const;
    if (e.status !== "death_knell" || e.tgt !== "hero") return;
    if (e.type === "status") {
      remaining = ticks;
      return { kind: "knell", remaining } as const;
    }
    if (e.type === "tick") {
      remaining = Math.max(0, remaining - 1);
      return { kind: "burn", remaining, lost: Number(e.eff) } as const;
    }
    if (e.type === "status_end" && remaining) {
      remaining = 0;
      return { kind: "cleanse" } as const;
    }
  };
}
