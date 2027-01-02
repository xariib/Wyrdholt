import { memo } from "react";
import {
  ELDER_ARMS, GENERAL_BUILD_IDS, RESEARCH, RELIC_IDS, RELICS, RUNE_IDS, RUNES, RUNEWORDS,
} from "@emberbound/game-core";
import { elderOrder } from "../../art/elderFx";
import type { LabComparison } from "../../game/buildLab.worker";
import { session } from "../../game/session";
import { number } from "../format";
import { effectNames } from "../trainingModel";

// Use the names of the exact equipment and talents in the two fight records.
// Enemy triggers share the same counters but aren't part of either loadout.
function counts(pair:LabComparison) {
  const names = new Map(pair.flatMap(r => [...effectNames(session.content,r.snapshot)]));
  for (const id of GENERAL_BUILD_IDS) names.set("study_"+id, RESEARCH[id].name);
  for (const id of RELIC_IDS) names.set("relic_"+id, RELICS[id].name);
  for (const id of RUNE_IDS) names.set("rune_"+id, RUNES[id].name+" rune");
  for (const word of RUNEWORDS) names.set("word_"+word.id, word.name+" · Runeword");
  const [current,plan] = pair;
  const ids = new Set(pair.flatMap(r => Object.keys(r.stats.procs)));
  // An enabled Arm can stay on cooldown for the whole fight.
  for (const result of pair) for (const clock of result.snapshot.build.elder ?? []) ids.add("elder_"+clock.id);
  return [...ids].map(id => {
    const arm = elderOrder.find(key => "elder_"+key === id);
    const name = arm ? ELDER_ARMS[arm].name : names.get(id)
      ?? id.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
    const left = current.stats.procs[id] ?? 0;
    const right = plan.stats.procs[id] ?? 0;
    return { id, arm, name, left, right };
  }).sort((a,b) => Number(!!b.arm)-Number(!!a.arm) || b.left+b.right-a.left-a.right);
}

export const LabActivations = memo(function LabActivations({pair}:{pair:LabComparison}) {
  const rows = counts(pair);
  if (!rows.length) return <small>No effects triggered.</small>;
  return <details className="lab-triggers">
    <summary>Effect activations</summary>
    <table aria-label="Effect activations">
      <thead><tr><th>Effect</th><th>Current</th><th>Plan</th></tr></thead>
      <tbody>{rows.map(({id,arm,name,left,right}) => <tr key={id}>
        <th scope="row">{arm && <i aria-hidden="true" style={{ backgroundPositionX:-16*elderOrder.indexOf(arm) }}/>}{name}</th>
        <td>{number(left)}</td>
        <td>{right > left ? "↑ " : right < left ? "↓ " : ""}{number(right)}</td>
      </tr>)}</tbody>
    </table>
    <small>Counts include enemy effects in completed fights. Elder Arms count once per activation.</small>
  </details>;
});
