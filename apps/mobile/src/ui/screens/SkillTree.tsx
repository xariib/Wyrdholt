import { chosenTalentPath, plannedTalentIds, TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, talentPoints, type Profile } from "@emberbound/game-core";
import type { StatTrackDef, TalentTreeDef } from "@emberbound/shared-types";
import { useState } from "react";
import { session } from "../../game/session";
import { Modal, Sheet } from "../components/Common";

type SaveSelection = (ids: string[], message: string) => Promise<void>;

export function SkillTree({ profile, tree, onClose }: { profile: Profile; tree: TalentTreeDef; onClose: () => void }) {
  const { classId } = tree;
  const className = session.content.classDef(classId).name;
  const { level, huntTalentClasses } = profile.character;
  const ids = plannedTalentIds(profile, tree);
  const path = chosenTalentPath(tree, ids);
  const huntPoint = huntTalentClasses?.includes(classId);
  const points = talentPoints(level, huntPoint);
  const available = points - ids.length;
  const nextLevel = TALENT_POINT_LEVELS.find(required => required > level);
  const queued = profile.pending?.talents?.[classId] !== undefined;
  const [section, setSection] = useState<"paths" | "stats">("paths");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const save: SaveSelection = async (selection, message) => {
    setSaving(true);
    setNotice("");
    try {
      const result = await session.saveTalents(classId, selection);
      setNotice(result.ok ? message : result.error);
    } finally {
      setSaving(false);
    }
  };

  return <>
    <Sheet label={`${className} skill tree`} onClose={() => { if (!saving) onClose(); }}>
      <div className="stack skill-tree">
        <div className="row spread">
          <div><span className="small muted">Character level {level}</span><h2>{className} skill tree</h2></div>
          <button className="btn ghost sheet-close" aria-label="Close skill tree" disabled={saving} onClick={onClose}>×</button>
        </div>
        <div className="skill-budget">
          <strong>{available} of {points} points available</strong>
          {nextLevel && <span className="small muted">Next point at level {nextLevel}</span>}
        </div>
        {queued && <p className="small gold">Changes take effect after this fight.</p>}
        <div className="skill-sections" role="group" aria-label="Skill tree sections">
          <button className="btn" aria-pressed={section === "paths"} onClick={() => setSection("paths")}>Combat paths</button>
          <button className="btn" aria-pressed={section === "stats"} onClick={() => setSection("stats")}>Stat tree</button>
        </div>
        {section === "paths" ? <CombatPaths {...{ tree, ids, path, level, available, saving, save }} /> : <>
          <p className="small muted">Each rank costs one {className} skill point. {path ? `Chosen path · ${path.name}.` : "You can train stats before choosing a path."}</p>
          <StatTracks tracks={tree.statTracks ?? []} {...{ className, ids, available, saving, save }} />
        </>}
        {notice && <p className="small" role="status">{notice}</p>}
        <div className="skill-footer">
          <p className="small muted">{huntPoint ? "Hunt bonus point earned." : `First weekly Hunt win as ${className} earns one bonus point.`}</p>
          <button className="btn" disabled={saving || !ids.length} onClick={() => setConfirmReset(true)}>Reset skill tree</button>
        </div>
      </div>
    </Sheet>
    {confirmReset && <Modal label={`Reset ${className} skill tree`} onClose={() => setConfirmReset(false)}>
      <div className="stack">
        <h2>Reset {className} skill tree?</h2>
        <p>Refund {ids.length} spent {ids.length === 1 ? "point" : "points"} from this class’s skills and stats. Both combat paths will be open again.</p>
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

function CombatPaths({ tree, path, ids, level, available, saving, save }: {
  tree: TalentTreeDef; path: ReturnType<typeof chosenTalentPath>; ids: string[]; level: number;
  available: number; saving: boolean; save: SaveSelection;
}) {
  const [focus, setFocus] = useState((path ?? tree.branches[0]!).nodes[0]!.id);
  const preview = path ?? tree.branches.find(branch => branch.nodes.some(node => node.id === focus)) ?? tree.branches[0]!;
  const index = Math.max(0, preview.nodes.findIndex(node => node.id === focus));
  const node = preview.nodes[index]!;
  const learned = ids.includes(node.id);
  const prerequisite = preview.nodes[index - 1];
  const requiredLevel = TALENT_TIER_LEVELS[index]!;
  const locked = level < requiredLevel ? `Requires character level ${requiredLevel}.`
    : prerequisite && !ids.includes(prerequisite.id) ? `Learn ${prerequisite.name} first.`
    : available === 0 ? "All available points are spent." : "";
  return <>
    {!path && <p className="small muted">Learn the first skill in a path to choose it. The other path locks until you reset this tree.</p>}
    <div className="talent-actions" role="group" aria-label="Skill paths">
      {tree.branches.map(branch => {
        const lockedPath = !!path && branch !== path;
        return <button key={branch.name} className="btn skill-path" aria-pressed={preview === branch}
          disabled={saving || lockedPath} data-chosen={path === branch}
          onClick={() => setFocus(branch.nodes.find(entry => !ids.includes(entry.id))?.id ?? branch.nodes[0]!.id)}>
          <strong>{branch.name}</strong>
          <small>{path === branch ? "Chosen path" : lockedPath ? "Locked until reset" : branch === preview ? "Previewing" : "Preview path"}</small>
        </button>;
      })}
    </div>
    <section aria-label={preview.name}>
      <p className="small muted">{preview.description}</p>
      <div className="skill-line">
        {preview.nodes.map((entry, i) => {
          const owned = ids.includes(entry.id);
          const open = level >= TALENT_TIER_LEVELS[i]! && (!i || ids.includes(preview.nodes[i - 1]!.id));
          return <button key={entry.id} className="btn talent-node" aria-pressed={entry === node}
            data-state={owned ? "learned" : open && available ? "open" : "locked"} onClick={() => setFocus(entry.id)}>
            <span className="skill-level">Lv {TALENT_TIER_LEVELS[i]}</span><strong>{entry.name}</strong>
            <small>{owned ? "Learned" : !open ? "Locked" : available ? "Available" : "No points"}</small>
          </button>;
        })}
      </div>
    </section>
    <section className="skill-detail stack" aria-label="Selected skill">
      <h3>{node.name}</h3><p className="small">{node.description}</p>
      {!learned && <>
        {locked && <p className="small muted">{locked}</p>}
        <button className="btn primary" disabled={saving || !!locked} onClick={() =>
          void save([...ids, node.id], path ? `${node.name} learned.` : `${preview.name} chosen.`)}>
          {!path && index === 0 ? `Choose ${preview.name}` : `Learn ${node.name}`} · 1 point
        </button>
      </>}
      {learned && index > 0 && <button className="btn" disabled={saving} onClick={() => {
        const removed = preview.nodes.slice(index).map(entry => entry.id);
        void save(ids.filter(id => !removed.includes(id)), "Skill points refunded.");
      }}>Refund from here</button>}
    </section>
  </>;
}

function StatTracks({ tracks, className, ids, available, saving, save }: {
  tracks: StatTrackDef[]; className: string; ids: string[]; available: number; saving: boolean; save: SaveSelection;
}) {
  return <>{(["basic", "class"] as const).map(group => {
    const title = group === "basic" ? "Basic stats" : `${className} stats`;
    return <section key={group} className="stat-tree-group" aria-label={title}>
      <h3>{title}</h3>
      {tracks.filter(track => track.group === group).map(track => {
        const rank = track.ranks.filter(node => ids.includes(node.id)).length;
        const next = track.ranks[rank];
        return <div className="stat-track" key={track.name}>
          <div>
            <strong>{track.name}</strong> <span className="small muted">Rank {rank}/{track.ranks.length}</span>
            <p className="small">{track.ranks[0]!.description}</p>
            <div className="stat-ranks" aria-hidden="true">
              {track.ranks.map((entry, i) => <span key={entry.id} data-trained={i < rank} />)}
            </div>
          </div>
          <button className="btn" aria-label={`Upgrade ${track.name}`} disabled={saving || !available || !next}
            onClick={() => { if (next) void save([...ids, next.id], `${track.name} trained to rank ${rank + 1}.`); }}>
            {next ? "+1 rank" : "Max rank"}
          </button>
        </div>;
      })}
    </section>;
  })}</>;
}
