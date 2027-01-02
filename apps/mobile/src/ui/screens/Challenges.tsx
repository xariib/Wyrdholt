import { NavIcon } from "../components/icons";
import { GameSymbol } from "../components/GameSymbol";
import { RewardTarget } from "../components/RewardTarget";
import { EncounterHeading } from "../components/MenuArt";
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ASHEN_CROWN, ASHEN_KING_ID, activeBossAttempt, ashenCrownAt, bossLevelDamageBonusBp, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { zoneScenery } from "../../art/scenery";
import { registerBackAction } from "../../platform/backNavigation";
import { Bar, DetailPage } from "../components/Common";
import { AbilityIcon } from "../components/AbilityIcon";
import { Treasure } from "../components/FieldMissionBoard";
import { CombatView, useVictoryTail } from "../components/CombatView";
import { LockedChallenge } from "../components/LockedChallenge";
import { bossResultLabel, hp, pct } from "../format";
import { LongTermChallenges } from "./LongTermChallenges";
import { Hunts } from "./Hunts";
import { Rifts } from "./Rifts";
import { BeaconLink } from "../components/BeaconLink";

import { ChallengeGuide, Wallet } from "../components/ChallengeGuide";
import { FourPaths } from "./FourPaths";
import { Crucible, CrucibleMark } from "./Crucible";

