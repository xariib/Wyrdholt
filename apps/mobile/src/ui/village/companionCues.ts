import type { CombatFrame } from "../../game/session";

export type Reaction = "flinch" | "cheer" | "duck";

// Read the same combat clock as the stage. Mounting after an absence, seeking
// or seeing a previous result must not replay old hits.
export function companionCues(show: (reaction: Reaction) => void) {
  let fight: CombatFrame["fight"] = null;
  let cursor = 0, last = 0, cooldown = 0;
  return (frame: CombatFrame) => {
    const current = frame.fight ?? frame.lastFight;
    if (!current?.events) {
      fight = null;
      return;
    }
    const time = frame.fight ? frame.elapsedMs : current.summary.durationMs;
    const changed = fight !== current;
    if (changed || time < last) {
      fight = current;
      cursor = 0;
      cooldown = 0;
    }
    const live = changed ? !!frame.fight && time < 400 : time >= last && time - last < 400;
    last = time;
    let response: Reaction | undefined;
    while (cursor < current.events.length && current.events[cursor]!.t <= time) {
      const event = current.events[cursor++]!;
      if (!live) continue;
      if (event.type === "end") response = event.outcome === "victory" ? "cheer" : "duck";
      if (event.type !== "hit" || event.t < cooldown) continue;
      if (event.src === "hero" && event.crit === 1) response = "cheer";
      if (event.tgt === "hero" && Number(event.eff) > 0) response = "flinch";
    }
    if (response) {
      cooldown = time + 900;
      show(response);
    }
  };
}
