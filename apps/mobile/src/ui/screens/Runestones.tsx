import { useRef, useState, useSyncExternalStore } from "react";
import {
  availableRunes, canUseItem, mapQuest, mapTargets, PATHS, RELIC_IDS, RELIC_PRICES,
  RELICS, relicQuote, RUNE_IDS, RUNES, runeword, socketCapacity,
  type Profile, type RelicId, type RelicOrder, type RuneId,
} from "@emberbound/game-core";
import type { ItemInstance } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { Runewords } from "../collection/Runewords";
import { Sheet } from "../components/Common";
import { LoreIcon, RELIC_OFFSET, Sockets } from "../components/LoreArt";
import { ItemIcon } from "../components/icons";
import { number, rarityColor } from "../format";

const pages = ["Runes", "Relics", "Maps", "Words"] as const;
type Page = typeof pages[number];
type Action<T = RelicOrder> = T extends RelicOrder ? Omit<T,"revision"|"classId"> : never;
type Review = { request: RelicOrder; title: string; caption: string; icon: number };
type Controller = ReturnType<typeof useLore>;

function useLore(profile: Profile) {
  const [error, fail] = useState("");
  const [message, report] = useState("");
  const [busy, saving] = useState(false);
  const lock = useRef(false);
  function order(action: Action): RelicOrder {
    return { ...action, revision: profile.paths?.revision ?? 0, classId: profile.character.activeClassId };
  }
  function clear() {
    fail("");
    report("");
  }
  async function submit(input: RelicOrder) {
    if (lock.current) return false;
    lock.current = true;
    saving(true);
    clear();
    try {
      const result = await session.relic(input);
      if (!result.ok) { fail(result.error); return false; }
      if (input.action === "claim") {
        const found = session.profile?.relics?.finds.at(-1);
        if (found) report("Found " + RUNES[found].name + (session.profile?.relics?.map
          ? " · Your First 14 Days map is now open." : " · Ready to socket"));
      } else if (input.action === "equip") {
        report((input.id ? RELICS[input.id].name + " active" : "Relic removed") + " · Applies next battle");
      } else if (input.action === "buy") {
        report(RELICS[input.id].name + " acquired. Equip it below.");
      } else if (input.action === "compass") report("Enchanted Compass acquired");
      else if (input.action === "socket" || input.action === "unsocket") {
        report(RUNES[input.rune].name + (input.action === "socket" ? " set" : " returned") + " · Gear kept");
      }
      return true;
    } catch { fail("Save interrupted. Check your collection before trying again."); return false; }
    finally { lock.current = false; saving(false); }
  }
  return { order, submit, clear, busy, error, message };
}

function Notice({ actions }: { actions: Controller }) {
  return actions.error ? <p role="alert">{actions.error}</p> :
    actions.message ? <p className="lore-notice" role="status">{actions.message}</p> : null;
}

