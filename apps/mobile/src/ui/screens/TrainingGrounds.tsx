import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sparringTargetKey, type Profile, type SparringTarget, type TrainingResult } from "@emberbound/game-core";
import { session } from "../../game/session";
import { runTraining } from "../../game/training";
import { registerBackAction } from "../../platform/backNavigation";
import { zoneScenery } from "../../art/scenery";
import { Bar } from "../components/Common";
import { CombatView } from "../components/CombatView";
import { ReleaseCount } from "../components/ReleaseCount";
import { BossTactics, bossGuide } from "../components/BossTell";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { ItemIcon, SpriteImage } from "../components/icons";
import { number, rarityColor } from "../format";
import { effectNames, sameTrainingChoice, trainingSetup, type TrainingChoice } from "../trainingModel";
import { readNotes, saveNotes, type PracticeNote } from "../village/practiceNotes";

const sideName = (index: number) => index ? "B" : "A";
const outcome = { victory: "Victory", defeat: "Defeat", timeout: "Timeout" };

function BuildPicker({ index, choices, choice, onChange }: {
  index: number; choices: TrainingChoice[]; choice: TrainingChoice | undefined; onChange: (value: string) => void;
}) {
  const item = choice?.item;
  return <label className="training-pick">
    <strong>{sideName(index)}</strong>
    {item && <ItemIcon item={item} icon={item.icon} size={32} rarityColor={rarityColor(session.content, item.rarity)} />}
    <select aria-label={"Build " + sideName(index)} value={choice?.key ?? "none"} onChange={e => onChange(e.target.value)}>
      {index === 1 && <option value="none">Solo · no comparison</option>}
      {choices.filter(c => !c.item).map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
      {choices.some(c => c.item) && <optgroup label="Swap one item">
        {choices.filter(c => c.item).map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
      </optgroup>}
    </select>
  </label>;
}

function ResultCard({ side, choice, index, trials, onWatch, onApply, disabled }: {
  side: TrainingResult["sides"][number]; choice: TrainingChoice; index: number; trials: 1 | 100;
  onWatch: () => void; onApply: () => void; disabled: boolean;
}) {
  const id = sideName(index);
  const names = effectNames(session.content, side.fight.record);
  const triggers = side.effects.map(({ id, count }) => ({
    id, count, label: names.get(id) ?? id.replace(/[_-]/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
  }));
  return <article className="training-side" aria-label={"Result " + id}>
    <h3>{id} · {choice.item?.name ?? choice.label}</h3>
    <div>
      <strong className="training-wins">{trials === 100 ? side.wins + "%" : outcome[side.fight.summary.outcome]}</strong>
      {trials === 100 && <div className="small">Win rate</div>}
      <Bar value={side.wins} max={trials} kind="mastery" label={"Build " + id + " win rate"} />
    </div>
    <dl>
      <div><dt>Time</dt><dd>{(side.durationMs / 1000).toFixed(2)}s</dd></div>
      <div><dt>HP left</dt><dd>{number(side.hp100 / 100)}</dd></div>
      <div><dt>DPS</dt><dd>{(side.dps100 / 100).toFixed(2)}</dd></div>
      <div><dt>Foe HP</dt><dd>{number(side.enemyHp100 / 100)}</dd></div>
    </dl>
    <div className="training-health">
      <Bar value={side.hp100} max={side.maxHp100} kind="mastery" label={"Build " + id + " health left"} />
      <Bar value={side.enemyHp100} max={side.enemyMaxHp100} kind="hp" label={"Foe health left against " + id} />
    </div>
    <div className="training-buttons">
      <button className="btn" onClick={onWatch}>Watch {id}</button>
      {choice.build.kind !== "current" && <button className="btn primary" disabled={disabled} onClick={onApply}>Apply {id}</button>}
    </div>
    <ReleaseCount effects={triggers} trials={trials} />
    {triggers.length ? <details className="small"><summary>Effects · {triggers.length}</summary>
      {triggers.map(t => <div key={t.id}>{t.label} × {number(t.count)}</div>)}
    </details> : <span className="small muted">No triggers</span>}
  </article>;
}

export function TrainingGrounds({ profile, initial, active, onClose }: {
  profile: Profile; initial: SparringTarget | undefined; active: boolean; onClose: () => void;
}) {
  const { content } = session;
  const [setup, setSetup] = useState(() => trainingSetup(profile, content));
  const { snapshot, choices, opponents } = setup;
  const [target, setTarget] = useState(initial ? sparringTargetKey(initial) : setup.latest?.key);
  const [a, setA] = useState("current");
  const [b, setB] = useState("none");
  const opponent = opponents.find(o => o.key === target) ?? setup.latest;
  const first = choices.find(c => c.key === a) ?? choices[0]!;
  const second = choices.find(c => c.key === b);
  const selected = second ? [first, second] : [first];
  const [trials, setTrials] = useState<1 | 100>(1);
  const [total, setTotal] = useState<1 | 100>(1);
  const [progress, setProgress] = useState<number | null>(null);
  const [results, setResults] = useState<TrainingResult | null>(null);
  const [watch, setWatch] = useState<number | null>(null);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState(() => readNotes(snapshot));
  const job = useRef<AbortController | null>(null);
  const screen = useRef<HTMLElement>(null);
  const replay = watch !== null ? results?.sides[watch]?.fight : undefined;
  const running = progress !== null;
  const cancel = () => {
    job.current?.abort();
    job.current = null;
    setProgress(null);
  };
  const reset = () => {
    setSetup(trainingSetup(profile, content));
    setNotes(readNotes(profile));
    setResults(null);
    setApplied("");
    setNotice("");
  };
  const back = () => {
    if (applying) return;
    if (running) cancel();
    else if (replay) setWatch(null);
    else if (results) reset();
    else onClose();
  };
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => registerBackAction(() => {
    if (!active) return false;
    back();
    return true;
  }, 2));
  useLayoutEffect(() => { screen.current?.scrollTo(0, 0); }, [watch, results, running]);

  async function start(count: 1 | 100) {
    if (!opponent || job.current) return;
    const controller = job.current = new AbortController();
    setTotal(count);
    setNotice("");
    setProgress(0);
    try {
      const result = await runTraining(snapshot, { target: opponent.target, trials: count, builds: selected.map(c => c.build) },
        controller.signal, n => { if (!controller.signal.aborted) setProgress(n); }, content);
      if (!controller.signal.aborted) { setTrials(count); setResults(result); }
    } catch (error) {
      if (!controller.signal.aborted) setNotice(error instanceof Error ? error.message : "Could not finish practice.");
    } finally {
      if (job.current === controller) { job.current = null; setProgress(null); }
    }
  }

  async function apply(choice: TrainingChoice) {
    const { build, item } = choice;
    if (applying || build.kind === "current") return;
    const live = session.getSnapshot().profile;
    if (!live || !sameTrainingChoice(snapshot, live, build)) {
      setNotice("That build changed. Go back and try it again.");
      return;
    }
    setApplying(true);
    try {
      const result = build.kind === "loadout" ? await session.saveLoadout("equip", build.slot)
        : session.dispatch({ type: "equip", slot: item!.slot, instanceId: build.instanceId });
      if (result.ok) setApplied(choice.key);
      setNotice(result.ok ? result.queued ? "Queued for the next fight." : "Build equipped." : result.error);
    } catch { setNotice("Unable to apply this build. Check your gear."); }
    finally { setApplying(false); }
  }

  const scenery = opponent && zoneScenery(opponent.zone);
  const guide = opponent && "zoneId" in opponent.target && bossGuide(content, opponent.zone.id, opponent.target.stageIndex);
  const hero = content.classDef(snapshot.character.activeClassId);
  const paired = selected.length === 2;
  const updateNotes = (next: PracticeNote[], message: string) => {
    if (!saveNotes(snapshot, next)) { setNotice("Could not save practice notes on this device."); return; }
    setNotes(next);
    setNotice(message);
  };
  const recordPair = () => {
    if (!paired || !opponent || !results) return;
    const note: PracticeNote = {
      target: opponent.key, opponent: opponent.label, trials,
      sides: results.sides.map(({ wins, durationMs }, i) => ({
        key: selected[i]!.key, label: selected[i]!.label, wins, durationMs,
      })),
    };
    const previous = notes.filter(n => n.target !== note.target || n.sides.some((s, i) => s.key !== note.sides[i]!.key));
    if (previous.length >= 3) { setNotice("Remove a saved comparison first. Three per class on this device."); return; }
    updateNotes([note, ...previous], "Comparison saved on this device.");
  };
  const heading = replay ? "Practice replay" : results ? trials === 1 ? "Practice result" : paired ? "100 pairs" : "100 trials" : "Training Grounds";
  return <main className="screen training-screen" ref={screen}>
    <div className="training-heading">
      <SheetBack label="Back" onBack={back} />
      <h2>{heading}</h2>
      <span className="small muted">Lv {snapshot.character.level}</span>
    </div>
    {!opponent || !scenery ? <p>Reach an encounter in Adventure first.</p> :
      replay && results && watch !== null ? <section className="training-replay">
        <p className="small gold">{sideName(watch)} · {opponent.label} · Trial {results.sampleIndex + 1}</p>
        <div className="combat-frame" data-background={scenery}>
          <CombatView active={active} heroSprite={content.classDef(replay.record.build.classId).sprite} background={scenery} practice={replay} />
        </div>
        <div className="row spread small">
          <strong>{outcome[replay.summary.outcome]} · {(replay.summary.durationMs / 1000).toFixed(2)}s</strong>
          <button className="btn" onClick={() => setWatch(null)}>Results</button>
        </div>
      </section> : running ? <section className="panel stack training-progress">
        <p role="status">{paired ? "Paired trials" : "Trials"} · {progress} / {total}</p>
        <Bar value={progress} max={total} label="Training progress" />
        <button className="btn" onClick={cancel}>Cancel</button>
      </section> : results ? <>
        <div className="small muted">{opponent.label}{trials === 100 && " · Medians"}</div>
        {notice && <p className="small gold" role="status">{notice}</p>}
        <section className="training-results" aria-label="Practice results">
          {results.sides.map((side, i) => <ResultCard key={i} index={i} side={side} trials={trials} choice={selected[i]!}
            disabled={applying || applied === selected[i]!.key} onWatch={() => setWatch(i)} onApply={() => void apply(selected[i]!)} />)}
        </section>
        <div className="training-actions">
          <button className="btn" disabled={applying} onClick={reset}>Edit builds</button>
          {paired && <button className="btn" disabled={applying} onClick={recordPair}>Save pair</button>}
          {trials === 1 && <button className="btn gold" disabled={applying} onClick={() => void start(100)}>Run 100</button>}
        </div>
        <details className="small guide-note"><summary>How to read results</summary>
          <p>Full HP at the start. Push carries HP between stages. DPS counts damage actually dealt per second. Foe HP totals the health left across all enemies.</p>
          {trials === 100 && <p>Time, remaining HP and DPS are medians across all 100 trials, including losses. Effect counts are totals.
            Watch trial {results.sampleIndex + 1}, selected for typical outcomes and measurements.</p>}
          <p>Practice only. Apply changes your gear or equips the saved build, including any saved skills and Rift Art.</p>
        </details>
      </> : <>
        <header className="encounter-heading quarry-heading">
          <MenuBackdrop scene={scenery} />
          <div><h3>{opponent.name}</h3><span className="encounter-detail">{opponent.zone.name} · Full HP</span></div>
          <span className="hunt-figure" aria-hidden="true"><SpriteImage name={opponent.sprite} portrait /></span>
        </header>
        <label className="training-opponent small">Opponent
          <select aria-label="Opponent" value={opponent.key} onChange={e => setTarget(e.target.value)}>
            {opponents.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
        </label>
        <div className="training-choices">
          <BuildPicker index={0} choices={choices} choice={first} onChange={setA} />
          <BuildPicker index={1} choices={choices} choice={second} onChange={setB} />
        </div>
        {first === second && <p className="small gold">Choose a different build for B.</p>}
        {notice && <p className="small gold" role="alert">{notice}</p>}
        <div className="training-actions">
          <button className="btn primary" disabled={first === second} onClick={() => void start(1)}>Try once</button>
          <button className="btn gold" disabled={first === second} onClick={() => void start(100)}>Run 100</button>
        </div>
        <p className="small muted">Full HP each trial. Push carries HP between stages.</p>
        {notes.length > 0 && <details className="guide-note small saved-pairs">
          <summary>Saved comparisons · {notes.length}/3</summary>
          <p>On this device. Choose a pair to rerun it with today’s gear and skills.</p>
          {notes.map((note, i) => {
            const available = opponents.some(o => o.key === note.target) &&
              note.sides.every(s => choices.some(c => c.key === s.key));
            return <article className="panel stack" key={i}>
              <strong>{note.opponent} · {note.trials === 1 ? "One pair" : "100 pairs"}</strong>
              {note.sides.map(s => <div key={s.key}>{s.label} · {s.wins}/{note.trials} wins · {(s.durationMs / 1000).toFixed(2)}s</div>)}
              {!available && <span className="muted">An opponent, item or loadout is unavailable.</span>}
              <div className="row spread">
                <button className="btn" disabled={!available} onClick={() => {
                  setTarget(note.target); setA(note.sides[0]!.key); setB(note.sides[1]!.key);
                  setNotice("Pair selected. Run a fresh comparison."); screen.current?.scrollTo(0, 0);
                }}>Use pair</button>
                <button className="btn ghost" onClick={() => updateNotes(notes.filter((_, n) => n !== i), "Comparison removed.")}>Remove</button>
              </div>
            </article>;
          })}
        </details>}
        {guide && <BossTactics guide={guide} />}
        <details className="guide-note small"><summary>{hero.name} · Practice rules</summary>
          <p>Practice gives no loot or XP and costs no attempts. Adventure continues. Each pair faces the same enemies with the same seed.</p>
          <p>Builds include queued changes at entry. Save more in Gear → Build → Loadouts. Refresh to include recent finds.</p>
          <button className="btn block" onClick={reset}>Refresh builds</button>
        </details>
      </>}
  </main>;
}
