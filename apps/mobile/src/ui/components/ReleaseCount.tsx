import type { Release } from "../../game/releaseSignals";
import { finisherIcon, isFinisher, type FinisherId } from "../../art/finisherGlyphs";
import "../../styles/releases.css";

function label(id: FinisherId) {
  return id.slice("finisher_".length).split("_").map(w => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}

export function ReleaseBadge({ release, compact }: {release: Release; compact: boolean}) {
  const name = label(release.id);
  return <div role="status" className="release-badge" data-ready={release.ready} data-compact={compact}
    aria-label={name + (release.ready ? " ready on next attack" : " released")}>
    <img alt="" width="24" height="24" className="pixelated" src={finisherIcon(release.id)} />
    {!compact && <strong>{name}</strong>}
    <span>{release.ready ? "Next hit" : "Fired"}</span>
  </div>;
}

export function ReleaseCount({ effects, trials }: {effects: { id: string; count: number }[]; trials: number}) {
  const result = effects.find(e => isFinisher(e.id));
  if (!result || !isFinisher(result.id)) return null;
  const name = label(result.id);
  const labelText = `${name} released ${result.count} ${result.count === 1 ? "time" : "times"} in ${trials} ${trials === 1 ? "fight" : "fights"}`;
  return <div className="release-count" role="group" aria-label={labelText}>
    <img alt="" width="20" height="20" className="pixelated" src={finisherIcon(result.id)}/>
    <span>{name}</span><b>×{result.count}</b>
  </div>;
}