function RuneGrid({ profile, copy, actions }: { profile: Profile; copy?: ItemInstance; actions: Controller }) {
  const { content } = session;
  const recipe = useRef<HTMLParagraphElement>(null);
  const [stone, choose] = useState<RuneId>(copy?.runes?.[0] ?? profile.relics?.finds.at(-1) ?? RUNE_IDS[0]!);
  const runes = copy?.runes ?? [];
  const word = runeword(runes);
  const remove = runes.includes(stone);
  const item = copy && content.item(copy.baseId);
  const request = copy && actions.order({ action: remove ? "unsocket" : "socket", copyId: copy.id, rune: stone });
  const quote = request && relicQuote(profile, content, request);
  return <>
    {item && copy && <div className="socket-line">
      <span className="socket-gear"><ItemIcon item={item} icon={item.icon} size={36} rarityColor={rarityColor(content,item.rarity)}/>
        <Sockets item={item} copy={copy}/></span>
      <strong>{item.name} <small>#{copy.id}</small></strong>
      <div>{Array.from({ length: socketCapacity(item, copy) }, (_, i) => {
        const id = runes[i];
        return id ? <button type="button" key={id} disabled={actions.busy}
          aria-label={"Socket " + (i+1) + " · " + RUNES[id].name} aria-pressed={id===stone}
          onClick={() => { choose(id); actions.clear(); }}><LoreIcon index={RUNE_IDS.indexOf(id)}/></button>
          : <i key={i} aria-label="Empty socket" role="img"/>;
      })}</div>
    </div>}
    <div className="lore-grid stones" role="group" aria-label="Available Runestones">
      {RUNE_IDS.map((id, i) => {
        const count = availableRunes(profile, id);
        const here = runes.includes(id);
        return <button key={id} aria-pressed={id===stone} data-owned={here || count > 0}
          aria-label={RUNES[id].name + ", " + count + " free" + (here ? ", socketed" : "")}
          disabled={actions.busy} onClick={() => { choose(id); actions.clear(); }}>
          <LoreIcon index={i}/>{RUNES[id].name}<b>{here ? "✓" : count}</b>
        </button>;
      })}
    </div>
    <p className="lore-description"><strong>{RUNES[stone].name}</strong> · {RUNES[stone].effect}</p>
    {request && <button className="btn gold" disabled={!quote?.ok || actions.busy} onClick={async () => {
      if (await actions.submit(request) && !remove)
        requestAnimationFrame(() => recipe.current?.scrollIntoView({ block:"nearest" }));
    }}>
      {remove ? "Remove " : "Socket "}{RUNES[stone].name}
    </button>}
    {quote && !quote.ok && <p>{quote.error}</p>}
    {word && <p className="lore-description" ref={recipe}><strong>{word.name}</strong> · {word.effect}</p>}
    {copy && <p>Move stones for free. Socketed gear is protected from salvage and fusion. Changes apply next battle.</p>}
  </>;
}

/** Inline editing keeps a player's exact copy, current comparison and scroll position together. */
export function RuneControls({ profile, copy }: { profile: Profile; copy: ItemInstance }) {
  const actions = useLore(profile);
  const [open, expand] = useState(false);
  const item = session.content.item(copy.baseId);
  const max = socketCapacity(item, copy);
  if (!max) return null;
  return <details className="copy-runes" open={open} onToggle={e => expand(e.currentTarget.open)}>
    <summary><Sockets item={item} copy={copy}/> Runestones · {copy.runes?.length ?? 0}/{max}</summary>
    {open && <><Notice actions={actions}/><RuneGrid profile={profile} copy={copy} actions={actions}/></>}
  </details>;
}

function RunePage({ profile, actions, go }: { profile: Profile; actions: Controller; go: (p: Page) => void }) {
  const [selection, select] = useState<number>();
  const current = new Set(Object.values(profile.equipment));
  const choices = profile.inventory.instances.filter(copy => {
    const item = session.content.item(copy.baseId);
    return socketCapacity(item, copy) && (canUseItem(item, profile.character.activeClassId, copy) || copy.runes?.length);
  });
  const id = selection ?? choices.find(copy => current.has(copy.id))?.id ?? choices[0]?.id;
  const copy = choices.find(c => c.id===id);
  return <>
    {choices.length > 0 ? <select aria-label="Socket gear" value={copy?.id ?? ""} disabled={actions.busy}
      onChange={event => { select(Number(event.target.value)); actions.clear(); }}>
      {!copy && <option disabled value="">Choose gear</option>}
      {choices.map(c => {
        const item = session.content.item(c.baseId);
        const state = current.has(c.id) ? "Equipped · " : !canUseItem(item,profile.character.activeClassId,c) ? "Other class · " : "";
        return <option key={c.id} value={c.id}>{state}{item.name} #{c.id} · {c.runes?.length??0}/{socketCapacity(item,c)}</option>;
      })}
    </select> : <p>Legendary gear has one socket, Mythic two and Awakened three. Choose a stone to see its effect.</p>}
    <RuneGrid profile={profile} copy={copy} key={copy?.id} actions={actions}/>
    {!profile.relics?.finds.length && <button className="btn" onClick={() => go("Maps")}>Find Runestones on a Treasure Map</button>}
  </>;
}

