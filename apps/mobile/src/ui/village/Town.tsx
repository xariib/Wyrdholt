import { useRef, useState, useSyncExternalStore } from "react";
import {
  BUILDING_IDS, BUILDINGS, BUILD_COSTS, COMPANION_COST, COMPANION_IDS, COMPANIONS,
  townView, type BuildingId, type CompanionId, type Profile, type TownOrder, type TownOffer,
} from "@emberbound/game-core";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { Sheet } from "../components/Common";
import { Treasure } from "../components/FieldMissionBoard";
import { ItemCard } from "../components/ItemInspection";
import { ItemIcon } from "../components/icons";
import { number, rarityColor } from "../format";
import { useChallengeClock } from "../useChallengeClock";
import { TrailSprite } from "./VillageCompanion";
import "../../styles/town.css";

type Request<T = TownOrder> = T extends TownOrder ? Omit<T,"revision"|"classId"> : never;
type Review = { order:TownOrder; name:string; effect:string; price:number; received:string };
type View = ReturnType<typeof townView>;
type Props = {
  profile: Profile;
  view: View;
  quiet: boolean;
  busy: boolean;
  order: (input:Request) => TownOrder;
  ask: (review: Review) => void;
  submit: (order:TownOrder, received:string) => Promise<void>;
};
const pages = ["Build", "Market", "Supplies", "Pets"] as const;
const plots = [[1,45],[50,45],[99,45],[25,1],[75,1]] as const;

function Building({ id, level, small = false }: { id: BuildingId; level:number; small?:boolean }) {
  const scale=small ? 1 : 2;
  return <i className="town-house" aria-hidden="true" style={{
    width:48*scale, height:42*scale, backgroundSize:288*scale+"px "+210*scale+"px",
    backgroundPosition:(-48*level*scale)+"px "+(-42*BUILDING_IDS.indexOf(id)*scale)+"px",
  }}/>;
}

function Mark({ index }: { index:number }) {
  return <i className="town-mark" aria-hidden="true" style={{ backgroundPositionX:-index*16 }}/>;
}

export function TownEntry({ profile, onOpen }: {profile: Profile; onOpen:()=>void}) {
  const levels=profile.town?.levels;
  const best=BUILDING_IDS.reduce((a,b)=>(levels?.[b]??0)>(levels?.[a]??0)?b:a,"marketplace");
  const total=BUILDING_IDS.reduce((sum,id)=>sum+(levels?.[id]??0),0);
  return <button className="town-entry" onClick={onOpen} aria-label="Town"
    aria-description={"Buildings "+total+"/25, Black Market, supplies and companions"}>
    {total ? <Building id={best} level={levels?.[best]??0} small/> : <Mark index={1}/>}
    Town
  </button>;
}

function Works({ profile, quiet, order, ask, busy }:Props) {
  const [chosen,select]=useState<BuildingId>("blacksmith");
  const levels=profile.town?.levels;
  const level=levels?.[chosen]??0;
  const cost=BUILD_COSTS[level];
  const {name,effect}=BUILDINGS[chosen];
  return <>
    <div className="town-layout">
      <div role="group" aria-label="Village buildings" className="town-district" data-quiet={quiet}>
        {BUILDING_IDS.map((id,i)=>{
          const [x,y]=plots[i]!;
          const rank=levels?.[id]??0;
          return <button key={id} style={{left:x*2,top:y*2}} aria-pressed={id===chosen}
            aria-label={BUILDINGS[id].name+" · Level "+rank+" of 5"} onClick={()=>select(id)}>
            <Building id={id} level={rank}/><span>{rank}</span>
          </button>;
        })}
      </div>
    </div>
    <div className="town-info">
      <div><h3>{name} · {level}/5</h3><div className="town-level" aria-hidden="true">
        {BUILD_COSTS.map((n,i)=><i key={n} data-built={i<level}/>)}
      </div></div>
      <p>Each level · {effect}</p>
    </div>
    {cost!==undefined ? <button className="btn gold" disabled={busy || profile.gold<cost} onClick={()=>ask({
      order:order({action:"build",id:chosen}), name:name+" · Level "+(level+1), price:cost,
      effect:effect+". This is permanent.", received:name+" reached level "+(level+1),
    })}>Upgrade · {number(cost)} Gold</button> : <strong className="town-complete">Fully built</strong>}
    {cost!==undefined && cost>profile.gold && <p>Save {number(cost-profile.gold)} more Gold.</p>}
  </>;
}

