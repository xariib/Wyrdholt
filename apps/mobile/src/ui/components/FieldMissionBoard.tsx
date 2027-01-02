import { GameSymbol } from "./GameSymbol";
import { useState } from "react";
import { Insignia, CampMusic } from "./Collection";
import { collections, eventStock, styles, styleName, wardrobe, FIELD_CHESTS, FIELD_PRICES, SUPPLY_COST, type fieldMissionBoard, type FieldCommand, type FieldOrder, type Style } from "@emberbound/game-core";
import { duration } from "../format";
import { MenuBackdrop } from "./MenuArt";
import "../../styles/season-event.css";

type Board = ReturnType<typeof fieldMissionBoard>;
type Tab = "Missions" | "Daily" | "Market";
const STAT = { xp: "XP", gold: "Gold", mastery: "Mastery" };
const THEMES = [
  { scene: "wisp_fen", icon: "lantern" },
  { scene: "greenfields", icon: "compass" },
  { scene: "darkwood", icon: "bead" },
] as const;
const TOKENS = ["lantern", "compass", "bead", "seal", "chest", "tonic", "supplies", "mana", "hammer", "blade", "track", "rift"] as const;
type Token = typeof TOKENS[number];
const WORK_TOKENS: Record<FieldOrder["work"], Token> = {
  channel: "mana", supply: "supplies", salvage: "hammer", challenge: "blade", hunt: "track", rift: "rift",
};

export function Treasure({ token, size = 32 }: { token: Token; size?: number }) {
  const index = TOKENS.indexOf(token);
  return <span aria-hidden="true" className="event-treasure" style={{
    width: size, height: size, backgroundSize: (size * TOKENS.length) + "px " + size + "px",
    backgroundPositionX: -(index * size), backgroundImage: "url(" + import.meta.env.BASE_URL + "art/events/vigil-treasures.png)",
  }} />;
}

const shortOrder: Record<FieldOrder["work"], string> = {
  channel: "Channel Mana", supply: "Deliver supplies", salvage: "Salvage gear",
  challenge: "Challenge boss", hunt: "Track hunt", rift: "Enter Rift",
};

export function OrderPayout({ gold, time, count = 1 }: { gold: number; time?: string; count?: number }) {
  const reward = (count > 1 ? count + " × " : "") + gold;
  return <span className="order-payout" role="img" aria-label={reward + " Gold" + (time ? " · " + time + " left" : "")}>
    <i className="coin" aria-hidden="true" />{reward}
    {time && <><GameSymbol name="time" />{time}</>}
  </span>;
}

function remaining(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return minutes + "m";
  if (minutes < 1440) return duration(minutes * 60_000);
  return Math.floor(minutes / 1440) + "d " + Math.floor(minutes % 1440 / 60) + "h";
}

function RewardTrack({ board, relicIcon }: { board: Board; relicIcon: Token }) {
  const milestones = board.milestones;
  const next = milestones.find(m => !m.claimed && board.earnedSeals < m.required);
  const tokens: Token[] = ["chest", "tonic", milestones[2]?.name === "Reserve Tonics" ? "tonic" : relicIcon];
  return <details className="event-track">
    <summary aria-label="Event reward milestones">
      <div className="event-track-title"><h3>Reward trail</h3><span className="symbol-row" aria-label={board.earnedSeals + " Seals earned"}><Treasure token="seal" size={18}/>{board.earnedSeals}</span><i className="event-chevron" /></div>
      <div className="event-track-stops">
        {milestones.map((m, i) => <div key={m.required} className="event-stop"
          data-state={m.claimed ? "collected" : m.ready ? "ready" : m === next ? "next" : "later"}>
          <Treasure token={tokens[i]!} size={32} />
          <span>{m.claimed ? "✓ " : ""}{m.required}</span>
          <progress aria-label={m.name + " progress"} value={Math.max(0, board.earnedSeals - (milestones[i - 1]?.required ?? 0))}
            max={m.required - (milestones[i - 1]?.required ?? 0)}/>
        </div>)}
      </div>
    </summary>
    <div className="event-track-detail">
      <p>Every Seal you earn counts here, including Seals spent in the market.</p>
      {milestones.map(m => <div key={m.required}><strong>{m.required} · {m.name}</strong><span>{m.detail}{m.claimed ? " · Collected" : ""}</span></div>)}
    </div>
  </details>;
}

function OrderArt({ order }: { order: FieldOrder }) {
  return <span className="event-order-art"><Treasure token={WORK_TOKENS[order.work]} size={36}/></span>;
}

function Progress({ order }: { order: FieldOrder }) {
  return <span className="event-progress"><progress aria-label={order.label + " progress"} value={order.progress} max={order.target}/>
    <span>{order.progress}/{order.target}</span></span>;
}

