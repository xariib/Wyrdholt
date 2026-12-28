import {
  currentBuild, equippedInstances, plannedTalentIds, promotionCleared, resolveHeroStats,
  TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, type Profile,
} from "@emberbound/game-core";
import type { StatTrackDef, TalentTreeDef } from "@emberbound/shared-types";
import { useLayoutEffect, useRef, useState } from "react";
import { skillArt } from "../../art/skillArt";
import { session } from "../../game/session";
import { Modal, Sheet } from "../components/Common";
import { classScene, MenuBackdrop } from "../components/MenuArt";
import { pct, rate } from "../format";
import { pointsLabel, readySkillsLabel, skillTreeProgress } from "../skillTreeModel";

export type TreeSection = "paths" | "stats";
type StageSelection = (ids: string[]) => void;
type Progress = ReturnType<typeof skillTreeProgress>;
type BuildStats = ReturnType<typeof resolveHeroStats>;
type StatDetails = { name: string; description: string };
const statNames = { hp: "HP", attack: "Attack", armor: "Armor" };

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

export function SkillTree({ profile, tree, onClose, section }: {
  profile: Profile; tree: TalentTreeDef; onClose: () => void; section: TreeSection;
}) {
  const { classId } = tree;
  const className = session.content.classDef(classId).name;
  const treeName = section === "paths" ? "skill tree" : "stat tree";
  const title = `${className} ${treeName}`;
  const { level } = profile.character;
  const saved = plannedTalentIds(profile, tree);
  const [draft, setDraft] = useState<string[] | null>(null);
  const ids = draft ?? saved;
  const progress = skillTreeProgress(profile, tree, ids);
  const { skillReady, statsReady, statAvailable, skillSpendable, nextSkill, huntPoint } = progress;
  const queued = profile.pending?.talents?.[classId] !== undefined;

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
  const statStatus = statsReady ? pointsLabel(statAvailable, "stat")
    : level < maxLevel ? `Next point at Lv ${level + 1}` : "All points spent";

  function close() {
    if (saving) return;
    if (draft) setConfirmDiscard(true);
    else onClose();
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

  async function save(selection: string[], message: string, resetPath=false) {
    setSaving(true);
    setNotice("");
    try {
      const result = await session.saveTalents(classId, selection, resetPath);
      if (result.ok) setDraft(null);
      setNotice(result.ok ? message : result.error);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <Sheet className="skill-sheet" label={title} onClose={close}>
      <header className="skill-heading">
        <MenuBackdrop scene={classScene(classId)} />
        <div>
          <p>Level {level} · <span aria-live="polite" data-ready={section === "paths" ? skillReady : statsReady}>
            {section === "paths" ? combatStatus : statStatus}
          </span></p>
          <h2>{title}</h2>
        </div>
        <div className="skill-heading-actions">
          <button className="btn" aria-label="How points work" onClick={() => setShowPoints(true)}>?</button>
          <button className="btn sheet-close" aria-label={`Close ${treeName}`} disabled={saving} onClick={close}>×</button>
        </div>
      </header>
      <div className="skill-body" data-footer={hasFooter}>
        {section === "paths" ? <CombatPaths {...{ tree, ids, saved, level, progress, saving, stage }} /> : <div className="skill-stats">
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
            onClick={() => setConfirmReset(true)}>Reset skills</button>}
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
        {section === "paths" ? <>
          <p>Learn path skills in order. Their effects apply automatically in combat.</p>
          <p>Each class gains skill points at levels {TALENT_POINT_LEVELS.join(", ")}. {huntPoint ? "This class has earned its Hunt utility point."
            : `Your first daily Hunt win as ${className} grants a separate utility choice.`}</p>
        </> : <p>Each character level grants one stat point per class. Each stat rank costs one point.</p>}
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
    {confirmReset && <Modal label={`Reset both ${className} trees`} onClose={() => setConfirmReset(false)}>
      <div className="stack">
        <h2>Reset {className} skills?</h2>
        <p>Refund {pointsLabel(saved.length - savedStatCount, "skill")} and reopen all four paths. You can also refund {pointsLabel(savedStatCount, "stat")}.</p>
        {savedStatCount>0 && savedStatCount<saved.length && <button className="btn gold" onClick={()=>{
          setConfirmReset(false);
          void save(saved.filter(id=>id.includes("_stat_")), "Combat path reset. Stats kept.",true);
        }}>Reset path · Keep stats</button>}
        {draft && <p>Your unsaved changes will also be cleared.</p>}
        <div className="talent-actions">
          <button className="btn" onClick={() => setConfirmReset(false)}>Keep build</button>
          <button className="btn primary" onClick={() => {
            setConfirmReset(false);
            void save([], `Both ${className} trees reset.`);
          }}>Reset both trees</button>
        </div>
      </div>
    </Modal>}
  </>;
}

const roles:Record<string,string> = {
  Ironbound:"Ward counters",Breaker:"Fractures","Dawn Palm":"Overhealing","Hollow Bell":"Resonance",
  Stormcall:"Chain casts",Frostscript:"Chill",Deadeye:"Focus",Trailblazer:"Transfers",
  "Red Blade":"Bleed",Shieldwall:"Retaliation","Gale Fist":"Combos","Stone Form":"Recovery",
  Cinderweaving:"Burn", Mirrorcraft:"Ward","Forked Bow":"Split shots","Adder Fang":"Poison",
};

function CombatPaths({tree, ids, level, progress, saving, stage}: {
  tree: TalentTreeDef; ids:string[]; saved:string[]; level:number; progress:Progress; saving:boolean; stage:StageSelection;
}) {
  const {path,huntPoint,nextSkill} = progress;
  const [preview,choose] = useState(path ?? tree.branches[0]!);
  const [inspect,read] = useState<number>();
  const first = useRef<HTMLButtonElement>(null);
  const learned = (node:typeof preview.nodes[number]) => ids.includes(node.id) ? node
    : node.alternative && ids.includes(node.alternative.id) ? node.alternative : undefined;
  const next = preview.nodes.findIndex(n=>!learned(n));
  const blocked = path && path !== preview;
  const utility = preview.hunt?.find(n=>ids.includes(n.id));
  const node = inspect === undefined ? undefined : preview.nodes[inspect];
  const options = node ? node.alternative ? [node,node.alternative] : [node] : preview.hunt ?? [];
  const ready = !blocked && (node ? inspect===next && level>=TALENT_TIER_LEVELS[next]! : path && huntPoint && !utility);
  useLayoutEffect(()=>{ first.current?.scrollIntoView({block:"nearest"}); },[preview]);
  return <section className="path-browser">
    <div className="path-grid" role="group" aria-label="Compare combat paths">
      {tree.branches.map(b=><button key={b.name} className="btn" aria-label={b.name} aria-description={(path===b?"Chosen path. ":path?"Preview only. ":"")+(pathSummaries[b.nodes[0]!.id]??b.description)} aria-pressed={preview===b} onClick={()=>choose(b)}>
        <img src={skillArt(b.nodes[0]!.id)} alt="" className="pixelated" width="24" height="24"/>
        <span>{path===b && "✓ "}{b.name}<small>{path && path!==b ? "Preview only" : roles[b.name] ?? b.description}</small></span>
      </button>)}
    </div>
    <div className="path-hint small">{blocked ? "Reset or equip a saved build to switch." : !path ? "First skill locks one path. Reset free or switch loadouts."
      : nextSkill ? `${nextSkill.name} · Lv ${nextSkill.level} · ${Math.max(0,nextSkill.level-level)} levels left` : "Core path complete"}
      <br/>{TALENT_POINT_LEVELS.filter(l=>l<=level).length}/14 earned · {pathSummaries[preview.nodes[0]!.id] ?? preview.description}</div>
    <div className="path-scroll">
      <button className="btn" onClick={()=>read(-1)}>Hunt · {utility?.name ?? (huntPoint ? "Choose utility" : "Win a Hunt")}</button>
      {preview.nodes.map((n,i)=>{
        const chosen = learned(n);
        return <button className="btn" key={n.id} aria-current={i===next?"step":undefined} data-ready={!blocked && i===next && level>=TALENT_TIER_LEVELS[i]!}
          ref={i===next ? first : undefined} onClick={()=>read(i)}>
          <img alt="" className="pixelated" width="26" height="26" src={skillArt((chosen??n).id)}/>
          <span>Lv {TALENT_TIER_LEVELS[i]} · {chosen?.name ?? (n.alternative ? "Choose one · "+n.name+" / "+n.alternative.name : n.name)}</span>
          <b>{chosen ? "✓" : "›"}</b>
        </button>;
      })}
    </div>
    {inspect!==undefined && <Modal label="Skill details" onClose={()=>read(undefined)}>
      <h2>{preview.name} · {node ? "Lv "+TALENT_TIER_LEVELS[inspect] : "Hunt"}</h2>
      {!ready && <p>{blocked ? "Preview only. Reset to switch paths." : node && learned(node) || !node && utility ? "Learned" : node ? "Requires level "+TALENT_TIER_LEVELS[inspect]+(inspect>0 ? " and tier "+inspect : "") : "Choose this path and win a Hunt."}</p>}
      {options.map(n=><section key={n.id} className="trial-skill">
        <h3><img width="24" height="24" className="pixelated" alt="" src={skillArt(n.id)}/>{ids.includes(n.id) && "✓ "}{n.name}</h3>
        <p>{n.description}</p>
        <button className="btn gold" hidden={!ready} disabled={!ready || saving} onClick={()=>{stage([...ids,n.id]); read(undefined);}}>
          {path || inspect!==0 ? "Learn "+n.name : "Choose "+preview.name} · 1 {node ? "skill" : "Hunt"} point
        </button></section>)}
      {options.map(n=>ids.includes(n.id) && (!node || !preview.nodes.slice(inspect+1).some(learned)) && (inspect!==0 || !utility) &&
        <button key={n.id} className="btn" onClick={()=>{stage(ids.filter(id=>id!==n.id));read(undefined);}}>Refund {n.name}</button>)}
      <button className="btn" onClick={()=>read(undefined)}>Back</button>
    </Modal>}
  </section>;
}

function BuildReview({ tree, saved, draft, previewBuild, onClose, onSave }: {
  tree: TalentTreeDef; saved: string[]; draft: string[]; previewBuild: (ids: string[]) => BuildStats;
  onClose: () => void; onSave: () => void;
}) {
  const before = previewBuild(saved);
  const after = previewBuild(draft);
  const skills = tree.branches.flatMap(b => [...b.nodes.flatMap(n=>n.alternative?[n,n.alternative]:[n]),...b.hunt??[]])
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
