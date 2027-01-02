import { useRef, useState, useSyncExternalStore } from "react";
import {
  challengeCrest, challengeJournal, hiddenTrails, JOURNAL_GOLD, PATH_IDS, PATHS, pathUnlocked, type PathId, type Profile,
} from "@emberbound/game-core";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { number } from "../format";
import { Sheet } from "./Common";
import "../../styles/path-journal.css";

type Props = { profile: Profile; path?: PathId };
const titles: Record<PathId, string> = { path: "Trail", stand: "Stand", forge: "Forge", vault: "Vault" };
const deeds: Record<PathId, string[]> = {
  path: ["Briarhowl", "Flinttusk", "Ford", "Raiders", "Sentinels"],
  stand: ["Wave 5", "Wave 10", "Wave 20", "Wave 30", "Wave 40"],
  forge: ["Anvil", "Furnace", "Foundry", "Classes", "Daily gear"],
  vault: ["Silence", "Swarm", "Blood Moon", "Chamber", "All curses"],
};

function Medal({ index }: { index: number }) {
  return <i className="path-medal" aria-hidden="true" style={{ backgroundPositionX: -index * 20 }}/>;
}

function Crest({ id, level, large = false }: { id: PathId; level: number; large?: boolean }) {
  const size = large ? 48 : 24;
  return <i className="journal-crest" aria-hidden="true" style={{
    width: size, height: size, backgroundSize: size * 8 + "px " + size * 4 + "px",
    backgroundPosition: -level * size + "px " + -PATH_IDS.indexOf(id) * size + "px",
  }}/>;
}

function CrestPage({ id, crest, ready }: { id: PathId; crest: ReturnType<typeof challengeCrest>; ready: boolean }) {
  const [selected, inspect] = useState<number>();
  const marks = crest.distinctions;
  const entry = marks[selected ?? marks.findIndex(d => !d.earned)] ?? marks[0]!;
  return <>
    <div className="crest-grid" role="group" aria-label={PATHS[id].name + " distinctions"}>
      <div className="crest-summary">
        <Crest id={id} level={crest.level} large/>
        <div><h3>{crest.name}</h3><span>Level {crest.level}/{marks.length}</span></div>
      </div>
      {marks.map((mark, i) => <button key={mark.id} data-earned={mark.earned} aria-pressed={mark.id === entry.id}
        aria-label={mark.name + ", " + mark.current + " of " + mark.target + (mark.earned ? ", earned" : ", in progress")}
        onClick={() => inspect(i)}>
        <span>{mark.name}</span><b>{mark.earned ? "✓" : mark.current + "/" + mark.target}</b>
        <i className="journal-track" aria-hidden="true"><i style={{width: mark.current / mark.target * 100 + "%"}}/></i>
      </button>)}
    </div>
    <section className="journal-note" aria-live="polite">
      <div><strong>{entry.name}</strong><b>{entry.current}/{entry.target}</b></div>
      <p>{!ready && "Clear Greenfields stage " + PATHS[id].stage + ". "}{entry.hint}</p>
      <small>{entry.earned ? "Earned" : "One crest level per distinction"} · Cosmetic only</small>
    </section>
  </>;
}

function journalPages(profile: Profile) {
  return PATH_IDS.map(id => {
    const goals = challengeJournal(profile, id);
    const earned = goals.filter(g => g.earned);
    return { id, goals, count: earned.length, due: earned.filter(g => !g.claimed).length };
  });
}

export function JournalEntry({ profile, path, open }: Props & { open: (path: PathId) => void }) {
  const pages = journalPages(profile);
  const amount = pages.reduce((n, page) => n + page.due, 0);
  const pending = pages.find(page => page.due);
  const current = pages.find(page => page.id === path);
  const text = current ? current.count + "/12" : pages.reduce((n, page) => n + page.count, 0) + "/48";
  const due = current?.due ?? amount;
  return <button className="journal-entry" aria-haspopup="dialog" data-due={due>0}
    aria-label={"Challenge Journal " + text + (due ? ", " + due + " ready" : "")}
    onClick={() => open(path ?? pending?.id ?? "path")}>
    <Medal index={5}/>Journal <b>{text}</b>
    {due > 0 && <span aria-hidden="true">!</span>}
  </button>;
}

