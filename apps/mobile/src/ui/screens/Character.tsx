import { classScene, MenuBackdrop } from "../components/MenuArt";
import { ASHEN_CROWN, ashenCrownAt, plannedTalentIds, masteryProgress, nextMilestone, promotionCleared, techniqueStatuses, type Profile } from "@emberbound/game-core";
import { useState } from "react";
import { session } from "../../game/session";
import { Bar } from "../components/Common";
import { SpriteImage } from "../components/icons";
import { number, pct } from "../format";
import { pointsLabel, skillTreeProgress } from "../skillTreeModel";
import { SkillTree } from "./SkillTree";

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
  return (
    <>
      <ClassCard key={classId} profile={profile} classId={classId} progress={progress} />
      <div className="character-actions stack">
        <section className="character-mastery" aria-label="Mastery techniques">
          <h3>Mastery techniques</h3>
          <TechniqueList classId={classId} rank={rank} nextId={next?.id ?? null} showState />
          {crown && <p className="small gold">{ASHEN_CROWN.name} · Rank {crown.rank} · +{pct(crown.attackBp)} Attack</p>}
        </section>
        <button className="btn block" disabled={queued || classLocked}
          onClick={() => session.dispatch({ type: "setActiveClass", classId: alternate.id })}>
          {classLocked ? "Class locked until encounter ends" : queued ? `Switch to ${alternate.name} queued` : `Switch to ${alternate.name}`}
        </button>
      </div>
    </>
  );
}

export function TechniqueList({ classId, rank, nextId, showState }: { classId: string; rank: number; nextId: string | null; showState?: boolean }) {
  const techniques = techniqueStatuses(session.content, classId, rank);
  return (
    <div className="technique-list">
      {techniques.map(({ technique, unlocked }) => (
        <div
          key={technique.id}
          className={`technique ${unlocked ? "unlocked" : nextId === technique.id ? "next" : "locked"}`}
          data-technique={technique.id}
          data-state={unlocked ? "unlocked" : nextId === technique.id ? "next" : "locked"}
        >
          <span className="rank" aria-label={`Mastery ${technique.unlockRank}`}>M{technique.unlockRank}</span>
          <div>
            <div className="name" style={{ fontWeight: 700 }}>
              {technique.name}{showState && <span className="technique-state">{unlocked ? " ✓" : nextId === technique.id ? " · Next" : ""}</span>}
            </div>
            <div className="small muted">{technique.description}</div>
          </div>
        </div>
      ))}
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
  const promotion = promotionCleared(profile, classId) ? content.promotions.get(classId) : undefined;
  const tree = content.talentTrees.get(classId);
  const skills = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const path = skills?.path;
  const [treeOpen, setTreeOpen] = useState(false);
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
            <span className="tag gold">Active</span>
          </div>
          <div className="row small" style={{ marginTop: 4, color: "var(--green-bright)", fontWeight: 700 }}>
            Mastery {rank} / {progress.maxLevel}
          </div>
          <Bar value={progress.intoLevel} max={progress.levelSize} kind="mastery" />
          <div className="small faint" style={{ marginTop: 2 }}>
            {progress.levelSize ? `${number(progress.intoLevel)} / ${number(progress.levelSize)} mastery XP` : "Mastery complete"}
          </div>
        </div>
      </div>
      {promotion && <div className="small gold">{promotion.name} promotion · +{pct(promotion.attackBp)} Attack</div>}
      {tree && <div className="small class-skill-path">
        {path ? <>Chosen path · <strong>{path.name}</strong></> : "No combat path chosen"}
        {profile.pending?.talents?.[classId] && " · Next fight"}
      </div>}
      {skills && <button className="btn block class-skill-entry" aria-label={`${cls.name} skill tree`}
        aria-describedby={`${classId}-skill-status`} onClick={() => setTreeOpen(true)}>
        <strong>Skill tree <span aria-hidden="true">›</span></strong>
        <span id={`${classId}-skill-status`} className="class-skill-status">
          <span data-ready={skills.skillReady}>
            {skills.skillReady ? path ? "Combat skill ready" : "Choose a combat path"
              : !skills.nextSkill ? "Combat path complete"
              : profile.character.level < skills.nextSkill.level ? `${skills.nextSkill.name} at Lv ${skills.nextSkill.level}`
              : "Next skill locked"}
          </span>
          {skills.statsReady && <span data-ready="true">{pointsLabel(skills.statAvailable, "stat")} ready</span>}
        </span>
      </button>}
      {tree && treeOpen && <SkillTree profile={profile} tree={tree} onClose={() => setTreeOpen(false)} />}
    </section>
  );
}
