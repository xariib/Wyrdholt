import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  buriedProgress, FORGE_DEPTH, FORGE_ROUTES, HAMMER_BLOW, replayDelve,
  type BuriedAction, type ForgeRoute, type Profile,
} from "@emberbound/game-core";
import { session } from "../../game/session";
import { registerBackAction } from "../../platform/backNavigation";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { CombatView, useVictoryTail } from "../components/CombatView";
import "../../styles/buried-forge.css";

function Lantern() {
  return <img alt="" src="/art/buried-forge/hart-lantern.png" width={24} height={24}/>;
}

export function BuriedGate({ profile, onOpen }: { profile: Profile; onOpen: () => void }) {
  const { clue, lantern, cleared } = buriedProgress(profile, session.content);
  const goal = lantern ? "The Hart Lantern" : "Follow the second knock";
  return <button className="path-gate buried-gate" disabled={!!clue} onClick={onOpen}>
    <Lantern/>
    <span><strong>{clue ? "The second knock" : "The Buried Forge"}</strong>
      <small>{clue || goal + " · " + (cleared[0] + cleared[1]) + "/20"}</small></span>
    {!clue && <span aria-hidden="true">›</span>}
  </button>;
}

export function BuriedForge({ profile, active, onClose }: { profile: Profile; active: boolean; onClose: () => void }) {
  const paths = profile.paths!;
  const record = paths.buried?.fight;
  const { cleared, next, stories, lantern } = buriedProgress(profile, session.content);
  const [route, select] = useState<ForgeRoute>(() => record?.route ?? (cleared[0] === FORGE_DEPTH ? 1 : 0));
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const current = next[route];
  const trail = FORGE_ROUTES[route];
  const tail = useVictoryTail(record, f => cleared[f.route] === f.record.encounter.stageIndex + 1);
  const attempt = record ?? tail;
  const key = attempt?.record.rulesVersion;
  // Keep the same Pixi scene through the final blow and unrelated background Farm saves.
  const playback = useMemo(() => attempt ? replayDelve(session.content, attempt.record, attempt.route) : null, [key]);
  const fight = record ? playback : null;
  const revision = paths.revision;

  const send = useCallback(async (action: BuriedAction) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setConfirm(false);
    try {
      const result = await session.paths({ ...action, revision });
      if (!result.ok) setError(result.error);
      else if (action.action === "resolveDelve" && fight) {
        const depth = fight.setup.stage.index + 1;
        const victory = depth === FORGE_DEPTH ? (lantern ? "Both routes cleared · Epilogue unlocked" : "The Hart Lantern now shines at the Smith")
          : depth === 5 ? "Checkpoint saved · New story" : "Victory · Checkpoint saved";
        setNotice(fight.summary.outcome === "victory" ? victory : "Defeated · Progress kept. Improve your build to retry.");
      } else setNotice(action.action === "leaveDelve" ? "Retreated · Progress kept" : "");
    } catch { setError("Save interrupted. Try again."); }
    finally { lock.current = false; setBusy(false); }
  }, [revision, fight, lantern]);

  useEffect(() => {
    if (!active || !fight || !record || busy || error) return;
    const remaining = record.at + fight.summary.durationMs - Date.now();
    const timer = window.setTimeout(() => void send({ action: "resolveDelve" }), Math.max(0, remaining) + 24);
    return () => window.clearTimeout(timer);
  }, [active, fight, record?.at, busy, error, send]);
  useEffect(() => {
    if (!active || attempt || busy) return;
    return registerBackAction(() => { onClose(); return true; }, 2);
  }, [active, attempt, busy, onClose]);

  return <section className="four-paths buried" aria-label="The Buried Forge">
    {error && <div role="alert">{error} {fight &&
      <button className="btn small" onClick={() => void send({ action: "resolveDelve" })}>Retry save</button>}</div>}
    {playback && attempt ? <>
      <header><strong>{FORGE_ROUTES[attempt.route].name}</strong><span>Battle {playback.setup.stage.index + 1} / 10</span></header>
      <div className="combat-frame path-battle" data-background="buried_forge">
        <CombatView active={active} practice={playback} practiceStartedAt={attempt.at}
          heroSprite={session.content.classDef(playback.record.build.classId).sprite} background="buried_forge"/>
      </div>
      <button className="btn ghost" disabled={busy || !record}
        onClick={() => confirm ? void send({ action: "leaveDelve" }) : setConfirm(true)}>
        {!record ? "Victory" : confirm ? "Leave this battle? Progress kept" : "Retreat"}</button>
    </> : <>
      <header><strong>The Buried Forge</strong><button className="btn small" disabled={busy} onClick={onClose}>All paths</button></header>
      <div className="buried-map" role="group" aria-label="Choose a route">
        {([0, 1] as const).map(i => <button key={i} data-route={i} disabled={busy} aria-pressed={i === route}
          onClick={() => { select(i); setNotice(""); }}>
          <strong>{FORGE_ROUTES[i].name}</strong>
          <small>{FORGE_ROUTES[i].hazard}</small>
          <span>{cleared[i]} / {FORGE_DEPTH}</span>
          <progress aria-label={FORGE_ROUTES[i].name + " victories"} value={cleared[i]} max={FORGE_DEPTH}/>
        </button>)}
      </div>
      {notice && <p role="status">{notice}</p>}
      {current ? <>
        <div className="buried-next">
          {current.role === "boss" && <i aria-hidden="true" className="buried-smith" style={quiet ? { animation: "none" } : undefined}/>}
          <div><strong>{current.role === "elite" && "Elite · "}{[...new Set(current.names)].join(" & ")}</strong>
            <p>{current.role === "boss" ? trail.phase + " · " : current.names.length === 1 ? "" : current.names.length + " foes · "}Level {current.level}</p>
          </div>
          <button className="btn gold" disabled={busy} onClick={() => void send({ action: "delve", route })}>
            Fight {cleared[route] + 1}/10
          </button>
        </div>
        {current.role === "boss" && <p>{HAMMER_BLOW} {trail.tell}</p>}
      </> : <div className="buried-next">
        <Lantern/><strong>{next[1 - route] ? "Route complete" : "Both routes complete"}</strong>
        {next[1 - route] && <button className="btn" onClick={() => { select(route === 0 ? 1 : 0); setNotice(""); }}>Other route</button>}
      </div>}
      <details className="buried-story">
        <summary><Lantern/>{lantern ? "The Hart Lantern" : "Brann’s journal"} · {stories.length}/5</summary>
        <p>Win either route to hang the Hart Lantern at the village Smith. Finish both for the last page.</p>
        <p>Start each battle at full HP. Retry for free with the same foes and rolls. No gear or currency drops.</p>
        {stories.map(([title, text]) => <article key={title}><strong>{title}</strong><p>{text}</p></article>)}
      </details>
    </>}
  </section>;
}
