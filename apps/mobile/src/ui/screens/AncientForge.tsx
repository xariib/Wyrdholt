import { useRef, useState, useSyncExternalStore } from "react";
import {
  regaliaView, ANCIENT_PRICES, ANCIENT_SETS, ancientPiece, ancientQuote, ancientRing, ancientWeapon, awakenedItem, canAwaken,
  findInstance, socketCapacity, type AncientOrder, type AncientSetId, type Profile,
} from "@emberbound/game-core";
import { SLOT_ORDER, type ItemDef, type SlotId } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { number, rarityColor, SLOT_LABELS } from "../format";
import { statRows } from "../gearModel";
import { Sheet } from "../components/Common";
import { regaliaLook, equippedAppearance } from "../../art/gearSkins";
import { EquippedSprite, ItemIcon } from "../components/icons";
import { ItemHeading, ItemProperties } from "../components/ItemInspection";
import { SetCrest } from "../components/SetCrest";
import "../../styles/ancient-forge.css";

const pages = ["Sets", "Weapon", "Ring", "Awaken", "Aurora", "Mythic"] as const;
type Page = typeof pages[number];
type Props = { profile: Profile; onClose: () => void };
type Receipt = { action: AncientOrder["action"]; item?: ItemDef; id?: number };

export function Wyrdsteel() {
  return <i className="wyrdsteel" aria-hidden="true"/>;
}

function Price({ value }: { value: number }) {
  return <span className="ancient-price"><Wyrdsteel/>{number(value)}<span className="sr-only"> Wyrdsteel</span></span>;
}

function Item({ item }: { item: ItemDef }) {
  return <ItemIcon item={item} icon={item.icon} size={40} rarityColor={rarityColor(session.content, item.rarity)}/>;
}

const names:Record<string,string>={warrior:"Suncrest",mage:"Starmantle",ranger:"Leafwing",monk:"Votive Silk"};
function Transformation({profile}:{profile:Profile}){
  const {id,owned,count}=regaliaView(profile,session.content);
  const look=regaliaLook(equippedAppearance(profile,session.content));
  return <div className="ancient-transformation">
    <EquippedSprite name={look.classId} appearance={look} portrait={false} className="regalia-preview"/>
    <div><strong>{names[id]}</strong>
      <p>Mythic transformation · {session.content.classDef(id).name}</p>
      <p>{owned?"Yours to keep with any gear.":"Equip three Mythic or Awakened items. Equipped "+count+"/6."}</p>
      <small>Cosmetic only · Free to toggle</small>
    </div>
  </div>;
}

function Aurora() {
  return <div className="ancient-aurora">
    <i aria-hidden="true"/>
    <p><strong>Aurora</strong><br/>A northern glow on your weapon in battle. Cosmetic only. Switch it on or off at any time.</p>
  </div>;
}

function Improvement({ base }: { base: ItemDef }) {
  return <ul className="ancient-delta" aria-label="Awakened base stats">
    {statRows(base, awakenedItem(base)).map(s => <li key={s.key}>
      <span>{s.label}</span>{s.format(s.current)}<b>→ {s.format(s.candidate)}</b>
    </li>)}
    <li><span>Socket capacity</span>{socketCapacity(base)}<b>→ {socketCapacity(base, { awakened: true })}</b></li>
  </ul>;
}

function Hearth({ balance, onBack }: { balance: number; onBack: () => void }) {
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  return <div className="ancient-hearth">
    <i aria-hidden="true" data-quiet={quiet}/>
    <h2>Ancient<br/>Forge</h2>
    <div><Price value={balance}/><button type="button" onClick={onBack}>Back</button></div>
  </div>;
}

