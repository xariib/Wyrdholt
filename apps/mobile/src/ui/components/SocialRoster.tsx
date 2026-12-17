import { styleFor } from "@emberbound/game-core";
import { paint } from "./Collection";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { ClanMember, SocialHero } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { authorityRequest, type OnlineAccount } from "../../platform/onlineAccount";
import { DetailPage } from "./Common";
import { MemberBuild, type ClanContext } from "./ClanBuild";
import { SpriteImage } from "./icons";

export const ActivityAvailable = createContext(true);

export function Activity({ hero }: { hero: SocialHero }) {
  if (!useContext(ActivityAvailable)) return <small>Status unavailable</small>;
  const minutes = hero.minutesAway;
  const label = hero.online ? "Online" : minutes == null ? "Last seen unknown"
    : minutes < 60 ? `Seen ${minutes}m ago` : minutes < 1440 ? `Seen ${Math.floor(minutes / 60)}h ago`
    : `Seen ${Math.floor(minutes / 1440)}d ago`;
  return <small className="hero-activity" data-online={hero.online}>{label}</small>;
}

function Hero({ hero, self, detail, children }: {
  hero: ClanMember; self?: boolean; detail?: string; children?: ReactNode;
}) {
  const role = session.content.classDef(hero.classId);
  const frame=hero.frame && styleFor(hero.frame), title=hero.title && styleFor(hero.title);
  return <>
    {frame?<span style={{...paint(frame),outline:"2px solid var(--thread)"}}><SpriteImage name={role.sprite}/></span>:<SpriteImage name={role.sprite} />}
    <span className="hero-name"><b style={title?{...paint(title),color:"var(--thread)"}:undefined}>{title && "♛ "}{hero.name}{self && <em> · You</em>}</b>
      <small>Lv {hero.level} {role.name}{detail && <> · {detail}</>}</small>
    </span>
    <span className="hero-status">{children}</span>
  </>;
}

export function SocialRoster({ heroes, self, friends = false, clan }: {
  heroes: SocialHero[]; self: string; friends?: boolean; clan?: ClanContext;
}) {
  const [expanded, setExpanded] = useState(false);
  const available = useContext(ActivityAvailable);
  const label = friends ? "Friends" : "Members";
  return <div className="social-roster">
    <div className="row spread"><h3>{label} · {heroes.length}{!friends && "/20"}</h3>
      {available && <span className="small">{heroes.filter(hero => hero.online).length} online</span>}</div>
    <ul className="hero-list" aria-label={friends ? "Friends" : "Clan members"}>
      {(expanded ? heroes : heroes.slice(0, 3)).map(hero => {
        const row = <Hero hero={hero} self={hero.id === self} detail={friends ? hero.clanName : hero.leader ? "Leader" : undefined}>
          <Activity hero={hero} />
          {hero.sharing ? <small className="gold">Build shared</small> : clan && <small>View build</small>}
        </Hero>;
        return clan ? <li key={hero.id}>
          <DetailPage className="hero-row" title={hero.name + " · Build"} trigger={row}>
            <MemberBuild clan={clan} hero={hero} removeId={hero.id !== self ? hero.id : undefined} />
          </DetailPage>
        </li> : <li key={hero.id} className="hero-row">{row}</li>;
      })}
    </ul>
    {heroes.length > 3 && <button className="btn small block" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show fewer" : `All ${heroes.length} ${label.toLowerCase()}`}
    </button>}
  </div>;
}

export function Companion({ hero, clanmate, selected, disabled, toggle }: {
  hero: SocialHero; clanmate: boolean; selected: boolean; disabled: boolean; toggle: () => void;
}) {
  return <button className="hero-row" aria-pressed={selected} disabled={disabled} onClick={toggle}>
    <Hero hero={hero} detail={clanmate ? "Clan" : "Friend"}>
      <Activity hero={hero} />
      <small>{selected ? "✓ In party" : "+ Add"}</small>
    </Hero>
  </button>;
}

export function ClanPreview({ account, id, name, count }: {
  account: OnlineAccount; id: string; name: string; count: number;
}) {
  return <DetailPage title={name} className="btn small clan-preview"
    trigger={`${count} ${count === 1 ? "member" : "members"}`}>
    <VisitorsRoster account={account} id={id} />
  </DetailPage>;
}

function VisitorsRoster({ account, id }: { account: OnlineAccount; id: string }) {
  const [members, setMembers] = useState<ClanMember[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void authorityRequest<{ members: ClanMember[] }>(account, "guilds/members?id=" + encodeURIComponent(id))
      .then(data => { if (active) setMembers(data.members); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [account, id]);
  if (error) return <p role="alert">{error}</p>;
  if (!members) return <p role="status">Loading members…</p>;
  return <ul className="hero-list" aria-label="Clan members">
    {members.map(hero => <li key={hero.buildKey}>
      <DetailPage className="hero-row" title={hero.name + " · Build"} trigger={
        <Hero hero={hero} detail={hero.leader ? "Leader" : undefined}><small>View build</small></Hero>}>
        <MemberBuild clan={{ account, id }} hero={hero} />
      </DetailPage>
    </li>)}
  </ul>;
}
