import { selectedTalents, TALENT_POINT_LEVELS, TALENT_TIER_LEVELS, talentPoints, type Profile } from "@emberbound/game-core";
import type { TalentTreeDef } from "@emberbound/shared-types";
import { useState } from "react";
import { session } from "../../game/session";
import { Sheet } from "../components/Common";

export function SkillTree({ profile, tree, onClose }: { profile: Profile; tree: TalentTreeDef; onClose: () => void }) {
  const { classId, branches } = tree;
  const { level } = profile.character;
  const current = profile.pending?.talents?.[classId] ?? profile.character.talents?.[classId] ?? [];
  const huntPoint = profile.character.huntTalentClasses?.includes(classId) ?? false;
  const points = talentPoints(level, huntPoint);
  const nextLevel = TALENT_POINT_LEVELS.find(required => required > level);
  const [draft, setDraft] = useState(() => selectedTalents(tree, level, current, huntPoint).map(node => node.id));
  const [focused, setFocused] = useState(draft[0] ?? branches[0]!.nodes[0]!.id);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const branch = branches.find(entry => entry.nodes.some(node => node.id === focused))!;
  const index = branch.nodes.findIndex(node => node.id === focused);
  const node = branch.nodes[index]!;
  const chosen = draft.includes(focused);
  const prerequisite = branch.nodes[index - 1];
  const requiredLevel = TALENT_TIER_LEVELS[index]!;
  const locked = level < requiredLevel ? `Requires character level ${requiredLevel}.`
    : prerequisite && !draft.includes(prerequisite.id) ? `Learn ${prerequisite.name} first.`
    : draft.length >= points ? "All available points are spent." : "";
  const changed = draft.length !== current.length || draft.some(id => !current.includes(id));
  const focus = (id: string) => { setFocused(id); setNotice(""); };
  const toggle = () => {
    setNotice("");
    if (chosen) {
      const removed = new Set(branch.nodes.slice(index).map(entry => entry.id));
      setDraft(draft.filter(id => !removed.has(id)));
    } else if (!locked) setDraft([...draft, focused]);
  };
  const apply = async () => {
    setSaving(true);
    try {
      const result = await session.saveTalents(classId, draft);
      if (result.ok) setNotice(result.queued ? "Skills apply after this fight." : "Skills applied.");
      else setNotice(result.error);
    } finally {
      setSaving(false);
    }
  };
  const className = session.content.classDef(classId).name;
  return (
    <Sheet label={`${className} skill tree`} onClose={() => { if (!saving) onClose(); }}>
      <div className="stack skill-tree">
        <div className="row spread">
          <div><span className="small muted">Character level {level}</span><h2>{className} skill tree</h2></div>
          <button className="btn ghost sheet-close" aria-label="Close skill tree" disabled={saving} onClick={onClose}>×</button>
        </div>
        <div className="skill-budget"><strong>{points - draft.length} of {points} points available</strong>
          {nextLevel && <span className="small muted">Next point at level {nextLevel}</span>}
        </div>
        <div className="talent-actions" role="group" aria-label="Skill paths">
          {branches.map(path => <button key={path.name} className="btn skill-path" aria-pressed={path === branch}
            onClick={() => focus(path.nodes.find(entry => !draft.includes(entry.id))?.id ?? path.nodes[0]!.id)}>
            {path.name}<small>{path.nodes.filter(entry => draft.includes(entry.id)).length} / {path.nodes.length}</small>
          </button>)}
        </div>
        <section aria-label={branch.name}>
          <p className="small muted">{branch.description}</p>
          <div className="skill-line">
            {branch.nodes.map((entry, i) => {
              const learned = draft.includes(entry.id);
              const available = level >= TALENT_TIER_LEVELS[i]! && (i === 0 || draft.includes(branch.nodes[i - 1]!.id));
              return <button key={entry.id} className="btn talent-node" aria-pressed={focused === entry.id}
                data-state={learned ? "learned" : available ? "open" : "locked"} onClick={() => focus(entry.id)}>
                <span className="skill-level">Lv {TALENT_TIER_LEVELS[i]}</span><strong>{entry.name}</strong>
                <small>{learned ? "Selected" : available ? "Unlocked" : "Locked"}</small>
              </button>;
            })}
          </div>
        </section>
        <section className="skill-detail stack" aria-label="Selected skill">
          <h3>{node.name}</h3><p className="small">{node.description}</p>
          {!chosen && locked && <p className="small muted">{locked}</p>}
          <button className="btn" disabled={saving || (!chosen && !!locked)} onClick={toggle}>
            {chosen ? "Refund from here" : "Spend 1 point"}
          </button>
        </section>
        <div className="talent-actions">
          <button className="btn" disabled={saving || !draft.length} onClick={() => { setDraft([]); setNotice(""); }}>Reset tree</button>
          <button className="btn primary" disabled={saving || !changed} onClick={() => void apply()}>Apply skills</button>
        </div>
        {notice && <p className="small" role="status">{notice}</p>}
        <p className="small muted">{huntPoint ? "Hunt bonus earned." : `First Hunt win as ${className} earns one bonus point.`} Refunds are free.</p>
      </div>
    </Sheet>
  );
}
