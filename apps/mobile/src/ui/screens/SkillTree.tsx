import {
  currentBuild, equippedInstances, plannedTalentIds, promotionCleared, resolveHeroStats,
  TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, type Profile,
} from "@emberbound/game-core";
import type { BuildSnapshot, ItemInstance, StatTrackDef, TalentTreeDef } from "@emberbound/shared-types";
import { useLayoutEffect, useRef, useState } from "react";
import { skillArt } from "../../art/skillArt";
import { session } from "../../game/session";
import { Modal, Sheet } from "../components/Common";
import { classScene, MenuBackdrop } from "../components/MenuArt";
import { pct, rate } from "../format";
import { pointsLabel, readySkillsLabel, skillTreeProgress } from "../skillTreeModel";

type StageSelection = (ids: string[]) => void;
type Progress = ReturnType<typeof skillTreeProgress>;
type BuildStats = ReturnType<typeof resolveHeroStats>;
type StatDetails = { name: string; description: string };
const statNames = { hp: "HP", attack: "Attack", armor: "Armor" };
const skillMarks = { learned: "✓", draft: "…", ready: "+", locked: "" };
const pathSummaries: Record<string, string> = {
  warrior_notch: "Stack bleeding and finish a single foe.",
  warrior_riposte: "Take hits, strike back, and sweep groups.",
  monk_gale_step: "Fast combos and group damage.",
  monk_mending_palm: "Healing, counters, and armor piercing.",
  mage_cinder_spark: "Burn stacks, bursts, and group damage.",
  mage_mirror_veil: "Protective wards and extra spell hits.",
  ranger_forked_shot: "Spread arrows and poison across a group.",
  ranger_adder_bite: "Pierce armor and build up a venom burst on one foe.",
};

function statValue(result: BuildStats, track: StatTrackDef): string | undefined {
  const first = track.ranks[0]!;
  const bonus = first.techniqueBonus;
  if (bonus) {
    const mechanic = result.mechanics.find((m, index) => m.id === bonus.mechanicId && result.mechanicSources[index] === "class");
    const value = (mechanic as Partial<Record<typeof bonus.field, number>> | undefined)?.[bonus.field];
    if (value === undefined) return;
    return bonus.field.endsWith("Ms") ? value / 1000 + "s" : value / 100 + "% Attack";
  }
  const key = Object.keys(first.stats!)[0] as keyof typeof statNames;
  return result.display[key] + " " + statNames[key];
}

interface OnlineTraining {
  build: BuildSnapshot;
  items: ItemInstance[];
  submit: (talentIds: string[]) => Promise<{ ok: true } | { ok: false; error: string }>;
}

type TrainingSource = { profile: Profile; online?: never }
  | { profile: Pick<Profile, "character" | "pending">; online: OnlineTraining };

