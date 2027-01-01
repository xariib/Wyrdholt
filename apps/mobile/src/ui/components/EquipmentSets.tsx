import type { GearSetDef, SlotId } from "@emberbound/shared-types";
import { SetCrest } from "./SetCrest";
import "../../styles/equipment-sets.css";
import { currentBuild, equippedInstances, equippedSetCounts, type ContentIndex, type Profile } from "@emberbound/game-core";

export function outfitSetCounts(profile: Profile, content: ContentIndex, equipment: Partial<Record<SlotId, number>> = profile.equipment) {
  const build = { ...currentBuild(profile), equipment };
  return equippedSetCounts(content, build, equippedInstances(profile, build));
}

function milestones(set: GearSetDef) {
  return [
    { count: 2, label: "2 pieces", name: "Linked traits", description: "Activates the item traits on every equipped piece of this set." },
    { count: 4, label: "4 pieces", ...set.four },
    { count: 6, label: "6 pieces", ...set.six },
    { count: 6, label: "Full set", ...set.complete },
  ];
}

export function SetTrack({ set, count, expanded }: { expanded?: boolean; set: GearSetDef; count: number }) {
  return <details className="gear-set-track" open={expanded}>
    <summary><SetCrest id={set.id} /><strong>{set.name}</strong><span className="gear-set-meter" aria-hidden="true">
      {[1, 2, 3, 4, 5, 6].map(piece => <i key={piece} className={count >= piece ? "lit" : ""} />)}
    </span><span>{count}/6</span></summary>
    <ul className="active-effect-list">{milestones(set).map(tier =>
      <li key={tier.label} className="active-effect" data-active={count >= tier.count}>
        <strong>{tier.label} · {tier.name}</strong>
        <span className="small">{count >= tier.count ? "Active" : "Locked"}</span>
        <p className="small muted">{tier.description}</p>
      </li>)}</ul>
  </details>;
}

export function SetComparison({ content, before, after }: { content: ContentIndex; before: Map<string, number>; after: Map<string, number> }) {
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter(id => before.get(id) !== after.get(id));
  if (!changed.length) return null;
  return <div className="set-comparison small" aria-label="Set changes">{changed.map(id => {
    const set = content.gearSets.get(id)!;
    const from = before.get(id) ?? 0, to = after.get(id) ?? 0;
    const crossed = milestones(set).filter(tier => (from >= tier.count) !== (to >= tier.count));
    const kept = milestones(set).filter(t => t.count > 2 && Math.min(from,to) >= t.count);
    return <p key={id}><b><SetCrest id={id} />{set.name} · {from} → {to}/6</b>{crossed.length > 0 && <span>
      {from < to ? "Unlocks " : "Loses "}{crossed.map(tier => tier.name).join(" and ")}</span>}{kept.length > 0 && <span>Keeps {kept.map(t=>t.name).join(" and ")}</span>}</p>;
  })}</div>;
}
