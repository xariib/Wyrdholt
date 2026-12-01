import { useState } from "react";
import { activeBossAttempt, bossProgress, selectedTarget, targetOdds, targetsFor, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";

export function RewardTarget({ profile, source }: { profile: Profile; source: string }) {
  const [message, setMessage] = useState("");
  const content = session.content, cls = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const item = selectedTarget(profile, content, source, cls);
  if (!item?.signature) return null;
  const choices = targetsFor(content, source, cls);
  const history = profile.discoveries?.[item.id];
  const { chanceBp, remaining } = targetOdds(item.signature, history?.misses ?? 0, history?.copies ?? 0);
  const zone = content.zones.has(source), progress = bossProgress(profile, source);
  const repeatTier = content.hunts.has(source) ? (progress?.huntCompletedWeek === undefined ? 0 : 1) : progress?.highestClearedTier ?? 0;
  return <section className="stack reward-target" aria-label="Target reward">
    {choices.length > 1 ? <label>Target reward<select value={item.id} onChange={async e => {
      const result = await session.selectTarget(source, e.target.value); setMessage(result.ok ? "" : result.error);
    }}>{choices.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label> : <strong>{item.name}</strong>}
    <div className="small">{item.effect?.description}</div>
    <div className="small">{zone ? "Elite 15 and the zone boss count" : "Victories at tier 1 and above count"} · {remaining === 1 ? "Guaranteed on your next clear." : "Next clear: " + chanceBp / 100 + "% · Guaranteed within " + remaining + " more clears."}</div>
    {!!history?.copies && <span className="small muted">{history.copies} acquired · Repeat-copy guarantee active.</span>}
    {!zone && repeatTier > 0 && <button className="btn" disabled={!!activeBossAttempt(profile)} onClick={async () => {
      const result = await session.startBoss(repeatTier, false, source, item.id); setMessage(result.ok ? "" : result.error);
    }}>Farm tier {repeatTier} until target drops</button>}
    {message && <span role="alert">{message}</span>}
  </section>;
}