function MarketGoods({ offer, onChoose, busy }: { offer:TownOffer; onChoose:(name:string)=>void; busy:boolean }) {
  const item=offer.itemId && session.content.item(offer.itemId);
  const name=item ? item.name : offer.scrap+" Forge Scrap";
  const cls=item && item.classId && session.content.classDef(item.classId).name;
  const label=cls && (name.startsWith(cls+"'s ") || name.startsWith(cls+"’s ")) ? name.slice(cls.length+3) : name;
  return <button className="town-offer" disabled={offer.sold || busy} onClick={()=>onChoose(name)}
    aria-label={name+" · "+(offer.sold?"Sold":number(offer.price)+" Gold")}>
    {item ? <ItemIcon item={item} icon={item.icon} size={32} rarityColor={rarityColor(session.content,item.rarity)}/> :
      <i className="town-scrap" aria-hidden="true"/>}
    <span>{label}<strong>{offer.sold ? "Sold" : <><i className="coin" aria-hidden="true"/>{number(offer.price)}</>}</strong></span>
  </button>;
}

function Bazaar({ view, order, ask, busy }:Props) {
  function display(offer:TownOffer) {
    const {index,price,itemId}=offer;
    return <MarketGoods key={index} offer={offer} busy={busy} onChoose={name=>ask({
      order:order({action:"trade",day:view.day,index,price,...(itemId?{itemId}:{})}),
      name, price, effect:itemId?"This item goes to your inventory.":"Material for Forge recipes.",
      received:"Bought "+name,
    })}/>;
  }
  return <>
    <div className="town-market"><h3>Black Market</h3><span>Daily · 00:00 UTC</span></div>
    <div className="town-goods">{view.offers.filter(o=>o.index<4).map(display)}</div>
    <div className="town-trader"><Mark index={0}/><h3>Travelling Merchant</h3><span>Fri–Sun UTC</span></div>
    {view.weekend && <div className="town-goods">{view.offers.filter(o=>o.index>=4).map(display)}</div>}
    <p>Tap an offer to inspect it. Prices depend on the regions you have reached.</p>
  </>;
}

function Supplies({ profile, view, busy, order, ask, submit }:Props) {
  const {supplies, stockPrice}=view;
  const {target,scrap}=supplies??view.stockPreview;
  const wins=supplies ? Math.min(target,supplies.wins) : 0;
  const effect="Win "+number(target)+" battles to earn "+number(scrap)+" Forge Scrap.";
  return <>
    <div className="town-market"><h3>Expedition<br/>Supplies</h3></div>
    <div className="town-info">
      <div><h3><Mark index={2}/>{number(wins)} / {number(target)} wins</h3>
        <strong><i className="town-scrap" aria-hidden="true"/> +{number(scrap)}</strong>
      </div>
      <progress max={target} value={wins} aria-label="Expedition wins"/>
      <p>{supplies ? number(scrap)+" Forge Scrap on completion." : effect}</p>
    </div>
    {supplies ? supplies.ready ? <button className="btn gold" disabled={busy}
      onClick={()=>void submit(order({action:"collect"}),"Collected "+number(scrap)+" Forge Scrap")}>Collect Forge Scrap</button>
      : <p>{number(target-wins)} wins remaining.</p>
      : <button className="btn gold" disabled={busy || profile.gold<stockPrice} onClick={()=>ask({
        order:order({action:"supplies",price:stockPrice}), price:stockPrice, name:"Expedition Supplies",
        effect, received:"Supplies packed",
      })}>Buy supplies · {number(stockPrice)} Gold</button>}
    <p>In storage · {number(profile.forgeScrap??0)} Forge Scrap</p>
  </>;
}

