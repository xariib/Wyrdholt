import { InspectableItem } from "../components/ItemInspection";
import { Insignia } from "../components/Collection";
import { CHESTS, clanStock, contribution, huntResetAt, type ClanWeekView, fieldMissionBoard, FIRST_FIELD_EVENT, type FieldCommand, type Profile } from "@emberbound/game-core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SocialHero } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { authorityRequest as request, type OnlineAccount as Account } from "../../platform/onlineAccount";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { NavIcon } from "../components/icons";
import { ClanDirectory, WorldStandings } from "../components/WorldStandings";
import { ActivityAvailable, Companion, SocialRoster } from "../components/SocialRoster";
import { RaidLobby, type OnlineRaid } from "../components/RaidLobby";
import { Expedition, type ExpeditionView } from "../components/Expedition";
import { FieldMissionBoard, Treasure } from "../components/FieldMissionBoard";
import { DetailPage, MenuPages } from "../components/Common";
import { CloudSave, useCloud } from "./CloudSave";
import { number } from "../format";
import "../../styles/world.css";

interface SocialView {
  expedition?: ExpeditionView;
  weekly?: ClanWeekView;
  hasLogin: boolean;
  borrowing: boolean;
  friendRequests: string[];
  requestNames?: Record<string, string>;
  roster?: SocialHero[];
  borrowable: SocialHero[];
  invitations: { id: string; name: string }[];
  claimableRaids: { id: string; name: string }[];
  guildDuty: { day: number; goal: number; progress: number; accepted: boolean; closed: boolean };
  guildRankings: { id: string; name: string; score: number }[];
  myGuildRank: number;
  guild?: { training?: number; id: string; name: string; ownerId: string; members: string[]; marks: number; expeditionTable: boolean; raids: OnlineRaid[] };
  dungeons: { id: string; name: string; unlocked: boolean; rewardGold: number; ledToday?: boolean; guildMarks?: number }[];
  raids: { id: string; name: string; rewardGold?: number; phases: { damageGoal100: number; addGoal: number }[] }[];
}

interface EventsView {
  expeditionVersion?: number;
  atMs: number;
  active: string | null;
  events: { id: string; name: string; boss: string; startMs: number; endMs: number; tierIntervalMs: number;
    rule: string; relic: string; relicAttackBp: number[]; rewards: string[] }[];
}

interface OnlineState { profileId: string; social: SocialView; events: EventsView }
type ActionResult = { ok: true } | { ok: false; error: string };
type Action = (path: string, payload: Record<string, unknown>) => Promise<ActionResult>;
type Command = (value: FieldCommand) => Promise<ActionResult>;

export type OnlineSection = "clan" | "party" | "leaderboard" | "account";
const sectionLabels = { clan: "Clan", party: "Party", leaderboard: "Leaderboard", account: "Cloud save" } as const;

export function SocialLinks({ onOpen }: { onOpen: (section: OnlineSection) => void }) {
  return <div className="world-links" role="group" aria-label="Community">
    {(["clan", "party", "leaderboard"] as const).map(section => <button key={section} onClick={() => onOpen(section)}>
      <NavIcon name={section} />{sectionLabels[section]}
    </button>)}
  </div>;
}

function GuestExpedition({ origin }: { origin: string }) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let generation = 0;
    const check = () => {
      const current = ++generation;
      void request<EventsView>({ origin, key: "" }, "events")
        .then(events => { if (current === generation) setAvailable(events.expeditionVersion === 1); })
        .catch(() => { /* An offline directory or older world still offers login and solo play. */ });
    };
    check();
    window.addEventListener("online", check);
    return () => { generation++; window.removeEventListener("online", check); };
  }, [origin]);
  return available ? <Expedition guest /> : null;
}

