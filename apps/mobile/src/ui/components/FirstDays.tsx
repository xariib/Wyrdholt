import { useRef, useState } from "react";
import {
  firstDays, firstDaysWeapons, mapQuest, PATHS, RELICS, RELIC_IDS, type FirstDaysOrder, type Profile,
} from "@emberbound/game-core";
import { session } from "../../game/session";
import { rarityColor } from "../format";
import { TrailSprite } from "../village/VillageCompanion";
import { ItemIcon } from "./icons";
import { LoreIcon, RELIC_OFFSET } from "./LoreArt";
import { Treasure } from "./FieldMissionBoard";
import "../../styles/first-days.css";

type Chapter = ReturnType<typeof firstDays>[number];

function Prize({ gift, large }: { gift: Chapter["gift"]; large?: boolean }) {
  if (gift.item) {
    const item = session.content.item(gift.item);
    return <ItemIcon item={item} icon={item.icon} size={large ? 44 : 24} rarityColor={rarityColor(session.content, item.rarity)}/>;
  }
  if (gift.companion) return <TrailSprite id={gift.companion} still={!large}/>;
  if (gift.map || gift.relic) return <LoreIcon large={large} index={gift.relic ? RELIC_OFFSET + RELIC_IDS.indexOf(gift.relic) : 28}/>;
  if (gift.firstlight) return <span className="firstlight-icon"><Treasure token="blade" size={large ? 44 : 24}/></span>;
  const currency = gift.sparks ? "sparks" : gift.dust ? "dust" : gift.scrap ? "scrap" : "gold";
  return <i className="first-days-coin" aria-hidden="true" data-kind={currency}/>;
}

function guidance(profile: Profile, row: Chapter) {
  const g = row.gift;
  if (g.companion) return "Choose your companion in Village. Companions are cosmetic.";
  if (g.relic) return RELICS[g.relic].effect + " Equip in Runes & Relics.";
  if (g.firstlight) return "Add a sunrise edge to equipped weapons. Toggle it here. No stat changes.";
  if (g.sparks) return "One-time special event. Spend Sparks on permanent Elder Arms.";
  if (g.map) {
    const quest = mapQuest(profile);
    if (row.collected && (profile.relics?.finds.length ?? 0) > profile.firstDays!.mapIndex!) return "Cache collected.";
    if (quest && profile.firstDays?.mapIndex === profile.relics?.finds.length)
      return "Challenges → Paths → Maps · " + PATHS[quest.id].name;
    return quest ? "Opens after your current map. Collect its cache in Challenges → Paths → Maps."
      : "Open Challenges → Paths → Maps to find your marked victory.";
  }
  if (g.dust) return "Speed up active research in the Grand Library.";
  if (g.scrap) return "Use Forge Scrap in Forge → Recipes.";
  return "Spend Gold on research, the Forge or Village upgrades.";
}

export function FirstDays({ profile, at, go, remaining }: {
  profile: Profile; at: number; remaining: (ms: number) => string;
  go: (to: "paths" | "library" | "adventure") => void;
}) {
  const [selected, inspect] = useState<number>();
  const [choice, choose] = useState("");
  const [message, report] = useState("");
  const [busy, saving] = useState(false);
  const pending = useRef(false);
  const cls = profile.character.activeClassId;
  const weapons = firstDaysWeapons(cls);
  const weapon = weapons.includes(choice) ? choice : undefined;
  const chapters = firstDays(profile, at, weapon);
  const paid = profile.firstDays?.days.length ?? 0;
  const current = Math.min(paid, chapters.length - 1);
  const row = chapters[selected ?? current]!;
  const { gift, day } = row;
  const item = gift.item ? session.content.item(gift.item) : undefined;
  const name = gift.text + (item ? " · " + item.name : "");
  const revision = profile.paths?.revision ?? 0;
  const route = [2, 6, 11].includes(day) ? "library" : [3, 4, 7, 8, 10, 13].includes(day) ? "paths" : "adventure";
  async function submit(order: FirstDaysOrder) {
    if (pending.current) return;
    pending.current = true;
    saving(true);
    report("");
    try {
      const result = await session.firstDays(order);
      if (!result.ok) report(result.error);
      else if (order.action === "claim") {
        report("Collected · " + name);
        inspect(undefined);
      }
    } catch { report("Save interrupted. Check your campaign before trying again."); }
    finally { pending.current = false; saving(false); }
  }
  return <section className="first-days" aria-label="Introduction campaign" aria-busy={busy}>
    <header><h2>The First 14 Days</h2><strong>{paid}/{chapters.length}</strong></header>
    <p>{paid ? "Claim in order. New days open at 00:00 UTC. No expiry." : "Claim day 1 to begin. A new task opens at 00:00 UTC each day. No expiry."}</p>
    <div className="first-days-track" role="group" aria-label="Campaign days">
      {chapters.map((c, i) => <button key={c.day} disabled={busy} aria-pressed={day === c.day}
        data-earned={c.collected} data-ready={c.ready}
        aria-label={"Day " + c.day + " · " + c.gift.text + (c.collected ? " · Collected" : c.ready ? " · Ready" : "")}
        onClick={() => { inspect(i); report(""); }}>
        <b>{c.day}{c.collected ? " ✓" : c.ready ? " !" : ""}</b><Prize gift={c.gift}/>
      </button>)}
    </div>
    <div className="first-days-task">
      <header><strong>Day {day}{day === 7 && " · Seven Fires event"}</strong><b>{row.current}/{row.target}</b></header>
      <p>{row.goal}</p>
      <progress aria-label={"Day " + day + " progress"} value={row.current} max={row.target}/>
      {day === 5 && !row.collected && <select aria-label="Epic weapon" value={weapon ?? ""} disabled={busy}
        onChange={e => choose(e.target.value)}>
        <option value="" disabled>Choose an Epic weapon</option>
        {weapons.map(id => <option value={id} key={id}>{session.content.item(id).name}</option>)}
      </select>}
      <div className="first-days-prize">
        <Prize gift={gift} large/>
        <div><strong>{name}</strong>
          <p>{item ? [item.effect?.description, "Locked on receipt."].filter(Boolean).join(" · ") : guidance(profile, row)}</p>
        </div>
      </div>
    </div>
    {row.collected && day === 12 ? <button className="btn" aria-pressed={profile.firstDays?.firstlight} disabled={busy}
      onClick={() => void submit({ action: "firstlight", enabled: !profile.firstDays?.firstlight, revision })}>
      Firstlight · {profile.firstDays?.firstlight ? "On" : "Off"}</button>
      : row.collected ? <strong>{paid === chapters.length ? "Campaign complete" : "Collected"}</strong>
      : day !== current + 1 ? <button className="btn" onClick={() => inspect(current)}>Return to day {current + 1}</button>
      : row.ready ? <button className="btn gold" disabled={busy || (day === 5 && !weapon)}
        onClick={() => void submit({ action: "claim", classId: cls, day, revision, ...(day === 5 && { weapon }) })}>
        {busy ? "Saving…" : "Claim day " + day}</button>
      : row.current === row.target ? <strong>Opens in {remaining(row.opensAt - at)}</strong>
      : <button className="btn" onClick={() => go(route)}>
        {route === "library" ? "Open Grand Library" : route === "paths" ? "Open the Four Paths" : "Return to Adventure"}</button>}
    {message && <p role="status">{message}</p>}
  </section>;
}