function Companions({ profile, quiet, order, ask, submit, busy }:Props) {
  const town=profile.town;
  const [selected,choose]=useState<CompanionId>(town?.active??COMPANION_IDS[0]!);
  const owned=town?.companions.includes(selected);
  const active=town?.active===selected;
  const name=COMPANIONS[selected];
  const price=COMPANION_COST;
  return <>
    <h3>Companions · {town?.companions.length??0}/{COMPANION_IDS.length}</h3>
    <div className="town-pets">{COMPANION_IDS.map(id=>{
      const current=id===town?.active;
      const have=!!town?.companions.includes(id);
      return <button key={id} aria-label={COMPANIONS[id]+(current?", active":have?", owned":"")} data-owned={have}
        aria-pressed={selected===id} onClick={()=>choose(id)}>
        <TrailSprite id={id} still={quiet || selected!==id}/>
        {COMPANIONS[id]}
        {have && <b>{current?"◆":"✓"}</b>}
      </button>;
    })}</div>
    {owned ? <button className="btn gold" disabled={busy}
      onClick={()=>void submit(order({action:"equipPet",id:active?null:selected}),name+(active?" is resting":" joined you"))}>
      {active ? "Rest " : "Equip "}{name}
    </button> : <button className="btn gold" disabled={busy || (profile.paths?.waystones??0)<price}
      onClick={()=>ask({name,price,order:order({action:"buyPet",id:selected}),
        received:name+" joined the village",effect:"A cosmetic companion. Equip after purchase."})}>
      Adopt {name} · {price} Waystones
    </button>}
    <p>Cosmetic only. One companion or Lantern Spirit can follow you at a time.</p>
  </>;
}

export function Town({ profile, active }: { profile:Profile; active:boolean }) {
  const quiet=useSyncExternalStore(watchMotion,quietCombat);
  const now=useChallengeClock(profile.clock.lastSettledWallMs,active);
  const view=townView(profile,session.content,now);
  const [page,go]=useState<typeof pages[number]>("Build");
  const [review,show]=useState<Review>();
  const [message,tell]=useState("");
  const [error,warn]=useState("");
  const [busy,working]=useState(false);
  const lock=useRef(false);
  function order(request:Request):TownOrder {
    return {...request,revision:profile.paths?.revision??0,classId:profile.character.activeClassId};
  }
  function clear() { warn(""); tell(""); }
  function cancel() { if (!lock.current) { show(undefined); clear(); } }
  async function submit(input:TownOrder,received:string) {
    if (lock.current) return;
    lock.current=true;
    working(true);
    clear();
    try {
      const result=await session.town(input);
      if (!result.ok) { warn(result.error); return; }
      show(undefined);
      tell(received);
    } catch { warn("Save interrupted. Check your town before trying again."); }
    finally { lock.current=false; working(false); }
  }
  const props:Props={profile,view,quiet:quiet||!active,busy,order,submit,ask:r=>{clear();show(r);}};
  const stones=profile.paths?.waystones??0;
  const pet=review?.order.action==="buyPet";
  const trade=review?.order.action==="trade" ? review.order : undefined;
  const valid=!!review && (!trade || trade.day===view.day) && (pet?stones:profile.gold)>=review.price;
  const alert=error && <p role="alert">{error}</p>;
  return <section aria-label="Town" className="town" aria-busy={busy}>
    <div className="town-tabs" role="group" aria-label="Town activities">
      {pages.map(k=><button key={k} className="btn" aria-pressed={k===page} disabled={busy} onClick={()=>{ clear();go(k); }}>
        {k==="Build" ? <Treasure token="hammer" size={16}/> : <Mark index={k==="Market"?1:k==="Supplies"?2:3}/>}{k}
      </button>)}
    </div>
    <div className="town-wallet"><span><i className="coin" aria-hidden="true"/>{number(profile.gold)} Gold</span>
      <span><i className="town-stone" aria-hidden="true"/>{number(stones)} Waystones</span></div>
    {page==="Build" ? <Works {...props}/> : page==="Market" ? <Bazaar {...props}/> :
      page==="Pets" ? <Companions {...props}/> : <Supplies {...props}/>}
    {!review && alert}
    {message && <p role="status">{message}</p>}
    {review && <Sheet className="town-review" label="Review purchase" onClose={cancel}>
      {trade?.itemId ? <ItemCard item={session.content.item(trade.itemId)}/> : <h2>{review.name}</h2>}
      {review.order.action==="build" && <Building id={review.order.id} level={(profile.town?.levels[review.order.id]??0)+1}/>}
      {review.order.action==="buyPet" && <TrailSprite id={review.order.id} still={quiet}/>}
      <p>{review.effect}</p>
      <strong>Spend {number(review.price)} {pet?"Waystones":"Gold"}?</strong>
      {!valid ? <p>{trade && trade.day!==view.day ? "Offers have changed. Check the market again."
        : "Not enough "+(pet?"Waystones":"Gold")+"."}</p> : alert}
      <button className="btn gold" disabled={!valid || busy} onClick={()=>void submit(review.order,review.received)}>Confirm purchase</button>
      <button className="btn" disabled={busy} onClick={cancel}>Cancel</button>
    </Sheet>}
  </section>;
}
