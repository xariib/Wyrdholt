import { MenuBackdrop } from "../components/MenuArt";
import { SpriteImage } from "../components/icons";
import { zoneScenery } from "../../art/scenery";
import { RewardTarget } from "../components/RewardTarget";
import { activeBossAttempt, bossProgress, findInstance, huntResetAt, huntWeekAt, type Profile } from "@emberbound/game-core";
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
  const week = huntWeekAt(Math.max(Date.now(), profile.clock.lastSettledWallMs));
  const reset = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(huntResetAt(week));
  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const hunts = [...content.hunts.values()].filter(hunt => !hunt.rift);
  const unlocked = hunts.filter(({ boss }) => profile.adventure.zones[boss.unlockZoneId]?.cleared);
  const selected = unlocked.find(({ boss }) => boss.id === picked) ?? unlocked.find(({ boss }) =>
    (bossProgress(profile, boss.id)?.huntCompletedWeek ?? -1) < week) ?? unlocked[0];
  const state = selected && bossProgress(profile, selected.boss.id);
  const cleared = (state?.huntCompletedWeek ?? -1) >= week;
  const latest = state?.huntWeek === week ? state.lastResult : null;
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
  return <section className="panel stack" aria-label="Weekly Hunts">
    <div className="hunt-title"><h2>Weekly Hunts</h2>{selected && <span className="small muted">Resets {reset} · 00:00 UTC</span>}</div>
    {selected && <div className="hunt-roster" role="group" aria-label="Choose a weekly hunt">{unlocked.map(({ boss }) => {
      const zone = content.zone(boss.unlockZoneId);
      const claimed = (bossProgress(profile, boss.id)?.huntCompletedWeek ?? -1) >= week;
      return <button type="button" className="hunt-portrait quarry-heading" key={boss.id} aria-pressed={selected.boss.id === boss.id}
        aria-label={boss.name + (claimed ? ", reward claimed" : "")} onClick={() => setPicked(boss.id)}>
        <MenuBackdrop scene={zoneScenery(zone)} />
        <span className="hunt-figure" aria-hidden="true"><SpriteImage name={boss.sprite} portrait /></span>
        <strong>{boss.name}</strong>{claimed && <span className="hunt-check" aria-hidden="true">✓</span>}
      </button>;
    })}</div>}
    {selected && <article className="hunt-row stack" key={selected.boss.id}>
      <div className="row spread small"><strong>{content.zone(selected.boss.unlockZoneId).name}</strong>{latest && <span>{bossResultLabel(latest)}</span>}</div>
      {reward ? <InspectableItem key={reward.id} item={reward} /> : <p className="small">Weekly gear reward collected</p>}
      <div className="hunt-payout small"><span><b>{number(selected.xp)}</b> XP</span><span><b>{number(selected.mastery)}</b> Mastery XP</span>
        <span><i className="coin" aria-hidden="true" />{number(selected.gold)} Gold</span></div>
      {!profile.character.huntTalentClasses?.includes(classId) && <span className="small gold">First {content.classDef(classId).name} win · +1 skill point</span>}
      <RewardTarget profile={profile} source={selected.boss.id} />
      <button className="btn block" disabled={cleared || !!starting || !!activeBossAttempt(profile)} onClick={() => void start(selected.boss.id)}>
        {cleared ? "Reward earned this week" : starting === selected.boss.id ? "Starting…" : latest ? "Retry Hunt" : "Start Hunt"}
      </button>
    </article>}
    {hunts.filter(({ boss }) => !profile.adventure.zones[boss.unlockZoneId]?.cleared).map(({ boss }) =>
      <LockedChallenge key={boss.id} title={boss.name} requirement={`Clear ${content.zone(boss.unlockZoneId).name}.`} />)}
    {error && <p className="small" role="alert">{error}</p>}
  </section>;
}
