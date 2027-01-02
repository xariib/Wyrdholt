import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  buriedProgress, DELVE_IDS, DELVES, delveTokens, forgeLantern, forgottenProgress, FORGE_DEPTH, FORGE_ROUTES, HAMMER_BLOW, replayDelve,
  type BuriedAction, type DelveId, type ForgeRoute, type Profile,
} from "@emberbound/game-core";
import { session } from "../../game/session";
import { registerBackAction } from "../../platform/backNavigation";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { CombatView, useVictoryTail } from "../components/CombatView";
import "../../styles/buried-forge.css";

function Lantern({ id }: { id?:DelveId }) {
  if (id) return <i className="delve-token" aria-hidden="true" style={{ backgroundPositionX:-24*DELVE_IDS.indexOf(id) }}/>;
  return <img alt="" src="/art/buried-forge/hart-lantern.png" width={24} height={24}/>;
}

export function BuriedGate({ profile, onOpen }: { profile: Profile; onOpen: () => void }) {
  const { clue, lantern, cleared } = buriedProgress(profile, session.content);
  const found = lantern ? delveTokens(profile) : [];
  const next = DELVE_IDS[found.length];
  const goal = lantern ? (found.length+1)+"/9 · "+(next ? DELVES[next].name : "All treasures found")
    : "Follow the second knock · "+(cleared[0]+cleared[1])+"/20";
  return <button className="path-gate buried-gate" disabled={!!clue} onClick={onOpen}>
    <Lantern id={found.at(-1)}/>
    <span><strong>{clue ? "The second knock" : lantern ? "The Forgotten Paths" : "The Buried Forge"}</strong>
      <small>{clue || goal}</small></span>
    {!clue && <span aria-hidden="true">›</span>}
  </button>;
}

type Props = { profile: Profile; active:boolean; onClose:()=>void };

export function BuriedForge(props:Props) {
  const { profile } = props;
  const [selected, choose] = useState<DelveId | undefined>(() => {
    const fight = profile.paths?.buried?.fight;
    if (fight) return fight.id;
    if (forgeLantern(profile)) return DELVE_IDS[delveTokens(profile).length] ?? DELVE_IDS.at(-1);
  });
  const id = profile.paths?.buried?.fight?.id ?? selected;
  return <Delve key={id ?? "forge"} {...props} id={id} choose={choose}/>;
}

