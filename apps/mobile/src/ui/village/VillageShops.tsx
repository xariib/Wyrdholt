import { useRef, useState } from "react";
import { FIELD_PRICES, type FieldCommand, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { onlinePlayEnabled as online } from "../../platform/onlineMode";
import { useChallengeClock } from "../useChallengeClock";
import { isSpirit, LanternSprite } from "./VillageCompanion";
import { ShopScene } from "./ShopScene";
import { lanternSpirits } from "./lanternArt";
import { market, spiritOffers, spiritSource } from "./villageMarket";

type Props = {
  profile: Profile;
  shop: "alchemy" | "sanctuary";
  onFieldShop: () => void;
  onClan: () => void;
};

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function useMarketAction() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");
  async function submit(command: FieldCommand, success: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    report("");
    try {
      const saved = await session.fieldMission(command);
      report(saved.ok ? success : saved.error);
    } catch {
      report("Could not save your choice. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, message, report, submit };
}

type StoreProps = Omit<Props, "profile" | "shop"> & { stock: ReturnType<typeof market> };

function Alchemist({ stock, onFieldShop, onClan }: StoreProps) {
  const { busy, message, submit } = useMarketAction();
  const { board, purchase, tonic, open } = stock;
  const { boostStages, seals } = board.state;
  return <>
    <ShopScene id="tonic" />
    <h3>Pathfinder’s Tonic</h3>
    <p className="still-dose"><strong>+50%</strong> base XP and Mastery<br/>for <strong>{tonic.tonic} Adventure stage wins</strong></p>
    <div className="still-counts">
      <span><b>{boostStages}</b> boosted wins left</span>
      <span><b>{seals}</b> Seals</span>
    </div>
    <button className="btn gold" disabled={!purchase || busy} type="button"
      onClick={() => purchase && void submit(purchase, "Tonic added. The next win uses it automatically.")}>
      {busy ? "Saving…" : `Buy tonic · ${FIELD_PRICES.booster} Seals`}
    </button>
    <p className="still-notice" role="status">{message || (!open ? "The Market is closed."
      : "No expiry. Offline wins count. Losses use no doses.")}</p>
    <div className="still-links">
      <button type="button" className="btn" disabled={busy || !open} onClick={onFieldShop}>Market
        <small>Spend Seals</small></button>
      {online && <button type="button" className="btn" disabled={busy} onClick={onClan}>Clan shop
        <small>{tonic.costs[0]} Tokens · 1 per week</small></button>}
    </div>
  </>;
}

function Sanctuary({ stock, onClan, onFieldShop }: StoreProps) {
  const { busy, message, submit, report } = useMarketAction();
  const { board } = stock;
  const owned = (board.state.collection ?? []).filter(isSpirit);
  const wearing = board.state.wearing?.find(isSpirit);
  const [picked, choose] = useState(() => wearing ?? owned[0] ??
    spiritOffers.find(o => isSpirit(o.id) && spiritSource(stock, o.id).current)?.id ?? "familiar_0");
  const id = isSpirit(picked) ? picked : "familiar_0";
  const { name, animal } = lanternSpirits[id];
  const offer = spiritOffers.find(o => o.id === id)!;
  const source = spiritSource(stock, id);
  const unlocked = owned.includes(id), active = wearing === id;
  const shop = source.clan ? "Clan shop" : "Market";
  return <>
    <ShopScene id={id} />
    <h3>{name} <span>· {animal}</span></h3>
    <p className="still-source">{offer.name}</p>
    <div className="spirit-roster" role="group" aria-label="Lantern spirits">
      {spiritOffers.map(({id: key, name: title}) => {
        if (!isSpirit(key)) return null;
        const status = wearing === key ? "Equipped" : owned.includes(key) ? "Owned" : "Locked";
        return <button type="button" key={key} aria-pressed={key === id} data-state={status}
          aria-label={`${lanternSpirits[key].name}, ${title}, ${status}`} disabled={busy}
          onClick={() => { report(""); choose(key); }}>
          <LanternSprite id={key}/>
          {status === "Equipped" && <span aria-hidden="true">✓</span>}
          {status === "Locked" && <svg viewBox="0 0 10 11" aria-hidden="true" shapeRendering="crispEdges">
            <path fill="#181923" d="M2 0h6v1h1v3h1v7H0V4h1V1h1z"/>
            <path fill="#d5c9b5" d="M3 1h4v1h1v3h1v5H1V5h1V2h1zM4 2v1H3v2h4V3H6V2zM4 6v2h2V6z" fillRule="evenodd"/>
          </svg>}
        </button>;
      })}
    </div>
    <p className="still-source">
      {unlocked ? `${active ? "Travelling with you" : "Owned"} · ${owned.length} / ${spiritOffers.length} spirits`
        : `${shop} · ${source.price} ${source.clan ? "Tokens" : "Seals"} · ${source.current ? "Until" : "Returns"} ${date.format(source.change)} UTC`}
    </p>
    {unlocked ? <button type="button" className="btn gold" disabled={busy}
      onClick={() => void submit({ type: "wearStyle", id, equip: !active },
        active ? name + " is resting here." : name + " joins you in the village and on Adventure.")}>
      {busy ? "Saving…" : active ? `Let ${name} rest` : `Bring ${name} along`}
    </button> : <button type="button" className="btn gold"
      disabled={busy || (source.clan ? !online : !stock.open)} onClick={source.clan ? onClan : onFieldShop}>
      {source.clan && !online ? "Online play required" : `Visit ${shop}`}
    </button>}
    <p className="still-notice" role="status">{message || "A friend for the village and Adventure. No combat bonuses."}</p>
  </>;
}

export function VillageShops({ profile, shop, onFieldShop, onClan }: Props) {
  const atMs = useChallengeClock(profile.clock.lastSettledWallMs);
  const Store = shop === "alchemy" ? Alchemist : Sanctuary;
  return <section className="village-stall" aria-label={shop === "alchemy" ? "Tonic stock" : "Companion selection"}>
    <Store stock={market(profile, atMs)} onFieldShop={onFieldShop} onClan={onClan}/>
  </section>;
}