type StoreProps = { profile: Profile; actions: Controller; review: (details: Review) => void };
function RelicPage({ profile, actions, review, chosen }: StoreProps & { chosen?: RelicId }) {
  const cls = profile.character.activeClassId;
  const active = profile.relics?.active[cls];
  const [id, choose] = useState<RelicId>(chosen ?? active ?? profile.relics?.owned[0] ?? RELIC_IDS[0]!);
  const owned = profile.relics?.owned.includes(id);
  const command = actions.order(owned ? { action:"equip", id: id===active ? null : id } : { action:"buy", id });
  const offer = relicQuote(profile,session.content,command);
  return <>
    <p><strong>{session.content.classDef(cls).name} · {active ? RELICS[active].name : "No active relic"}</strong> · One per class</p>
    <div className="lore-grid relics" role="group" aria-label="Ancient Relics">
      {RELIC_IDS.map((key,i) => <button key={key} aria-pressed={key===id} data-owned={!!profile.relics?.owned.includes(key)}
        onClick={() => { choose(key); actions.clear(); }} aria-label={RELICS[key].name +
          (active===key ? ", active" : profile.relics?.owned.includes(key) ? ", owned" : "")} disabled={actions.busy}>
        <LoreIcon index={RELIC_OFFSET+i}/><span>{RELICS[key].name}</span>
        {profile.relics?.owned.includes(key) && <b>{active===key ? "◆" : "✓"}</b>}
      </button>)}
    </div>
    <p className="lore-description"><strong>{RELICS[id].name}</strong> · {RELICS[id].effect}</p>
    <button className="btn gold" disabled={!offer.ok || actions.busy} onClick={() => owned ? void actions.submit(command) :
      review({request: command, title: RELICS[id].name, caption: RELICS[id].effect, icon: RELIC_OFFSET + RELIC_IDS.indexOf(id)})}>
      {owned ? (id===active ? "Remove relic" : "Equip " + RELICS[id].name) : "Buy relic · " + RELIC_PRICES.relic + " Waystones"}
    </button>
    {!offer.ok && <p>{offer.error}</p>}
    <p>All owned relics are shared. Switch for free. Each class keeps its selection.</p>
  </>;
}

const compassHelp = "Choose a missing Runestone in each group of eight. Your Compass lasts forever.";
function MapPage({ profile, actions, review }: StoreProps) {
  const quest = mapQuest(profile);
  const compass = profile.relics?.compass;
  const targets = mapTargets(profile);
  const [target, set] = useState<RuneId | "">("");
  const selected = target && targets.includes(target) ? target : undefined;
  const ticket = actions.order({ action: "map", ...(selected && { target:selected }) });
  const needle = actions.order({ action:"compass" });
  const claim = actions.order({ action:"claim" });
  const quote = relicQuote(profile,session.content,quest ? claim : ticket);
  const device = relicQuote(profile,session.content,needle);
  const cost = RELIC_PRICES.map + " Waystones + " + number(RELIC_PRICES.mapGold) + " Gold";
  const label = selected ? RUNES[selected].name : "One random Runestone";
  return <>
    <div className="lore-line"><LoreIcon index={28} large/><div>
      <strong>Treasure Map · {profile.relics?.finds.length ?? 0}/{RUNE_IDS.length*3}</strong>
      <p>{quest ? quest.hint : targets.length ? "Win one marked Challenge for a stone. No duplicates within each group of eight." :
        "You have all three copies of every stone."}</p>
    </div></div>
    {quest ? <>
      {profile.firstDays?.mapIndex === (profile.relics?.finds.length ?? 0) + 1 &&
        <small>Your First 14 Days map opens after this cache.</small>}
      <p className="lore-description"><strong>{PATHS[quest.id].name}</strong> · {quest.target ? RUNES[quest.target].name : "Unknown Runestone"}</p>
      {quest.ready ? <button className="btn gold" disabled={!quote.ok || actions.busy} onClick={() => void actions.submit(claim)}>Collect Runestone</button>
        : <p>Open Challenges → Paths. The map stays with you until victory.</p>}
    </> : targets.length > 0 && <>
      {compass && <label>Compass target<select aria-label="Compass target" value={selected ?? ""}
        onChange={event => { actions.clear(); set(event.target.value as RuneId | ""); }}>
        <option value="">Random</option>
        {targets.map(rune => <option value={rune} key={rune}>{RUNES[rune].name}</option>)}
      </select></label>}
      <button className="btn gold" disabled={!quote.ok || actions.busy} onClick={() =>
        review({request:ticket,title:"Treasure Map",caption:label + " after one marked victory. Only one map can be active.",icon:28})}>
        Buy map · {cost}
      </button>
    </>}
    {!quote.ok && (!quest || quest.ready) && targets.length > 0 && <p>{quote.error}</p>}
    {targets.length > 0 && <div className="lore-line">
      <LoreIcon index={29} large/><div><strong>Enchanted Compass{compass && " · Owned"}</strong><p>{compassHelp}</p></div>
    </div>}
    {!compass && targets.length > 0 && <>
      <button className="btn" disabled={!device.ok || actions.busy}
        onClick={() => review({request:needle,title:"Enchanted Compass",caption:compassHelp,icon:29})}>
        Buy Compass · {RELIC_PRICES.compass} Waystones
      </button>
      {!device.ok && (quote.ok || !!quest || device.error!==quote.error) && <p>{device.error}</p>}
    </>}
  </>;
}