export function OnlineScreen({ onBack, section, onSection, profile, onRestored }: {
  onBack: () => void; section: OnlineSection; onSection: (section: OnlineSection) => void; profile?: Profile;
  onRestored: () => void;
}) {
  const { account, linked, error } = useCloud();
  const server = account.origin;
  const [online, setOnline] = useState<OnlineState | null>(null);
  const [unavailable, setUnavailable] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const generation = useRef(0);
  const screen = useRef<HTMLElement>(null);
  // Creating or joining a clan replaces a long directory with the expedition.
  // Bring the new objective into view without jumping on normal polling.
  const clanId = section === "clan" ? online?.social.guild?.id : undefined;
  useLayoutEffect(() => { screen.current?.scrollTo(0, 0); }, [section, clanId]);

  async function refresh() {
    const ticket = ++generation.current;
    const [social, events] = await Promise.all([
      request<SocialView & { profileId: string }>(account, "social"), request<EventsView>(account, "events"),
    ]);
    if (ticket !== generation.current) return;
    setUnavailable("");
    setOnline({ profileId: social.profileId, social, events });
  }

  async function perform(work: () => Promise<void>): Promise<ActionResult> {
    if (running.current) return { ok: false, error: "Another action is finishing. Try again." };
    running.current = true;
    setBusy(true); setMessage(""); setResult("");
    try { await work(); return { ok: true }; }
    catch (e) {
      const description = e instanceof Error ? e.message : "Online action failed.";
      setMessage(description); return { ok: false, error: description };
    } finally { running.current = false; setBusy(false); }
  }

  async function connect() {
    await session.cloud.sync();
    await refresh();
  }

  const community = section !== "account";
  useEffect(() => {
    if (!linked || !community) { setOnline(null); setUnavailable(""); return; }
    let mounted = true;
    const update = () => {
      if (!mounted || document.hidden || running.current) return;
      void connect().catch(e => { if (mounted) setUnavailable(e.message); });
    };
    update();
    const timer = setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => { mounted = false; generation.current++; clearInterval(timer); window.removeEventListener("online", update); document.removeEventListener("visibilitychange", update); };
  }, [account, linked, community]);

  const mutate: Action = (path, body) => perform(async () => {
    await session.cloud.sync();
    const response = await request<{ receipt?: { rewards?:{itemId?:string}[]; won?: boolean; fights?: { outcome: string }[] }; gold?: number }>(
      account, path, body);
    if (path === "dungeons" && response.receipt) {
      const cleared = response.receipt.fights?.filter(fight => fight.outcome === "victory").length ?? 0;
      const found=response.receipt.rewards?.find(r=>r.itemId)?.itemId;
      setResult(`${response.receipt.won ? "Dungeon cleared" : "Dungeon ended"} · ${cleared} waves won`+(found?" · "+session.content.item(found).name+" (locked)":""));
    } else if (path === "raids/claim" || path === "expeditions/claim") setResult(`${number(response.gold ?? 0)} Gold claimed`);
    else if (path === "guilds/invite") setResult("Invitation sent");
    else if (path === "guilds/remove") setResult("Member removed");
    else if (path === "friends") setResult(body.add ? "Friend request saved" : "Friend or request removed");
    if (path === "dungeons" || path === "raids/claim" || path === "expeditions/claim" || path === "guilds/weekly") await session.cloud.sync();
    await refresh();
  });

  const command: Command = value => perform(async () => {
    const action = await session.fieldMission(value);
    if (!action.ok) throw new Error(action.error);
    await connect();
  });
  const missionBoard = profile && online && online.events.atMs >= FIRST_FIELD_EVENT
    ? fieldMissionBoard(profile, online.events.atMs) : undefined;

  return <main ref={screen} className="screen online-screen stack" aria-label={sectionLabels[section]}>
    <header className="world-heading">
      <MenuBackdrop scene={section === "clan" ? "armory" : section === "leaderboard" ? "archive" : "darkwood"} />
      <SheetBack label="Back to Wyrdholt" onBack={onBack} /><h1>{sectionLabels[section]}</h1>
      <NavIcon name={section === "account" ? "lock" : section} />
    </header>
    {profile && <nav className="world-tabs" aria-label="Online navigation">{(["clan","party","leaderboard","account"] as const).map(value =>
      <button key={value} aria-current={section === value ? "page" : undefined} onClick={() => {
        setResult(""); setMessage(""); onSection(value);
      }}>{value === "account" ? "Login" : sectionLabels[value]}</button>)}</nav>}
    {(message || unavailable) && <div className="panel small" role="alert">{message || unavailable}
      {linked && online && <button className="btn block" disabled={busy} onClick={() => void perform(connect)}>Refresh clan &amp; sync</button>}
    </div>}
    {result && <p className="panel small" role="status">{result}</p>}
    {section === "account" ? <CloudSave profile={profile} onRestored={onRestored} /> : <ActivityAvailable.Provider value={!unavailable}>
      {server && section === "leaderboard" && <WorldStandings origin={server} profileId={online?.profileId} guildId={online?.social.guild?.id}
        account={linked ? account : undefined} roster={online?.social.roster}
        refreshedAt={online?.events.atMs} />}
      {linked && online && profile ? <>
        {section === "clan" && <OnlineSocial profileId={online.profileId} social={online.social} busy={busy} mutate={mutate}
          missionBoard={missionBoard} now={online.events.atMs} gold={profile.gold} command={command} account={account} openParty={() => onSection("party")} />}
        {section === "party" && <PartyScreen account={account} online={online} character={profile.character} busy={busy} mutate={mutate}
          onSection={onSection} onBack={onBack} clearResult={() => setResult("")} refresh={() => void perform(refresh)} />}
      </> : linked ? <section className="panel stack">
        {error || message || unavailable ? <button className="btn" disabled={busy} onClick={() => void perform(connect)}>Retry sync</button>
          : <p className="small" role="status">Syncing your save…</p>}
      </section> : <>
        {section === "clan" && server && <GuestExpedition key={server} origin={server} />}
        <section className="panel stack">
          {section === "party" && <p className="small gold">Dungeon · 3 heroes &nbsp; / &nbsp; Clan raid · 3–6 online</p>}
          <p className="small">{account.key ? "Review your saved login to continue." : "Link this hero to join a clan and sync. Solo Adventure works without a login."}</p>
          <button className="btn primary block" onClick={() => onSection("account")}>{account.key ? "Review login" : "Link save or log in"}</button>
        </section>
        {server && section === "clan" && <ClanDirectory origin={server} busy={busy} />}
      </>}
    </ActivityAvailable.Provider>}
  </main>;
}

