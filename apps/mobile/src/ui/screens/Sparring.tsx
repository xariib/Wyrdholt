import { useEffect, useState } from "react";
import { ASHEN_KING_ID, chosenTalentPath, prepareSparringFight, sparringTargetKey, sparringTargets, type Profile, type SparringTarget } from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { CombatView } from "../components/CombatView";
import { hp, SLOT_LABELS } from "../format";
import { SkillTree } from "./SkillTree";

type PracticeFight = ReturnType<typeof prepareSparringFight>;

function describeTarget(target: SparringTarget): string {
  const { content } = session;
  if ("bossId" in target) {
    const boss = content.soloBosses.get(target.bossId)!;
    return boss.tiers.length > 1 ? `${boss.name} · Tier ${target.tier}` : boss.name;
  }
  const zone = content.zone(target.zoneId);
  const enemies = zone.stages[target.stageIndex]!.enemies.map(id => content.enemy(id).name);
  return `${zone.name} ${target.stageIndex + 1} · ${enemies.join(", ")}`;
}

function describeBuild(fight: PracticeFight) {
  const { build, itemInstances } = fight.record;
  const { hero, enemies, durationMs, outcome, counters } = fight.summary;
  const { content } = session;
  const tree = content.talentTrees.get(build.classId);
  const ids = build.talentIds ?? [];
  const path = tree && chosenTalentPath(tree, ids);
  const skills = path ? [`${path.name} (${path.nodes.filter(node => ids.includes(node.id)).map(node => node.name).join(", ")})`] : [];
  for (const track of tree?.statTracks ?? []) {
    const rank = track.ranks.filter(node => ids.includes(node.id)).length;
    if (rank) skills.push(`${track.name} · rank ${rank}`);
  }
  if (build.riftArt) skills.push(`${content.riftArts.get(build.riftArt.id)!.name} · rank ${build.riftArt.rank}`);
  return {
    build: `${content.classDef(build.classId).name} · Lv ${build.characterLevel} · M${fight.hero.masteryRank}`,
    outcome, durationMs, hpLeft: hero.hp100, maxHp: hero.maxHp100,
    enemyHp: enemies.reduce((sum, enemy) => sum + enemy.hp100, 0),
    gearDamage: counters.damageItem100, healed: counters.healing100,
    gear: SLOT_ORDER.map(slot => {
      const copy = itemInstances.find(item => item.id === build.equipment[slot]);
      return copy ? content.item(copy.baseId).name : "Empty";
    }),
    skills,
  };
}

type Result = ReturnType<typeof describeBuild>;
type PracticeLog = { recent: Result[]; best?: Result };
const memory = new Map<string, string>();

function read(key: string): string | null {
  const fallback = memory.get(key);
  if (fallback !== undefined) return fallback;
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string): void {
  try { localStorage.setItem(key, value); memory.delete(key); }
  catch { memory.set(key, value); }
}
function validResult(r: Result): boolean {
  return r && typeof r.build === "string" && ["victory", "defeat", "timeout"].includes(r.outcome)
    && [r.durationMs, r.hpLeft, r.maxHp, r.enemyHp, r.gearDamage, r.healed].every(n => Number.isSafeInteger(n) && n >= 0)
    && Array.isArray(r.gear) && r.gear.length === SLOT_ORDER.length && r.gear.every(item => typeof item === "string")
    && Array.isArray(r.skills) && r.skills.every(skill => typeof skill === "string");
}
function readLog(key: string): PracticeLog {
  try {
    const log: PracticeLog = JSON.parse(read(key) ?? "{}");
    return { recent: Array.isArray(log.recent) ? log.recent.slice(-2).filter(validResult) : [],
      best: log.best?.outcome === "victory" && validResult(log.best) ? log.best : undefined };
  } catch { return { recent: [] }; }
}

export function Sparring({ profile, active, initialBoss, onReviewGear }: { profile: Profile; active: boolean; initialBoss?: string; onReviewGear: () => void }) {
  const { content } = session;
  const choices = sparringTargets(profile, content);
  const prefix = `emberbound.sparring.v1/${profile.createdAtWallMs}/${profile.masterSeed}/${content.hash}`;
  const [choice, setChoice] = useState(() => initialBoss ? sparringTargetKey({ bossId: initialBoss, tier: 1 }) : read(prefix + "/target"));
  useEffect(() => {
    if (initialBoss) write(prefix + "/target", sparringTargetKey({ bossId: initialBoss, tier: 1 }));
  }, [initialBoss, prefix]);
  const [condition, setCondition] = useState(() => read(prefix + "/condition") ?? "");
  const lastPush = profile.adventure.lastResult;
  const retry = lastPush?.mode === "push" && lastPush.kind !== "cleared"
    ? choices.find(entry => "zoneId" in entry && entry.zoneId === lastPush.zoneId && entry.stageIndex === lastPush.stage - 1) : undefined;
  const target = choices.find(entry => sparringTargetKey(entry) === choice) ?? retry
    ?? choices.filter(entry => "bossId" in entry && entry.bossId === ASHEN_KING_ID).at(-1)
    ?? choices.filter(entry => "zoneId" in entry).at(-1);
  if (!target) return null;
  const key = sparringTargetKey(target);
  const rules = "zoneId" in target ? content.snapshot.sparringRules ?? [] : [];
  const ruleId = rules.find(rule => rule.id === condition)?.id;
  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const historyKey = `${prefix}/${key}/${ruleId ?? "normal"}/${classId}`;
  return <section className="panel stack" aria-label="Build sparring">
    <h2>Sparring</h2>
    <p className="small muted">Start at full health and compare gear or skills on the same combat seed. Your Adventure continues during practice.</p>
    <label className="stack">Practice opponent
      <select value={key} onChange={event => { setChoice(event.target.value); write(prefix + "/target", event.target.value); }}>
        {choices.map(entry => <option key={sparringTargetKey(entry)} value={sparringTargetKey(entry)}>{describeTarget(entry)}</option>)}
      </select>
    </label>
    {rules.length > 0 && <label className="stack">Practice conditions
      <select value={ruleId ?? ""} onChange={event => { setCondition(event.target.value); write(prefix + "/condition", event.target.value); }}>
        <option value="">Standard encounter</option>
        {rules.map(rule => <option key={rule.id} value={rule.id}>{rule.name}</option>)}
      </select>
    </label>}
    <PracticeResults key={historyKey} {...{ profile, active, target, ruleId, historyKey, onReviewGear }} />
  </section>;
}

