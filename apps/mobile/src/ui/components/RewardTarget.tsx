import { useState } from "react";
import { activeBossAttempt, bossProgress, selectedTarget, targetOdds, targetsFor, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { ItemIcon } from "./icons";
import { rarityColor } from "../format";

export function RewardTarget({ profile, source }: { profile: Profile; source: string }) {
  const [message, setMessage] = useState("");
  const content = session.content, cls = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const item = selectedTarget(profile, content, source, cls);
  if (!item?.signature) return null;
  const choices = targetsFor(content, source, cls);
  const history = profile.discoveries?.[item.id];
  const { chanceBp, remaining } = targetOdds(item.signature, history?.misses ?? 0, history?.copies ?? 0);
  const maximum = targetOdds(item.signature, 0, history?.copies ?? 0).remaining;
  const zone = content.zones.has(source), progress = bossProgress(profile, source);
  const repeatTier = content.hunts.has(source) ? ((progress?.huntCompletedDay ?? progress?.huntCompletedWeek) === undefined ? 0 : 1) : progress?.highestClearedTier ?? 0;
  return <section className="stack reward-target" aria-label="Target reward">
    <div className="target-weapon"><ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={40} />
    {choices.length > 1 ? <label>Target reward<select value={item.id} onChange={async e => {
      const result = await session.selectTarget(source, e.target.value); setMessage(result.ok ? "" : result.error);
    }}>{choices.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label> : <strong>{item.name}</strong>}
    </div>
    <div className="target-guarantee">
      <div className="row spread small"><strong>{chanceBp / 100}% next clear</strong>
        <span>{remaining === 1 ? "Guaranteed next clear" : `Guaranteed within ${remaining} clears`}</span></div>
      <progress aria-label={`Guaranteed drop for ${item.name}`} aria-valuetext={`Guaranteed within ${remaining} eligible clears`} value={maximum - remaining} max={maximum} />
      <div className="small muted">{zone ? "Elite 15 or zone boss" : "Tier 1+ wins"}{history?.copies ? ` · ${history.copies} acquired · Repeat guarantee` : ""}</div>
    </div>
    {item.effect && <details className="target-effect" key={item.id}><summary>{item.effect.name}</summary><p className="small">{item.effect.description}</p></details>}
    {!zone && repeatTier > 0 && <button className="btn" disabled={!!activeBossAttempt(profile)} onClick={async () => {
      const result = await session.startBoss(repeatTier, false, source, item.id); setMessage(result.ok ? "" : result.error);
    }}>Farm tier {repeatTier} until target drops</button>}
    {message && <span role="alert">{message}</span>}
  </section>;
}
