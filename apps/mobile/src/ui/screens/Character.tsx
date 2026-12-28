import { classScene, MenuBackdrop } from "../components/MenuArt";
import { ASHEN_CROWN, ashenCrownAt, plannedTalentIds, masteryProgress, nextMilestone, promotionCleared, techniqueStatuses, type Profile } from "@emberbound/game-core";
import { GameSymbol } from "../components/GameSymbol";
import { useState, type ReactNode } from "react";
import { session } from "../../game/session";
import { Bar, Modal } from "../components/Common";
import { AbilityIcon } from "../components/AbilityIcon";
import { MasteryIcon, NavIcon, SpriteImage } from "../components/icons";
import { number, pct } from "../format";
import { pointsLabel, skillTreeProgress } from "../skillTreeModel";
import { SkillTree, type TreeSection } from "./SkillTree";

export const COMBAT_CUES: Record<string, string> = {
  warrior: "In combat: red marks and ticks show Bleed. Red pulses show Retaliation; Execute strengthens hits against weakened enemies.",
  monk: "In combat: green numbers show healing. Blue marks show Flow; pale-blue extra hits show Combo.",
  mage: "Tap the four runes in combat to see your spell timing. Cinderweaving kindles embers on burning enemies. Mirrorcraft adds silver glints to hits and crystal facets to your ward.",
  ranger: "In combat: green marks show Poison. Split Arrow links targets; green pulses show Venom Burst.",
};

export function CharacterScreen({ profile }: { profile: Profile }) {
  const c = profile.character;
  const content = session.content;
  const classId = c.activeClassId;
  const progress = masteryProgress(content, classId, c.masteryXp[classId] ?? 0);
  const rank = progress.level;
  const next = nextMilestone(content, classId, rank);
  const alternate = content.classDef(c.alternateClassId);
  const queued = profile.pending?.activeClassId === alternate.id;
  const classLocked = Boolean(profile.uniqueEncounters?.active || profile.uniqueEncounters?.preparation);
  const crown = ashenCrownAt(profile.ashenKing?.highestClearedTier ?? 0);
  const promotion = promotionCleared(profile, classId) ? content.promotions.get(classId) : undefined;
  const [bonuses, setBonuses] = useState(false);
  return (
    <>
      <ClassCard key={classId} profile={profile} classId={classId} progress={progress} />
      <div className="character-actions stack">
        <section className="character-mastery" aria-label="Mastery techniques">
          <h3>Techniques</h3>
          <TechniqueList key={classId} classId={classId} rank={rank} nextId={next?.id ?? null} showState>
            {(crown || promotion) && <button className="technique gold" aria-haspopup="dialog" onClick={() => setBonuses(true)}>
              <AbilityIcon id="crown" /><strong>Bonuses</strong><span className="technique-mark" aria-hidden="true">›</span>
            </button>}
          </TechniqueList>
          {bonuses && <Modal label="Attack bonuses" onClose={() => setBonuses(false)}>
            <h2>Attack bonuses</h2>
            {promotion && <p>{promotion.name} · +{pct(promotion.attackBp)} Attack</p>}
            {crown && <p>{ASHEN_CROWN.name} · Rank {crown.rank} · +{pct(crown.attackBp)} Attack</p>}
            <button className="btn" onClick={() => setBonuses(false)}>Done</button>
          </Modal>}
        </section>
        <button className="btn block switch-class" aria-label={classLocked ? undefined : `Switch to ${alternate.name}${queued ? " queued" : ""}`} disabled={queued || classLocked}
          onClick={() => session.dispatch({ type: "setActiveClass", classId: alternate.id })}>
          <SpriteImage name={alternate.sprite} />
          {classLocked ? "Class locked until encounter ends" : queued ? `Switch to ${alternate.name} queued` : <><GameSymbol name="swap" />{alternate.name}</>}
        </button>
      </div>
    </>
  );
}