export function SkillTree({ profile, tree, onClose, online }: TrainingSource & { tree: TalentTreeDef; onClose: () => void }) {
  const { classId } = tree;
  const className = session.content.classDef(classId).name;
  const { level } = profile.character;
  const saved = plannedTalentIds(profile, tree);
  const [draft, setDraft] = useState<string[] | null>(null);
  const ids = draft ?? saved;
  const progress = skillTreeProgress(profile, tree, ids);
  const { skillReady, statsReady, statAvailable, skillSpendable, nextSkill, huntPoint } = progress;
  const queued = profile.pending?.talents?.[classId] !== undefined;
  const [section, setSection] = useState<"paths" | "stats">(statsReady && !skillReady ? "stats" : "paths");
  const [inspectedId, setInspectedId] = useState<string>();
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [showPoints, setShowPoints] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [statDetails, setStatDetails] = useState<StatDetails>();
  const stage: StageSelection = selection => {
    setDraft(selection.length === saved.length && selection.every(id => saved.includes(id)) ? null : selection);
    setNotice("");
  };
  const maxLevel = session.content.snapshot.config.maxCharacterLevel;
  const savedStatCount = saved.filter(id => id.includes("_stat_")).length;
  const canReset = saved.length > 0 && !draft;
  const hasFooter = !!(draft || queued || notice || canReset);
  const combatStatus = skillReady ? readySkillsLabel(skillSpendable) : !nextSkill ? "Path complete"
    : level < nextSkill.level ? `Next at Lv ${nextSkill.level}` : "Next skill locked";

  function close() {
    if (saving) return;
    if (draft) setConfirmDiscard(true);
    else onClose();
  }

  function previewBuild(selection: string[]) {
    const build = { ...(online ? online.build : currentBuild(profile)), classId, masteryXp: profile.character.masteryXp[classId] ?? 0, talentIds: selection };
    if (huntPoint) build.huntTalentPoint = true;
    else delete build.huntTalentPoint;
    if (online) return resolveHeroStats(session.content, build, new Map(online.items.map(item => [item.id, item])));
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
      const result = online ? await online.submit(selection) : await session.saveTalents(classId, selection);
      if (result.ok) setDraft(null);
      setNotice(result.ok ? message : result.error);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <Sheet className="skill-sheet" label={`${className} skill tree`} onClose={close}>
      <header className="skill-heading">
        <MenuBackdrop scene={classScene(classId)} />
        <div><p>Character level {level}</p><h2>{className} skill tree</h2></div>
        <div className="skill-heading-actions">
          <button className="btn" aria-label="How points work" onClick={() => setShowPoints(true)}>?</button>
          <button className="btn sheet-close" aria-label="Close skill tree" disabled={saving} onClick={close}>×</button>
        </div>
      </header>
      <div className="skill-sections" role="group" aria-label="Skill tree sections">
        <button className="btn" aria-label="Combat paths" aria-describedby={`${classId}-skill-points`}
          aria-pressed={section === "paths"} onClick={() => setSection("paths")}>
          <strong>Combat paths</strong>
          <small id={`${classId}-skill-points`} data-ready={skillReady}>{combatStatus}</small>
        </button>
        <button className="btn" aria-label="Stat tree" aria-describedby={`${classId}-stat-points`}
          aria-pressed={section === "stats"} onClick={() => setSection("stats")}>
          <strong>Stat tree</strong><small id={`${classId}-stat-points`} data-ready={statsReady}>{statsReady ? pointsLabel(statAvailable, "stat") : "No upgrades available"}</small>
        </button>
      </div>
      <div className="skill-body" data-footer={hasFooter}>
        {section === "paths" ? <CombatPaths {...{ tree, ids, saved, level, progress, saving, stage, inspectedId }}
          onInspect={setInspectedId} onReset={() => setConfirmReset(true)} /> : <div className="skill-stats">
          {!statsReady && <p className="skill-guidance">
            {level < maxLevel ? `Next stat point at level ${level + 1}` : "All stat points spent"}
          </p>}
          <StatTracks tracks={tree.statTracks ?? []} {...{ className, ids, saved, available: statAvailable, saving, stage, previewBuild }}
            onInspect={setStatDetails} />
        </div>}
      </div>
      {hasFooter && <footer className="skill-save">
        {(notice || queued || canReset) && <div className="skill-save-meta">
          {(notice || queued) && <div>
            {notice && <p role="status">{notice}</p>}
            {queued && <p className="gold">Saved changes take effect after this fight.</p>}
          </div>}
          {canReset && <button className="btn ghost skill-reset" disabled={saving}
            onClick={() => setConfirmReset(true)}>Reset skill tree</button>}
        </div>}
        {draft && <div className="skill-save-actions" role="group" aria-label="Unsaved changes">
          <button className="btn ghost skill-review-trigger" disabled={saving} onClick={() => setShowReview(true)}>Review changes</button>
          <button className="btn ghost" disabled={saving} onClick={() => setDraft(null)}>Discard</button>
          <button className="btn primary" disabled={saving} onClick={() => void save(draft, "Build saved.")}>Save changes</button>
        </div>}
      </footer>}
    </Sheet>
    {confirmDiscard && <Modal label="Discard unsaved changes" onClose={() => setConfirmDiscard(false)}>
      <div className="stack">
        <h2>Discard unsaved changes?</h2>
        <div className="talent-actions">
          <button className="btn" onClick={() => setConfirmDiscard(false)}>Keep editing</button>
          <button className="btn" onClick={onClose}>Discard and close</button>
        </div>
      </div>
    </Modal>}
    {showReview && draft && <BuildReview {...{ tree, saved, draft, previewBuild }}
      onClose={() => setShowReview(false)} onSave={() => {
        setShowReview(false);
        void save(draft, "Build saved.");
      }} />}
    {showPoints && <Modal label="How points work" onClose={() => setShowPoints(false)}>
      <div className="stack">
        <h2>How points work</h2>
        <p>Each class has its own skill and stat points. Learn path skills in order. Their effects apply automatically in combat.</p>
        <p>Gain skill points at levels {TALENT_POINT_LEVELS.join(", ")}. {huntPoint ? "This class has earned its bonus Hunt skill point."
          : `Your first daily Hunt win as ${className} grants one bonus skill point.`}</p>
        <p>Each character level grants one stat point per class. Each stat rank costs one point.</p>
        <button className="btn" onClick={() => setShowPoints(false)}>Done</button>
      </div>
    </Modal>}
    {statDetails && <Modal label={`${statDetails.name} details`} onClose={() => setStatDetails(undefined)}>
      <div className="stack">
        <h2>{statDetails.name}</h2>
        <p>{statDetails.description}</p>
        <button className="btn" onClick={() => setStatDetails(undefined)}>Done</button>
      </div>
    </Modal>}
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

function CombatPaths({ tree, ids, saved, level, progress, saving, stage, inspectedId, onInspect, onReset }: {
  tree: TalentTreeDef; ids: string[]; saved: string[]; level: number; progress: Progress;
  saving: boolean; stage: StageSelection; inspectedId?: string;
  onInspect: (id: string | undefined) => void; onReset: () => void;
}) {
  const { path, nextSkill, nextSkillPointLevel, skillReady } = progress;
  const branches = tree.branches.map((branch, index) => {
    const next = branch.nodes.findIndex(node => !ids.includes(node.id));
    const signature = branch.nodes.filter(node => node.mechanic).at(-1);
    return { branch, next, signature, learned: next < 0 ? branch.nodes.length : next, tone: index === 0 ? "gold" : "teal" };
  });
  const current = branches.find(({ branch }) => branch.nodes.some(node => node.id === inspectedId))
    ?? branches.find(({ branch }) => branch === path) ?? branches[0]!;
  const preview = current.branch;
  const blockedPath = path && path !== preview ? path : undefined;
  const savedChoice = blockedPath && saved.includes(blockedPath.nodes[0]!.id);
  const inspectedIndex = preview.nodes.findIndex(node => node.id === inspectedId);
  const nextIndex = blockedPath ? -1 : current.next;
  const defaultIndex = current.next < 0 ? current.learned - 1 : current.next;
  const selectedIndex = inspectedIndex >= 0 ? inspectedIndex : defaultIndex;
  const selected = preview.nodes[selectedIndex]!;
  const selectedLevel = TALENT_TIER_LEVELS[selectedIndex]!;
  const previous = preview.nodes[selectedIndex - 1];
  const ready = selectedIndex === nextIndex && skillReady;
  const readySkillName = !ready && skillReady ? path ? nextSkill?.name : preview.nodes[0]!.name : undefined;
  const refund = selectedIndex > 0 ? preview.nodes.slice(selectedIndex, current.learned).map(node => node.id) : [];
  const selectedButton = useRef<HTMLButtonElement>(null);
  const learnAction = useRef<HTMLButtonElement>(null);
  const details = useRef<HTMLElement>(null);
  const focusAfterChange = useRef(false);
  const detailId = tree.classId + "-skill-details";

  useLayoutEffect(() => {
    if (details.current) details.current.scrollTop = 0;
    selectedButton.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (focusAfterChange.current) {
      if (learnAction.current) learnAction.current.focus();
      else selectedButton.current?.focus({ preventScroll: true });
      focusAfterChange.current = false;
    }
  }, [selected.id, ready]);

  let status = "Requires character level " + selectedLevel;
  if (selectedIndex < current.learned) status = saved.includes(selected.id) ? "Learned" : "Added to your draft";
  else if (ready) status = path ? "Ready to learn" : "Learning this skill chooses your path until you reset.";
  else if (blockedPath) status = savedChoice ? "Reset the skill tree to leave " + blockedPath.name + "."
    : "Discard your changes to leave " + blockedPath.name + ".";
  else if (previous && !ids.includes(previous.id)) status = "Learn " + previous.name + " first";
  else if (selectedIndex === nextIndex && level >= selectedLevel) status = nextSkillPointLevel ? "Next skill point at level " + nextSkillPointLevel
    : "Win your first daily Hunt as this class for a bonus skill point";

  function stageAndInspectNext(selection: string[]) {
    focusAfterChange.current = true;
    onInspect(undefined);
    stage(selection);
  }

  function showReadySkill() {
    focusAfterChange.current = true;
    onInspect((path ?? preview).nodes.find(node => !ids.includes(node.id))?.id);
  }

  return <div className="skill-combat">
    <div className="skill-map">
      <div className="skill-paths" data-chosen={!!path} role="group" aria-label="Compare combat paths">
        {branches.map(({ branch, next, learned, signature, tone }) => {
          const first = branch.nodes[0]!;
          return <button key={branch.name} className="btn skill-path" data-tone={tone}
            aria-pressed={preview === branch} aria-label={branch.name}
            aria-describedby={first.id + "-summary"} aria-controls={detailId}
            onClick={() => onInspect(branch.nodes[next < 0 ? learned - 1 : next]!.id)}>
            <strong>{branch.name}</strong>
            <span className="skill-path-summary" id={first.id + "-summary"}>
              {path && <small data-ready={path === branch}>{path === branch
                ? (saved.includes(first.id) ? "Chosen path" : "Path in draft") : "Preview only"}</small>}
              <span>{pathSummaries[first.id] ?? branch.description}</span>
              {!path && signature && <small className="skill-path-milestone">
                <span aria-hidden="true">◆ </span>Lv {TALENT_TIER_LEVELS[branch.nodes.indexOf(signature)]} · {signature.name}
              </small>}
            </span>
          </button>;
        })}
      </div>
      <div className="skill-map-scroll">
        <div className="skill-branches">
          <div className="skill-levels" aria-hidden="true">
            {tree.branches[0]!.nodes.map((node, index) => <span key={node.id}>Lv {TALENT_TIER_LEVELS[index]}</span>)}
          </div>
          {branches.map(({ branch, next, learned, signature, tone }) => <ol className="skill-steps" key={branch.name}
            data-tone={tone} role="list" aria-label={branch.name + " skills in order"}>
            {branch.nodes.map((node, index) => {
              const isNext = index === next && (!path || path === branch);
              const state = index < learned ? saved.includes(node.id) ? "learned" : "draft"
                : isNext && skillReady ? "ready" : "locked";
              const requiredLevel = TALENT_TIER_LEVELS[index]!;
              const stateLabel = { learned: ", learned", draft: ", in draft", ready: ", ready to learn", locked: "" }[state];
              const isSignature = node === signature;
              return <li key={node.id}>
                <button className="btn skill-step" ref={node.id === selected.id ? selectedButton : undefined}
                  aria-pressed={node.id === selected.id} aria-controls={detailId}
                  aria-current={isNext ? "step" : undefined} data-state={state} data-signature={isSignature}
                  aria-label={node.name + ", level " + requiredLevel + stateLabel + (isSignature ? ", signature skill" : "")}
                  onClick={() => onInspect(node.id)}>
                  <span className="skill-step-icon">
                    <img className="pixelated" src={skillArt(node.id)} width="20" height="20" alt="" draggable={false} />
                    {skillMarks[state] && <span className="skill-step-mark" aria-hidden="true">{skillMarks[state]}</span>}
                  </span>
                  <strong>{isSignature && <span className="skill-signature-mark" aria-hidden="true">◆ </span>}{node.name}</strong>
                </button>
              </li>;
            })}
          </ol>)}
        </div>
      </div>
    </div>
    <section id={detailId} className="skill-step-card" ref={details} aria-label="Skill details" data-tone={current.tone}>
      <div className="skill-step-copy" aria-live="polite">
        <div className="skill-step-heading">
          <span className="skill-detail-icon"><img className="pixelated" src={skillArt(selected.id)} width="28" height="28"
            alt="" draggable={false} /></span>
          <div><small>{selected === current.signature ? "Signature skill" : preview.name} · Lv {selectedLevel}</small><h3>{selected.name}</h3></div>
        </div>
        <p>{selected.description}</p>
        <p className="skill-step-status">{status}</p>
      </div>
      {(ready || readySkillName || savedChoice || refund.length > 0) && <div className="skill-step-actions">
        {ready && <button ref={learnAction} className="btn primary" disabled={saving}
          onClick={() => stageAndInspectNext([...ids, selected.id])}>
          {path ? "Learn " + selected.name : "Choose " + preview.name} · 1 skill point
        </button>}
        {readySkillName && <button className="btn" onClick={showReadySkill}>Go to {readySkillName}</button>}
        {savedChoice && <button className="btn ghost" disabled={saving} onClick={onReset}>Review reset</button>}
        {refund.length > 0 && <button className="btn ghost" disabled={saving}
          aria-label={"Refund " + selected.name + (refund.length > 1 ? " and later skills" : "")}
          onClick={() => stageAndInspectNext(ids.filter(id => !refund.includes(id)))}>
          Refund {pointsLabel(refund.length, "skill")}
        </button>}
      </div>}
    </section>
  </div>;
}

function BuildReview({ tree, saved, draft, previewBuild, onClose, onSave }: {
  tree: TalentTreeDef; saved: string[]; draft: string[]; previewBuild: (ids: string[]) => BuildStats;
  onClose: () => void; onSave: () => void;
}) {
  const before = previewBuild(saved);
  const after = previewBuild(draft);
  const skills = tree.branches.flatMap(branch => branch.nodes)
    .filter(node => saved.includes(node.id) !== draft.includes(node.id));
  const values = [
    ...(tree.statTracks ?? []).map(track => {
      const read = (stats: BuildStats, ids: string[]) => statValue(stats, track)
        ?? `Rank ${track.ranks.filter(node => ids.includes(node.id)).length}`;
      return [track.name, read(before, saved), read(after, draft)];
    }),
    ["Attack speed", rate(before.attackRateMilli), rate(after.attackRateMilli)],
    ["Critical chance", pct(before.critBp), pct(after.critBp)],
  ].filter(([, from, to]) => from !== to);

  return <Modal label="Review build changes" onClose={onClose}>
    <div className="stack skill-build-review">
      <h2>Review build changes</h2>
      {skills.length > 0 && <ul className="skill-review-list" aria-label="Combat skill changes">
        {skills.map(node => <li key={node.id}>
          <img className="pixelated" src={skillArt(node.id)} width="24" height="24" alt="" />
          <div>
            <strong>{node.name}</strong> <small>{draft.includes(node.id) ? "Learn" : "Refund"}</small>
            <p>{node.description}</p>
          </div>
        </li>)}
      </ul>}
      {values.length > 0 && <table className="skill-review-table" aria-label="Stat changes">
        <thead><tr><th scope="col">Stat</th><th scope="col">Saved</th><th scope="col">Draft</th></tr></thead>
        <tbody>{values.map(([label, from, to]) => <tr key={label}>
          <th scope="row">{label}</th><td>{from}</td><td>{to}</td>
        </tr>)}</tbody>
      </table>}
      <div className="talent-actions">
        <button className="btn" onClick={onClose}>Back to tree</button>
        <button className="btn primary" onClick={onSave}>Save changes</button>
      </div>
    </div>
  </Modal>;
}

function StatTracks({ tracks, className, ids, saved, available, saving, stage, previewBuild, onInspect }: {
  previewBuild: (ids: string[]) => BuildStats;
  tracks: StatTrackDef[]; className: string; ids: string[]; saved: string[]; available: number; saving: boolean; stage: StageSelection;
  onInspect: (details: StatDetails) => void;
}) {
  const current = previewBuild(ids);
  return <div className="stat-tracks">{(["basic", "class"] as const).map(group => {
    const title = group === "basic" ? "Core stats" : `${className} techniques`;
    return <section key={group} className="stat-tree-group" aria-label={title}>
      <h3>{title}</h3>
      {tracks.filter(track => track.group === group).map(track => {
        const first = track.ranks[0]!;
        const rank = track.ranks.filter(node => ids.includes(node.id)).length;
        const savedRank = track.ranks.filter(node => saved.includes(node.id)).length;
        const max = track.ranks.length;
        const next = track.ranks[rank];
        const from = statValue(current, track);
        const to = from && next && available > 0 ? statValue(previewBuild([...ids, next.id]), track) : undefined;
        const valuesId = `${first.id}-values`;
        return <article className="stat-track" key={track.name} data-staged={rank !== savedRank} aria-labelledby={`${first.id}-title`}>
          <button className="stat-track-details" aria-label={`${track.name} details`}
            aria-describedby={from ? valuesId : undefined}
            onClick={() => onInspect({ name: track.name, description: (next ?? first).description })}>
            <strong id={`${first.id}-title`}>{track.name} <span aria-hidden="true">›</span></strong>
            {from && <span className="stat-values" id={valuesId}>
              <span className="skill-sr-only">Current </span><span className="stat-current">{from}</span>
              {to && <>
                <span aria-hidden="true"> → </span><span className="skill-sr-only">, next rank </span>
                <span className="stat-next">{to}</span>
              </>}
            </span>}
          </button>
          <div className="stat-rank">
            <small>{next ? `Rank ${rank}/${max}` : "Max rank"}</small>
            <progress value={rank} max={max} aria-label={`${track.name} rank`} />
          </div>
          {next && available > 0 && <button className="btn stat-upgrade" aria-label={`Upgrade ${track.name}`} disabled={saving}
            onClick={() => stage([...ids, next.id])}>+1</button>}
        </article>;
      })}
    </section>;
  })}</div>;
}