function OnlineSocial({ profileId, social, busy, mutate, missionBoard, now, gold, command, account, openParty }: {
  profileId: string; social: SocialView; busy: boolean; mutate: Action; missionBoard?: ReturnType<typeof fieldMissionBoard>; now: number;
  gold: number; command: Command; account: Account; openParty: () => void;
}) {
  const [page,setPage] = useState("Overview");
  const week=social.weekly;
  const [openClan, setOpenClan] = useState(true);
  const [guildName, setGuildName] = useState("");
  const [invite, setInvite] = useState("");
  const guild = social.guild;
  const leader = guild?.ownerId === profileId;
  const raid = guild?.raids.find(value => value.endsAtMs > now);
  const definition = raid && social.raids.find(value => value.id === raid.raidId);
  return <>
    {social.expedition?.version === 1 && (guild || social.hasLogin || social.expedition.rewards.length > 0) &&
      <Expedition view={social.expedition} busy={busy} mutate={mutate} />}
    {social.claimableRaids.map(r => <button className="btn primary block" key={r.id} disabled={busy} onClick={() => void mutate("raids/claim", { raidId: r.id })}>Claim {r.name} reward</button>)}
    {guild ? <section className="panel stack" aria-label="Clan and raids">
        <h2>{guild.name}</h2>
        {week && <>
          <div className="gear-shortcuts">{["Overview","Missions","Shop"].map(view=><button key={view} className={page===view?"btn gold":"btn"} onClick={()=>setPage(view)}>
            {view}{view==="Missions" && week.ready>0 ? " ●":view==="Shop" ? " · "+week.tokens:""}
          </button>)}</div>
          <ClanBoard {...{week,page,busy,mutate,now}} guildId={guild.id}/>
        </>}
        {(!week || page==="Overview") && <>
        <p className="small gold">{number(guild.marks)} clan marks{social.myGuildRank > 0 && ` · #${social.myGuildRank} this week`}</p>
        {social.roster && <SocialRoster key={guild.id} heroes={social.roster.filter(hero => guild.members.includes(hero.id))} self={profileId}
          clan={{ account, id: guild.id, busy, remove: leader ? id => mutate("guilds/remove", { guildId: guild.id, profileId: id }) : undefined }} />}
        {leader && guild.members.length < 20 && <details className="world-settings"><summary>Add member</summary>
          <div className="stack">
            <label>Character code<input value={invite} placeholder="From Party · Friends" onChange={e => setInvite(e.target.value)} /></label>
            <button className="btn block" disabled={busy || !invite.trim()} onClick={async () => {
              if ((await mutate("guilds/invite", { profileId: invite.trim() })).ok) setInvite("");
            }}>Invite to clan</button>
            {social.roster?.filter(hero => hero.friend && !hero.clanName).map(hero => <button key={hero.id} className="btn block"
              disabled={busy} onClick={() => void mutate("guilds/invite", { profileId: hero.id })}>Invite {hero.name}</button>)}
          </div>
        </details>}
        <button className="btn block" onClick={openParty}>{raid && !raid.complete
          ? `${definition?.name} · ${raid.lobby?.players.length ?? 0}/6 in lobby` : "Dungeon & raid"}</button>
        {guild.expeditionTable && !raid && leader && social.raids.map(value => <button className="btn primary block" key={value.id} disabled={busy} onClick={() => void mutate("raids", { raidId: value.id })}>Open {value.name}</button>)}
        {social.guildDuty && <article className="hunt-row stack">
          <h3>Daily clan duty</h3>
          <p className="small">{social.guildDuty.closed
            ? social.guildDuty.accepted ? "✓ 12 marks · 12 renown" : "New duty at 00:00 UTC"
            : <>{social.guildDuty.progress}/{social.guildDuty.goal} orders · 12 marks · 12 renown · 00:00 UTC</>}</p>
          <progress aria-label="Guild duty progress" value={social.guildDuty.progress} max={social.guildDuty.goal} />
          {!social.guildDuty.closed && <button className="btn" disabled={busy || social.guildDuty.accepted && social.guildDuty.progress < social.guildDuty.goal}
            onClick={() => void mutate("guilds/duty", { day: social.guildDuty.day, claim: social.guildDuty.accepted })}>
            {social.guildDuty.accepted ? "Turn in daily duty" : "Accept daily duty"}</button>}
          {missionBoard && <DetailPage title="Daily orders">
            <FieldMissionBoard initialTab="Daily" board={missionBoard} atMs={now} gold={gold} busy={busy} submit={command} />
          </DetailPage>}
        </article>}
        <details className="world-settings"><summary>Clan hall · Raid training {guild.training ?? 0}/5</summary><div className="stack">
        <p className="small">Daily clan duty and dungeons earn shared marks. The leader spends them on the Expedition Table and raid training.</p>
        <p className="small">+{4 * (guild.training ?? 0)}% party Attack in raids</p>
        {leader && (guild.training ?? 0) < 5 && <button className="btn" disabled={busy || guild.marks < 36 * (1 + (guild.training ?? 0))}
          onClick={() => void mutate("guilds/training", { rank: 1 + (guild.training ?? 0) })}>Train raid party · {36 * (1 + (guild.training ?? 0))} marks</button>}
        {!guild.expeditionTable && <p className="small muted">Earn marks in dungeons to unlock raids.</p>}
        {leader && !guild.expeditionTable && <button className="btn block" disabled={busy || guild.marks < 60} onClick={() => void mutate("guilds/project", {})}>Build Expedition Table · 60 marks</button>}
        {raid?.complete && <p className="small">Raid complete. The current window ends {new Date(raid.endsAtMs).toLocaleDateString()}.</p>}
        <button className="btn block" disabled={busy} onClick={() => void mutate("guilds/leave", {})}>Leave clan</button>
        </div></details>
        <DetailPage title="Browse clans"><ClanDirectory origin={account.origin} account={account} busy={busy} /></DetailPage>
        </>}
    </section> : !social.hasLogin ? <>
      <p className="panel small">Clans require a username and password. Keep your recovery key, log out, then link this save in Login.</p>
      <ClanDirectory origin={account.origin} account={account} busy={busy} />
    </> : <>
      <details className="world-settings"><summary>Weekly clan chests</summary>
        <p className="small">Earn 10 contribution in your first clan of the week for shared chests. Targets are 10, 25, 45 and 70 per active member. Resets Monday UTC.</p>
      </details>
      {social.invitations.length > 0 && <section className="panel stack"><h2>Invitations</h2>
        {social.invitations.map(guild => <button className="btn block" key={guild.id} disabled={busy} onClick={() => void mutate("guilds/join", { guildId: guild.id })}>Accept invitation to {guild.name}</button>)}
      </section>}
      <details className="panel world-settings"><summary>Start a clan</summary><div className="stack">
        <label>Clan name<input value={guildName} maxLength={24} onChange={e => setGuildName(e.target.value)} /></label>
        <label className="row"><input type="checkbox" checked={openClan} onChange={e => setOpenClan(e.target.checked)} />Open to players with a login</label>
        <button className="btn primary block" disabled={busy || guildName.trim().length < 3} onClick={() => void mutate("guilds", { name: guildName, open: openClan })}>Create clan</button>
      </div></details>
      <ClanDirectory origin={account.origin} account={account} busy={busy} onJoin={guildId => void mutate("guilds/join", { guildId })} />
    </>}
  </>;
}

