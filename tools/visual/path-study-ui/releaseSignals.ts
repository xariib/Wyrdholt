import type { CombatEvent } from "@emberbound/shared-types";
import { isFinisher, type FinisherId } from "../path-study-art/glyphs";

export interface Release { id: FinisherId; ready: boolean }
// Playback needs only the current event stream and clock, including in the isolated study.
interface CombatFrame { fight: { events?: readonly CombatEvent[] | null } | null; elapsedMs: number }
export function readReleases(show: (value: Release | null) => void) {
  let fight: CombatFrame["fight"] = null, index = 0, last = -1;
  let shown: Release | null = null, expires = 0;
  return (frame: CombatFrame) => {
    const current = frame.fight, time = frame.elapsedMs;
    let value = shown;
    if (fight !== current || time < last) {
      fight = current;
      index = 0;
      value = null;
    }
    const events = current?.events;
    while (events && index < events.length && events[index]!.t <= time) {
      const e = events[index++]!;
      if (e.type === "end") value = null;
      if (e.tgt !== "hero" || !isFinisher(e.status)) continue;
      if (e.type === "status") {
        value = { id: e.status, ready: true };
        expires = Infinity;
      } else if (e.type === "status_end") {
        value = e.reason === "release" ? { id: e.status, ready: false } : null;
        expires = e.t + 850;
      }
    }
    if (time >= expires) value = null;
    if (shown !== value) show(shown = value);
    last = time;
  };
}
