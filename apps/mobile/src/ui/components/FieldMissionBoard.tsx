import { useState } from "react";
import { FIELD_CHESTS, FIELD_PRICES, SUPPLY_COST, type fieldMissionBoard, type FieldCommand } from "@emberbound/game-core";
import { duration } from "../format";
import { DetailPage, MenuPages } from "./Common";
import { ItemIcon } from "./icons";
import { MenuBackdrop } from "./MenuArt";

type Board = ReturnType<typeof fieldMissionBoard>;
type Tab = "Missions" | "Daily" | "Market";
const STAT = { xp: "XP", gold: "Gold", mastery: "Mastery" };
function remaining(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return duration(minutes * 60_000);
  return `${Math.floor(minutes / 1440)}d ${Math.floor(minutes % 1440 / 60)}h`;
}

export function FieldMissionBoard({ board, atMs, gold, submit, busy = false }: {
  board: Board; atMs: number; gold: number; busy?: boolean;
  submit: (command: FieldCommand) => Promise<void | { ok: true } | { ok: false; error: string }>;
}) {
  const [tab, setTab] = useState<Tab>("Missions");
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const { state, theme } = board;
  const locked = busy || saving;
  const daily = tab === "Daily";
  const chest = FIELD_CHESTS[state.openedChests];
  const orders = board.orders.filter(o => o.daily === daily).sort((a, b) =>
    Number(a.claimed) - Number(b.claimed) || Number(b.progress === b.target) - Number(a.progress === a.target)
    || b.issuedAt - a.issuedAt);
  const pages = Math.ceil(orders.length / 3), shown = Math.min(page, Math.max(0, pages - 1));
  async function act(command: FieldCommand) {
    setSaving(true);
    setMessage("");
    try {
      const result = await submit(command);
      if (result && !result.ok) setMessage(result.error);
    } finally { setSaving(false); }
  }
  return <section className="panel stack field-board" aria-label="Season mission board">
    <header className="encounter-heading">
      <MenuBackdrop scene={(["wisp_fen", "greenfields", "darkwood"] as const)[board.themeId]!} />
      <div><h2>{theme.name}</h2><span className="encounter-detail">Day {board.eventDay + 1} / 14 · Ends in {remaining(board.eventEnd - atMs)}</span></div>
    </header>
    <div className="menu-sections" role="group" aria-label="Event sections">
      {(["Missions", "Daily", "Market"] as const).map(t => <button className="btn" key={t} aria-pressed={tab === t}
        onClick={() => { setTab(t); setPage(0); setMessage(""); }}>{t}</button>)}
    </div>
    {tab === "Market" ? <>
      <div className="row spread"><h3>Season market</h3><span className="tag gold">{state.seals} Seals</span></div>
      <p className="small muted">Vigil Seals expire when this event ends.</p>
      <div className="list-item stack">
        <div className="row"><ItemIcon icon="ring" rarityColor="#e4b85d" size={36} /><strong>{theme.relic}</strong></div>
        <span className="small">Permanent · +10% base {STAT[theme.stat]} for Adventure stage victories.</span>
        <button className="btn block" disabled={locked || state.relics.includes(board.themeId) || state.seals < FIELD_PRICES.relic}
          onClick={() => void act({ type: "buyFieldOffer", event: board.event, purchases: state.purchases, offer: "relic" })}>
          {state.relics.includes(board.themeId) ? "Relic owned" : `Buy relic · ${FIELD_PRICES.relic} Seals`}</button>
      </div>
      <div className="list-item stack">
        <strong>Pathfinder’s Tonic</strong><span className="small">+50% base XP and Mastery for 10 Adventure stage victories. {state.boostStages} charges left.</span>
        <button className="btn block" disabled={locked || state.seals < FIELD_PRICES.booster}
          onClick={() => void act({ type: "buyFieldOffer", event: board.event, purchases: state.purchases, offer: "booster" })}>Buy tonic · {FIELD_PRICES.booster} Seals</button>
      </div>
      {board.relics.length > 0 && <DetailPage title="Owned relics">{board.relics.map(relic => <p className="small" key={relic.stat}>{relic.relic} · +10% base {STAT[relic.stat]} on Adventure stage wins</p>)}</DetailPage>}
    </> : <>
      <div className="row spread"><h3>{daily ? "Daily orders" : "Season missions"}</h3>
        {daily ? <DetailPage title="Weekly rewards" className="btn small" trigger={chest ? `Chest ${state.weekClaims}/${chest.required}` : "Chests opened"}>
          <p className="small">Two daily orders arrive every eight hours. Each lasts 24 hours or until the week ends. Claim orders and open chests before Monday at 00:00 UTC.</p>
          <div className="small">Resets in {remaining(board.weekEnd - atMs)}</div>
          {FIELD_CHESTS.map(c => <div key={c.required} className="row spread small"><strong>{c.required} claims</strong><span>{c.gold} Gold · {c.scrap} Scrap</span></div>)}
        </DetailPage> : <span className="tag gold">{state.seals} Seals</span>}</div>
      <div className="small muted">{daily ? `Two more orders in ${remaining(board.waveEnd - atMs)}` : board.nextMissions
        ? `Next missions in ${remaining(board.nextMissions - atMs)}` : "All event missions are open."}</div>
      {daily && chest && <>
        <progress aria-label="Weekly chest progress" value={Math.min(chest.required, state.weekClaims)} max={chest.required}/>
        {state.weekClaims >= chest.required && <button className="btn block" disabled={locked}
          onClick={() => void act({ type: "claimFieldChest", week: board.week, index: state.openedChests })}>Open chest · {chest.gold} Gold + {chest.scrap} Scrap</button>}
      </>}
      <MenuPages page={shown} pages={pages} onChange={setPage} noun="missions" />
      {orders.slice(shown * 3, (shown + 1) * 3).map(o => <article key={o.id} className="list-item stack" aria-label={o.label}>
        <div className="row"><ItemIcon icon={o.icon} rarityColor={daily ? "#92bcbd" : "#cbaa6a"} size={30}/><div>
          <strong>{o.label}</strong><div className="small muted">{daily ? `Expires in ${remaining(o.expiresAt - atMs)}` : `Day ${Math.floor((o.issuedAt - board.eventStart) / 86_400_000) + 1}`}
            {" · "}{o.reward} {daily ? "Gold" : "Seals"}</div></div></div>
        <div className="row"><progress aria-label={o.label + " progress"} value={o.progress} max={o.target}/><span className="small">{o.progress}/{o.target}</span></div>
        {o.claimed ? <span className="small">Claimed</span> : o.progress === o.target ?
          <button className="btn primary block" disabled={locked} onClick={() => void act({ type: "claimFieldMission", id: o.id })}>Claim {o.reward} {daily ? "Gold" : "Seals"}</button> :
          o.work === "supply" && <button className="btn block" disabled={locked || gold < SUPPLY_COST}
            onClick={() => void act({ type: "supplyFieldCamp", id: o.id, progress: o.progress })}>Deliver · {SUPPLY_COST} Gold</button>}
      </article>)}
    </>}
    {message && <p role="alert" className="small">{message}</p>}
  </section>;
}
