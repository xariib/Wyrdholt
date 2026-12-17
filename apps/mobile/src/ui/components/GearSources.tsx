import { createContext, useContext, useState } from "react";
import type { ItemDef } from "@emberbound/shared-types";
import { bossProgress, dailyHuntsAt, riftUnlocked, riftWindowAt, targetOdds, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { Modal } from "./Common";
import { pct, rarityColor } from "../format";
import { ItemIcon } from "./icons";

export const GearDestination=createContext<((item:ItemDef)=>void)|null>(null);

function trackingKey(profile: Profile, cls: string) {
  return "gear-track/" + profile.createdAtWallMs + "/" + cls;
}

function source(item: ItemDef, profile: Profile) {
  const {content} = session;
  const base = item.promotionBase ? content.item(item.promotionBase) : item;
  const zone = base.uniqueZoneId && content.zone(base.uniqueZoneId);
  const hunt = base.huntId && content.hunts.get(base.huntId);
  if (base.dungeonId) return {title:"Party · Dungeon · Briar Vault",
    detail:"Clear Greenfields, then lead a victorious run with two borrowed heroes. One lead per UTC day. Your first three rewarded dungeon wins qualify for Gold. Only a rewarded leader rolls for gear. 7.5% per piece for your entry class."};
  if (zone) return { title: "Adventure · " + zone.name + " · " + zone.uniqueEncounter!.name,
    detail: `${profile.adventure.zones[zone.id]?.unlocked ? "Open" : "Clear the preceding region first"}. Win normal or elite stages here. Every 60 cumulative combat seconds gives a 1% appearance roll. Win before 90s for one locked item. 10% for this piece per timely win as ${content.classDef(base.classId!).name}. Duplicates possible. Offline wins count.` };
  if (hunt) {
    const now = Math.max(Date.now(), profile.clock.lastSettledWallMs);
    const day = riftWindowAt(now).index;
    const claimed = bossProgress(profile,hunt.boss.id)?.huntCompletedDay === day;
    const next = Array.from({length:content.hunts.size + 1}, (_,i) => i).find(i => (!claimed || i > 0) && dailyHuntsAt(content,now + i*86400000).includes(hunt));
    const gate = hunt.rift ? riftUnlocked(profile) : profile.adventure.zones[hunt.boss.unlockZoneId]?.cleared;
    return { title: "Challenges · " + (hunt.rift ? "Rifts" : "Hunts") + " · " + hunt.boss.name,
      detail: `${gate ? "Unlocked" : hunt.rift ? "Reach Greenfields stage 6" : "Clear " + content.zone(hunt.boss.unlockZoneId).name}. ${claimed ? "Claimed today. " : ""}${next === 0 ? "In rotation today" : "Next " + new Date((day + (next ?? 0))*86400000).toISOString().slice(0,10) + " UTC"}. First eligible win grants the entry class reward. Enter as ${content.classDef(base.classId!).name}.` };
  }
  if (base.signature) {
    const {source,minTier} = base.signature;
    const history = profile.discoveries?.[base.id];
    const odds = targetOdds(base.signature,history?.misses ?? 0,history?.copies ?? 0);
    return { title: content.zones.get(source)?.name ?? content.soloBosses.get(source)?.name ?? source,
      detail: `${content.zones.has(source) ? "Elite" : "Tier"} ${minTier}+. Select as reward target in the activity. Next eligible target roll ${pct(odds.chanceBp)}, guaranteed within ${odds.remaining} rolls.` };
  }
  return { title: "Adventure · Caches · Forge", detail: `Find ${content.rarity(base.rarity).name} gear${base.minFindLevel ? " from character level " + base.minFindLevel : " from encounter level "+base.minEncounterLevel}. Pool and odds depend on level, slot and class.` };
}

export function WhereToFind({item}: {item: ItemDef}) {
  const profile = session.profile;
  const navigate = useContext(GearDestination);
  const [open,setOpen] = useState(false);
  const [,refresh] = useState(0);
  if (!profile) return null;
  const key = trackingKey(profile,item.classId ?? profile.character.activeClassId);
  const entry = open && source(item,profile);
  const tracked = open && localStorage.getItem(key) === item.id;
  return <><button className="btn ghost" onClick={() => setOpen(true)}>Where to find</button>
    {entry && <Modal label="Where to find" onClose={() => setOpen(false)}>
      <h2>{item.name}</h2><h3>{entry.title}</h3>
      <p className="small gold">{session.content.classDef(item.classId??profile.character.activeClassId).name} · {item.slot}</p>
      <p>{entry.detail}</p>{item.promotionBase && <p>Promote the base piece at the Forge.</p>}
      <p className="small muted">Tracking on this device is a reminder only. It never changes loot odds.</p>
      <button className="btn gold" onClick={() => {
        if (tracked) localStorage.removeItem(key); else localStorage.setItem(key,item.id);
        refresh(n=>n+1);
      }}>{tracked ? "Stop tracking" : "Track for " + session.content.classDef(item.classId ?? profile.character.activeClassId).name}</button>
      {navigate && <button className="btn" onClick={()=>{setOpen(false); navigate(item.promotionBase ? session.content.item(item.promotionBase) : item);}}>Open activity or preview</button>}
      <button className="btn" onClick={() => setOpen(false)}>Done</button>
    </Modal>}
  </>;
}

export function TrackedItem({profile}: {profile: Profile}) {
  const id = localStorage.getItem(trackingKey(profile,profile.character.activeClassId));
  const item = id && session.content.items.get(id);
  return item ? <div className="row small"><ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(session.content,item.rarity)} size={32} />
    <span>{item.name} · {source(item,profile).title}</span><WhereToFind item={item}/></div> : null;
}
