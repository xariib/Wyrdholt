import { useChallengeClock } from "../useChallengeClock";
import { BeaconLink } from "../components/BeaconLink";
import { HuntPortrait } from "../components/HuntPortrait";
import { RewardTarget } from "../components/RewardTarget";
import { activeBossAttempt, bossProgress, findInstance, dailyHuntsAt, previewShrineMastery, riftWindowAt, type Profile } from "@emberbound/game-core";
import { useState } from "react";
import { session } from "../../game/session";
import { InspectableItem } from "../components/ItemInspection";
import { LockedChallenge } from "../components/LockedChallenge";
import { bossResultLabel, number } from "../format";

export function Hunts({ profile }: { profile: Profile }) {
  const [starting, setStarting] = useState<string | null>(null);
  const [picked, setPicked] = useState<string>();
  const [error, setError] = useState("");
  const { content } = session;
  const now = useChallengeClock(profile.clock.lastSettledWallMs);
  const { index: day, endsAtMs } = riftWindowAt(now);
  const reset = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(endsAtMs);
  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const hunts = dailyHuntsAt(content, now).filter(hunt => !hunt.rift);
  const unlocked = hunts.filter(({ boss }) => profile.adventure.zones[boss.unlockZoneId]?.cleared);
  const selected = unlocked.find(({ boss }) => boss.id === picked) ?? unlocked.find(({ boss }) =>
    (bossProgress(profile, boss.id)?.huntCompletedDay ?? -1) < day) ?? unlocked[0];
  const state = selected && bossProgress(profile, selected.boss.id);
  const cleared = (state?.huntCompletedDay ?? -1) >= day;
  const latest = state?.huntDay === day ? state.lastResult : null;
  const won = latest?.huntRewardId === undefined ? undefined : findInstance(profile, latest.huntRewardId);
  const reward = won ? content.item(won.baseId) : selected && !cleared ? content.item(selected.rewards[classId]!) : undefined;
  async function start(id: string) {
    setStarting(id);
    setError("");
    try {
      const result = await session.startBoss(1, false, id);
      if (!result.ok) setError(result.error);
    } catch {
      setError("The Hunt could not be started. Try again.");
    } finally {
      setStarting(null);
    }
  }
  return <section className="panel stack daily-hunts" aria-label="Daily Hunts">
    <div className="hunt-title"><h2>Daily Hunts</h2>{selected && <span className="small muted">Resets {reset} · 00:00 UTC</span>}</div>
    {selected && <div className="hunt-roster" role="group" aria-label="Choose a daily hunt">{unlocked.map(({ boss }) => {
      const claimed = (bossProgress(profile, boss.id)?.huntCompletedDay ?? -1) >= day;
      return <HuntPortrait key={boss.id} boss={boss} selected={selected.boss.id === boss.id}
        status={claimed ? "reward claimed" : undefined} badge={claimed ? "✓" : undefined} onSelect={() => setPicked(boss.id)} />;
    })}</div>}
    {selected && <article className="hunt-row stack" key={selected.boss.id}>
      <div className="row spread small"><strong>{content.zone(selected.boss.unlockZoneId).name}</strong>{latest && <span>{bossResultLabel(latest)}</span>}</div>
      {reward ? <InspectableItem key={reward.id} item={reward} /> : <p className="small">Daily gear reward collected</p>}
      <div className="hunt-payout small"><span><b>{number(selected.xp)}</b> XP</span><span><b>{number(previewShrineMastery(profile, classId, selected.mastery))}</b> Mastery XP</span>
        <span><i className="coin" aria-hidden="true" />{number(selected.gold)} Gold</span></div>
      {!profile.character.huntTalentClasses?.includes(classId) && <span className="small gold">First {content.classDef(classId).name} win · +1 skill point</span>}
      <RewardTarget profile={profile} source={selected.boss.id} />
      <button className="btn block primary" disabled={cleared || !!starting || !!activeBossAttempt(profile)} onClick={() => void start(selected.boss.id)}>
        {cleared ? "Reward earned today" : starting === selected.boss.id ? "Starting…" : latest ? "Retry Hunt" : "Start Hunt"}
      </button>
      {latest && !cleared && <BeaconLink zoneId={selected.boss.unlockZoneId} />}
    </article>}
    {hunts.filter(({ boss }) => !profile.adventure.zones[boss.unlockZoneId]?.cleared).map(({ boss }) =>
      <LockedChallenge key={boss.id} title={boss.name} requirement={`Clear ${content.zone(boss.unlockZoneId).name}.`} />)}
    {error && <p className="small" role="alert">{error}</p>}
  </section>;
}
