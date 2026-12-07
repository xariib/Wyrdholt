import { EncounterHeading } from "../components/MenuArt";
import { RewardTarget } from "../components/RewardTarget";
import { useState } from "react";
import { activeBossAttempt, bossProgress, findInstance, huntWeekAt, riftUnlocked, riftWindowAt, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { InspectableItem } from "../components/ItemInspection";
import { LockedChallenge } from "../components/LockedChallenge";
import { hp } from "../format";

const resetDate = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function Rifts({ profile }: { profile: Profile }) {
  const { content } = session;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [chosenClass, setClass] = useState(profile.pending?.activeClassId ?? profile.character.activeClassId);
  if (!riftUnlocked(profile)) return <section className="panel" aria-label="Rift Hunt">
    <LockedChallenge title="Rifts" requirement="Defeat the Greenfields stage 5 elite." />
  </section>;
  const now = Math.max(Date.now(), profile.clock.lastSettledWallMs);
  const window = riftWindowAt(now);
  const hunts = [...content.hunts.values()].filter(h => h.rift);
  const hunt = hunts.find(h => h.rift!.half === window.half)!;
  const next = hunts.find(h => h.rift!.half !== window.half)!;
  const state = bossProgress(profile, hunt.boss.id);
  const week = huntWeekAt(now);
  const claimed = state?.huntCompletedWeek === week;
  const attempted = state?.huntWeek === week && !state.active && !claimed ? state.lastResult : null;
  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const drop = claimed && state?.lastResult?.huntRewardId ? findInstance(profile, state.lastResult.huntRewardId) : undefined;
  const reward = drop ? content.item(drop.baseId) : claimed ? undefined : content.item(hunt.rewards[classId]!);
  const best = state?.riftBests?.[classId];
  const balance = profile.rift?.shards ?? 0;
  const selected = profile.rift?.equipped[chosenClass];
  const pending = profile.pending?.riftArts?.[chosenClass];
  const ends = resetDate.format(window.endsAtMs);
  async function act(action: () => ReturnType<typeof session.startBoss>, success = "") {
    setBusy(true);
    setMessage("");
    try {
      const result = await action();
      setMessage(result.ok ? result.queued ? "Art queued for the next fight." : success : result.error);
    } catch { setMessage("Could not save that action. Try again."); }
    finally { setBusy(false); }
  }
  return <>
    <section className="panel stack" aria-label="Rift Hunt">
      <EncounterHeading boss={hunt.boss} detail={claimed ? "Claimed" : "Open Rift"} />
      <p className="small">{window.half === 0 ? "Slow physical strikes and heavy armor. Try magic or armor piercing." : "Rapid magic attacks. Try retaliation or healing between hits."} Scales to your character level.</p>
      <p className="small muted">One win earns {hunt.rift!.shards} Rift Shards and exclusive gear for the class that enters. Defeats can be retried.</p>
        <RewardTarget profile={profile} source={hunt.boss.id} />
      {reward ? <InspectableItem key={reward.id} item={reward} /> : <p className="small">Exclusive gear collected.</p>}
      {attempted && <p className="small">Last attempt · {hp(attempted.enemyHp100)} / {hp(attempted.enemyMaxHp100)} enemy HP left</p>}
      <button className="btn primary block" disabled={claimed || !!activeBossAttempt(profile) || busy}
        onClick={() => void act(() => session.startBoss(1, false, hunt.boss.id))}>
        {claimed ? "Reward collected" : attempted ? "Retry Rift Hunt" : "Enter Rift Hunt"}
      </button>
      {best && <p className="small">Best {content.classDef(classId).name} clear at level {best.level} · {(best.durationMs / 1000).toFixed(1)}s</p>}
      <p className="small muted">{next.boss.name} opens {ends} at 00:00 UTC. Rifts change every Monday and Thursday.</p>
    </section>
    <section className="panel stack" aria-label="Rift Arts">
      <div className="row spread"><h2>Rift Arts</h2><b>{balance} Rift Shards</b></div>
      <p className="small muted">Both learned classes share Shards. Equip one art per class. Switching between learned arts is free.</p>
      <label>Class <select aria-label="Rift Arts class" value={chosenClass} onChange={e => setClass(e.target.value)}>
        {[profile.character.activeClassId, profile.character.alternateClassId].map(id => <option key={id} value={id}>{content.classDef(id).name}</option>)}
      </select></label>
      {[...content.riftArts.values()].filter(art => art.classId === chosenClass).map(art => {
        const rank = profile.rift?.ranks[art.id] ?? 0, upgrade = art.ranks[rank];
        const equipped = selected?.id === art.id, queued = pending?.id === art.id;
        const intended = pending ?? selected;
        return <article className="hunt-row stack" key={art.id} aria-label={art.name}>
          <div className="row spread"><h3>{art.name}</h3><span className="small muted">Rank {rank}/{art.ranks.length}</span></div>
          <p className="small">{art.description}</p>
          {equipped && <span className="small">Equipped · rank {selected.rank}</span>}
          {queued && <span className="small">Queued · rank {pending.rank}</span>}
          {upgrade && <button className="btn" disabled={busy || balance < upgrade.cost}
            onClick={() => void act(() => session.attuneRiftArt(art.id, rank + 1), art.name + " equipped.")}>
            {rank ? "Upgrade" : "Learn"} &amp; equip · {upgrade.cost} Shards</button>}
          {rank > 0 && (intended?.id !== art.id || intended.rank !== rank) && <button className="btn" disabled={busy}
            onClick={() => void act(() => session.attuneRiftArt(art.id, rank), art.name + " equipped.")}>Equip {art.name}</button>}
        </article>;
      })}
    </section>
    {message && <p className="small" role="status">{message}</p>}
  </>;
}