export function ChallengeJournal({ profile, path, onClose }: Props & { onClose: () => void }) {
  const pages = journalPages(profile).map(page => ({ ...page, crest: challengeCrest(profile, page.id) }));
  const [crests, showCrests] = useState(false);
  const [chapter, turn] = useState<PathId>(path ?? "path");
  const [selected, inspect] = useState<number>();
  const [busy, saving] = useState(false);
  const [status, report] = useState("");
  const [error, fail] = useState("");
  const pending = useRef(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const { goals, due, crest } = pages.find(p => p.id === chapter)!;
  const ready = pathUnlocked(profile, chapter);
  const entry = goals[selected ?? goals.findIndex(g => g.earned && !g.claimed)]
    ?? goals.find(g => !g.earned) ?? goals[0]!;
  const close = () => { if (!pending.current) onClose(); };
  async function claim() {
    if (!due || pending.current) return;
    pending.current = true;
    saving(true);
    fail("");
    report("");
    try {
      const result = await session.paths({ revision: profile.paths?.revision ?? 0, action: "claimJournal", id: chapter });
      if (!result.ok) fail(result.error);
      else report("Collected " + number(due * JOURNAL_GOLD) + " Gold");
    } catch { fail("Save interrupted. Check your Journal before trying again."); }
    finally { pending.current = false; saving(false); }
  }
  return <Sheet label="Challenge Journal" className="path-journal" scrollKey={chapter + (crests ? "/crests" : "/goals")} onClose={close}>
    <div className="journal-book">
      <i aria-hidden="true" data-quiet={quiet}/>
      <h2>Challenge<br/>Journal</h2>
      <div><b>{crests ? pages.reduce((n, p) => n + p.crest.level, 0) + "/28" : pages.reduce((n, p) => n + p.count, 0) + "/48"}</b>
        <button onClick={close}>Back</button></div>
    </div>
    <div role="group" aria-label="Journal chapters" className="journal-chapters">
      {pages.map(p => <button key={p.id} disabled={busy} aria-pressed={p.id === chapter}
        aria-label={PATHS[p.id].name + (crests ? ", crest level " + p.crest.level + " of 7"
          : ", " + p.count + " of " + p.goals.length + ", " + p.due + " ready")}
        onClick={() => { turn(p.id); inspect(undefined); report(""); fail(""); }}>
        {titles[p.id]}<b>{crests ? p.crest.level + "/7" : <>{p.count}/{p.goals.length}{p.due > 0 && <i aria-hidden="true"> !</i>}</>}</b>
      </button>)}
    </div>
    <div className="journal-sections" role="group" aria-label="Journal sections">
      <button disabled={busy} aria-pressed={!crests} onClick={() => showCrests(false)}>
        <i className="coin" aria-hidden="true"/>Gold goals{due > 0 && <b> · {due} ready</b>}
      </button>
      <button disabled={busy} aria-pressed={crests} onClick={() => showCrests(true)}>
        <Crest id={chapter} level={crest.level}/>Crests {crest.level}/7
      </button>
    </div>
    {crests ? <CrestPage key={chapter} id={chapter} crest={crest} ready={ready}/> : <>
    <div className="journal-grid" role="group" aria-label={PATHS[chapter].name + " goals"}>
      {goals.map((goal, i) => {
        const icon = i < 5 ? i : i >= 10 ? i - 4 : 8 + PATH_IDS.indexOf(chapter) * 5 + i - 5;
        const label = i < 5 ? goal.name.replace("Clear ", "") : i >= 10 ? goal.target + " wins" : deeds[chapter][i-5];
        const state = goal.claimed ? "Collected" : goal.earned ? "Ready" : "In progress";
        return <button type="button" key={goal.id} data-state={state} aria-pressed={goal.id===entry.id}
          aria-label={goal.name + ", " + goal.current + " of " + goal.target + ", " + state + ", " + goal.bonus}
          onClick={() => { inspect(i); report(""); }}>
          <Medal index={icon}/>
          <span>{label}</span>
          <b>{goal.claimed ? "✓" : goal.earned ? <i className="coin"/> : goal.current + "/" + goal.target}</b>
          <i className="journal-track" aria-hidden="true"><i style={{width: goal.current / goal.target * 100 + "%"}}/></i>
        </button>;
      })}
    </div>
    <section className="journal-note" aria-live="polite">
      <div><strong>{entry.name}</strong><b>{entry.current}/{entry.target}</b></div>
      <p>{!ready && "Clear Greenfields stage " + PATHS[chapter].stage + ". "}{entry.hint}</p>
      <small><i className="coin"/>{entry.bonus} · {entry.claimed ? "Collected" : entry.earned ? "Ready" : "One-time reward"}</small>
    </section>
    {error && <p role="alert">{error}</p>}
    {due ? <button className="btn gold" disabled={busy} onClick={() => void claim()}>
      {busy ? "Collecting…" : "Claim " + number(due * JOURNAL_GOLD) + " Gold · " + titles[chapter]}
    </button> : <strong className="journal-end" role="status">{status || PATHS[chapter].name}</strong>}
    </>}
  </Sheet>;
}

export function HiddenRoute({ profile, id, chosen, onToggle }: {
  profile: Profile; id: PathId; chosen: boolean; onToggle: () => void;
}) {
  const area = hiddenTrails(profile, id);
  return <button className="hidden-trail" disabled={!area.unlocked} aria-pressed={chosen} onClick={onToggle}>
    <i aria-hidden="true" style={{ backgroundPositionX: -24 * PATH_IDS.indexOf(id) }}/>
    <span><strong>{area.name}{area.cleared && " ✓"}</strong>
      <small>{!area.unlocked ? area.hint : chosen ? area.rule : area.boss + " · Hidden route"}</small>
      {chosen && <small>{area.reward}</small>}
    </span>
    <b>{area.unlocked ? chosen ? "On" : "Off" : "Locked"}</b>
  </button>;
}