function MissionGroup({ orders, board, gold, locked, act }: {
  orders: FieldOrder[]; board: Board; gold: number; locked: boolean; act: (command: FieldCommand) => void;
}) {
  const closest = [...orders].sort((a, b) => Number(a.claimed) - Number(b.claimed)
    || (a.target - a.progress) - (b.target - b.progress) || a.issuedAt - b.issuedAt)[0]!;
  const deliver = orders.find(o => o.work === "supply" && o.totalProgress < o.tiers[o.tiers.length - 1]!.target);
  const ready = orders.flatMap(o => o.tiers).filter(t => t.ready).length;
  return <article className={"event-order" + (deliver ? " event-order-delivery" : "")} aria-label={closest.label} data-ready={ready > 0}>
    <details>
      <summary aria-label={closest.label + " tier details"} aria-description={closest.claimed ? "Complete" : ready ? ready + " ready" : closest.reward + " Seals"}>
        <OrderArt order={closest}/>
        <div className="event-order-info"><strong>{shortOrder[closest.work]}</strong><Progress order={closest}/></div>
        <span className="event-order-side">{closest.claimed ? "✓" : ready ? ready + " ready" : <span>+{closest.reward}<Treasure token="seal" size={18}/></span>}<i className="event-chevron"/></span>
      </summary>
      <div className="event-tier-list">
        <strong>{closest.label}</strong>
        {orders.map(o => <div key={o.id}><strong>Day {Math.floor((o.issuedAt - board.eventStart) / 86_400_000) + 1}</strong>
          <ol>{o.tiers.map((t, i) => <li key={t.target}><span>Tier {i + 1} · {Math.min(o.totalProgress, t.target)}/{t.target}</span>
            <span>{t.claimed ? "Collected" : t.ready ? "Ready · " + t.reward + " Seals" : t.reward + " Seals"}</span></li>)}</ol>
        </div>)}
      </div>
    </details>
    {deliver && <button className="event-inline-btn" disabled={locked || gold < SUPPLY_COST}
      onClick={() => act({ type: "supplyFieldCamp", id: deliver.id, progress: deliver.totalProgress })}>Deliver · {SUPPLY_COST} Gold</button>}
  </article>;
}

function DailyOrders({ board, atMs, gold, locked, act }: {
  board: Board; atMs: number; gold: number; locked: boolean; act: (command: FieldCommand) => void;
}) {
  const { state } = board;
  const chest = FIELD_CHESTS[state.openedChests];
  const orders = board.orders.filter(o => o.daily).sort((a, b) => Number(a.claimed) - Number(b.claimed)
    || Number(b.progress === b.target) - Number(a.progress === a.target) || a.expiresAt - b.expiresAt);
  return <>
    <div className="event-weekly">
      <Treasure token="chest" size={48}/>
      <details><summary aria-label="Weekly chest rewards"><strong>Weekly chests</strong><span>{chest ? state.weekClaims + "/" + chest.required + " orders" : "All opened"}<i className="event-chevron"/></span></summary>
        <div className="event-track-detail"><p>Resets in {remaining(board.weekEnd - atMs)}. Orders expire after 24 hours or at the weekly reset.</p>
          {FIELD_CHESTS.map(c => <div key={c.required}><strong>{c.required} orders</strong><span>{c.gold} Gold · {c.scrap} Scrap</span></div>)}</div>
      </details>
      {chest && <progress aria-label="Weekly chest progress" value={Math.min(chest.required, state.weekClaims)} max={chest.required}/>}
      {chest && state.weekClaims >= chest.required && <button className="event-claim" disabled={locked}
        onClick={() => act({ type: "claimFieldChest", week: board.week, index: state.openedChests })}>Open chest · {chest.gold} Gold + {chest.scrap} Scrap</button>}
    </div>
    <div className="event-section-heading"><h3>Daily orders</h3><span>Next pair in {remaining(board.waveEnd - atMs)}</span></div>
    <div className="event-list">{orders.map(o => <article key={o.id} aria-label={o.label} className="event-order event-daily">
      <div className="event-daily-main"><OrderArt order={o}/><div className="event-order-info"><strong>{shortOrder[o.work]}</strong>
        <span className="event-order-note">{o.claimed
          ? <span className="symbol-row"><GameSymbol name="check"/>Collected</span>
          : <OrderPayout gold={o.reward} time={remaining(o.expiresAt - atMs)} />}</span></div></div>
      {o.claimed ? null : o.progress === o.target ? <button className="event-inline-btn" disabled={locked} aria-label={"Claim " + o.reward + " Gold"}
        onClick={() => act({ type: "claimFieldMission", id: o.id })}>Claim</button> : <>
        <Progress order={o}/>{o.work === "supply" && <button className="event-inline-btn" disabled={locked || gold < SUPPLY_COST}
          onClick={() => act({ type: "supplyFieldCamp", id: o.id, progress: o.totalProgress })}>Deliver · {SUPPLY_COST} Gold</button>}</>}
    </article>)}</div>
  </>;
}

