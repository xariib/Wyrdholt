import { RewardTarget } from "../components/RewardTarget";
import { EncounterHeading } from "../components/MenuArt";
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ASHEN_CROWN, ASHEN_KING_ID, activeBossAttempt, ashenCrownAt, bossLevelDamageBonusBp, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { zoneScenery } from "../../art/scenery";
import { registerBackAction } from "../../platform/backNavigation";
import { Bar } from "../components/Common";
import { CombatView } from "../components/CombatView";
import { LockedChallenge } from "../components/LockedChallenge";
import { bossResultLabel, hp, pct } from "../format";
import { LongTermChallenges } from "./LongTermChallenges";
import { Hunts } from "./Hunts";
import { Rifts } from "./Rifts";

const SECTIONS = [["boss", "Solo boss"], ["hunts", "Hunts"], ["rifts", "Rifts"], ["trials", "Trials"], ["seasons", "Seasons"]] as const;
export type ChallengeSection = typeof SECTIONS[number][0];
export function sectionForBoss(id: string): ChallengeSection {
  const { content } = session;
  if (id === ASHEN_KING_ID) return "boss";
  const hunt = content.hunts.get(id);
  if (hunt) return hunt.rift ? "rifts" : "hunts";
  return [...content.promotions.values()].some(path => path.boss.id === id) ? "trials" : "seasons";
}