export function TechniqueList({ classId, rank, nextId, showState, children }: { classId: string; rank: number; nextId: string | null; showState?: boolean; children?: ReactNode }) {
  const techniques = techniqueStatuses(session.content, classId, rank);
  const [selected, select] = useState<string>();
  const detail = techniques.find(t => t.technique.id === selected);
  return (
    <div className="technique-list">
      {techniques.map(({ technique, unlocked }) => (
        <button type="button" aria-haspopup="dialog" onClick={() => select(technique.id)}
          key={technique.id}
          aria-label={`${technique.name}, Mastery ${technique.unlockRank}` + (!showState ? "" : unlocked ? ", learned" : nextId === technique.id ? ", next" : ", locked")}
          className={`technique ${unlocked ? "unlocked" : nextId === technique.id ? "next" : "locked"}`}
          data-technique={technique.id}
          data-state={unlocked ? "unlocked" : nextId === technique.id ? "next" : "locked"}
        >
          <AbilityIcon id={technique.id} />
          <span className="technique-copy">
            <strong className="name">{technique.name}</strong>
            {(!showState || !unlocked) && <small aria-hidden="true">
              {showState && (nextId === technique.id ? "Next · " : <NavIcon name="lock" />)}
              Mastery {technique.unlockRank}
            </small>}
          </span>
          {showState && unlocked && <span className="technique-mark" aria-hidden="true">✓</span>}
        </button>
      ))}
      {children}
      {detail && <Modal label={detail.technique.name} onClose={() => select(undefined)}>
        <header className="journal-heading ability-heading">
          <MenuBackdrop scene={classScene(classId)} />
          <AbilityIcon id={detail.technique.id} />
          <div>
            <div className="small gold">Mastery {detail.technique.unlockRank}{showState && (detail.unlocked ? " · Learned" : " · Locked")}</div>
            <h2>{detail.technique.name}</h2>
          </div>
        </header>
        <p>{detail.technique.description}</p>
        <button className="btn block" onClick={() => select(undefined)}>Done</button>
      </Modal>}
    </div>
  );
}

function ClassCard({ profile, classId, progress }: {
  profile: Profile;
  classId: string;
  progress: ReturnType<typeof masteryProgress>;
}) {
  const content = session.content;
  const cls = content.classDef(classId);
  const rank = progress.level;
  const tree = content.talentTrees.get(classId);
  const skills = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const path = skills?.path;
  const [treeOpen, setTreeOpen] = useState<TreeSection | null>(null);
  return (
    <section
      className="panel class-card"
      data-class={classId}
      data-role="Active"
    >
      <div className="class-head">
        <div className="class-art compact-class-art">
          <MenuBackdrop scene={classScene(classId)} />
          <SpriteImage name={cls.sprite} profile={profile} portrait />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row spread">
            <h2 style={{ fontSize: 20 }}>{cls.name}</h2>
            {path && <span className="tag gold">{path.name}</span>}
          </div>
          <div className="row small" style={{ marginTop: 4, color: "var(--green-bright)", fontWeight: 700 }}>
            <MasteryIcon /> Mastery {rank} / {progress.maxLevel}
            {!progress.levelSize && <span role="img" aria-label="Mastery complete"><GameSymbol name="check" /></span>}
          </div>
          <Bar value={progress.intoLevel} max={progress.levelSize} kind="mastery" />
          {progress.levelSize > 0 && <div className="small faint" style={{ marginTop: 2 }}>
            {number(progress.intoLevel)} / {number(progress.levelSize)} XP
          </div>}
        </div>
      </div>
      {profile.pending?.talents?.[classId] && <div className="small class-skill-path">Changes apply next fight</div>}
      {skills && <div className="training-links">
        <button className="btn" aria-label={`${cls.name} skill tree`} aria-haspopup="dialog"
          aria-describedby={`${classId}-skill-status`} onClick={() => setTreeOpen("paths")}>
          <NavIcon name="skills" />Skill tree
          {skills.skillReady && <b>+{skills.skillSpendable}</b>}
        </button>
        <span hidden id={`${classId}-skill-status`}>
          {skills.skillReady ? path ? "Combat skill ready" : "Choose a combat path"
            : !skills.nextSkill ? "Combat path complete"
            : profile.character.level < skills.nextSkill.level ? `${skills.nextSkill.name} at Lv ${skills.nextSkill.level}`
            : "Next skill locked"}
        </span>
        <button className="btn" aria-label={`${cls.name} stat tree`} aria-haspopup="dialog"
          aria-describedby={`${classId}-stat-status`} onClick={() => setTreeOpen("stats")}>
          <NavIcon name="stats" />Stat tree
          {skills.statsReady && <b>+{skills.statAvailable}</b>}
        </button>
        <span hidden id={`${classId}-stat-status`}>{skills.statsReady ? `${pointsLabel(skills.statAvailable, "stat")} ready` : "No upgrades available"}</span>
      </div>}
      {tree && treeOpen && <SkillTree profile={profile} tree={tree} section={treeOpen} onClose={() => setTreeOpen(null)} />}
    </section>
  );
}
