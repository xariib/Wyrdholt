import type { EnemyArchetypeDef } from "@emberbound/shared-types";
import type { CombatFrame } from "../../game/session";
import { AbilityIcon } from "./AbilityIcon";

type RootHeal = NonNullable<EnemyArchetypeDef["rootHeal"]>;
type Phase = "intro" | "casting" | "heal" | "cut" | "fallen";
export interface RootMoment {
  phase: Phase;
  text: string;
  detail: string;
  progress?: number;
}

// Consume only the played part of the log, including cancellations on the same
// millisecond. A seek or Channel Mana replacement rebuilds the visible state.
export function rootPlayback(show: (moment: RootMoment | null) => void) {
  let fight: CombatFrame["fight"] = null, cursor = 0, elapsed = -1;
  let current: RootMoment | null = null, until = 0, castAt = 0;
  let skipped = false;
  function set(moment: RootMoment | null, end: number) {
    until = end;
    current = moment;
    show(moment);
  }
  return {
    skip() {
      if (current?.phase === "intro") {
        skipped = true;
        set(null, 0);
      }
    },
    draw(frame: CombatFrame) {
      const next = frame.fight;
      const rule = next?.setup.enemies[1]?.rootHeal;
      if (!next || !rule) {
        if (current) set(null, 0);
        fight = null;
        return;
      }
      const time = frame.elapsedMs;
      if (next !== fight || time < elapsed) {
        if (!fight || time < elapsed) skipped = false;
        fight = next;
        cursor = 0;
        const intro = !skipped && frame.run?.mode !== "farm" && time < 3600;
        set(intro ? { phase: "intro", text: "Elder Root", detail: "The Sproutling heals its guardian." } : null, 3600);
      }
      elapsed = time;
      const events = next.events;
      while (events && cursor < events.length && events[cursor]!.t <= time) {
        const e = events[cursor++]!;
        if (e.type === "end") {
          // A practice replay holds its final frame. Never invite the player to
          // finish a surviving add after the actual fight has already ended.
          set(null, 0);
        } else if (e.type === "status" && e.status === "root_pulse") {
          castAt = e.t;
          set({ phase: "casting", text: "Sproutling · Heal " + e.pulse + "/" + rule.pulseTimesMs.length,
            detail: "Elder Root", progress: 0 }, Number(e.until));
        } else if (e.type === "status_end" && e.status === "root_pulse" && current?.phase === "casting") {
          set(null, 0);
        } else if (e.type === "heal" && e.via === "root_pulse") {
          set({ phase: "heal", text: "Elder Root", detail: Number(e.eff) ? "+" + Number(e.eff) / 100 + " HP" : "Already at full HP" }, e.t + 1400);
        } else if (e.type === "death" && e.actor === "e0") {
          set({ phase: "fallen", text: "Elder Root fell", detail: "The Sproutling fights on" }, e.t + 1600);
        } else if (e.type === "death" && e.actor === "e1" && e.t <= rule.pulseTimesMs.at(-1)!) {
          set({ phase: "cut", text: "Roots severed", detail: "Healing stopped" }, e.t + 1600);
        }
      }
      if (!current) return;
      if (time >= until) return set(null, 0);
      if (current.phase === "casting") {
        const progress = 5 * Math.floor(20 * (time - castAt) / (until - castAt));
        const detail = (Math.ceil((until - time) / 100) / 10).toFixed(1) + "s";
        if (progress !== current.progress || detail !== current.detail) set({ ...current, progress, detail }, until);
      }
    },
  };
}

export function RootPulse({ moment, skip }: { moment: RootMoment; skip: () => void }) {
  const { phase, text, detail, progress } = moment;
  const intro = phase === "intro";
  return <div className="root-pulse" data-phase={phase}>
    <AbilityIcon id="root_pulse" />
    <div className="root-title">
      <strong role="status">{text}{phase === "casting" && <span className="sr-only"> on Elder Root in two seconds</span>}</strong>
      {progress === undefined ? <span>{detail}</span> :
        <progress value={progress} max="100" aria-label="Time until Elder Root heals" aria-valuetext={detail + " remaining"} />}
    </div>
    {intro && <button type="button" onClick={skip} aria-label="Skip Elder Root introduction">Skip</button>}
    {phase === "casting" && <b aria-hidden="true">{detail}</b>}
  </div>;
}

export function RootTactics({ rule, upcoming }: { rule: RootHeal; upcoming?: boolean }) {
  return <details className="guide-note small root-tactics">
    <summary><AbilityIcon id="root_pulse" /> {upcoming ? "Next · Elder Root" : "Elder Root · Stop the healing"}
      {upcoming && <small>Area hits reach its healer</small>}
    </summary>
    <p>At {rule.pulseTimesMs.map(t => t / 1000 + "s").join(", ")}, the Sproutling restores up to {rule.healBp / 100}% of Elder Root’s max HP. Watch for the {rule.telegraphMs / 1000}s warning.</p>
    <p>Hit both enemies with skills like Forked Shot to cut the roots. Or build Attack and focus down Elder Root before the next heal.</p>
  </details>;
}