function PartyScreen({ account, online, character, busy, mutate, onSection, refresh, onBack, clearResult }: {
  character: Profile["character"]; onBack: () => void; clearResult: () => void;
  account: Account; online: OnlineState; busy: boolean; mutate: Action; onSection: (section: OnlineSection) => void; refresh: () => void;
}) {
  const { social, profileId, events } = online;
  const raid = social.guild?.raids.find(r => r.endsAtMs > events.atMs);
  const definition = raid && social.raids.find(r => r.id === raid.raidId);
  const [tab, setTab] = useState(raid && !raid.complete ? "Raid" : "Dungeon");
  const [friend, setFriend] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const allies = picked.filter(id => social.borrowable.some(person => person.id === id));
  const partyReady = allies.length === 2;
  const pages = Math.ceil(social.borrowable.length / 4);
  const current = Math.max(0, Math.min(page, pages - 1));
  const friends = social.roster?.filter(person => person.friend) ?? [];
  return <>
    <div className="world-segments" role="group" aria-label="Party activities">
      {["Dungeon", "Raid", "Friends"].map(value =>
        <button key={value} className="btn" aria-pressed={tab === value} onClick={() => { clearResult(); setTab(value); }}>
          {value}{value === "Friends" && social.friendRequests.length > 0 && ` (${social.friendRequests.length})`}
        </button>)}
    </div>
    {tab === "Raid" && <>
      {raid && definition ? <RaidLobby key={raid.id} account={account} profileId={profileId} initial={raid}
        definition={definition} onFinish={refresh} /> : <section className="panel stack">
        <h2>Clan raid · 3–6 online</h2>
        <p className="small">{!social.guild ? "Join a clan to raid together." : !social.guild.expeditionTable
          ? `Expedition Table · ${social.guild.marks}/60 marks` : "Your clan leader can open a raid."}</p>
        <button className="btn block" onClick={() => onSection("clan")}>{social.guild ? "Clan hall" : "Find a clan"}</button>
      </section>}
      {social.claimableRaids.map(r => <button className="btn primary block" key={r.id} disabled={busy} onClick={() => void mutate("raids/claim", { raidId: r.id })}>Claim {r.name} reward</button>)}
    </>}
    {tab === "Friends" && <section className="panel stack">
      <label className="row"><input type="checkbox" checked={social.borrowing} disabled={busy} onChange={e => void mutate("borrowing", { enabled: e.target.checked })} />Share my dungeon build with friends &amp; clan</label>
      {friends.length > 0 && <SocialRoster heroes={friends} self={profileId} friends />}
      {social.friendRequests.map(id => <button className="btn block" key={id} disabled={busy} onClick={() => void mutate("friends", { profileId: id, add: true })}>
        Accept {social.requestNames?.[id]} · {id.slice(0, 8)}…
      </button>)}
      <label>Your character code<input value={profileId} readOnly onFocus={e => e.target.select()} /></label>
      <label>Friend character code<input value={friend} onChange={e => setFriend(e.target.value)} /></label>
      <button className="btn block" disabled={busy || !friend.trim()} onClick={() => void mutate("friends", { profileId: friend.trim(), add: true })}>Send friend request</button>
      <button className="btn block" disabled={busy || !friend.trim()} onClick={() => void mutate("friends", { profileId: friend.trim(), add: false })}>Remove friend or request</button>
    </section>}
    {tab === "Dungeon" && social.dungeons.map(dungeon => <section key={dungeon.id} className="panel stack dungeon-party">
      <header className="journal-heading">
        <MenuBackdrop scene="darkwood" />
        <h2>{dungeon.name}</h2>
        <span className="small gold">{dungeon.rewardGold} Gold{dungeon.guildMarks && ` · ${dungeon.guildMarks} clan marks`}</span>
      </header>
      <div className="row spread"><strong>{character.name} · Lv {character.level}</strong><span role="status">Party {1 + allies.length}/3</span></div>
      <p className="small muted">Pick two shared builds. Offline heroes can join.</p>
      <MenuPages page={current} pages={pages} onChange={setPage} noun="heroes" />
      <details className="guide-note small"><summary>Leader loot · 15% bonus chance</summary>
        <p>One rewarded lead win per UTC day. Each piece has a 7.5% chance. Borrowed heroes earn no gear.</p>
        {session.content.snapshot.items.filter(i=>i.dungeonId===dungeon.id && i.classId===character.activeClassId).map(i=><InspectableItem key={i.id} item={i}/>)}
      </details>
      {social.borrowable.length > 0 && <div className="hero-list" role="group" aria-label="Dungeon companions">
        {social.borrowable.slice(current * 4, current * 4 + 4).map(hero => {
          const selected = allies.includes(hero.id);
          return <Companion key={hero.id} hero={hero} clanmate={!!social.guild?.members.includes(hero.id)}
            selected={selected} disabled={busy || (!selected && partyReady)}
            toggle={() => setPicked(selected ? allies.filter(id => id !== hero.id) : [...allies, hero.id])} />;
        })}
      </div>}
      {pages > 1 && <div className="world-segments">{allies.map(id => <button className="btn small" key={id} disabled={busy}
        onClick={() => setPicked(allies.filter(value => value !== id))}>Remove {social.borrowable.find(hero => hero.id === id)?.name}</button>)}</div>}
      {social.borrowable.length < 2 && <button className="btn block" onClick={() => setTab("Friends")}>Find friends · Shared builds</button>}
      {dungeon.unlocked ? <button className="btn primary block" disabled={busy || !partyReady || dungeon.ledToday}
        onClick={() => void mutate("dungeons", { dungeonId: dungeon.id, requestId: crypto.randomUUID(), allies })}>
        {dungeon.ledToday ? "Resets at 00:00 UTC" : `Enter ${dungeon.name}`}</button>
        : <button className="btn block" onClick={onBack}>Return to clear Greenfields</button>}
      <details className="guide-note small"><summary>Dungeon rules</summary>
        <p>Lead once per UTC day. Bring two shared builds, even offline. Earn Gold on up to three wins a day. Marks go to the leader’s clan.</p>
      </details>
    </section>)}
  </>;
}

