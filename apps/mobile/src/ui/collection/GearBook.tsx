import { useMemo, useState } from "react";
import type { Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { DetailPage } from "../components/Common";
import { SourceActions, TrackedItem } from "../components/GearSources";
import { ItemIcon } from "../components/icons";
import { SLOT_LABELS } from "../format";
import { statRows } from "../gearModel";
import { inventoryPage } from "../inventoryModel";
import { TryOn } from "./TryOn";
import { FindSources } from "./FindSources";
import { gearIndex, gearRecords, sources } from "./gearBookModel";
import "../../styles/gear-book.css";

type Props = { profile: Profile; initialRegion: string; onFarm: (id: string) => void };
type Entry = ReturnType<typeof gearRecords>[number];
type Filters = { search: string; slot: string; rarity: string; kind: string; region: string; state: string };
const empty: Filters = { search: "", slot: "", rarity: "", kind: "", region: "", state: "" };

function Page({ entry, profile, region, onFarm }: Pick<Props, "profile" | "onFarm"> & { entry: Entry; region: string }) {
  const { item, found, owned, slot, rarity } = entry;
  const status = owned ? "Owned ×" + owned : found ? "Found" : "No record";
  return <DetailPage title={item.name} className="encyclopedia-entry book-card" trigger={<>
    <ItemIcon item={item} icon={item.icon} size={38} rarityColor={rarity.color} />
    <span className="entry-heading">
      <b>{item.name}</b>
      <small><span style={{color: rarity.color}}>{rarity.name}</span> · {slot}</small>
    </span>
    <small className="book-mark" data-found={found}>{status}</small>
  </>}>
    <div className="book-piece">
      <ItemIcon item={item} icon={item.icon} size={42} rarityColor={rarity.color} />
      <div><b style={{color: rarity.color}}>{rarity.name} · {slot}</b>
        <small>{found ? "Found" : "No record"} · {owned} owned</small>
        <small>{profile.outfits?.[item.classId ?? profile.character.activeClassId]?.[item.slot] === item.id ?
          "Look selected" : entry.unlocked ? "Look unlocked" : "Look locked"}</small>
      </div>
      <TryOn item={item} profile={profile} />
    </div>
    <SourceActions profile={profile} item={item} onFarm={onFarm} region={region} />
    <details className="guide-note">
      <summary>Stats{item.effect && " · " + item.effect.name}</summary>
      <div className="chips">{statRows(null, item).map(stat =>
        <span className="tag" key={stat.key}>{stat.candidate > 0 && "+"}{stat.format(stat.candidate)} {stat.label}</span>)}</div>
      {item.effect && <p className="small">{item.effect.description}</p>}
    </details>
    <FindSources item={item} profile={profile} />
  </DetailPage>;
}

export function GearBook({ profile, initialRegion, onFarm }: Props) {
  const { content } = session;
  const { activeClassId, level } = profile.character;
  const [classId, choose] = useState(activeClassId);
  const [filter, setFilter] = useState({ ...empty, region: initialRegion });
  const [page, setPage] = useState(0);
  const index = useMemo(() => gearIndex(content, classId, level), [content, classId, level]);
  const records = gearRecords(index, profile);
  function update(patch: Partial<Filters>) {
    setFilter({ ...filter, ...patch });
    setPage(0);
  }
  const query = filter.search.trim().toLowerCase();
  const group = records.filter(r =>
    (!filter.kind || r.kind === filter.kind) && (!filter.slot || filter.slot === r.item.slot)
    && (!filter.region || r.regions.includes(filter.region)) && (!filter.rarity || r.item.rarity === filter.rarity)
    && r.search.includes(query));
  const results = group.filter(r => filter.state === "owned" ? r.owned > 0
    : filter.state === "missing" ? !r.found : filter.state === "found" ? r.found
    : filter.state === "past" ? r.found && !r.owned : true);
  const found = group.filter(r => r.found).length;
  const owned = group.filter(r => r.owned).length;
  const pagination = inventoryPage(results, page, 4);
  const applied = [filter.kind && sources[filter.kind as keyof typeof sources], filter.region && content.zone(filter.region).name,
    filter.slot && SLOT_LABELS[filter.slot], filter.rarity && content.rarity(filter.rarity).name].filter(Boolean);
  return <section className="stack gear-book" aria-label="Gear collection">
    <div className="row guide-search">
      <input type="search" className="text-input" aria-label="Search gear" placeholder="Search gear"
        value={filter.search} onChange={e => update({ search: e.target.value })} />
      <select aria-label="Gear class" value={classId} onChange={e => { choose(e.target.value); setPage(0); }}>
        {content.snapshot.classes.filter(c => c.implemented && c.tier === 1).map(c =>
          <option value={c.id} key={c.id}>{c.name}{c.id === activeClassId ? " (active)" : ""}</option>)}
      </select>
    </div>
    <div className="book-totals">
      <details>
        <summary>
          <strong>{found}/{group.length} found · {owned} owned</strong>
          <progress value={found} max={group.length || 1} aria-label="Designs found" />
        </summary>
        <p>Each design counts once. Owned includes worn gear. Found designs stay unlocked after salvage or fusion. Older gear without a record stays unknown.</p>
      </details>
      <select aria-label="Collection status" value={filter.state} onChange={e => update({ state: e.target.value })}>
        <option value="">All gear</option>
        <option value="missing">No record</option>
        <option value="found">Found</option>
        <option value="owned">Owned</option>
        <option value="past">No longer owned</option>
      </select>
    </div>
    <div className="book-controls">
      {pagination.pages > 1 && <nav aria-label="entries pages" className="book-pages">
        <button className="btn" aria-label="Previous entries" disabled={!pagination.page} onClick={() => setPage(pagination.page - 1)}>‹</button>
        <span role="status">{pagination.page + 1} / {pagination.pages}</span>
        <button className="btn" aria-label="Next entries" disabled={pagination.page + 1 >= pagination.pages} onClick={() => setPage(pagination.page + 1)}>›</button>
      </nav>}
      <details className="book-filters">
      <summary>Filters{applied.length ? " · " + applied.length : ""} <small role="status">{results.length} {results.length === 1 ? "entry" : "entries"}</small></summary>
      <div>
        <select aria-label="Gear source" value={filter.kind} onChange={e => update({kind:e.target.value})}>
          <option value="">All sources</option>
          {Object.entries(sources).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select aria-label="Gear region" value={filter.region} onChange={e => update({region:e.target.value})}>
          <option value="">All regions</option>
          {content.snapshot.zones.filter(z => z.implemented && !z.hidden).map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        <select aria-label="Gear slot" value={filter.slot} onChange={e => update({slot:e.target.value})}>
          <option value="">All slots</option>
          {Object.entries(SLOT_LABELS).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select aria-label="Gear rarity" value={filter.rarity} onChange={e => update({rarity:e.target.value})}>
          <option value="">All rarities</option>
          {content.raritiesByOrder.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>
      <button className="btn block" onClick={() => update(empty)}>Clear filters</button>
      </details>
    </div>
    {!!applied.length && <small className="gold">{applied.join(" · ")}</small>}
    <TrackedItem profile={profile} classId={classId} />
    <div className="stack" aria-label="Gear entries">
      {pagination.rows.map(entry => <Page key={entry.item.id} entry={entry} profile={profile} onFarm={onFarm} region={filter.region} />)}
      {!results.length && <><p className="small">No gear matches this selection.</p>
        <button className="btn" onClick={() => update(empty)}>Show all gear</button></>}
    </div>
  </section>;
}
