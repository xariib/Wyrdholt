import { EncounterHeading } from "../components/MenuArt";
import { RewardTarget } from "../components/RewardTarget";
import { activeBossAttempt, bossProgress, findInstance, huntResetAt, huntWeekAt, type Profile } from "@emberbound/game-core";
import { useState } from "react";
import { session } from "../../game/session";
import { InspectableItem } from "../components/ItemInspection";
import { LockedChallenge } from "../components/LockedChallenge";
import { bossResultLabel, number } from "../format";

export function Hunts({ profile }: { profile: Profile }) {
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const { content } = session;
  const week = huntWeekAt(Math.max(Date.now(), profile.clock.lastSettledWallMs));
  const reset = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(huntResetAt(week));
  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const hunts = [...content.hunts.values()].filter(hunt => !hunt.rift);
  const anyUnlocked = hunts.some(({ boss }) => profile.adventure.zones[boss.unlockZoneId]?.cleared);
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
    <div className="row spread"><h2>Weekly Hunts</h2>{anyUnlocked && <span className="small muted">Resets {reset} · 00:00 UTC</span>}</div>
    {anyUnlocked && !profile.character.huntTalentClasses?.includes(classId) && <p className="small muted">First win as {content.classDef(classId).name} earns a bonus skill point.</p>}
    {hunts.map(({ boss, rewards, xp, mastery, gold }) => {
      const zone = content.zone(boss.unlockZoneId);
      if (!profile.adventure.zones[zone.id]?.cleared) {
        return <LockedChallenge key={boss.id} title={boss.name} requirement={`Clear ${zone.name}.`} />;
      }
      const state = bossProgress(profile, boss.id);
      const cleared = (state?.huntCompletedWeek ?? -1) >= week;
      const latest = state?.huntWeek === week ? state.lastResult : null;
      const won = latest?.huntRewardId === undefined ? undefined : findInstance(profile, latest.huntRewardId);
      const reward = won ? content.item(won.baseId) : cleared ? undefined : content.item(rewards[classId]!);
      return <article className="hunt-row stack" key={boss.id}>
        <EncounterHeading minor boss={boss} detail={cleared ? "Claimed" : latest ? bossResultLabel(latest) : zone.name} />
        <RewardTarget profile={profile} source={boss.id} />
        {reward ? <InspectableItem key={reward.id} item={reward} /> : <p className="small">Weekly gear reward collected</p>}
        <p className="small muted">{number(xp)} XP · {number(mastery)} Mastery XP · {number(gold)} Gold</p>
        <button className="btn block" disabled={cleared || !!starting || !!activeBossAttempt(profile)} onClick={() => void start(boss.id)}>
          {cleared ? "Reward earned this week" : starting === boss.id ? "Starting…" : latest ? "Retry Hunt" : "Start Hunt"}
        </button>
      </article>;
    })}
    {error && <p className="small" role="alert">{error}</p>}
  </section>;
}