const MARKET_SECTIONS = ["Featured", "Supplies", "Collection", "My collection"] as const;
type MarketSection = typeof MARKET_SECTIONS[number];

function Market({ board, relicIcon, locked, act, atMs }: { atMs:number; board: Board; relicIcon: Token; locked: boolean; act: (command: FieldCommand) => void }) {
  const { state, theme } = board;
  const [section, setSection] = useState<MarketSection>("Featured");
  const [slot, setSlot] = useState<Style>();
  const [preview, setPreview] = useState<number>();
  const owned = state.relics.includes(board.themeId);
  const collection = new Set(state.collection);
  const pieces = wardrobe.filter(o => collection.has(o.id));
  const groups = styles.filter(style => pieces.some(o => o.style === style));
  const selected = slot && groups.includes(slot) ? slot : groups[0];
  const offers = eventStock(board.event).filter(o => !!o.style === (section === "Collection"));
  // Keep the music preview in reach even on the shortest screens.
  offers.sort((a, b) => Number(b.style === "music") - Number(a.style === "music"));

  function buy(offer: "relic" | "booster") { act({ type: "buyFieldOffer", event: board.event, purchases: state.purchases, offer, price: FIELD_PRICES[offer] }); }
  function browse(next: MarketSection) {
    if (section !== next) setPreview(undefined);
    setSection(next);
  }

  return <div className="vigil-market">
    <div className="market-sections" role="group" aria-label="Market sections">
      {MARKET_SECTIONS.map(name => <button key={name} aria-pressed={section === name} onClick={() => browse(name)}>{name}</button>)}
    </div>
    {section === "Featured" && <>
      <article className="event-offer">
        <Treasure token={relicIcon} size={48}/>
        <div><h4>{theme.relic}</h4><small>Permanent relic</small>
          <p>+10% base {STAT[theme.stat]} on Adventure stage wins.</p></div>
        <button className="event-buy" disabled={locked || owned || state.seals < FIELD_PRICES.relic} onClick={() => buy("relic")}
          aria-label={owned ? "Relic owned" : "Buy relic · " + FIELD_PRICES.relic + " Seals"}>
          {owned ? "Relic owned" : <>Buy relic<strong>{FIELD_PRICES.relic} Seals</strong></>}</button>
      </article>
      <article className="event-offer">
        <Treasure token="tonic" size={48}/>
        <div><h4>Pathfinder’s Tonic</h4><small>{state.boostStages} boosted wins left</small>
          <p>+50% base XP and Mastery for 10 Adventure stage wins.</p></div>
        <button className="event-buy" disabled={locked || state.seals < FIELD_PRICES.booster} onClick={() => buy("booster")}
          aria-label={"Buy tonic · " + FIELD_PRICES.booster + " Seals"}>Buy tonic<strong>{FIELD_PRICES.booster} Seals</strong></button>
      </article>
      <p className="market-note">Earned this event · {board.earnedSeals} / 768<br/>Market refresh · {remaining(board.eventEnd-atMs)} · Seals carry over</p>
      {(board.relics.length > 0 || state.charms?.length) ? <details className="event-collection"><summary>Owned relics and charms<i className="event-chevron"/></summary>
        {board.relics.map(relic => <p key={relic.relic}>{relic.relic} · +10% base {STAT[relic.stat]}</p>)}
        {board.charms.map(charm => <p key={charm.charm}>{charm.charm} · +3% base {STAT[charm.stat]}</p>)}
      </details> : null}
    </>}
    {(section === "Supplies" || section === "Collection") && <section aria-label={section}>
      {preview !== undefined && <CampMusic theme={preview}/>}
      {offers.map(o => {
        const paid = state.stock?.[o.id] ?? 0;
        const cost = o.costs[paid];
        const collected = collection.has(o.id);
        return <article className="market-row" key={o.id} aria-label={o.name}>
          {o.style ? <Insignia offer={o}/> : <Treasure token={o.scrap ? "hammer" : "chest"}/>}
          <span>{o.name}{!o.style && <small>{o.costs.length-paid} left this event</small>}</span>
          {o.style === "music" && <button className="btn" onClick={() => setPreview(preview === undefined ? o.theme : undefined)}>{preview === undefined ? "Listen" : "Mute"}</button>}
          <button className="btn" disabled={locked || collected || !cost || state.seals < cost} onClick={() => {
            if (cost && (cost < 64 || window.confirm("Buy " + o.name + " for " + cost + " Vigil Seals?"))) {
              if (o.style) setSlot(o.style);
              act({type:"buyFieldOffer", event:board.event, purchases:state.purchases, offer:o.id, price:cost});
            }
          }}>{collected ? "Owned" : cost ? cost + " Seals" : "Sold out"}</button>
        </article>;
      })}
      <p className="market-note">{section === "Collection" ? "Permanent styles · Equip in My collection" : "Stock resets each event · Seals carry over"}</p>
    </section>}
    {section === "My collection" && <section aria-label="My collection">
      <div className="market-slots">
        <h3>My collection <small>({pieces.length})</small></h3>
        {selected && <select aria-label="Collection slot" value={selected} onChange={e => setSlot(e.target.value as Style)}>
          {groups.map(style => <option key={style} value={style}>{styleName[style]}</option>)}
        </select>}
      </div>
      {selected ? <div className="market-wardrobe">
        {pieces.filter(o => o.style === selected).map(o => {
          const active = state.wearing?.includes(o.id);
          const action = active ? o.style === "music" ? "Mute" : "Remove" : "Equip";
          return <article key={o.id} className="market-row" aria-label={o.name} data-equipped={!!active}>
            <Insignia offer={o}/>
            <button disabled={locked} aria-label={action + " " + o.name}
              onClick={() => act({type:"wearStyle",id:o.id,equip:!active})}>
              <span>{collections[o.theme!]}</span>{action}</button>
          </article>;
        })}
      </div> : <button className="event-buy" onClick={() => browse("Collection")}>Browse permanent styles</button>}
    </section>}
  </div>;
}

