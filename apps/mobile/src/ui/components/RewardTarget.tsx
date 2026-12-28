import { useState } from "react";
import { activeBossAttempt, bossProgress, selectedTarget, targetOdds, targetsFor, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { GameSymbol } from "./GameSymbol";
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
  const guarantee = remaining === 1 ? "Guaranteed next roll" : `Guaranteed within ${remaining} rolls`;
  return <section className="reward-target" aria-label="Target reward">
    <details>
      <summary aria-label={`Target reward · ${item.name} · ${chanceBp / 100}% next roll · ${guarantee}`}>
        <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={40} />
        <span className="target-guarantee">
          <strong>{item.name}</strong>
          <progress aria-label={`Guaranteed drop for ${item.name}`} aria-valuetext={guarantee} value={maximum - remaining} max={maximum} />
          <small className="symbol-row"><GameSymbol name="target" />{chanceBp / 100}% next roll</small>
        </span>
      </summary>
      <div className="stack target-info">
        {choices.length > 1 && <label>Target reward<select value={item.id} onChange={async e => {
          const result = await session.selectTarget(source, e.target.value); setMessage(result.ok ? "" : result.error);
        }}>{choices.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>}
        <div className="small">{guarantee} · {zone ? `Elite ${item.signature.minTier} or zone boss` : `Tier ${item.signature.minTier}+ wins`}{history?.copies ? ` · ${history.copies} acquired · Repeat guarantee` : ""}</div>
        {item.effect && <p className="small muted"><b>{item.effect.name}</b> · {item.effect.description}</p>}
        {!zone && repeatTier > 0 && <button className="btn" disabled={!!activeBossAttempt(profile)} onClick={async () => {
          const result = await session.startBoss(repeatTier, false, source, item.id); setMessage(result.ok ? "" : result.error);
        }}>Farm tier {repeatTier} until target drops</button>}
        {message && <span role="alert">{message}</span>}
      </div>
    </details>
  </section>;
}
