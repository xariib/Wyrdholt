import {
  currentBuild, equippedInstances, plannedTalentIds, promotionCleared, resolveHeroStats,
  TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, type Profile,
} from "@emberbound/game-core";
import type { StatTrackDef, TalentTreeDef } from "@emberbound/shared-types";
import { useRef, useState } from "react";
import { skillArt } from "../../art/skillArt";
import { session } from "../../game/session";
import { Modal, Sheet } from "../components/Common";
import { classScene, MenuBackdrop } from "../components/MenuArt";
import { pointsLabel, skillTreeProgress } from "../skillTreeModel";

type StageSelection = (ids: string[]) => void;
type Progress = ReturnType<typeof skillTreeProgress>;
type BuildStats = ReturnType<typeof resolveHeroStats>;
const statNames = { hp: "HP", attack: "Attack", armor: "Armor" };

function statValue(result: BuildStats, track: StatTrackDef): string | undefined {
  const first = track.ranks[0]!;
  const bonus = first.techniqueBonus;
  if (bonus) {
    const mechanic = result.mechanics.find(m => m.id === bonus.mechanicId);
    const value = (mechanic as Partial<Record<typeof bonus.field, number>> | undefined)?.[bonus.field];
    if (value === undefined) return;
    return bonus.field.endsWith("Ms") ? value / 1000 + "s" : value / 100 + "% Attack";
  }
  const key = Object.keys(first.stats!)[0] as keyof typeof statNames;
  return result.display[key] + " " + statNames[key];
}

