import { classScene, MenuBackdrop } from "../components/MenuArt";
import { ASHEN_CROWN, ashenCrownAt, plannedTalentIds, masteryProgress, nextMilestone, promotionCleared, techniqueStatuses, type Profile } from "@emberbound/game-core";
import { useState } from "react";
import { session } from "../../game/session";
import { Bar } from "../components/Common";
import { SpriteImage } from "../components/icons";
import { number, pct } from "../format";
import { pointsLabel, skillTreeProgress } from "../skillTreeModel";
import { SkillTree } from "./SkillTree";

const COMBAT_CUES: Record<string, string> = {
  warrior: "In combat: red marks and ticks show Bleed. Red pulses show Retaliation; Execute strengthens hits against weakened enemies.",
  monk: "In combat: green numbers show healing. Blue marks show Flow; pale-blue extra hits show Combo.",
  mage: "In combat: orange marks show Burn. Blue shields and shield numbers show Arcane Ward; violet hits show spell procs.",
  ranger: "In combat: green marks show Poison. Split Arrow links targets; green pulses show Venom Burst.",
};

export function CharacterScreen({ profile }: { profile: Profile }) {
  const c = profile.character;
  const queuedClass = profile.pending?.activeClassId;
  const crown = ashenCrownAt(profile.ashenKing?.highestClearedTier ?? 0);
  return (
    <>
      <ClassCard key={c.activeClassId} profile={profile} classId={c.activeClassId} role="Active" queued={false} />
      <ClassCard key={c.alternateClassId} profile={profile} classId={c.alternateClassId} role="Alternate" queued={queuedClass === c.alternateClassId} />
      {crown && (
        <section className="panel stack" aria-label="Artifact">
          <div className="row spread"><div className="panel-title">{ASHEN_CROWN.name}</div><span className="tag gold">Rank {crown.rank}</span></div>
          <div className="small muted">+{pct(crown.attackBp)} Attack for both classes.</div>
        </section>
      )}
    </>
  );
}

export function TechniqueList({ classId, rank, nextId }: { classId: string; rank: number; nextId: string | null }) {
  const techniques = techniqueStatuses(session.content, classId, rank);
  return (
    <div>
      {techniques.map(({ technique, unlocked }) => (
        <div
          key={technique.id}
          className={`technique ${unlocked ? "unlocked" : nextId === technique.id ? "next" : "locked"}`}
          data-technique={technique.id}
          data-state={unlocked ? "unlocked" : nextId === technique.id ? "next" : "locked"}
        >
          <span className="rank">M{technique.unlockRank}</span>
          <div>
            <div className="name" style={{ fontWeight: 700 }}>
              {technique.name}
            </div>
            <div className="small muted">{technique.description}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ClassCard({ profile, classId, role, queued }: { profile: Profile; classId: string; role: "Active" | "Alternate"; queued: boolean }) {
  const content = session.content;
  const cls = content.classDef(classId);
  const xp = profile.character.masteryXp[classId] ?? 0;
  const progress = masteryProgress(content, classId, xp);
  const rank = progress.level;
  const next = nextMilestone(content, classId, rank);
  const promotion = promotionCleared(profile, classId) ? content.promotions.get(classId) : undefined;
  const tree = content.talentTrees.get(classId);
  const skills = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const path = skills?.path;
  const [treeOpen, setTreeOpen] = useState(false);
  return (
    <section
      className="panel class-card"
      data-class={classId}
      data-role={role}
      style={role === "Active" ? { borderColor: "rgba(124,200,98,0.5)" } : undefined}
    >
      <div className="class-head">
        <div className="class-art compact-class-art">
          <MenuBackdrop scene={classScene(classId)} />
          <SpriteImage name={cls.sprite} profile={profile} portrait />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row spread">
            <h2 style={{ fontSize: 20 }}>{cls.name}</h2>
            <span className={`tag ${role === "Active" ? "gold" : ""}`}>{role}</span>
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
      <div className={role === "Alternate" && tree ? "class-actions" : ""}>
        {skills && <button className="btn block class-skill-entry" aria-label={`${cls.name} skill tree`}
          aria-describedby={`${classId}-skill-status`} onClick={() => setTreeOpen(true)}>
          <strong>Skill tree <span aria-hidden="true">›</span></strong>
          <span id={`${classId}-skill-status`} className="class-skill-status">
            <span data-ready={skills.skillReady}>
              {skills.skillReady ? path ? "Combat skill ready" : "Choose a combat path"
                : !skills.nextSkill ? "Combat path complete"
                : profile.character.level < skills.nextSkill.level ? `${skills.nextSkill.name} at Lv ${skills.nextSkill.level}`
                : "No skill points"}
            </span>
            <span data-ready={skills.statsReady}>{pointsLabel(skills.statAvailable, "stat")}{skills.statsReady && " ready"}</span>
          </span>
        </button>}
        {role === "Alternate" && (
          <button className="btn block" disabled={queued || !!(profile.uniqueEncounters?.preparation || profile.uniqueEncounters?.active)} onClick={() => session.dispatch({ type: "setActiveClass", classId })}>
            {profile.uniqueEncounters?.preparation || profile.uniqueEncounters?.active ? "Class locked until encounter ends" : queued ? "Switch queued" : `Make ${cls.name} active`}
          </button>
        )}
      </div>
      {tree && treeOpen && <SkillTree profile={profile} tree={tree} onClose={() => setTreeOpen(false)} />}
      <details className="menu-disclosure">
        <summary>Techniques & combat effects</summary>
        <div className="chips">{cls.identity.map(tag => <span key={tag} className="tag">{tag}</span>)}</div>
        <p className="small muted">{cls.tagline}</p>
      {next && (
        <div className="small">
          <span className="muted">Next technique at M{next.unlockRank}: </span>
          <b style={{ color: "var(--gold)" }}>{next.name}</b>
        </div>
      )}
      <TechniqueList classId={classId} rank={rank} nextId={next?.id ?? null} />
      <div className="small muted">{COMBAT_CUES[classId]} Techniques become available at the Mastery ranks shown above.</div>
      </details>
    </section>
  );
}
