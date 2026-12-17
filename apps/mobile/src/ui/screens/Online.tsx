import { bossProgress, fieldMissionBoard, FIRST_FIELD_EVENT, type FieldCommand, type Profile } from "@emberbound/game-core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SocialHero } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { authorityRequest as request, type OnlineAccount as Account } from "../../platform/onlineAccount";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { NavIcon } from "../components/icons";
import { ClanDirectory, WorldStandings } from "../components/WorldStandings";
import { ActivityAvailable, Companion, SocialRoster } from "../components/SocialRoster";
import { RaidLobby, type OnlineRaid } from "../components/RaidLobby";
import { FieldMissionBoard } from "../components/FieldMissionBoard";
import { DetailPage, MenuPages } from "../components/Common";
import { CloudSave, useCloud } from "./CloudSave";
import { number } from "../format";
import "../../styles/world.css";

interface SocialView {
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
  const screen = useRef<HTMLElement>(null);
  useLayoutEffect(() => { screen.current?.scrollTo(0, 0); }, [section]);

  async function refresh() {
    const [social, events] = await Promise.all([
      request<SocialView & { profileId: string }>(account, "social"), request<EventsView>(account, "events"),
    ]);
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
    return () => { mounted = false; clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, [account, linked, community]);

  const mutate: Action = (path, body) => perform(async () => {
    const receipt = await session.cloud.sync();
    const response = await request<{ receipt?: { won?: boolean; fights?: { outcome: string }[] }; gold?: number }>(
      account, path, path === "leaderboard" ? { ...body, revision: receipt.revision } : body);
    if (path === "dungeons" && response.receipt) {
      const cleared = response.receipt.fights?.filter(fight => fight.outcome === "victory").length ?? 0;
      setResult(`${response.receipt.won ? "Dungeon cleared" : "Dungeon ended"} · ${cleared} waves won`);
    } else if (path === "raids/claim") setResult(`${number(response.gold ?? 0)} Gold claimed`);
    else if (path === "friends") setResult(body.add ? "Friend request saved" : "Friend or request removed");
    if (path === "dungeons" || path === "raids/claim") await session.cloud.sync();
    await refresh();
  });

  const command: Command = value => perform(async () => {
    const action = await session.fieldMission(value);
    if (!action.ok) throw new Error(action.error);
    await connect();
  });
  const missionBoard = profile && online && online.events.atMs >= FIRST_FIELD_EVENT
    ? fieldMissionBoard(profile, online.events.atMs) : undefined;
  const submit = (seasonId: string) => mutate("leaderboard", { format: "wyrdholt-leaderboard-submission/1", seasonId });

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
    {(message || unavailable) && <p className="panel small" role="alert">{message || unavailable}</p>}
    {result && <p className="panel small" role="status">{result}</p>}
    {section === "account" ? <CloudSave profile={profile} onRestored={onRestored} /> : <ActivityAvailable.Provider value={!unavailable}>
      {server && section === "leaderboard" && <WorldStandings origin={server} profileId={online?.profileId} guildId={online?.social.guild?.id}
        account={linked ? account : undefined} roster={online?.social.roster}
        busy={busy} canSubmit={Boolean(missionBoard && missionBoard.earnedSeals > 0)} onSubmit={() => submit("field_" + missionBoard!.event)} />}
      {linked && online && profile ? <>
        {section === "clan" && <OnlineSocial profileId={online.profileId} social={online.social} busy={busy} mutate={mutate}
          missionBoard={missionBoard} now={online.events.atMs} gold={profile.gold} command={command} account={account} openParty={() => onSection("party")} />}
        {section === "party" && <PartyScreen account={account} online={online} character={profile.character} busy={busy} mutate={mutate}
          onSection={onSection} onBack={onBack} clearResult={() => setResult("")} refresh={() => void perform(refresh)} />}
        {section === "leaderboard" && online.events.events.map(season => <SeasonScores key={season.id} account={account} season={season}
          cleared={bossProgress(profile, season.id)?.highestClearedTier ?? 0} busy={busy} submit={() => submit(season.id)} />)}
      </> : linked ? <section className="panel stack">
        {error || message || unavailable ? <button className="btn" disabled={busy} onClick={() => void perform(connect)}>Retry sync</button>
          : <p className="small" role="status">Syncing your save…</p>}
      </section> : <>
        <section className="panel stack">
          {section === "party" && <p className="small gold">Dungeon · 3 heroes &nbsp; / &nbsp; Clan raid · 3–6 online</p>}
          <p className="small">{account.key ? "Review your saved login to continue." : "Link your save for multiplayer and sync."}</p>
          <button className="btn primary block" onClick={() => onSection("account")}>{account.key ? "Review login" : "Link save or log in"}</button>
        </section>
        {server && section === "clan" && <ClanDirectory origin={server} busy={busy} />}
      </>}
    </ActivityAvailable.Provider>}
  </main>;
}

function SeasonScores({ account, season, cleared, busy, submit }: {
  account: Account; season: EventsView["events"][number]; cleared: number; busy: boolean; submit: () => Promise<ActionResult>;
}) {
  const [rankings, setRankings] = useState<{ displayName: string; profileId: string; tier: number; clanName?: string }[]>([]);
  const [error, setError] = useState("");
  async function load() {
    try {
      setError("");
      setRankings((await request<{ entries: typeof rankings }>(account, `leaderboard?season=${encodeURIComponent(season.id)}`)).entries);
    } catch (e) { setError(e instanceof Error ? e.message : "Leaderboard unavailable."); }
  }
  return <details className="panel world-settings"><summary>{season.name} · Tier {cleared}</summary><div className="stack">
    <button className="btn block" disabled={busy || !cleared} onClick={async () => { if ((await submit()).ok) await load(); }}>Submit season result</button>
    <button className="btn block" disabled={busy} onClick={() => void load()}>View season leaderboard</button>
    {rankings.map((entry, index) => <p className="small" key={entry.profileId}>{index + 1}. {entry.displayName} · {entry.clanName ?? "No clan"} · Tier {entry.tier}</p>)}
    {error && <p role="alert" className="small">{error}</p>}
  </div></details>;
}

function OnlineSocial({ profileId, social, busy, mutate, missionBoard, now, gold, command, account, openParty }: {
  profileId: string; social: SocialView; busy: boolean; mutate: Action; missionBoard?: ReturnType<typeof fieldMissionBoard>; now: number;
  gold: number; command: Command; account: Account; openParty: () => void;
}) {
  const [openClan, setOpenClan] = useState(true);
  const [guildName, setGuildName] = useState("");
  const [invite, setInvite] = useState("");
  const guild = social.guild;
  const leader = guild?.ownerId === profileId;
  const raid = guild?.raids.find(value => value.endsAtMs > now);
  const definition = raid && social.raids.find(value => value.id === raid.raidId);
  return <>
    {social.claimableRaids.map(r => <button className="btn primary block" key={r.id} disabled={busy} onClick={() => void mutate("raids/claim", { raidId: r.id })}>Claim {r.name} reward</button>)}
    {guild ? <section className="panel stack" aria-label="Clan and raids">
        <h2>{guild.name}</h2>
        <p className="small gold">{number(guild.marks)} clan marks{social.myGuildRank > 0 && ` · #${social.myGuildRank} this week`}</p>
        {social.roster && <SocialRoster key={guild.id} heroes={social.roster.filter(hero => guild.members.includes(hero.id))} self={profileId} />}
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
        <p className="small">+{4 * (guild.training ?? 0)}% party Attack in raids</p>
        {leader && (guild.training ?? 0) < 5 && <button className="btn" disabled={busy || guild.marks < 36 * (1 + (guild.training ?? 0))}
          onClick={() => void mutate("guilds/training", { rank: 1 + (guild.training ?? 0) })}>Train raid party · {36 * (1 + (guild.training ?? 0))} marks</button>}
        {!guild.expeditionTable && <p className="small muted">Earn marks in dungeons to unlock raids.</p>}
        {leader && <>
          <label>Invite character code<input value={invite} onChange={e => setInvite(e.target.value)} /></label>
          <button className="btn block" disabled={busy || !invite.trim()} onClick={() => void mutate("guilds/invite", { profileId: invite.trim() })}>Invite to clan</button>
          {!guild.expeditionTable && <button className="btn block" disabled={busy || guild.marks < 60} onClick={() => void mutate("guilds/project", {})}>Build Expedition Table · 60 marks</button>}
        </>}
        {raid?.complete && <p className="small">Raid complete. The current window ends {new Date(raid.endsAtMs).toLocaleDateString()}.</p>}
        <button className="btn block" disabled={busy} onClick={() => void mutate("guilds/leave", {})}>Leave clan</button>
        </div></details>
        <DetailPage title="Browse clans"><ClanDirectory origin={account.origin} account={account} busy={busy} /></DetailPage>
    </section> : <>
      {social.invitations.length > 0 && <section className="panel stack"><h2>Invitations</h2>
        {social.invitations.map(guild => <button className="btn block" key={guild.id} disabled={busy} onClick={() => void mutate("guilds/join", { guildId: guild.id })}>Accept invitation to {guild.name}</button>)}
      </section>}
      <details className="panel world-settings"><summary>Start a clan</summary><div className="stack">
        <label>Clan name<input value={guildName} maxLength={24} onChange={e => setGuildName(e.target.value)} /></label>
        <label className="row"><input type="checkbox" checked={openClan} onChange={e => setOpenClan(e.target.checked)} />Open to anyone</label>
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
