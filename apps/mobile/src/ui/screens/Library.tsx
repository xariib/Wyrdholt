import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import {
  ELDER_ARMS, ELDER_IDS, ELDER_RESEARCH, elderProject, researchUnlocked, PATHS, CLASS_RESEARCH, type StudyClassId,
  canUnlockResearchSlot, createLibrary, DUST_AWARDS, DUST_PRICES, libraryProgress, LIBRARY_SLOTS, RESEARCH, RESEARCH_IDS,
  researchEffects, researchProgress, researchQuote, type DustFactor, type DustHours,
  type LibraryState, type Profile, type ResearchCommand, type ResearchId,
} from "@emberbound/game-core";
import type { ElderId } from "@emberbound/shared-types";
import { StudyIcon, type IllustratedStudy } from "../components/StudyIcon";
import { ProgressSeal } from "../components/Common";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { compactNumber, duration, number } from "../format";
import "../../styles/library.css";

type WithoutRevision<T> = T extends unknown ? Omit<T, "revision"> : never;
type Action = WithoutRevision<ResearchCommand>;
type Panel = "Slot" | "Projects" | "History" | "Boost";
type Token = ResearchId | "gold" | "waystones" | "dust" | "lock" | "star";
const signs: Record<Exclude<Token,IllustratedStudy>, number> = {
  speed:0, cost:1, queue:2, scholar:3, manuscripts:4, weapon:5, haste:6, precision:7, vitality:8, armor:9,
  healing:10, adventure:11, mastery:12, discovery:13, forge:14, gold:15, waystones:16, dust:17, lock:18, star:19,
};
const empty = createLibrary(0);
const clock = (ms: number) => duration(Math.ceil(ms / 1000) * 1000);
const categories = [...new Set(RESEARCH_IDS.map(id => RESEARCH[id].category))];

export function Initial({ id, small }: { id: Token; small?: boolean }) {
  if (!(id in signs)) return <StudyIcon id={id as IllustratedStudy} small={!!small}/>;
  const size = small ? 16 : 32;
  return <i className="library-initial" aria-hidden="true" style={{
    width:size, height:size, backgroundSize: size * 20 + "px " + size + "px", backgroundPositionX: -size * signs[id as keyof typeof signs],
  }} />;
}

function levelQuote(state: LibraryState, slot: number, id: ResearchId) {
  const row = state.slots[slot];
  const reserved = Number(row?.job?.id === id) + (row?.queue.filter(next => next === id).length ?? 0);
  if (!reserved) return researchQuote(state, id);
  // Preview another level in this queue at today's rates. The core charges only at start.
  return researchQuote({ ...state, levels:{ ...state.levels, [id]:(state.levels[id] ?? 0) + reserved } }, id);
}

function Funds({ profile }: { profile: Profile }) {
  const values = [["gold", "Gold", profile.gold], ["waystones", "Waystones", profile.paths?.waystones ?? 0],
    ["dust", "Aether Dust", profile.aetherDust ?? 0]] as const;
  return <details className="library-funds">
    <summary aria-label={values.map(([,name,n]) => number(n) + " " + name).join(", ")}>
      {values.map(([id,,n]) => <span key={id}><Initial id={id} small /> {compactNumber(n)}</span>)}
    </summary>
    <dl>{values.map(([id,label,n]) => <div key={id}><dt>{label}</dt><dd>{number(n)}</dd></div>)}</dl>
    <p>After unlocking slot 1, earn Aether Dust from Path dailies (+{DUST_AWARDS.path}), Hunt and Rift dailies
      {" "}(+{DUST_AWARDS.hunt}), Unique victories (+{DUST_AWARDS.unique}) and Weekly Chests (+{DUST_AWARDS.weekly}).</p>
  </details>;
}

function History({ state }: { state: LibraryState }) {
  const [page, change] = useState(0);
  const size = 6;
  const pages = Math.ceil(state.history.length / size);
  if (!pages) return <p>Completed projects will appear here, including offline research.</p>;
  return <section aria-label="Research history" className="library-list">
    {state.history.slice(page * size, (page + 1) * size).map(entry => <div className="library-row" key={entry.id + entry.level}>
      <Initial id={entry.id} />
      <span><strong>{RESEARCH[entry.id].name} · {entry.level}</strong>
        <small>Slot {entry.slot + 1} · {new Date(entry.atMs).toISOString().slice(0,16).replace("T", " ")} UTC</small>
        <small>{number(entry.gold)} Gold paid</small></span>
    </div>)}
    {pages > 1 && <div className="library-actions">
      <button disabled={!page} onClick={() => change(page - 1)}>Newer</button>
      <span>{page + 1} / {pages}</span>
      <button disabled={page >= pages - 1} onClick={() => change(page + 1)}>Older</button>
    </div>}
  </section>;
}

