import { useEffect, useRef, useState } from "react";
import type { RaidLobbyView } from "@emberbound/shared-types";
import { authorityRequest, type OnlineAccount } from "../../platform/onlineAccount";
import { session } from "../../game/session";
import { hp } from "../format";
import { SpriteImage } from "./icons";
import { MenuBackdrop } from "./MenuArt";

export interface OnlineRaid {
  id: string; raidId: string; endsAtMs: number; phase: number; damage100: number; adds: number; complete: boolean;
  lobby?: RaidLobbyView;
}

interface RaidDefinition {
  name: string;
  phases: { damageGoal100: number; addGoal: number }[];
  rewardGold?: number;
}

type Action = "join" | "ready" | "unready" | "start" | "leave" | "pulse" | "watch";

export function RaidLobby({ account, profileId, initial, definition, onFinish }: {
  account: OnlineAccount; profileId: string; initial: OnlineRaid; definition: RaidDefinition; onFinish: () => void;
}) {
  const [raid, setRaid] = useState(initial);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const present = useRef(false);
  const current = useRef(initial);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const lobby = raid.lobby;
  const phase = definition.phases[raid.phase];
  const players = lobby?.players ?? [];
  const me = players.find(p => p.id === profileId);
  const ready = players.filter(p => p.ready).length;
  const start = joined && lobby?.canLead && players.length >= 3 && ready === players.length;

  // Only this mounted, visible lobby may answer a fresh server ready check.
  // Restoring an account or opening a second tab never opts the character in.
  const act = useRef<(action: Action) => Promise<void>>(async () => {});
  useEffect(() => {
    let active = true;
    let generation = 0;
    let running = false;
    let queued: Action | undefined;
    const send = async (action: Action) => {
      const state = current.current;
      if (!active || document.hidden || !state.lobby || state.complete) return;
      const ticket = generation;
      const background = action === "pulse" || action === "watch";
      if (running) {
        if (!background && !queued) { queued = action; setBusy(true); }
        return;
      }
      running = true;
      if (!background) { setBusy(true); setMessage(""); }
      try {
        const { raid: next } = await authorityRequest<{ raid: OnlineRaid }>(account,
          action === "start" ? "raids/contribute" : "raids/lobby", {
            raidId: state.id, round: state.lobby.round, action,
            ...(action === "start" && { requestId: crypto.randomUUID(), allies: state.lobby.players.filter(p => p.id !== profileId).map(p => p.id) }),
            ...(action === "pulse" && present.current && { checkId: state.lobby.checkId }),
          });
        if (!active || ticket !== generation || !next.lobby) return;
        const ended = next.lobby.round !== state.lobby.round;
        const stillHere = next.lobby.players.some(p => p.id === profileId);
        if (ended || !stillHere || action === "leave") present.current = false;
        else if (action === "join") present.current = true;
        setJoined(present.current);
        if (ended) { setMessage(""); finish.current(); }
        else if (state.lobby.checkId && !next.lobby.checkId) setMessage("Start cancelled. Check your party.");
        else if (action === "pulse" && !stillHere) setMessage("Disconnected. Join again to ready up.");
        current.current = next;
        setRaid(next);
      } catch (error) {
        if (active && ticket === generation) {
          setMessage(error instanceof Error ? error.message : "Reconnect to the raid.");
          if (background) { present.current = false; setJoined(false); }
        }
      } finally {
        running = false;
        const next = queued;
        queued = undefined;
        if (active) {
          setBusy(false);
          if (next && current.current.lobby?.round === state.lobby.round) void send(next);
        }
      }
    };
    act.current = send;
    const exit = () => {
      generation++;
      queued = undefined;
      const state = current.current;
      if (present.current) {
        present.current = false;
        if (active) setJoined(false);
        void authorityRequest(account, "raids/lobby", { raidId: state.id, round: state.lobby?.round, action: "leave" })
          .catch(() => { /* Server expiry also removes disconnected players. */ });
      }
    };
    const poll = () => void send(present.current ? "pulse" : "watch");
    const visibility = () => { if (document.hidden) exit(); else poll(); };
    const timer = setInterval(poll, 2500);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      exit();
    };
  }, [account, profileId]);

  return <section className="panel stack raid-party" aria-label="Raid lobby">
    <header className="journal-heading">
      <MenuBackdrop scene="ashen" />
      <h2>{definition.name}</h2>
      <div className="small">{raid.complete ? "Raid complete" : `Phase ${raid.phase + 1} / ${definition.phases.length}`} · 3–6 online</div>
    </header>
    {phase && <div className="raid-progress">
      <label>Damage · {hp(raid.damage100)}/{hp(phase.damageGoal100)}
        <progress value={raid.damage100} max={phase.damageGoal100} /></label>
      <label>Adds · {raid.adds}/{phase.addGoal}<progress value={raid.adds} max={Math.max(1, phase.addGoal)} /></label>
    </div>}
    {lobby?.last && <p className="small gold" role="status">Last attack · {lobby.last.size} heroes · {hp(lobby.last.damage100)} damage · {lobby.last.adds} adds</p>}
    {!lobby && <p className="small">Live raids require an updated world.</p>}
    {lobby && !raid.complete && <>
      <div className="row spread"><strong>{players.length}/6 online</strong>
        <span className="small" role="status">{lobby.checkId ? "Checking connections…" : ready + " ready"}</span></div>
      <ol className="raid-roster" aria-label="Raid members">
        {Array.from({ length: 6 }, (_, index) => {
          const member = players[index];
          return <li key={member?.id ?? index} data-ready={member?.ready}>{member ? <>
            <SpriteImage name={session.content.classDef(member.classId).sprite} />
            <span><b>{member.name}</b><small>{member.id === profileId ? "You · " : ""}{member.ready ? "✓ Ready" : "Lv " + member.level}</small></span>
          </> : <span className="muted small">+ Open</span>}</li>;
        })}
      </ol>
      {joined && me ? <>
        <div className="world-segments">
          <button className="btn" disabled={busy} onClick={() => void act.current("leave")}>Leave</button>
          <button className="btn primary" disabled={busy} onClick={() => void act.current(me.ready ? "unready" : "ready")}>{me.ready ? "Cancel ready" : "Ready"}</button>
        </div>
        {lobby.canLead ? <button className="btn block gold" disabled={busy || !start || !!lobby.checkId}
          onClick={() => void act.current("start")}>Start raid</button>
          : <p className="small muted">Already led today · Another member can start</p>}
        <p className="small muted">Stay here until everyone connects.</p>
      </> : <button className="btn block primary" disabled={busy || !!lobby.checkId || (!me && players.length >= 6)}
        onClick={() => void act.current("join")}>{me ? "Rejoin raid" : players.length >= 6 ? "Party full" : "Join raid"}</button>}
    </>}
    {message && <p className="small" role="alert">{message}</p>}
    <details className="guide-note small"><summary>Rewards &amp; limits</summary>
      <p>Lead once per UTC day. Help as often as you like. Everyone must ready up for each attack.</p>
      <p>Contribute damage or defeat adds to claim {definition.rewardGold ? definition.rewardGold + " Gold" : "the reward"} on completion.</p>
      <p>Ends {new Date(raid.endsAtMs).toLocaleString()}</p>
    </details>
  </section>;
}
