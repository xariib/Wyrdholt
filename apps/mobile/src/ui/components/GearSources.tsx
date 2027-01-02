import { createContext, useContext, useState, useSyncExternalStore } from "react";
import { onlinePlayEnabled } from "../../platform/onlineMode";
import type { ItemDef, SlotId } from "@emberbound/shared-types";
import { collectionForge, collectionRegions, collectionSource, selectedTarget, targetOdds, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { Modal } from "./Common";
import { pct, rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon } from "./icons";
import { FindSources } from "../collection/FindSources";
import { uniqueHunt } from "../collection/uniqueHunt";
import { ForgeSheet } from "./ForgeEntry";

type Routes = {
  go: (item: ItemDef, zoneId?: string) => void;
  compare: (slot: SlotId, baseId: string, instanceId: number) => void;
};
export const GearDestination = createContext<Routes | null>(null);

function trackingKey(profile: Profile, cls: string) {
  return "gear-track/" + profile.createdAtWallMs + "/" + cls;
}

const changed = "emberbound-gear-tracked";
function listen(refresh: () => void) {
  window.addEventListener(changed, refresh);
  window.addEventListener("storage", refresh);
  return () => {
    window.removeEventListener(changed, refresh);
    window.removeEventListener("storage", refresh);
  };
}

export function useTracked(profile: Profile, classId: string) {
  const key = trackingKey(profile, classId);
  const id = useSyncExternalStore(listen, () => {
    try { return localStorage.getItem(key); } catch { return null; }
  }, () => null);
  const item = id ? session.content.items.get(id) : undefined;
  return item && (!item.classId || item.classId === classId) ? item : undefined;
}

type Props = { item: ItemDef; profile: Profile };

export function SourceActions({ item, profile, onFarm, region, onLeave }: Props & {
  onFarm?: (id: string) => void; region?: string; onLeave?: () => void;
}) {
  const routes = useContext(GearDestination);
  const [forge, showForge] = useState(false);
  const [error, failed] = useState(false);
  const { content } = session;
  const cls = item.classId ?? profile.character.activeClassId;
  const key = trackingKey(profile, cls);
  const current = useTracked(profile, cls);
  const tracked = current?.id === item.id;
  const { kind, base } = collectionSource(content, item);
  const regions = collectionRegions(content, item, cls, profile.character.level);
  const zoneId = region && regions.includes(region) ? region :
    regions.find(id => profile.adventure.zones[id]?.cleared) ??
    regions.find(id => profile.adventure.zones[id]?.unlocked) ?? regions[0];
  const sourceId = zoneId ?? base.roadZoneId ?? base.uniqueZoneId ?? base.signature?.source;
  const zone = sourceId ? content.zones.get(sourceId) : undefined;
  const zoneState = zone && profile.adventure.zones[zone.id];
  const challenge = base.ancient || base.pathId || base.huntId || (base.signature && content.soloBosses.has(base.signature.source));
  const activity = challenge ? "Open Challenges" :
    kind === "vault" && onlinePlayEnabled ? "Open Party" :
    zone ? "View " + zone.name : undefined;
  const toggle = () => {
    try {
      if (tracked) localStorage.removeItem(key);
      else localStorage.setItem(key, item.id);
      failed(false);
      window.dispatchEvent(new Event(changed));
    } catch { failed(true); }
  };
  return <>
    <div className="book-actions">
      <button className="btn gold" onClick={toggle}>{tracked ? "Stop tracking" : "Track for " + content.classDef(cls).name}</button>
      {routes && activity && <button className="btn" onClick={() => { onLeave?.(); routes.go(base, zoneId); }}>{activity}</button>}
      {zone && zoneState?.cleared && onFarm && cls === (profile.pending?.activeClassId ?? profile.character.activeClassId) &&
        <button className="btn" onClick={() => onFarm(zone.id)}>Farm {zone.name}</button>}
      {routes && collectionForge(content, item, profile) &&
        <button className="btn" onClick={() => showForge(true)}>Open Forge</button>}
    </div>
    <small className="muted">{!tracked && current && <>Replaces {current.name}. </>}Tracking pins a reminder on this device. Drop odds stay the same.</small>
    {error && <span role="alert">Could not save this reminder on this device.</span>}
    {forge && routes && <ForgeSheet profile={profile} onClose={() => showForge(false)} onCompare={(slot, baseId, id) => {
      onLeave?.();
      routes.compare(slot, baseId, id);
    }} />}
  </>;
}

export function WhereToFind({item}: {item: ItemDef}) {
  const [open, setOpen] = useState(false);
  const profile = session.profile;
  if (!profile) return null;
  return <><button className="btn ghost" onClick={() => setOpen(true)}>Where to find</button>
    {open && <Modal label="Where to find" onClose={() => setOpen(false)}>
      <div className="row spread"><h2>{item.name}</h2><button className="btn" onClick={() => setOpen(false)}>Done</button></div>
      <p className="small gold">{session.content.classDef(item.classId ?? profile.character.activeClassId).name} · {SLOT_LABELS[item.slot]}</p>
      <SourceActions profile={profile} item={item} onLeave={() => setOpen(false)} />
      <FindSources item={item} profile={profile} />
    </Modal>}
  </>;
}

export function TrackedItem({profile, classId = profile.character.activeClassId}: {profile: Profile; classId?: string}) {
  const item = useTracked(profile, classId);
  if (!item) return null;
  const { content } = session;
  const { label, base } = collectionSource(content, item);
  const history = profile.discoveries?.[base.id];
  const rule = base.signature;
  const odds = rule && targetOdds(rule, history?.misses ?? 0, history?.copies);
  const chosen = rule && selectedTarget(profile, content, rule.source, classId)?.id === base.id;
  const owned = profile.inventory.instances.some(copy => copy.baseId === item.id);
  const hunt = uniqueHunt(profile, content, base);
  return <div className="book-pin" aria-label="Tracked gear" role="group">
    <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content,item.rarity)} size={32} />
    <div>
      <strong>{item.name}</strong>
      <small>{owned ? "Owned · " : ""}{label}</small>
      {hunt && <small>{hunt.found}/{hunt.count} found · 1 in {hunt.count} per win</small>}
      {rule && odds && <>
        <progress aria-label={"Rolls towards " + base.name} value={history?.misses ?? 0} max={targetOdds(rule, 0, history?.copies).remaining} />
        <small>{base.id !== item.id && "Base · "}{chosen ? pct(odds.chanceBp) + " next roll" : "Target inactive"} · ≤{odds.remaining} rolls</small>
      </>}
    </div>
    <WhereToFind item={item}/>
  </div>;
}