const SECTIONS = [["paths", "Paths", "compass"], ["crucible", "Crucible", "crucible"], ["boss", "Solo boss", "blade"],
  ["hunts", "Hunts", "track"], ["rifts", "Rifts", "rift"], ["trials", "Trials", "bead"], ["seasons", "Seasons", "lantern"]] as const;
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
  const [wallet, showWallet] = useState(false);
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
  const result = progress?.lastResult;
  const finalBlow = useVictoryTail(progress?.active, prior => active && section === "boss" &&
    result?.outcome === "victory" && result.tier === prior.record.encounter.tier && result.tier <= boss.tiers.length &&
    !!session.content.forFightVersion(prior.record.contentVersion).soloBosses.get(ASHEN_KING_ID)?.kingForms);
  const attempt = progress?.active ?? finalBlow;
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
        {SECTIONS.map(([id, label, icon]) =>
          <button key={id} className="btn" aria-label={label} aria-pressed={section === id} onClick={() => selectSection(id)}>
            {icon === "crucible" ? <CrucibleMark/> : <Treasure token={icon} size={24} />}{id === "boss" ? "Boss" : label}
          </button>)}
        <button className="btn" aria-haspopup="dialog" onClick={() => showWallet(true)}><Treasure token="chest" size={22}/>Wallet</button>
      </div>
      {wallet && <Wallet profile={profile} onClose={() => showWallet(false)}/>}
      {section !== "paths" && section !== fightingSection && <ChallengeGuide key={section} section={section}/>}
      {currentAttempt && currentAttempt !== attempt && section === fightingSection &&
        <LongTermCombat profile={profile} active={active} attempt={currentAttempt} />}
      {section === "boss" && !unlocked && <section className="panel" aria-label="Ashen King ladder">
        <LockedChallenge title={boss.name} requirement={`Clear ${zone.name} to unlock this challenge.`} />
      </section>}
      {section === "boss" && unlocked && <>
      <section className="panel stack boss-ladder" aria-label="Ashen King ladder">
        <EncounterHeading boss={boss} detail={complete ? "Complete" : `Tier ${nextTier}${boss.endless ? " · Endless" : ""}`} />
        {boss.endless && nextTier > boss.tiers.length && <p className="small">{["Armored duel", "Rapid strikes", "Cinder Imp escort"][(nextTier - boss.tiers.length) % 3]} · {(Math.min(nextTier, 100000) * boss.endless.goldStep).toLocaleString()} Gold</p>}
        {!attempt && pressure > 0 && <p className="small muted">+{pct(pressure)} boss damage · No penalty at Lv {nextBudget!.levelPressure!.level}</p>}
        {!attempt && boss.kingForms && nextTier <= boss.tiers.length && <details className="guide-note small boss-tactics">
          <summary><AbilityIcon id="crown" /> Three forms</summary>
          <p>At two-thirds HP the King speeds up. Hits take {boss.kingForms.intervalBp / 100}% of the usual time and deal {boss.kingForms.damageBp / 100}% damage.</p>
          <p>In the last third he returns to normal speed and takes {boss.kingForms.exposedBp / 100 - 100}% more damage. Bring sustain to reach this opening.</p>
        </details>}
        {!attempt && <RewardTarget profile={profile} source={boss.id} />}
      </section>

      {attempt && (
        <section className="adventure-world" aria-label={`Ashen King tier ${nextTier} combat`}>
          <div ref={combatRef} className="combat-frame boss-combat" data-background={scenery}>
            <CombatView active={active} finishing={!!finalBlow} heroSprite={session.content.classDef(attempt.record.build.classId).sprite} background={scenery} />
            <div className="combat-banner boss">{finalBlow ? "THE KING FALLS" : "ASHEN KING · TIER " + nextTier}</div>
          </div>
          <div className="combat-names"><span className="hero-name">{profile.character.name}</span><span>{boss.name}</span></div>
          <p className="small muted">{attempt.autoPush ? "Auto-push while open" : "Auto combat"}</p>
        </section>
      )}

      {result && !attempt && (
        <section className="panel stack boss-result" role="status" aria-label="Ashen King result">
          <div className="panel-title">{bossResultLabel(result)}</div>
          {result.enemyHp100 > 0 && (
            <>
              <Bar value={result.enemyHp100} max={result.enemyMaxHp100} kind="hp" />
              <span className="small muted">Boss HP left {hp(result.enemyHp100)} / {hp(result.enemyMaxHp100)}</span>
            </>
          )}
          {reward && <span className="small row crown-earned"><AbilityIcon id="crown" />{ASHEN_CROWN.name} {reward.rank === 1 ? "unlocked" : `upgraded to rank ${reward.rank}`} · +{pct(reward.attackBp)} Attack</span>}
        </section>
      )}

      {!currentAttempt && !finalBlow && !complete && (
        <section className="panel stack boss-start" aria-label="Start Ashen King attempt">
          <div className="row spread">
            {(boss.endless || nextTier < boss.tiers.length) && (
              <label className="row boss-auto-push">
                <input type="checkbox" aria-label="Auto-push after wins while online" checked={autoPush} disabled={starting} onChange={event => setAutoPush(event.target.checked)} />
                <span className="symbol-row"><GameSymbol name="repeat" />Auto-push · Online</span>
              </label>
            )}
            <DetailPage title="Fight details" className="btn ghost fight-help"
              trigger={<span role="img" aria-label="Fight details">?</span>}>
              <p>Start at full HP. Farming resumes after the fight.</p>
              <p>Auto-push starts the next tier after each win while the game stays open.</p>
              <p className="small muted">Tiers cleared · {cleared}</p>
            </DetailPage>
          </div>
          <button className="btn primary block" disabled={starting} onClick={() => void start()}>{retry ? "Retry" : "Challenge"} Tier {nextTier}</button>
          {retry && <button className="btn block" onClick={onReviewGear}>Review gear</button>}
          {retry && result.tier <= boss.tiers.length && <BeaconLink zoneId={boss.unlockZoneId} />}
          {error && <span className="small" role="alert">{error}</span>}
        </section>
      )}

      <section aria-label="Ashen Crown Artifact">
        <DetailPage title="Artifact milestones" className="btn block crown-entry" trigger={<>
          <AbilityIcon id="crown" />
          <span><strong>{ASHEN_CROWN.name}</strong>
            <small>{crown ? `Rank ${crown.rank} · +${pct(crown.attackBp)} Attack` : <span className="symbol-row"><NavIcon name="lock" />Tier 1</span>}</small></span>
        </>}>
          <p>{ASHEN_CROWN.name} · Permanent · Both classes</p>
          <div className="list">
          {ASHEN_CROWN.milestones.map(m => (
            <div key={m.tier} className="list-item row spread small">
              <span>{cleared >= m.tier && "✓ "}Tier {m.tier} · Rank {m.rank}</span><span className={cleared >= m.tier ? "" : "muted"}>+{pct(m.attackBp)} Attack</span>
            </div>
          ))}
        </div></DetailPage>
      </section>
      </>}
      {section === "paths" && <FourPaths profile={profile} active={active} />}
      {sections.includes("crucible") && <Crucible profile={profile} active={active && section === "crucible"} />}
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
      <p className="small muted">Auto combat · Farming resumes after the fight</p>
    </section>
  );
}