function PracticeResults({ profile, active, target, ruleId, historyKey, onReviewGear }: {
  profile: Profile; active: boolean; target: SparringTarget; ruleId: string | undefined; historyKey: string; onReviewGear: () => void;
}) {
  const [{ recent: results, best }, setLog] = useState(() => readLog(historyKey));
  const [fight, setFight] = useState<PracticeFight | null>(null);
  const [playing, setPlaying] = useState(false);
  const [editingSkills, setEditingSkills] = useState(false);
  const { content } = session;
  const tree = content.talentTrees.get(profile.pending?.activeClassId ?? profile.character.activeClassId);
  const current = results.at(-1), previous = results.at(-2);
  function test() {
    const trial = prepareSparringFight(profile, content, target, ruleId);
    const result = describeBuild(trial);
    const saved = readLog(historyKey);
    const next = { recent: [...saved.recent.slice(-1), result],
      best: result.outcome === "victory" && (!saved.best || result.durationMs < saved.best.durationMs) ? result : saved.best };
    setLog(next);
    write(historyKey, JSON.stringify(next));
    setFight(trial);
    setPlaying(true);
  }
  const zoneId = "zoneId" in target ? target.zoneId : content.soloBosses.get(target.bossId)!.unlockZoneId;
  const background = content.zone(zoneId).background;
  const metrics: [string, (r: Result) => string][] = [
    ["Build", r => r.build], ["Outcome", r => ({ victory: "Victory", defeat: "Defeat", timeout: "Timeout" })[r.outcome]],
    ["Fight time", r => `${(r.durationMs / 1000).toFixed(1)} s`], ["HP left", r => `${hp(r.hpLeft)} / ${hp(r.maxHp)}`],
    ["Enemy HP left", r => hp(r.enemyHp)], ["Gear damage", r => hp(r.gearDamage)], ["Healing", r => hp(r.healed)],
  ];
  return <>
    <button className="btn primary block" onClick={test}>Test current build</button>
    {fight && <>
      {playing && <div className="combat-frame boss-combat" data-background={background} aria-label="Practice fight playback">
        <CombatView active={active} background={background} heroSprite={content.classDef(fight.record.build.classId).sprite} practice={fight} />
      </div>}
      <button className="btn block" onClick={() => setPlaying(!playing)}>{playing ? "Hide playback" : "Watch replay"}</button>
    </>}
    {current && <section className="stack" aria-label="Sparring results" aria-live="polite">
      <table className="sparring-results"><thead><tr><td></td>{previous && <th scope="col">Previous</th>}<th scope="col">Latest</th></tr></thead>
        <tbody>{metrics.map(([label, format]) => <tr key={label}><th scope="row">{label}</th>
          {previous && <td>{format(previous)}</td>}<td>{format(current)}</td></tr>)}</tbody></table>
      {previous && SLOT_ORDER.map((slot, index) => previous.gear[index] !== current.gear[index] &&
        <div className="small" key={slot}>{SLOT_LABELS[slot]} · {previous.gear[index]} → {current.gear[index]}</div>)}
      {previous && previous.skills.join() !== current.skills.join() &&
        <div className="small">Skills · {previous.skills.join(", ") || "None"} → {current.skills.join(", ") || "None"}</div>}
      {best && <details className="menu-disclosure"><summary>Personal best · {(best.durationMs / 1000).toFixed(1)} s</summary>
        <div className="small">{best.build} · {hp(best.hpLeft)} / {hp(best.maxHp)} HP left</div>
        <div className="small">{best.gear.filter(item => item !== "Empty").join(", ") || "No equipment"}</div>
        <div className="small">Skills · {best.skills.join(", ") || "None"}</div>
      </details>}
      <details className="menu-disclosure"><summary>Build used in latest test</summary>
        {SLOT_ORDER.map((slot, index) => <div className="small" key={slot}>{SLOT_LABELS[slot]} · {current.gear[index]}</div>)}
        <div className="small">Skills · {current.skills.join(", ") || "None"}</div>
      </details>
      <div className="gear-shortcuts">
        <button className="btn" onClick={onReviewGear}>Review gear</button>
        {tree && <button className="btn" onClick={() => setEditingSkills(true)}>Review skills</button>}
      </div>
    </section>}
    {tree && editingSkills && <SkillTree profile={profile} tree={tree} onClose={() => setEditingSkills(false)} />}
  </>;
}