export function SkillTree({ profile, tree, onClose }: { profile: Profile; tree: TalentTreeDef; onClose: () => void }) {
  const { classId } = tree;
  const className = session.content.classDef(classId).name;
  const { level } = profile.character;
  const saved = plannedTalentIds(profile, tree);
  const [draft, setDraft] = useState<string[] | null>(null);
  const ids = draft ?? saved;
  const progress = skillTreeProgress(profile, tree, ids);
  const { skillReady, statsReady, statAvailable, skillAvailable, huntPoint } = progress;
  const queued = profile.pending?.talents?.[classId] !== undefined;
  const [section, setSection] = useState<"paths" | "stats">(statsReady && !skillReady ? "stats" : "paths");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const main = useRef<HTMLDivElement>(null);
  const stage: StageSelection = selection => { setDraft(selection); setNotice(""); };
  const maxLevel = session.content.snapshot.config.maxCharacterLevel;

  function pickSection(next: typeof section) {
    if (next === section) return;
    setSection(next);
    if (main.current) main.current.scrollTop = 0;
  }

  function previewBuild(selection: string[]) {
    const build = { ...currentBuild(profile), classId, masteryXp: profile.character.masteryXp[classId] ?? 0, talentIds: selection };
    if (huntPoint) build.huntTalentPoint = true;
    else delete build.huntTalentPoint;
    if (classId !== profile.character.activeClassId) {
      build.equipment = {};
      delete build.riftArt;
      if (promotionCleared(profile, classId)) build.promoted = true;
      else delete build.promoted;
    }
    return resolveHeroStats(session.content, build, equippedInstances(profile, build));
  }

  async function save(selection: string[], message: string) {
    setSaving(true);
    setNotice("");
    try {
      const result = await session.saveTalents(classId, selection);
      if (result.ok) setDraft(null);
      setNotice(result.ok ? message : result.error);
    } finally {
      setSaving(false);
    }
  }

  const savedStatCount = saved.filter(id => id.includes("_stat_")).length;
  return <>
    <Sheet className="skill-sheet" label={`${className} skill tree`} onClose={() => { if (!saving) onClose(); }}>
      <header className="skill-heading">
        <MenuBackdrop scene={classScene(classId)} />
        <div><p>Character level {level}</p><h2>{className} skill tree</h2></div>
        <button className="btn sheet-close" aria-label="Close skill tree" disabled={saving} onClick={onClose}>×</button>
      </header>
      <div className="skill-sections" role="group" aria-label="Skill tree sections">
        <button className="btn" aria-label="Combat paths" aria-describedby={`${classId}-skill-points`}
          aria-pressed={section === "paths"} onClick={() => pickSection("paths")}>
          <strong>Combat paths</strong><small id={`${classId}-skill-points`} data-ready={skillReady}>{pointsLabel(skillAvailable, "skill")}</small>
        </button>
        <button className="btn" aria-label="Stat tree" aria-describedby={`${classId}-stat-points`}
          aria-pressed={section === "stats"} onClick={() => pickSection("stats")}>
          <strong>Stat tree</strong><small id={`${classId}-stat-points`} data-ready={statsReady}>{pointsLabel(statAvailable, "stat")}</small>
        </button>
      </div>
      <div className="skill-body" ref={main}>
        {section === "paths" ? <CombatPaths {...{ tree, ids, level, progress, saving, stage }} /> : <>
          <div className="skill-guidance">
            <strong>{statsReady ? `${pointsLabel(statAvailable, "stat")} to spend`
              : level < maxLevel ? `Next stat point at level ${level + 1}` : "All stat points spent"}</strong>
            <p>Gain one stat point per character level. Each rank costs one stat point.</p>
          </div>
          <StatTracks tracks={tree.statTracks ?? []} {...{ className, ids, available: statAvailable, saving, stage, previewBuild }} />
        </>}
        <details className="skill-disclosure skill-help">
          <summary>How points work</summary>
          <p>Each class has its own skill and stat points. Skills trigger automatically in combat. Learn path skills in order as you reach their character levels.</p>
          <p>Gain skill points at levels {TALENT_POINT_LEVELS.join(", ")}. {huntPoint ? "This class has earned its bonus Hunt skill point."
            : `Your first weekly Hunt win as ${className} grants one bonus skill point.`}</p>
          <p>Stat points buy ranks in the Stat tree. Every character level grants one stat point to each class you’ve learned.</p>
        </details>
        {saved.length > 0 && <button className="btn ghost skill-reset" disabled={saving} onClick={() => setConfirmReset(true)}>Reset skill tree</button>}
      </div>
      {(draft || queued || notice) && <footer className="skill-save">
        {notice && <p role="status">{notice}</p>}
        {queued && <p className="gold">Saved changes take effect after this fight.</p>}
        {draft && <>
          <p>Unsaved changes</p>
          <div className="talent-actions">
            <button className="btn primary" disabled={saving} onClick={() => void save(draft, "Build saved.")}>Save changes</button>
            <button className="btn ghost" disabled={saving} onClick={() => setDraft(null)}>Discard</button>
          </div>
        </>}
      </footer>}
    </Sheet>
    {confirmReset && <Modal label={`Reset ${className} skill tree`} onClose={() => setConfirmReset(false)}>
      <div className="stack">
        <h2>Reset {className} skill tree?</h2>
        <p>Refund {pointsLabel(saved.length - savedStatCount, "skill")} and {pointsLabel(savedStatCount, "stat")} from this class. Both combat paths will be open again.</p>
        {draft && <p>Your unsaved changes will also be cleared.</p>}
        <div className="talent-actions">
          <button className="btn" onClick={() => setConfirmReset(false)}>Keep build</button>
          <button className="btn primary" onClick={() => {
            setConfirmReset(false);
            void save([], `${className} skill tree reset.`);
          }}>Confirm reset</button>
        </div>
      </div>
    </Modal>}
  </>;
}

type SkillState = "learned" | "ready" | "locked";

const skillStateLabels: Record<SkillState, string> = { learned: "Learned", ready: "Ready to learn", locked: "Locked" };

function SkillMark({ state }: { state: SkillState }) {
  return <span className="skill-mark" data-state={state} aria-hidden="true">
    {state === "learned" ? "✓" : state === "ready" ? "+" : ""}
  </span>;
}