function ClanBoard({week,page,busy,mutate,now,guildId}:{week:ClanWeekView;page:string;busy:boolean;mutate:Action;now:number;guildId:string}) {
  const request=(offer:string,price?:number)=>void mutate("guilds/weekly",{guildId,week:week.week,serial:week.serial,offer,price,quantity:1,requestId:crypto.randomUUID()});
  const hours=(reset:number)=>Math.max(0,Math.ceil((reset-now)/3600000))+"h";
  const next=CHESTS.find(c=>c.target*week.n>week.total);
  if (page==="Shop") return <section><h3>{week.tokens} Clan Tokens</h3>
    <p className="small">Earn personal Tokens from clan missions and weekly chests. Spend them here on supplies and collectibles.</p>
    <p className="small">Supplies · {hours(week.resets)} · Collection · {hours(huntResetAt(week.week+7-week.week%8))}</p>
    {clanStock(week.week).map(o=>{
      const paid=week.purchases[o.id]??0, price=o.costs[paid], owned=week.owned.includes(o.id);
      return <article className="market-row" key={o.id}>
        {o.style ? <Insignia offer={o}/> : <Treasure token={o.scrap?"hammer":o.gold?"chest":"tonic"}/>}
        <span>{o.name}<small>{o.style ? "Permanent" : (o.costs.length-paid)+" left this week"}</small></span>
        <button className="btn" disabled={busy || owned || !price || week.tokens<price} onClick={()=>{
          if (price && (price<40 || window.confirm("Buy "+o.name+" for "+price+" Tokens?"))) request(o.id,price);
        }}>{owned?"Owned":price ? price+" Tokens":"Sold out"}</button>
      </article>;
    })}<p className="small">Equip appearances in Seasons → Market → My collection.</p></section>;
  return <section className="stack">
    <strong>My contribution · {week.score}/100</strong>
    <span className="small">{week.partial && "Partial week · "}{hours(week.resets)} left · {next ? "Next chest "+week.total+"/"+next.target*week.n : "All chests unlocked"}</span>
    {week.locked && <p>Contribution stays with your previous clan until Monday UTC.</p>}
    {page==="Missions" && <>
      <progress style={{width:"100%"}} aria-label="Weekly clan contribution" max={70*week.n} value={week.total}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)"}}>{CHESTS.map((c,i)=><div key={i} className="small">
        <Treasure token="chest"/><br/>{i<week.claimed?"✓":week.total>=c.target*week.n?"Open":"Goal"} {c.target*week.n}
        <br/>{c.tokens} Tokens<br/>{c.gold?c.gold+" Gold":c.scrap+" Scrap"}
      </div>)}</div>
      <button className="btn gold" disabled={busy||!week.ready} onClick={()=>request("claim")}>Claim all · {week.ready} Tokens</button>
      <p className="small">10 personal points unlock shared claims. Each tier earns 2 Tokens and adds 5, 7 or 8 points. Alternate routes count once.</p>
      {contribution(week.work).tracks.map(track=><article key={track.name}>
        <b>{track.name} · {track.tier}/3</b>
        {track.routes.map(r=><p key={r.label} className="small">{r.label} · {r.value} / {r.goals.join(" · ")}</p>)}
      </article>)}
      <h3>Contributions · {week.n} active at reset</h3>
      {week.members.map((m,i)=><span key={i}>{m.name} · {m.score}</span>)}
    </>}
  </section>;
}
