import { useEffect, useRef, useState } from "react";
import { riftWindowAt, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { adventureGoals, type AdventureGoal } from "../adventureModel";
import { SpriteImage } from "./icons";

const shortName = { trials: "Trial", hunts: "Hunt", rifts: "Rift" };

export function AdventureGoals({ profile, active, onOpen }: {
  profile: Profile; active: boolean; onOpen: (section: AdventureGoal["section"]) => void;
}) {
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const starting = useRef(false);
  const reset = riftWindowAt(Math.max(now, profile.clock.lastSettledWallMs)).endsAtMs;
  useEffect(() => {
    if (!active) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = setTimeout(refresh, Math.max(1, reset - Date.now() + 1));
    document.addEventListener("visibilitychange", refresh);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [active, reset]);
  const goals = adventureGoals(profile, session.content, now);
  async function open(goal: AdventureGoal) {
    if (starting.current) return;
    setError("");
    if (goal.start) {
      starting.current = true;
      try {
        const result = await session.startBoss(1, false, goal.boss.id);
        if (!result.ok) { setError(result.error); return; }
      } catch {
        setError("Could not start the challenge. Try again.");
        return;
      } finally { starting.current = false; }
    }
    onOpen(goal.section);
  }
  if (!goals.length) return null;
  return <div className="adventure-goals" role="group" aria-label="Adventure goals and activities">
    {goals.map((goal, i) => <button key={goal.boss.id} type="button" className={i === 0 ? "goal-primary" : "goal-shortcut"}
      aria-label={`${goal.start ? "Enter" : "View"} ${goal.boss.name} · ${goal.detail}${goal.requirement && goal.requirement !== goal.detail ? " · " + goal.requirement : ""}`}
      onClick={() => void open(goal)}>
      <span className="goal-portrait" aria-hidden="true"><SpriteImage name={goal.boss.sprite} /></span>
      {i === 0 ? <span className="goal-copy"><strong>{goal.boss.name}</strong><small>{goal.detail}</small></span> : <small>{shortName[goal.section]}</small>}
      {i === 0 && <span className="goal-arrow" aria-hidden="true">›</span>}
    </button>)}
    {error && <span className="goal-error small" role="alert">{error}</span>}
  </div>;
}
