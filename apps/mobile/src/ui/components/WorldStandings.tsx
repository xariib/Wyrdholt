import { fieldEventAt } from "@emberbound/game-core";
import { useEffect, useState } from "react";
import { authorityRequest as request } from "../../platform/onlineAccount";
import { number } from "../format";
import { NavIcon } from "./icons";

type GuildListing = { id: string; name: string; memberCount: number; score: number; rank: number; open: boolean };
type GuildPage = { guilds: GuildListing[]; nextOffset?: number | null };
type EventEntry = { profileId: string; displayName: string; seals: number };
type Standings = { title: string; entries: { id: string; name: string; score: number; rank: number }[]; nextOffset?: number | null };

export function ClanDirectory({ origin, busy, onJoin }: {
  origin: string; busy: boolean; onJoin?: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [offsets, setOffsets] = useState([0]);
  const [page, setPage] = useState<GuildPage | null>(null);
  const [failure, setFailure] = useState("");
  const [retry, setRetry] = useState(0);
  const offset = offsets.at(-1)!;
  useEffect(() => {
    let active = true;
    setPage(null); setFailure("");
    const params = new URLSearchParams({ name: search, offset: String(offset) });
    void request<GuildPage>({ origin, key: "" }, "guilds?" + params)
      .then(data => { if (active) setPage(data); })
      .catch(error => { if (active) setFailure(error.message); });
    return () => { active = false; };
  }, [origin, search, offset, retry]);
  return <section className="panel stack" aria-label="Clan directory">
    <h2>Find a clan</h2>
    <form className="world-search" onSubmit={e => { e.preventDefault(); setSearch(query.trim()); setOffsets([0]); }}>
      <input type="search" aria-label="Clan name to find" placeholder="Search by name" value={query} onChange={e => setQuery(e.target.value)} />
      <button className="btn" type="submit">Search</button>
    </form>
    {failure ? <><p className="small" role="alert">{failure}</p><button className="btn" onClick={() => setRetry(retry + 1)}>Retry clan directory</button></>
      : !page ? <p role="status" className="small muted">Looking for clans…</p>
      : page.guilds.length ? <ul className="world-list">{page.guilds.map(clan => <li key={clan.id}>
        <NavIcon name="clan" /><span><b>{clan.name}</b><small>{clan.memberCount} {clan.memberCount === 1 ? "member" : "members"} · {clan.open ? "Open clan" : "Invite only"}</small></span>
        {onJoin && clan.open && <button className="btn" disabled={busy} aria-label={"Join " + clan.name} onClick={() => onJoin(clan.id)}>Join</button>}
      </li>)}</ul> : <p className="small muted">{search ? "No clans match this name." : "No clans have formed yet."}</p>}
    {(offset > 0 || page?.nextOffset != null) && <div className="row spread">
      {offset > 0 && <button className="btn" onClick={() => setOffsets(values => values.slice(0, -1))}>Previous clans</button>}
      {page?.nextOffset != null && <button className="btn" onClick={() => setOffsets(values => [...values, page.nextOffset!])}>More clans</button>}
    </div>}
  </section>;
}

export function WorldStandings({ origin, profileId, guildId, canSubmit, busy, onSubmit }: {
  origin: string; profileId?: string; guildId?: string; canSubmit: boolean; busy: boolean; onSubmit: () => Promise<{ ok: boolean }>;
}) {
  const [mode, setMode] = useState<"players" | "clans">("players");
  const [data, setData] = useState<Standings | null>(null);
  const [offsets, setOffsets] = useState([0]);
  const offset = offsets.at(-1)!;
  const [failure, setFailure] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null); setFailure("");
    const guest = { origin, key: "" };
    const load = async () => {
      if (mode === "clans") {
        const { guilds, nextOffset } = await request<GuildPage>(guest, "guilds?offset=" + offset);
        const entries = guilds.filter(g => g.rank > 0);
        return { title: "Weekly renown", entries, nextOffset: entries.length === guilds.length ? nextOffset : null };
      }
      const { atMs } = await request<{ atMs: number }>(guest, "events");
      const event = fieldEventAt(atMs);
      if (!event) return { title: "Event standings", entries: [] };
      const { entries } = await request<{ entries: EventEntry[] }>(guest, "leaderboard?season=field_" + event.event);
      return { title: event.theme.name, entries: entries.map((entry, index) => ({ id: entry.profileId, name: entry.displayName, score: entry.seals, rank: index + 1 })) };
    };
    void load().then(result => { if (active) setData(result); }).catch(error => { if (active) setFailure(error.message); });
    return () => { active = false; };
  }, [origin, mode, offset, retry]);
  const self = mode === "players" ? profileId : guildId;
  return <section className="panel stack" aria-label="Public standings">
    <div className="world-segments" role="group" aria-label="Rankings">
      <button className="btn" aria-pressed={mode === "players"} onClick={() => { setOffsets([0]); setMode("players"); }}>Players</button>
      <button className="btn" aria-pressed={mode === "clans"} onClick={() => { setOffsets([0]); setMode("clans"); }}>Clans</button>
    </div>
    <h2>{data?.title ?? (mode === "players" ? "Event standings" : "Weekly renown")}</h2>
    <p className="small muted">{mode === "players" ? "Ranked by event Seals earned, including Seals spent in the market." : "Clan duties earn renown. The weekly standings reset Monday at 00:00 UTC."}</p>
    {failure ? <p role="alert" className="small">{failure}</p> : !data ? <p className="small muted" role="status">Loading standings…</p>
      : data.entries.length ? <ol className="world-list">{data.entries.map(entry => <li key={entry.id} className={entry.id === self ? "world-own-rank" : undefined}>
        <strong className="world-place">#{entry.rank}</strong><b>{entry.name}{entry.id === self && <small>{mode === "players" ? "You" : "Your clan"}</small>}</b>
        <span className="world-score">{number(entry.score)} {mode === "players" ? "Seals" : "renown"}</span>
      </li>)}</ol> : <p className="small">{mode === "players" ? "No player has submitted a score this event." : "No clan has earned renown this week."}</p>}
    {mode === "clans" && (offset > 0 || data?.nextOffset != null) && <div className="row spread">
      {offset > 0 && <button className="btn" onClick={() => setOffsets(values => values.slice(0, -1))}>Previous ranks</button>}
      {data?.nextOffset != null && <button className="btn" onClick={() => setOffsets(values => [...values, data.nextOffset!])}>More ranks</button>}
    </div>}
    <div className="row">
      {mode === "players" && profileId && <button className="btn primary" disabled={!canSubmit || busy}
        onClick={async () => { if ((await onSubmit()).ok) setRetry(value => value + 1); }}>Submit my score</button>}
      <button className="btn" onClick={() => setRetry(value => value + 1)}>Refresh standings</button>
    </div>
  </section>;
}