export function FieldMissionBoard({ board, atMs, gold, submit, busy = false, initialTab = "Missions" }: {
  board: Board; atMs: number; gold: number; busy?: boolean; initialTab?: Tab;
  submit: (command: FieldCommand) => Promise<void | { ok: true } | { ok: false; error: string }>;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const locked = busy || saving;
  const themeArt = THEMES[board.themeId]!;
  const groups = new Map<FieldOrder["work"], FieldOrder[]>();
  for (const order of board.orders.filter(o => !o.daily)) {
    const group = groups.get(order.work);
    if (group) group.push(order); else groups.set(order.work, [order]);
  }
  const pending = board.claimableSeals > 0 || board.milestones.some(m => m.ready);
  async function act(command: FieldCommand) {
    setSaving(true);
    setMessage("");
    try {
      const result = await submit(command);
      if (result && !result.ok) setMessage(result.error);
      else if (command.type === "claimFieldRewards") {
        const acquired = board.milestones.filter(m => !m.claimed && board.earnedSeals + board.claimableSeals >= m.required).map(m => m.name);
        if (board.claimableSeals) acquired.unshift(board.claimableSeals + " Vigil Seals");
        setMessage(acquired.join(" · ") + " collected.");
      }
    } catch { setMessage("The board could not be updated. Try again."); }
    finally { setSaving(false); }
  }
  return <section className="event-board" aria-label="Season mission board" data-market={tab === "Market"}>
    <header className="event-hero">
      <MenuBackdrop scene={themeArt.scene}/>
      <div className="event-hero-copy"><span>Season · Day {board.eventDay + 1} of 14</span><h2>{board.theme.name}</h2><p>Ends in {remaining(board.eventEnd - atMs)}</p></div>
      <Treasure token={themeArt.icon} size={72}/>
    </header>
    <div className="event-tools"><div className="event-tabs" role="group" aria-label="Event sections">
      {(["Missions", "Daily", "Market"] as const).map(t => <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setMessage(""); }}>{t}</button>)}
    </div><span className="event-wallet" aria-label={board.state.seals + " Vigil Seals"}><Treasure token="seal" size={26}/>{board.state.seals}<span> Seals</span></span></div>
    {message && <p className="event-message" role="status">{message}</p>}
    {tab === "Missions" ? <>
      <RewardTrack board={board} relicIcon={themeArt.icon}/>
      <div className="event-section-heading"><h3>Missions</h3><span>{board.nextMissions ? "New in " + remaining(board.nextMissions - atMs) : "All missions open"}</span></div>
      {pending && <button className="event-claim" disabled={locked}
        onClick={() => void act({ type: "claimFieldRewards", event: board.event, earned: board.earnedSeals })}>
        <Treasure token="seal" size={26}/>{board.claimableSeals ? "Claim all · " + board.claimableSeals + " Seals" : "Claim milestone rewards"}</button>}
      <div className="event-list">{[...groups].map(([key, orders]) => <MissionGroup key={key} orders={orders} board={board} gold={gold} locked={locked} act={act}/>)}</div>
    </> : tab === "Daily" ? <DailyOrders board={board} atMs={atMs} gold={gold} locked={locked} act={act}/>
      : <Market key={board.event} atMs={atMs} board={board} relicIcon={themeArt.icon} locked={locked} act={act}/>}
  </section>;
}