function CombatPaths({ tree, ids, level, progress, saving, stage }: {
  tree: TalentTreeDef; ids: string[]; level: number; progress: Progress; saving: boolean; stage: StageSelection;
}) {
  const { path, skillAvailable, nextSkillPointLevel } = progress;
  const [pathName, setPathName] = useState<string>();
  const [focusedId, setFocusedId] = useState<string>();
  const inspector = useRef<HTMLElement>(null);
  const preview = tree.branches.find(branch => branch.name === pathName) ?? path ?? tree.branches[0]!;
  const blockedPath = !!path && path !== preview;
  const firstUnlearned = preview.nodes.findIndex(node => !ids.includes(node.id));
  const complete = firstUnlearned < 0;
  const nextIndex = complete ? preview.nodes.length - 1 : firstUnlearned;
  const skillRows = preview.nodes.map((node, index) => {
    const requiredLevel = TALENT_TIER_LEVELS[index]!;
    const prerequisite = preview.nodes[index - 1];
    const learned = ids.includes(node.id);
    const reason = blockedPath ? `Reset the skill tree to leave ${path.name}.`
      : level < requiredLevel ? `Requires character level ${requiredLevel}.`
      : prerequisite && !ids.includes(prerequisite.id) ? `Learn ${prerequisite.name} first.`
      : skillAvailable === 0 ? nextSkillPointLevel ? `Next skill point at level ${nextSkillPointLevel}.` : "You need a skill point." : "";
    const state: SkillState = learned ? "learned" : reason ? "locked" : "ready";
    return { node, requiredLevel, reason, state, art: skillArt(node.id) };
  });
  const selectedIndex = preview.nodes.findIndex(node => node.id === focusedId);
  const index = selectedIndex < 0 ? nextIndex : selectedIndex;
  const selected = skillRows[index]!;
  const refund = selected.state === "learned" && index > 0
    ? preview.nodes.slice(index).filter(entry => ids.includes(entry.id)).map(entry => entry.id) : [];
  const selectedLabel = index !== nextIndex ? "Selected skill"
    : blockedPath ? "First skill preview" : complete ? "Path complete" : path ? "Next skill" : "First skill";

  function inspect(id: string) {
    setFocusedId(id);
    requestAnimationFrame(() => inspector.current?.scrollIntoView({ block: "nearest" }));
  }

  function stageAndAdvance(selection: string[]) {
    setFocusedId(undefined);
    stage(selection);
  }

  return <>
    <div className="skill-path-intro">
      <div className="skill-paths" role="group" aria-label="Skill paths">
        {tree.branches.map(branch => <button key={branch.name} className="btn skill-path"
          aria-pressed={preview === branch} data-chosen={path === branch} onClick={() => {
            setPathName(branch.name);
            setFocusedId(undefined);
          }}>
          <strong>{branch.name}</strong>
          <small>{path === branch ? "Chosen path" : path ? "Preview only" : "Choose a path"}</small>
        </button>)}
      </div>
      <div className="skill-guidance">
        <p>{preview.description}</p>
        {!path && <p>Learning the first skill commits this class to that path until you reset.</p>}
        {skillAvailable > 0 && !progress.skillReady && !complete && !blockedPath && <p className="skill-bank">
          {pointsLabel(skillAvailable, "skill")} banked for future skills.
        </p>}
      </div>
    </div>
    <section className="skill-path-content" aria-label={preview.name}>
      <div className="skill-chart">
        <div className="skill-chart-heading">
          <span>{complete ? skillRows.length : firstUnlearned} of {skillRows.length} learned</span>
          {index !== nextIndex && !complete && !blockedPath && <button className="btn ghost" onClick={() => inspect(skillRows[nextIndex]!.node.id)}>
            Next · {skillRows[nextIndex]!.node.name}
          </button>}
        </div>
        <ol className="skill-map" role="list" aria-label={`${preview.name} skills in order`}>
          {skillRows.map((row, i) => <li key={row.node.id} data-link={row.state === "learned" ? "learned" : !blockedPath && i === firstUnlearned ? "next" : "locked"}>
            <button type="button" className="skill-node" aria-pressed={row === selected}
              aria-label={`${row.node.name}, level ${row.requiredLevel}, ${skillStateLabels[row.state]}`}
              data-state={row.state} onClick={() => inspect(row.node.id)}>
              <span className="skill-node-icon">
                <img className="pixelated" src={row.art} width="26" height="26" alt="" draggable={false} />
                <SkillMark state={row.state} />
              </span>
              <span className="skill-node-name">{row.node.name}</span>
              <span className="skill-node-level">Lv {row.requiredLevel}</span>
            </button>
          </li>)}
        </ol>
        <div className="skill-key">
          <span><SkillMark state="learned" /> Learned</span>
          <span><SkillMark state="ready" /> Ready</span>
          <span><SkillMark state="locked" /> Locked</span>
        </div>
      </div>
      <section ref={inspector} className="skill-feature" aria-label="Selected skill" data-state={selected.state}>
        <div className="skill-feature-title">
          <span className="skill-feature-icon" aria-hidden="true"><img className="pixelated" src={selected.art} width="30" height="30" alt="" /></span>
          <div><p>{selectedLabel} · Lv {selected.requiredLevel}</p><h3 aria-live="polite">{selected.node.name}</h3></div>
          <small>{blockedPath ? "Preview only" : skillStateLabels[selected.state]}</small>
        </div>
        <div className="skill-effects">
          <p>{selected.node.description}</p>
          {selected.state === "locked" && <p className="skill-requirement">{selected.reason}</p>}
          {selected.state === "ready" && <button className="btn primary" disabled={saving}
            onClick={() => stageAndAdvance([...ids, selected.node.id])}>
            {!path && index === 0 ? `Choose ${preview.name}` : `Learn ${selected.node.name}`} · 1 skill point
          </button>}
          {refund.length > 0 && <button className="btn ghost" disabled={saving}
            onClick={() => stageAndAdvance(ids.filter(id => !refund.includes(id)))}>
            Refund {pointsLabel(refund.length, "skill")}
          </button>}
        </div>
      </section>
    </section>
  </>;
}

