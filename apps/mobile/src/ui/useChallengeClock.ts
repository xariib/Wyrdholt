import { useEffect, useState } from "react";
import { riftWindowAt } from "@emberbound/game-core";

/** Refresh an open challenge roster at UTC midnight and when returning to the app. */
export function useChallengeClock(lastSettledMs: number, active = true): number {
  const [now, setNow] = useState(Date.now);
  const atMs = Math.max(lastSettledMs, now);
  const reset = riftWindowAt(atMs).endsAtMs;
  useEffect(() => {
    if (!active) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = setTimeout(refresh, Math.max(1, Math.min(86_400_000, reset - Date.now() + 1)));
    document.addEventListener("visibilitychange", refresh);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [active, reset]);
  return atMs;
}
