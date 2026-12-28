import { createContext, useContext } from "react";
import type { SparringTarget } from "@emberbound/game-core";

export const TrainingDestination = createContext<((target?: SparringTarget) => void) | null>(null);

export function TrainingLink({ target, compact }: { target?: SparringTarget; compact?: boolean }) {
  const open = useContext(TrainingDestination);
  if (!open) return null;
  return <button className="btn training-link" aria-label="Training Grounds" onClick={() => open(target)}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="10" r="8" /><circle cx="12" cy="10" r="4" />
      <path d="M12 9v2M8 17l-3 5m11-5 3 5" />
    </svg>
    {compact ? "Practice" : "Training Grounds"}
  </button>;
}