function Delve({ profile, active, onClose, id, choose }: Props & { id:DelveId|undefined; choose:(id?:DelveId)=>void }) {
  const paths = profile.paths!;
  const record = paths.buried?.fight;
  const def = id && DELVES[id];
  const regions = forgeLantern(profile);
  const { cleared, next, stories, clue } = id ? forgottenProgress(profile,session.content,id) : buriedProgress(profile,session.content);
  const routes = def?.routes ?? FORGE_ROUTES;
  const background = id ?? "buried_forge";
  const name = def?.name ?? "The Buried Forge";
  const token = def?.token ?? "The Hart Lantern";
  const collected = cleared.includes(FORGE_DEPTH);
  const [route, select] = useState<ForgeRoute>(() => record?.route ?? (cleared[0] === FORGE_DEPTH ? 1 : 0));
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const current = next[route];
  const trail = routes[route];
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
        const victory = depth === FORGE_DEPTH ? (collected ? "Both routes cleared · Epilogue unlocked"
          : def ? token+" · On display in the Village" : "The Hart Lantern now shines at the Smith")
          : depth === 5 ? "Checkpoint saved · New story" : "Victory · Checkpoint saved";
        setNotice(fight.summary.outcome === "victory" ? victory : "Defeated · Progress kept. Improve your build to retry.");
      } else setNotice(action.action === "leaveDelve" ? "Retreated · Progress kept" : "");
    } catch { setError("Save interrupted. Try again."); }
    finally { lock.current = false; setBusy(false); }
  }, [revision, fight, collected, def, token]);

  useEffect(() => {
    if (!active || !fight || !record || busy || error) return;
    const due = record.at + fight.summary.durationMs;
    let timer:number;
    const check = () => {
      const remaining=due-Date.now();
      if (remaining<=0) void send({action:"resolveDelve"});
      else timer=window.setTimeout(check,Math.min(60000,Math.max(120,remaining+24)));
    };
    timer = window.setTimeout(check,Math.min(60000,Math.max(0,due-Date.now())+24));
    return () => window.clearTimeout(timer);
  }, [active, fight, record?.at, busy, error, send]);
  useEffect(() => {
    if (!active || attempt || busy) return;
    return registerBackAction(() => { onClose(); return true; }, 2);
  }, [active, attempt, busy, onClose]);

  return <section className="four-paths buried" aria-label={name} data-region={background}>
    {error && <div role="alert">{error} {fight &&
      <button className="btn small" onClick={() => void send({ action: "resolveDelve" })}>Retry save</button>}</div>}
    {playback && attempt ? <>
      <header><strong>{routes[attempt.route].name}</strong><span>Battle {playback.setup.stage.index + 1} / 10</span></header>
      <div className="combat-frame path-battle" data-background={background}>
        <CombatView active={active} practice={playback} practiceStartedAt={attempt.at}
          heroSprite={session.content.classDef(playback.record.build.classId).sprite} background={background}/>
      </div>
      <button className="btn ghost" disabled={busy || !record}
        onClick={() => confirm ? void send({ action: "leaveDelve" }) : setConfirm(true)}>
        {!record ? "Victory" : confirm ? "Leave this battle? Progress kept" : "Retreat"}</button>
    </> : <>
      <header>{regions ? <select aria-label="Forgotten region" value={id??""} disabled={busy}
        onChange={event=>choose(DELVE_IDS.find(k=>k===event.target.value))}>
        <option value="">The Buried Forge</option>
        {DELVE_IDS.map(k=><option value={k} key={k}>{DELVES[k].name}{paths.buried?.forgotten?.[k]?.includes(10)?" ✓":""}</option>)}
      </select> : <strong>{name}</strong>}
        <button className="btn small" disabled={busy} onClick={onClose}>All paths</button>
      </header>
      {clue && <div className="buried-next"><Lantern id={id}/><div><strong>{def?.keeper}</strong><p>{clue}</p></div></div>}
      <div className={"buried-map"+(id?" forgotten-map":"")} role="group" aria-label="Choose a route"
        style={id ? {backgroundPositionY:-104*DELVE_IDS.indexOf(id)} : undefined}>
        {([0, 1] as const).map(i => <button key={i} data-route={i} disabled={busy} aria-pressed={i === route}
          onClick={() => { select(i); setNotice(""); }}>
          <strong>{routes[i].name}</strong>
          <small>{routes[i].hazard}</small>
          <span>{cleared[i]} / {FORGE_DEPTH}</span>
          <progress aria-label={routes[i].name + " victories"} value={cleared[i]} max={FORGE_DEPTH}/>
        </button>)}
      </div>
      {notice && <p role="status">{notice}</p>}
      {clue ? <p>Light the Beacon and finish the Tavern quest in each region. Win one route to follow the trail.</p> : current ? <>
        <div className="buried-next">
          {current.role === "boss" && (id ? <Lantern id={id}/> : <i aria-hidden="true" className="buried-smith" style={quiet ? { animation: "none" } : undefined}/>)}
          <div><strong>{current.role === "elite" && "Elite · "}{[...new Set(current.names)].join(" & ")}</strong>
            <p>{current.role === "boss" ? trail.phase + " · " : current.names.length === 1 ? "" : current.names.length + " foes · "}Level {current.level}</p>
          </div>
          <button className="btn gold" disabled={busy} onClick={() => void send({ action: "delve", route, ...(id && {id}) })}>
            Fight {cleared[route] + 1}/10
          </button>
        </div>
        {current.role === "boss" && <p>{!id && HAMMER_BLOW+" "}{trail.tell}</p>}
      </> : <div className="buried-next">
        <Lantern id={id}/><strong>{next[1 - route] ? "Route complete" : "Both routes complete"}</strong>
        {next[1 - route] && <button className="btn" onClick={() => { select(route === 0 ? 1 : 0); setNotice(""); }}>Other route</button>}
      </div>}
      {!clue && <details className="buried-story">
        <summary><span data-glint={!!id&&collected&&!quiet}><Lantern id={id}/></span>{collected ? token : (def?.keeper??"Brann")+"’s journal"} · {stories.length}/5</summary>
        <p>{def ? "Win either route to bring the "+token+" to the Village." : "Win either route to hang the Hart Lantern at the village Smith."} Finish both for the last page.</p>
        <p>Start each battle at full HP. Retry for free with the same foes and rolls. No gear or currency drops.</p>
        {stories.map(([title, text]) => <article key={title}><strong>{title}</strong><p>{text}</p></article>)}
      </details>}
    </>}
  </section>;
}