export function ChallengesScreen({ profile, active, onReviewGear, sections, setSections }: {
  profile: Profile;
  active: boolean;
  onReviewGear: () => void;
  sections: ChallengeSection[];
  setSections: Dispatch<SetStateAction<ChallengeSection[]>>;
}) {
  const [autoPush, setAutoPush] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const boss = session.content.soloBosses.get(ASHEN_KING_ID)!;
  const zone = session.content.zone(boss.unlockZoneId);
  const scenery = zoneScenery(zone);
  const unlocked = profile.adventure.zones[zone.id]?.cleared === true;
  const progress = profile.ashenKing;
  const currentAttempt = activeBossAttempt(profile);
  const currentBossId = currentAttempt?.record.encounter.bossId;
  const fightingSection = currentBossId ? sectionForBoss(currentBossId) : null;
  const section = sections.at(-1)!;
  const categoryBar = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<ChallengeSection, number>());
  const previousSection = useRef(section);
  const rememberPosition = () => {
    const screen = categoryBar.current?.closest("main");
    if (screen) positions.current.set(section, screen.scrollTop);
  };
  function selectSection(next: ChallengeSection) {
    rememberPosition();
    setSections(previous => previous.at(-1) === next ? previous : [...previous.slice(-15), next]);
  }
  useLayoutEffect(() => {
    if (previousSection.current !== section) categoryBar.current?.closest("main")?.scrollTo(0, positions.current.get(section) ?? 0);
    previousSection.current = section;
  }, [section]);
  useEffect(() => registerBackAction(() => {
    if (sections.length <= 1) return false;
    rememberPosition();
    setSections(previous => previous.length > 1 ? previous.slice(0, -1) : previous);
    return true;
  }, 1), [sections.length, section]);
  const attempt = progress?.active;
  const result = progress?.lastResult;
  const cleared = progress?.highestClearedTier ?? 0;
  const nextTier = attempt?.record.encounter.tier ?? cleared + 1;
  const complete = !boss.endless && cleared >= boss.tiers.length;
  const nextBudget = complete ? undefined : session.content.soloBossTier(boss.id, nextTier).budget;
  const pressure = nextBudget ? bossLevelDamageBonusBp(nextBudget, profile.character.level) : 0;
  const crown = ashenCrownAt(cleared);
  const reward = result?.outcome === "victory" ? ASHEN_CROWN.milestones.find(m => m.tier === result.tier) : undefined;
  const retry = result && result.outcome !== "victory";
  const combatRef = useRef<HTMLDivElement>(null);
  const fighting = !!attempt;
  useEffect(() => {
    if (active && fighting) combatRef.current?.scrollIntoView({ block: "start" });
  }, [active, fighting]);

  async function start(): Promise<void> {
    setStarting(true);
    setError("");
    try {
      const started = await session.startBoss(nextTier, autoPush);
      if (!started.ok) setError(started.error);
      else setAutoPush(false);
    } catch {
      setError("The challenge could not be started. Try again.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <div ref={categoryBar} className="menu-sections challenge-sections" role="group" aria-label="Challenge categories">
        {SECTIONS.map(([id, label]) =>
          <button key={id} className="btn" aria-pressed={section === id} onClick={() => { selectSection(id); }}>{label}</button>)}
      </div>
      {currentAttempt && currentAttempt !== attempt && section === fightingSection &&
        <LongTermCombat profile={profile} active={active} attempt={currentAttempt} />}
      {section === "boss" && !unlocked && <section className="panel" aria-label="Ashen King ladder">
        <LockedChallenge title={boss.name} requirement={`Clear ${zone.name} to unlock this challenge.`} />
      </section>}
      {section === "boss" && unlocked && <>
      <section className="panel stack" aria-label="Ashen King ladder">
        <EncounterHeading boss={boss} detail={complete ? "Complete" : "Solo Boss"} />
        <RewardTarget profile={profile} source={boss.id} />
        <div className="small muted">Tiers cleared {cleared}{boss.endless && " · Endless ladder"}</div>
        <div className="stage-dots" aria-hidden="true">
          {boss.tiers.map((_, index) => <i key={index} className={`stage-dot ${index < cleared ? "done" : index === cleared ? "current" : ""}`} />)}
        </div>
        {!complete && <div className="small">{attempt ? "Fighting" : "Next opponent"} · {boss.name} · Tier {nextTier}</div>}
        {boss.endless && nextTier > boss.tiers.length && <p>Tier {nextTier} · {["Armored duel", "Rapid strikes", "Cinder Imp escort"][(nextTier - boss.tiers.length) % 3]} · {(Math.min(nextTier, 100000) * boss.endless.goldStep).toLocaleString()} Gold on clear</p>}
        {!attempt && pressure > 0 && <p className="small muted">The King deals {pct(pressure)} extra damage at your level. This falls to zero at level {nextBudget!.levelPressure!.level}.</p>}
      </section>

      {attempt && (
        <section className="adventure-world" aria-label={`Ashen King tier ${nextTier} combat`}>
          <div ref={combatRef} className="combat-frame boss-combat" data-background={scenery}>
            <CombatView active={active} heroSprite={session.content.classDef(attempt.record.build.classId).sprite} background={scenery} />
            <div className="combat-banner boss">ASHEN KING · TIER {nextTier}</div>
          </div>
          <div className="combat-names"><span className="hero-name">{profile.character.name}</span><span>{boss.name}</span></div>
          <p className="small muted">Combat runs automatically.{attempt.autoPush ? " Auto-push continues after a win while the game is open." : ""}</p>
        </section>
      )}

      {result && (
        <section className="panel stack" role="status" aria-label="Ashen King result">
          <div className="panel-title">{bossResultLabel(result)}</div>
          {result.enemyHp100 > 0 && (
            <>
              <Bar value={result.enemyHp100} max={result.enemyMaxHp100} kind="hp" />
              <span className="small muted">Boss HP left {hp(result.enemyHp100)} / {hp(result.enemyMaxHp100)}</span>
            </>
          )}
          {reward && <span className="small">{ASHEN_CROWN.name} {reward.rank === 1 ? "unlocked" : `upgraded to rank ${reward.rank}`}.</span>}
          {!attempt && profile.adventure.activity === "farm" && <span className="small muted">Farming {session.content.zone(profile.adventure.zoneId).name} while you decide.</span>}
        </section>
      )}

      {!currentAttempt && !complete && (
        <section className="panel stack" aria-label="Start Ashen King attempt">
          <p className="small muted">Start at full HP with your current build. Adventure farming resumes after your attempt.</p>
          {(boss.endless || nextTier < boss.tiers.length) && (
            <label className="row boss-auto-push">
              <input type="checkbox" checked={autoPush} disabled={starting} onChange={event => setAutoPush(event.target.checked)} />
              <span>Auto-push after wins while online</span>
            </label>
          )}
          <button className="btn primary block" disabled={starting} onClick={() => void start()}>{retry ? "Retry" : "Challenge"} Tier {nextTier}</button>
          {retry && <button className="btn block" onClick={onReviewGear}>Review gear</button>}
          {error && <span className="small" role="alert">{error}</span>}
        </section>
      )}

      <section className="panel stack" aria-label="Ashen Crown Artifact">
        <div className="row spread"><div className="panel-title">{ASHEN_CROWN.name}</div><span className="tag gold">Artifact</span></div>
        <div className="small">{crown ? `Rank ${crown.rank} · +${pct(crown.attackBp)} Attack` : "Unlocks at Tier 1"}</div>
        <div className="small muted">A permanent Attack bonus for both classes. Its rank increases as you clear the ladder.</div>
        <details className="menu-disclosure"><summary>Artifact milestones</summary><div className="list">
          {ASHEN_CROWN.milestones.map(m => (
            <div key={m.tier} className="list-item row spread small">
              <span>Tier {m.tier} · Rank {m.rank}</span><span className={cleared >= m.tier ? "" : "muted"}>+{pct(m.attackBp)} Attack</span>
            </div>
          ))}
        </div></details>
      </section>
      </>}
      {section === "hunts" && fightingSection !== "hunts" && <Hunts profile={profile} />}
      {section === "rifts" && <Rifts profile={profile} />}
      {(section === "trials" || section === "seasons") && <LongTermChallenges profile={profile} active={active} section={section} />}
    </>
  );
}

function LongTermCombat({ profile, active, attempt }: { profile: Profile; active: boolean; attempt: NonNullable<ReturnType<typeof activeBossAttempt>> }) {
  const { bossId, tier } = attempt.record.encounter;
  const content = session.content;
  const boss = content.soloBosses.get(bossId);
  const combatRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) combatRef.current?.scrollIntoView({ block: "start" });
  }, [active, bossId, tier]);
  if (!boss) return null;
  const scenery = zoneScenery(content.zone(boss.unlockZoneId));
  return (
    <section className="adventure-world" aria-label={`${boss.name} combat`}>
      <div ref={combatRef} className="combat-frame boss-combat" data-background={scenery}>
        <CombatView active={active} heroSprite={content.classDef(attempt.record.build.classId).sprite} background={scenery} />
        <div className="combat-banner boss">{boss.name}{content.hunts.has(bossId) ? "" : ` · Tier ${tier}`}</div>
      </div>
      <div className="combat-names"><span className="hero-name">{profile.character.name}</span><span>{boss.name}</span></div>
      <p className="small muted">Combat runs automatically. Adventure farming resumes after the attempt.</p>
    </section>
  );
}
