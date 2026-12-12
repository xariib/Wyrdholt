import { useChallengeClock } from "../useChallengeClock";
import { HuntPortrait } from "../components/HuntPortrait";
import { DetailPage } from "../components/Common";
import { RewardTarget } from "../components/RewardTarget";
import { useEffect, useState } from "react";
import { activeBossAttempt, bossProgress, findInstance, dailyHuntsAt, riftUnlocked, riftWindowAt, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { InspectableItem } from "../components/ItemInspection";
import { LockedChallenge } from "../components/LockedChallenge";
import { hp } from "../format";

const resetDay = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" });
const resetDate = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function Rifts({ profile }: { profile: Profile }) {
  const { content } = session;
  const [compact, setCompact] = useState(() => matchMedia("(max-height: 740px)").matches);
  useEffect(() => {
    const query = matchMedia("(max-height: 740px)");
    const resize = () => setCompact(query.matches);
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [previewWindow, setPreviewWindow] = useState<number | null>(null);
  const [artMessage, setArtMessage] = useState("");
  const [chosenClass, setClass] = useState(profile.pending?.activeClassId ?? profile.character.activeClassId);
  const now = useChallengeClock(profile.clock.lastSettledWallMs);
  if (!riftUnlocked(profile)) return <section className="panel" aria-label="Rift Hunt">
    <LockedChallenge title="Rifts" requirement="Defeat the Greenfields stage 5 elite." />
  </section>;
  const window = riftWindowAt(now);
  const current = dailyHuntsAt(content, now).find(h => h.rift)!;
  const next = dailyHuntsAt(content, window.endsAtMs).find(h => h.rift)!;
  const upcoming = previewWindow === window.index;
  const hunt = upcoming ? next : current;
  const state = bossProgress(profile, hunt.boss.id);
  const currentClaimed = bossProgress(profile, current.boss.id)?.huntCompletedDay === window.index;
  const claimed = !upcoming && currentClaimed;
  const attempted = !upcoming && state?.huntDay === window.index && !state.active && !claimed ? state.lastResult : null;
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
    const notify = success ? setArtMessage : setMessage;
    notify("");
    try {
      const result = await action();
      notify(result.ok ? result.queued ? "Art queued for the next fight." : success : result.error);
    } catch { notify("Could not save that action. Try again."); }
    finally { setBusy(false); }
  }
  const active = activeBossAttempt(profile);
  const fightingRift = active && content.hunts.get(active.record.encounter.bossId)?.rift;
  const arts = <DetailPage title="Rift Arts" className="btn rift-arts-button"
    trigger={<><span>Rift Arts</span><small>{balance} Shards</small></>}>
      <p className="small"><strong>{balance} Rift Shards</strong> · Shared by both classes. Equip one art per class. Switching learned arts is free.</p>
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
      {artMessage && <p className="small" role="status">{artMessage}</p>}
    </DetailPage>;

  if (fightingRift) return arts;
  return <section className="panel stack rift-hunt" aria-label="Rift Hunt">
    <div className="row spread">
      <div className="hunt-title"><h2>Rift Hunts</h2>
        <time className="small muted" dateTime={new Date(window.endsAtMs).toISOString()} title={ends + " at 00:00 UTC"}>Changes {resetDay.format(window.endsAtMs)} · 00:00 UTC</time>
      </div>
      {arts}
    </div>
    <div className="hunt-roster rift-roster" role="group" aria-label="Choose a Rift">
      <HuntPortrait boss={current.boss} selected={!upcoming}
        status={currentClaimed ? "reward collected" : "open now"}
        badge={currentClaimed ? "✓" : "Open"}
        onSelect={() => { setPreviewWindow(null); setMessage(""); }} />
      <HuntPortrait boss={next.boss} selected={upcoming} status="opens next" badge="Next"
        onSelect={() => { setPreviewWindow(window.index); setMessage(""); }} />
    </div>
    <article key={hunt.boss.id} className="hunt-row stack">
      <div className="row spread small">
        <strong>Victory reward</strong>
        <span className="gold">{hunt.rift!.shards} Rift Shards</span>
      </div>
      <div className="hunt-payout small"><span><b>{hunt.xp.toLocaleString()}</b> XP</span><span><b>{hunt.mastery.toLocaleString()}</b> Mastery XP</span></div>
      {reward ? <InspectableItem item={reward} /> : <p className="small">Exclusive gear collected.</p>}
      {upcoming ? <p className="small muted">Opens {ends} at 00:00 UTC.</p> :
        <button className="btn primary block" disabled={claimed || !!active || busy}
          onClick={() => void act(() => session.startBoss(1, false, hunt.boss.id))}>
          {claimed ? "Reward collected" : attempted ? "Retry Rift Hunt" : "Enter Rift Hunt"}
        </button>}
      {message && <p className="small" role="status">{message}</p>}
      {attempted && <span className="small">Last attempt · {hp(attempted.enemyHp100)} / {hp(attempted.enemyMaxHp100)} enemy HP left</span>}
      {!compact && !upcoming && <RewardTarget profile={profile} source={hunt.boss.id} />}
      <div className="rift-links">
        {compact && !upcoming && <DetailPage title="Target reward" className="btn">
          <RewardTarget profile={profile} source={hunt.boss.id} />
        </DetailPage>}
        <DetailPage title="Fight details" className="btn">
          <p>{hunt.boss.damageType === "physical" ? "Slow physical strikes and heavy armor. Try magic or armor piercing." : "Rapid magic attacks. Try retaliation or healing between hits."} Scales to character level {profile.character.level}.</p>
          <p>Win once per window for Shards and gear for the class that enters. Defeats can be retried.</p>
          {best && <p>Best {content.classDef(classId).name} clear at level {best.level} · {(best.durationMs / 1000).toFixed(1)}s</p>}
        </DetailPage>
      </div>
    </article>
  </section>;
}