function Reserve({ gold, disabled, save }: { gold: number; disabled: boolean; save: (next: number) => void }) {
  const [text, edit] = useState(String(gold));
  const n = Number(text);
  return <details className="library-rules">
    <summary>Gold reserve <strong>{number(gold)}</strong></summary>
    <p>This slot can only spend Gold above its reserve. Other slots and shops can still spend it.</p>
    <div className="library-actions">
      <input inputMode="numeric" aria-label="Gold reserve" value={text} onChange={e => edit(e.target.value)} />
      <button disabled={disabled || !/^\d+$/.test(text) || !Number.isSafeInteger(n) || n === gold}
        onClick={() => save(n)}>Save reserve</button>
    </div>
  </details>;
}

export function Library({ profile, active }: { profile: Profile; active: boolean }) {
  const state = profile.library ?? empty;
  const [slot, select] = useState(0);
  const [panel, show] = useState<Panel>("Slot");
  const [selected, inspect] = useState<ResearchId>();
  const [category, filter] = useState("Library");
  const [discipline,chooseClass]=useState(profile.character.activeClassId as StudyClassId);
  const [arm, chooseArm]=useState<ElderId>(profile.elder?.order[0]??"worldtree");
  const [hours, period] = useState<DustHours>(1);
  const [factor, rate] = useState<DustFactor>(15);
  const [error, fail] = useState("");
  const [busy, saving] = useState(false);
  const pending = useRef(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  // The live profile can advance in place between UI notifications, even while Farm is idle.
  const [, refresh] = useReducer((tick: number) => tick + 1, 0);
  const running = active && state.slots.some(s => !s.paused && (s.job || s.queue.length || s.repeat));
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const row = state.slots[slot];
  const job = row?.job;
  const focus = job?.id ?? row?.queue[0] ?? row?.repeat;
  const progress = researchProgress(state, slot);
  const effects = researchEffects(state);
  const gate = LIBRARY_SLOTS[slot]!;
  const next = state.slots.length;
  const available = canUnlockResearchSlot(libraryProgress(profile), slot);
  const go = (to: Panel) => { show(to); inspect(undefined); fail(""); };
  const send = async (action: Action) => {
    if (pending.current || !active) return;
    pending.current = true;
    saving(true);
    fail("");
    try {
      const result = await session.research({ ...action, revision: state.revision });
      if (!result.ok) fail(result.error);
      else if (["unlock", "start", "queue", "boost"].includes(action.action)) go("Slot");
    } catch { fail("Save interrupted. Try again."); }
    finally { pending.current = false; saving(false); }
  };
  const first = state.history[0];
  const otherSlot = (id: ResearchId) => state.slots.findIndex((r,i) =>
    i !== slot && (r.job?.id === id || r.repeat === id || r.queue.includes(id)));
  const begin = () => go("Projects");

  function chooser() {
    if (!row) return null;
    if (!selected) {
      const list = category === "Favorites" ? state.favorites : category==="Elder Arms" ? ELDER_RESEARCH[arm] :
        category==="Class" ? CLASS_RESEARCH[discipline] : RESEARCH_IDS.filter(id => RESEARCH[id].category === category);
      return <>
        <div className="library-category">
          <button onClick={() => go("Slot")} aria-label={"Back to slot " + (slot+1)}>‹ Slot {slot+1}</button>
          <select aria-label="Research category" value={category} onChange={e => filter(e.target.value)}>
            {[...categories, "Favorites"].map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        {category==="Class" && <select aria-label="Research class" value={discipline} onChange={event=>chooseClass(event.target.value as StudyClassId)}>
          {Object.keys(CLASS_RESEARCH).map(key=><option key={key} value={key}>{session.content.classes.get(key)?.name}</option>)}
        </select>}
        {category==="Elder Arms" && <>
          <select aria-label="Research Arm" value={arm} onChange={e=>chooseArm(e.target.value as ElderId)}>
            {ELDER_IDS.map(key=><option key={key} value={key}>{ELDER_ARMS[key].name}{profile.elder?.owned[key]?"":" · Locked"}</option>)}
          </select>
          {!profile.elder?.owned[arm] && <small>Unlock this Arm to start its projects. You can try them now in Build Lab.</small>}
        </>}
        {!list.length && <p>Open a project and mark it as a favorite to keep it here.</p>}
        {list.map(id => {
          const def=RESEARCH[id];
          const locked=!researchUnlocked(libraryProgress(profile),id);
          const quote = levelQuote(state, slot, id);
          const other = otherSlot(id);
          return <button className="library-row" key={id} onClick={() => inspect(id)}>
            <Initial id={id} />
            <span><strong>{RESEARCH[id].name}</strong>
              <small>Lv {state.levels[id] ?? 0}/{RESEARCH[id].maxLevel}
                {locked ? def.category==="Class" ? " · Mastery "+def.mastery : " · Locked" : other !== -1 ? " · Slot " + (other+1) : quote ? " · " + clock(quote.durationMs) : " · Max"}</small></span>
            {state.favorites.includes(id) && <Initial id="star" small />}
            {quote && other === -1 && <b><Initial id="gold" small /> {number(quote.gold)}</b>}
          </button>;
        })}
      </>;
    }
    const id = selected;
    const project = RESEARCH[id];
    const requires=elderProject(id);
    const locked=!researchUnlocked(libraryProgress(profile),id);
    const quote = levelQuote(state, slot, id);
    const other = otherSlot(id);
    const favorite = state.favorites.includes(id);
    const canStart = !job && !row.queue.length && !row.paused && quote && quote.gold <= profile.gold - row.reserve;
    const full = row.queue.length >= effects.queueCapacity;
    return <div className="library-card">
      <div className="library-row">
        <Initial id={id} />
        <span><strong>{project.name}</strong><small>Level {state.levels[id] ?? 0} / {project.maxLevel}</small></span>
        <button aria-pressed={favorite} className="library-favorite" aria-label={"Favorite " + project.name}
          disabled={busy || locked} onClick={() => void send({ action:"favorite", id })}><Initial id="star" /></button>
      </div>
      {project.category==="Challenge" && <small>{PATHS[project.path].name}
        {locked && (project.path==="stand"?" · Survive wave 5":" · Win once to unlock")}</small>}
      {project.category==="Class" && <small>{locked?"Requires ":""}{session.content.classes.get(project.classId)?.name} · Mastery {project.mastery}</small>}
      {project.category==="Monster" && locked && <small>Win an Adventure stage in this region first.</small>}
      {requires && <small>{locked?"Unlock ":""}{ELDER_ARMS[requires].name} · Cooldown unchanged</small>}
      <p>{project.effect} per level</p>
      {other !== -1 ? <p>Already assigned to slot {other+1}.</p> : quote ? <>
        <div className="library-line"><strong>Level {quote.level}</strong><span>{clock(quote.durationMs)} · {number(quote.gold)} Gold</span></div>
        {row.boost && <small>Time shown before this slot’s Dust boost.</small>}
        {!canStart && !full && <small>Gold is spent when research starts. Costs and time may fall as you study.</small>}
        {!job && !row.queue.length && row.reserve + quote.gold > profile.gold &&
          <small>Need {number(row.reserve + quote.gold - profile.gold)} more Gold above the reserve to start.</small>}
      </> : <p>All levels completed or scheduled.</p>}
      <div className="library-actions">
        <button onClick={begin}>Back</button>
        {other === -1 && quote && <button className="library-buy" disabled={busy || locked || (!canStart && full)}
          onClick={() => void send({ action: canStart ? "start" : "queue", id, slot })}>
          {locked ? "Locked" : canStart ? "Start" : full ? "Queue full" : "Queue"} · Slot {slot+1}
        </button>}
      </div>
    </div>;
  }

  function boost() {
    const price = DUST_PRICES[factor][hours];
    const actual = hours * 3_600_000 * (10000 + effects.boostDurationBp) / 10000;
    return <div className="library-card">
      <div className="library-row"><Initial id="dust"/><span><strong>Aether Dust · Slot {slot+1}</strong>
        <small>Only active research uses boost time.</small></span></div>
      <div className="library-actions">{([1,8,24] as const).map(h =>
        <button key={h} aria-pressed={hours === h} onClick={() => period(h)}>{h}h</button>)}</div>
      <div className="library-actions">{([15,20,30,40] as const).map(f =>
        <button key={f} aria-pressed={factor === f} onClick={() => rate(f)}>×{f/10}
          <small>{DUST_PRICES[f][hours]}</small></button>)}</div>
      <p>×{factor/10} for {clock(actual)} · {number(profile.aetherDust ?? 0)} Dust owned</p>
      <div className="library-actions"><button onClick={() => go("Slot")}>Back</button>
        <button disabled={busy || !job || row?.paused || !!row?.boost || price > (profile.aetherDust ?? 0)} className="library-buy"
          onClick={() => void send({ action:"boost", slot, factor, hours })}>Spend {price} Dust</button></div>
    </div>;
  }

  function desk() {
    if (!row) return <div className="library-card">
      <div className="library-row"><Initial id="lock" /><span><strong>Research slot {slot+1}</strong>
        <small>{available ? "Region requirement met" : gate.requirement}</small></span></div>
      {slot !== next && <p>Unlock slot {next+1} first.</p>}
      {!slot && <p>Spend Gold to study permanent upgrades. Research continues offline, even after Farm stops.</p>}
      <button className="library-buy" disabled={busy || slot !== next || !available || (profile.paths?.waystones ?? 0) < gate.waystones}
        onClick={() => void send({ action:"unlock", slot })}>
        Unlock · {gate.waystones ? number(gate.waystones) + " Waystones" : "Free"}</button>
    </div>;
    const waiting = !job && focus ? researchQuote(state, focus) : null;
    return <>
      <div className="library-card">
        {focus ? <div className="library-row">
          <Initial id={focus} />
          <span><strong>{RESEARCH[focus].name} · {job?.level ?? waiting?.level}</strong>
            <small>{row.paused ? "Paused · " : ""}{progress ? clock(progress.remainingMs) + " left"
              : waiting ? "Waiting for " + number(waiting.gold) + " Gold above reserve" : "Waiting"}</small></span>
          <button disabled={busy} onClick={() => void send({ action:row.paused ? "resume" : "pause", slot })}>
            {row.paused ? "Resume" : "Pause"}</button>
        </div> : <div className="library-row"><Initial id="queue"/><span><strong>Ready to research</strong>
          <small>Research continues offline.</small></span></div>}
        {progress && job && <>
          <progress aria-label={RESEARCH[job.id].name} max={10000} value={progress.progressBp} />
          <details><summary>{RESEARCH[job.id].effect}</summary>
            <p>{number(job.gold)} Gold paid · {(progress.progressBp/100).toFixed(2)}% complete</p></details>
        </>}
        {row.boost && <span className="library-line"><Initial id="dust" small /> ×{row.boost.factor/10} · {clock(row.boost.remainingMs)} boost left</span>}
        <div className="library-actions">
          <button className="library-buy" onClick={begin}>{focus ? "Add project" : "Choose project"}</button>
          {job && !row.boost && <button disabled={row.paused || busy} onClick={() => go("Boost")}>Boost</button>}
        </div>
      </div>
      <div className="library-card">
        <div className="library-line"><strong>Queue · {row.queue.length}/{effects.queueCapacity}</strong>
          <label><input type="checkbox" checked={row.auto} disabled={busy}
            onChange={e => void send({ action:"auto", enabled:e.target.checked, slot })} /> Auto Research</label></div>
        {row.auto && <small>When the queue empties, repeat the last project using Gold above the reserve.</small>}
        {row.queue.map((id,i) => <div className="library-row" key={i}>
          <Initial id={id} small /><span>{RESEARCH[id].name}</span>
          <button disabled={busy} aria-label={"Remove " + RESEARCH[id].name + " from position " + (i+1)}
            onClick={() => void send({ action:"remove", slot, index:i })}>Remove</button>
        </div>)}
        <Reserve key={slot + "/" + row.reserve} gold={row.reserve} disabled={busy}
          save={gold => void send({ action:"reserve", slot, gold })} />
      </div>
      {first && <button key={first.id + first.level} className="library-row library-completed" onClick={() => go("History")}>
        <Initial id={first.id} /><span><small>Last completed</small><strong>{RESEARCH[first.id].name} · {first.level}</strong></span>
        <ProgressSeal kind="research" />
      </button>}
    </>;
  }

  return <section className="grand-library" data-quiet={quiet || !active} data-panel={panel}
    aria-label="The Grand Library" aria-busy={busy}>
    <header><h2>The Grand<br/>Library</h2></header>
    <Funds profile={profile} />
    {panel !== "Projects" && <div className="library-slots" role="group" aria-label="Research slots">
      {LIBRARY_SLOTS.map((gate,i) => {
        const s = state.slots[i];
        const work = researchProgress(state, i);
        const status = !s ? gate.requirement : s.job ? RESEARCH[s.job.id].name : s.queue.length || s.repeat ? "Waiting" : "Idle";
        return <button key={i} data-idle={!!s && !s.job} aria-pressed={i === slot} aria-label={`Slot ${i+1} · ${status}${s?.paused ? " · Paused" : ""}`}
          disabled={busy} onClick={() => { select(i); go("Slot"); }}>
          {i+1}{s ? (s.job ? <Initial id={s.job.id} small /> : <small>{status}</small>) : <Initial id="lock" small />}
          {work && <progress aria-hidden="true" max={10000} value={work.progressBp} />}
        </button>;
      })}
    </div>}
    {panel !== "Projects" && (row || state.history.length > 0) && <div className="library-actions" role="group" aria-label="Library views">
      {(["Slot","Projects","History"] as const).map(tab => <button key={tab} aria-pressed={panel === tab}
        disabled={busy || (tab === "Projects" && !row)} onClick={() => go(tab)}>{tab}</button>)}
    </div>}
    {error && <p role="alert">{error}</p>}
    {panel === "History" ? <History state={state} /> : panel === "Projects" ? chooser() :
      panel === "Boost" && job ? boost() : desk()}
  </section>;
}
