import { createContext, useContext } from "react";

export const BeaconDestination = createContext<((zoneId?: string) => void) | null>(null);

export function BeaconLink({ zoneId }: { zoneId: string }) {
  const open = useContext(BeaconDestination);
  if (!open) return null;
  return <button className="btn beacon-link" onClick={() => open(zoneId)}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M5 13h14l-4 4 2 5H7l2-5zM10 10Q6 7 12 2q-1 4 3 5l1-2q3 4-1 5" />
    </svg>
    Beacons
  </button>;
}