export function AncientForge({ profile, onClose }: Props) {
  const { content } = session;
  const classId = profile.character.activeClassId;
  const [page, tab] = useState<Page>("Sets");
  const [set, collection] = useState<AncientSetId>(ANCIENT_SETS[0]);
  const [slot, choose] = useState<SlotId>("weapon");
  const [copyId, pick] = useState<number>();
  const [order, review] = useState<AncientOrder>();
  const [receipt, done] = useState<Receipt>();
  const [error, fail] = useState("");
  const [busy, saving] = useState(false);
  const lock = useRef(false);
  const balance = profile.paths?.wyrdsteel ?? 0;
  if (!content.items.has(ancientRing(classId))) return <Sheet label="Ancient Forge" onClose={onClose}>
    <p>Finish your current encounter to open the Ancient Forge.</p>
    <button className="btn" onClick={onClose}>Back</button>
  </Sheet>;

  const header = { classId, revision: profile.paths?.revision ?? 0 };
  const random: AncientOrder = { ...header, action: "random", set };
  const purchases = new Set(profile.inventory.instances.filter(i => i.ancientOrder).map(i => i.baseId));
  const pieces = SLOT_ORDER.map(s => content.item(ancientPiece(set, s, classId)));
  const missing = pieces.filter(item => !purchases.has(item.id));
  const choices = page === "Awaken" && !receipt
    ? profile.inventory.instances.filter(copy => canAwaken(profile, content, copy)) : [];
  // Never silently substitute a different copy if an active battle changes eligibility.
  const selected = order?.action === "awaken" ? order.id : copyId ?? choices.at(-1)?.id;
  const copy = selected === undefined ? undefined : findInstance(profile, selected);
  const glow = profile.ancient?.aurora;
  const regalia=regaliaView(profile,content);
  const input: AncientOrder = page === "Sets" ? { ...header, action: "piece", set, slot }
    : page === "Weapon" ? { ...header, action: "weapon" }
    : page === "Ring" ? { ...header, action: "ring" }
    : page === "Awaken" ? { ...header, action: "awaken", id: selected ?? 0 }
    : page === "Mythic" ? regalia.owned ? {...header,action:"transform",enabled:!regalia.active} : {...header,action:"regalia"}
    : glow === undefined ? { ...header, action: "aurora" } : { ...header, action: "glow", enabled: !glow };
  const item = page === "Sets" ? content.item(ancientPiece(set, slot, classId))
    : page === "Weapon" ? content.item(ancientWeapon(classId))
    : page === "Ring" ? content.item(ancientRing(classId))
    : page === "Awaken" && copy ? content.item(copy.baseId) : undefined;
  const rolled = page === "Sets" ? ancientQuote(profile, content, random) : undefined;
  const quote = !order && rolled && missing.length === 1 ? rolled : ancientQuote(profile, content, order ?? input);
  const cost = input.action === "glow" || input.action==="transform" ? 0 : ANCIENT_PRICES[input.action];
  const setName = content.gearSets.get(set)!.name;
  const receiptForm=receipt?.action==="regalia"||receipt?.action==="transform";
  const receiptGlow = receipt?.action === "aurora" || receipt?.action === "glow";
  const caption = page === "Sets" ? "Choose" : page === "Awaken" ? "Awaken"
    : page === "Mythic" ? "Unlock "+names[classId] : page === "Aurora" ? "Unlock Aurora" : "Forge " + page.toLowerCase();

  function back() {
    if (lock.current) return;
    fail("");
    if (order) review(undefined);
    else if (receipt) done(undefined);
    else onClose();
  }
  async function submit(request: AncientOrder) {
    if (lock.current) return;
    lock.current = true;
    saving(true);
    fail("");
    try {
      const result = await session.ancient(request);
      if (!result.ok) { fail(result.error); return; }
      const last = session.profile?.ancient?.last;
      const base = last && content.items.get(last.baseId);
      done({ action: request.action, id: last?.id, item: base && request.action === "awaken" ? awakenedItem(base) : base });
      review(undefined);
      pick(undefined);
    } catch { fail("Save interrupted. Check your inventory before trying again."); }
    finally { lock.current = false; saving(false); }
  }
  return <Sheet className="ancient-forge" label="Ancient Forge" onClose={back}
    scrollKey={receipt ? "receipt" : order ? "review" : page}>
    <Hearth balance={balance} onBack={back}/>
    {error && <p role="alert">{error}</p>}
    {receipt ? <>
      <strong role="status">{receiptForm ? names[classId]+" "+(regalia.active?"enabled":"disabled") : receiptGlow ? "Aurora " + (glow ? "enabled" : "disabled")
        : (receipt.action === "awaken" ? "Awakened" : "Forged") + " · Copy #" + receipt.id}</strong>
      {receiptForm ? <Transformation profile={profile}/> : receiptGlow ? <Aurora/> : receipt.item && <>
        <ItemHeading item={receipt.item} featured/>
        <p>Socket capacity · {socketCapacity(receipt.item, receipt.action === "awaken" ? { awakened: true } : undefined)}</p>
        <p>Protected in Gear. This copy cannot be salvaged or used for fusion.</p>
      </>}
      <button className="btn gold" onClick={back}>Continue</button>
      {receipt.item && <ItemProperties item={receipt.item}/>}
    </> : order ? <>
      <strong>Confirm order · {content.classDef(order.classId).name}</strong>
      {order.action === "random" ? <>
        <p>{missing.length === 1 ? "Your last " + setName + " design." :
          "One random " + setName + " piece from the " + missing.length + " designs below. No duplicates."}</p>
        <ul className="ancient-pool">{missing.map(i => <li key={i.id}><Item item={i}/>{i.name}</li>)}</ul>
      </> : order.action === "regalia" ? <Transformation profile={profile}/> : order.action === "aurora" ? <Aurora/> : item && <>
        <ItemHeading item={item} featured/>
        {order.action === "awaken" && <><b>Awaken copy #{order.id}</b><Improvement base={item}/></>}
      </>}
      <p>Permanent purchase. {order.action !== "aurora" && order.action!=="regalia" && "This copy cannot be salvaged or used for fusion."}</p>
      {quote.ok ? <p>Wyrdsteel · {number(balance)} → {number(balance - quote.cost)}</p> : <p role="alert">{quote.error}</p>}
      <button className="btn gold" aria-label={!busy && quote.ok ? "Confirm " + quote.cost + " Wyrdsteel" : undefined}
        disabled={!quote.ok || busy} onClick={() => void submit(order)}>
        {busy ? "Saving…" : <>Confirm {quote.ok && <Price value={quote.cost}/>}</>}
      </button>
      <button className="btn" disabled={busy} onClick={back}>Cancel</button>
    </> : <>
      <div className="ancient-tabs" role="group" aria-label="Ancient designs">
        {pages.map(k => <button key={k} aria-pressed={page === k} disabled={busy} onClick={() => { tab(k); fail(""); }}>{k}</button>)}
      </div>
      {page === "Sets" && <>
        <div className="ancient-select">
          <SetCrest id={set}/>
          <select aria-label="Set" value={set} onChange={event => {
            const design = event.target.value as AncientSetId;
            collection(design);
            choose(SLOT_ORDER.find(s => !purchases.has(ancientPiece(design, s, classId))) ?? "weapon");
          }}>
            {ANCIENT_SETS.map(id => <option key={id} value={id}>{content.gearSets.get(id)!.name}</option>)}
          </select>
          <b><span className="sr-only">Forged designs </span>{pieces.length - missing.length}/{pieces.length}</b>
        </div>
        <div className="ancient-slots" role="group" aria-label="Set pieces">
          {pieces.map(i => <button key={i.id} aria-pressed={slot === i.slot}
            aria-label={SLOT_LABELS[i.slot] + " · " + i.name + (purchases.has(i.id) ? ", forged" : "")}
            onClick={() => choose(i.slot)}><Item item={i}/>{purchases.has(i.id) && <b>✓</b>}</button>)}
        </div>
      </>}
      {page === "Awaken" && <>
        <div className="ancient-select">
          <i className="awaken-seal" aria-hidden="true"/>
          <select aria-label="Copy to awaken" disabled={!choices.length}
            value={choices.some(i => i.id === selected) ? selected : ""}
            onChange={event => pick(Number(event.target.value))}>
            <option value="" disabled>{choices.length ? "Choose a copy" : "No eligible copies"}</option>
            {choices.map(i => <option key={i.id} value={i.id}>{content.item(i.baseId).name} #{i.id}</option>)}
          </select>
        </div>
        <p>Raise positive base stats by 15%, rounded to the nearest point with a minimum gain of 1. Choose Legendary or Mythic gear outside combat.</p>
      </>}
      {item && <ItemHeading item={item}/>}
      {page === "Awaken" && item && <Improvement base={item}/>}
      {page === "Mythic" && <Transformation profile={profile}/>}
      {page === "Aurora" && <Aurora/>}
      <div className="ancient-orders">
        {page === "Sets" && <button className="btn" disabled={!rolled?.ok}
          aria-label={(missing.length === 1 ? "Final piece " : "Random ") + ANCIENT_PRICES.random + " Wyrdsteel"}
          onClick={() => review(random)}>{missing.length === 1 ? "Final piece" : "Random"} <Price value={ANCIENT_PRICES.random}/></button>}
        {input.action==="transform" ? <button className="btn" disabled={!quote.ok||busy}
          onClick={()=>void submit(input)}>{regalia.active?"Disable":"Enable"} {names[classId]}</button> :
          input.action === "glow" ? <button className="btn" disabled={!quote.ok || busy}
          onClick={() => void submit(input)}>{glow ? "Disable" : "Enable"} Aurora</button> :
          (page !== "Sets" || missing.length !== 1) && <button className="btn gold"
            aria-label={caption + " " + cost + " Wyrdsteel"} disabled={!quote.ok || busy} onClick={() => review(input)}>
            {caption} <Price value={cost}/>
          </button>}
      </div>
      {!quote.ok && (page !== "Awaken" || selected) && <p role="status">{quote.error}</p>}
      {page === "Sets" && <p>{missing.length === 1 ? "The final piece costs just " + ANCIENT_PRICES.random + " Wyrdsteel." :
        missing.length ? "Random picks a missing design in this set." : "All six designs forged."}{set === "thornbound" &&
        " The Last Stand ring also counts toward set bonuses."}</p>}
      {item && <ItemProperties key={item.id} item={page === "Awaken" ? awakenedItem(item) : item}/>}
      <details className="ancient-source">
        <summary>Find Wyrdsteel</summary>
        <p>Win in the Four Paths. Higher difficulties improve the odds. Guaranteed within {20 - (profile.paths?.misses ?? 0)} more clears.</p>
      </details>
    </>}
  </Sheet>;
}