function StatTracks({ tracks, className, ids, available, saving, stage, previewBuild }: {
  previewBuild: (ids: string[]) => BuildStats;
  tracks: StatTrackDef[]; className: string; ids: string[]; available: number; saving: boolean; stage: StageSelection;
}) {
  const current = available > 0 ? previewBuild(ids) : undefined;
  return <>{(["basic", "class"] as const).map(group => {
    const title = group === "basic" ? "Basic stats" : `${className} stats`;
    return <section key={group} className="stat-tree-group" aria-label={title}>
      <h3>{title}</h3>
      {tracks.filter(track => track.group === group).map(track => {
        const rank = track.ranks.filter(node => ids.includes(node.id)).length;
        const max = track.ranks.length;
        const next = track.ranks[rank];
        const from = current && next && statValue(current, track);
        const to = from && next && statValue(previewBuild([...ids, next.id]), track);
        return <div className="stat-track" key={track.name}>
          <div className="stat-copy">
            <div className="stat-track-heading"><strong>{track.name}</strong><small>Rank {rank}/{max}</small></div>
            <progress value={rank} max={max} aria-label={`${track.name} rank`} />
            <p>{track.ranks[0]!.description}</p>
            {from && to && <p className="stat-preview">{from} → {to}</p>}
          </div>
          {next && available > 0 && <button className="btn" aria-label={`Upgrade ${track.name}`} disabled={saving}
            onClick={() => stage([...ids, next.id])}>+1 rank</button>}
        </div>;
      })}
    </section>;
  })}</>;
}
