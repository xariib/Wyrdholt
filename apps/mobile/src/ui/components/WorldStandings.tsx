import { styleFor } from "@emberbound/game-core";
import { paint } from "./Collection";
import { session } from "../../game/session";
import { useEffect, useState } from "react";
import type { AdventureStanding, SocialHero } from "@emberbound/shared-types";
import { authorityRequest as request, type OnlineAccount } from "../../platform/onlineAccount";
import { number } from "../format";
import { NavIcon } from "./icons";
import { Activity, ClanPreview } from "./SocialRoster";

type GuildListing = { id: string; name: string; memberCount: number; score: number; rank: number; open: boolean };
type GuildPage = { guilds: GuildListing[]; nextOffset?: number | null };
function StyledName({name,title}:{name:string;title?:string}) {
  const item=title && styleFor(title);
  return item ? <span style={{...paint(item),color:"var(--thread)"}}>♛ {name}</span> : <>{name}</>;
}
type Standings = { title: string; entries: { id: string; name: string; score: number; rank: number;
  title?: string; clanName?: string; memberCount?: number; zone?: string; cleared?: boolean }[]; nextOffset?: number | null };

export function ClanDirectory({ origin, account, busy, onJoin }: {
  origin: string; account?: OnlineAccount; busy: boolean; onJoin?: (id: string) => void;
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
        <NavIcon name="clan" /><span><b>{clan.name}</b><small>{!account && `${clan.memberCount}/20 · `}{clan.memberCount >= 20 ? "Full" : clan.open ? "Open clan" : "Invite only"}</small></span>
        {account && <ClanPreview account={account} id={clan.id} name={clan.name} count={clan.memberCount} />}
        {onJoin && clan.open && clan.memberCount < 20 && <button className="btn" disabled={busy} aria-label={"Join " + clan.name} onClick={() => onJoin(clan.id)}>Join</button>}
      </li>)}</ul> : <p className="small muted">{search ? "No clans match this name." : "No clans have formed yet."}</p>}
    {(offset > 0 || page?.nextOffset != null) && <div className="row spread">
      {offset > 0 && <button className="btn" onClick={() => setOffsets(values => values.slice(0, -1))}>Previous clans</button>}
      {page?.nextOffset != null && <button className="btn" onClick={() => setOffsets(values => [...values, page.nextOffset!])}>More clans</button>}
    </div>}
  </section>;
}

export function WorldStandings({ origin, account, roster, profileId, guildId, refreshedAt }: {
  account?: OnlineAccount; roster?: SocialHero[];
  origin: string; profileId?: string; guildId?: string; refreshedAt?: number;
}) {
  const [mode, setMode] = useState<"players" | "clans">("players");
  const [data, setData] = useState<Standings | null>(null);
  const [offsets, setOffsets] = useState([0]);
  const offset = offsets.at(-1)!;
  const [failure, setFailure] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setFailure("");
    const guest = { origin, key: "" };
    const load = async () => {
      if (mode === "clans") {
        const { guilds, nextOffset } = await request<GuildPage>(guest, "guilds?offset=" + offset);
        const entries = guilds.filter(g => g.rank > 0);
        return { title: "Weekly renown", entries, nextOffset: entries.length === guilds.length ? nextOffset : null };
      }
      const { entries, nextOffset } = await request<{ entries: AdventureStanding[]; nextOffset: number | null }>(guest, "leaderboard?offset=" + offset);
      return { title: "Adventure", nextOffset, entries: entries.map(entry => ({
        id: entry.profileId, name: entry.displayName, title:entry.title, clanName: entry.clanName, score: entry.stage, rank: entry.rank,
        zone: session.content.zones.get(entry.zoneId)?.name ?? entry.zoneId, cleared: entry.cleared,
      })) };
    };
    void load().then(result => { if (active) setData(result); }).catch(error => { if (active) setFailure(error.message); });
    return () => { active = false; };
  }, [origin, mode, offset, retry, refreshedAt]);
  useEffect(() => { setData(null); }, [mode, origin, offset]);
  const self = mode === "players" ? profileId : guildId;
  const contacts = new Map(roster?.map(hero => [hero.id, hero]));
  return <section className="panel stack" aria-label="Public standings">
    <div className="world-segments" role="group" aria-label="Rankings">
      <button className="btn" aria-pressed={mode === "players"} onClick={() => { setOffsets([0]); setMode("players"); }}>Players</button>
      <button className="btn" aria-pressed={mode === "clans"} onClick={() => { setOffsets([0]); setMode("clans"); }}>Clans</button>
    </div>
    <h2>{data?.title ?? (mode === "players" ? "Adventure" : "Weekly renown")}</h2>
    <p className="small muted">{mode === "players" ? "Best zone and stage reached. Equal progress shares a rank. Updates on sync." : "Clan duties earn renown. Resets Monday at 00:00 UTC."}</p>
    {failure ? <p role="alert" className="small">{failure}</p> : !data ? <p className="small muted" role="status">Loading standings…</p>
      : data.entries.length ? <ol className="world-list">{data.entries.map(entry => <li key={entry.id} className={entry.id === self ? "world-own-rank" : undefined}>
        <strong className="world-place">#{entry.rank}</strong>
        <span><b><StyledName name={entry.name} title={entry.title}/>{entry.id === self && (mode === "players" ? " · You" : " · Your clan")}</b>
          {mode === "players" && <><small>{entry.clanName ?? "No clan"}</small>
            {contacts.has(entry.id) && <Activity hero={contacts.get(entry.id)!} />}</>}
          {mode === "clans" && entry.memberCount != null && (account
            ? <ClanPreview account={account} id={entry.id} name={entry.name} count={entry.memberCount} />
            : <small>{entry.memberCount}/20 members</small>)}
        </span>
        <span className="world-score">{mode === "players" ? <>{entry.zone}<small>{entry.cleared ? "✓ Cleared" : "Stage " + entry.score}</small></> : number(entry.score) + " renown"}</span>
      </li>)}</ol> : <p className="small">{mode === "players" ? "No synced Adventure results yet." : "No clan has earned renown this week."}</p>}
    {(offset > 0 || data?.nextOffset != null) && <div className="row spread">
      {offset > 0 && <button className="btn" onClick={() => setOffsets(values => values.slice(0, -1))}>Previous ranks</button>}
      {data?.nextOffset != null && <button className="btn" onClick={() => setOffsets(values => [...values, data.nextOffset!])}>More ranks</button>}
    </div>}
    <div className="row">
      <button className="btn" onClick={() => setRetry(value => value + 1)}>Refresh standings</button>
    </div>
  </section>;
}