export function Runestones({ profile, initial = "Runes", onClose }: {
  profile: Profile; initial?: Page; onClose: () => void;
}) {
  const [page, tab] = useState<Page>(initial);
  const [preview, review] = useState<Review>();
  const [chosen, pick] = useState<RelicId>();
  const actions = useLore(profile);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const offer = preview && relicQuote(profile, session.content, preview.request);
  function back() {
    if (actions.busy) return;
    if (preview) { review(undefined); actions.clear(); }
    else onClose();
  }
  function go(p: Page) { if (p!==page) pick(undefined); tab(p); actions.clear(); }
  return <Sheet className="lore" label="Runes and Relics" scrollKey={preview ? "order" : page} onClose={back}>
    <div className="lore-fjord"><i aria-hidden="true" data-quiet={quiet}/><h2>Runes &amp;<br/>Relics</h2>
      <button type="button" onClick={back}>Back</button>
    </div>
    <div className="lore-balance"><span>{number(profile.paths?.waystones ?? 0)} Waystones</span><span>{number(profile.gold)} Gold</span></div>
    {!preview && <div className="lore-tabs" role="group" aria-label="Lore categories">
      {pages.map(k => <button key={k} disabled={actions.busy} aria-pressed={k===page} onClick={() => go(k)}>{k}</button>)}
    </div>}
    {(!preview || actions.error) && <Notice actions={actions}/>}
    {preview && offer ? <>
      <div className="lore-line"><LoreIcon index={preview.icon} large/><div><strong>{preview.title}</strong><p>{preview.caption}</p></div></div>
      {offer.ok ? <p>Spend {number(offer.waystones)} Waystones{offer.gold > 0 && " and " + number(offer.gold) + " Gold"}?</p>
        : <p role="alert">{offer.error}</p>}
      <button className="btn gold" disabled={!offer.ok || actions.busy}
        onClick={async () => { if (await actions.submit(preview.request)) review(undefined); }}>Confirm purchase</button>
      <button className="btn" onClick={back} disabled={actions.busy}>Cancel</button>
    </> : page === "Runes" ? <RunePage profile={profile} actions={actions} go={go}/>
      : page === "Relics" ? <RelicPage profile={profile} actions={actions} chosen={chosen} review={details=>{
        if (details.request.action==="buy") pick(details.request.id);
        review(details);
      }}/>
      : page === "Maps" ? <MapPage profile={profile} actions={actions} review={review}/>
      : <Runewords profile={profile}/>}
  </Sheet>;
}
