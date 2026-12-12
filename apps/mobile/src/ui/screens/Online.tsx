import { canUseItem, masteryRank, type Profile } from "@emberbound/game-core";
import type { ItemInstance } from "@emberbound/shared-types";
import { useEffect, useRef, useState } from "react";
import { session } from "../../game/session";
import { ItemCard } from "../components/ItemInspection";
import { UniqueHuntGuide, UniqueResult } from "../components/UniqueEncounter";
import { FieldMissionBoard } from "../components/FieldMissionBoard";
import { DetailPage } from "../components/Common";
import { fieldMissionBoard, FIRST_FIELD_EVENT, MANA_SURGE, SALVAGE_RULES_VERSION } from "@emberbound/game-core";
import { countdown, QuarryHeading } from "./UniqueEncounter";
import { hp, number, pct } from "../format";

interface OnlineProfile extends Pick<Profile, "character" | "gold" | "adventure" | "equipment"> {
  profileId: string;
  revision: number;
  dailyHunts?: { id: string; claimed: boolean }[];
  pendingClassId?: string | null;
  missionJournal?: Pick<Profile, "createdAtWallMs" | "clock" | "fieldMissions">;
  uniqueEncounter?: {
    active?: { occurrenceId: number; zoneId: string; name: string; elapsedMs: number; durationMs: number; hp100: number; maxHp100: number; contentVersion?: string; classId?: string };
    lastResult?: NonNullable<Profile["uniqueEncounters"]>["lastResult"];
  };
  inventory: (Pick<ItemInstance, "id" | "baseId" | "isNew" | "boundClassId"> & { salvageGold?: number })[];
  discoveries?: Profile["discoveries"];
  ladders: { id: string; cleared: number; active: number | null; lastResult: { tier: number; outcome: string } | null }[];
}

interface OnlineRaid {
  id: string; raidId: string; endsAtMs: number; phase: number; damage100: number; adds: number; complete: boolean;
}

interface SocialView {
  borrowing: boolean;
  friendRequests: string[];
  borrowable: { id: string; name: string; level: number; classId: string }[];
  invitations: { id: string; name: string }[];
  claimableRaids: { id: string; name: string }[];
  guildDuty: { day: number; goal: number; progress: number; accepted: boolean; closed: boolean };
  guildRankings: { id: string; name: string; score: number }[];
  myGuildRank: number;
  guild?: { training?: number; id: string; name: string; ownerId: string; members: string[]; marks: number; expeditionTable: boolean; raids: OnlineRaid[] };
  dungeons: { id: string; name: string; unlocked: boolean; rewardGold: number }[];
  raids: { id: string; name: string; phases: { damageGoal100: number; addGoal: number }[] }[];
}

interface EventsView {
  atMs: number;
  active: string | null;
  events: { id: string; name: string; boss: string; startMs: number; endMs: number; tierIntervalMs: number;
    rule: string; relic: string; relicAttackBp: number[]; rewards: string[] }[];
}

interface Account { origin: string; key: string }
interface OnlineState { profile: OnlineProfile; social: SocialView; events: EventsView }
type Action = (path: string, payload: Record<string, unknown>) => Promise<void>;

async function request<T>(account: Account, path: string, payload?: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = {};
  if (account.key) headers.Authorization = `Bearer ${account.key}`;
  if (payload) headers["Content-Type"] = "application/json";
  const response = await fetch(`${account.origin}/v1/${path}`, {
    method: payload ? "POST" : "GET", headers, redirect: "error", credentials: "omit",
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const data = await response.json();
  if (!response.ok || data.ok === false) throw new Error(typeof data.error === "string" ? data.error : "The game server refused this action.");
  return data as T;
}

function authorityOrigin(value: string): string {
  const url = new URL(value.trim());
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash
    || (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("Enter an HTTPS server origin or a local development server.");
  }
  return url.origin;
}

const keyPattern = /^[A-Za-z0-9_-]{43}$/;

export function OnlineScreen({ onBack }: { onBack: () => void }) {
  const classes = session.content.snapshot.classes.filter(c => c.implemented && c.tier === 1);
  const [origin, setOrigin] = useState(import.meta.env.VITE_WYRDHOLT_AUTHORITY_URL ?? (import.meta.env.DEV ? "http://127.0.0.1:8787" : ""));
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [active, setActive] = useState("monk");
  const [alternate, setAlternate] = useState("mage");
  const [account, setAccount] = useState<Account | null>(null);
  const [online, setOnline] = useState<OnlineState | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const pendingPoll = useRef<Promise<void> | null>(null);
  const latest = useRef<OnlineState | null>(null);

  async function refresh(connection: Account): Promise<void> {
    const [profile, social, events] = await Promise.all([
      request<OnlineProfile>(connection, "profile"), request<SocialView>(connection, "social"), request<EventsView>(connection, "events"),
    ]);
    latest.current = { profile, social, events };
    setOnline(latest.current);
  }

  async function perform(work: () => Promise<void>, foreground = true): Promise<void> {
    if (running.current) return;
    running.current = true;
    if (foreground) {
      setBusy(true);
      setMessage("");
      setResult("");
    }
    try { await work(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Online action failed."); }
    finally { running.current = false; if (foreground) setBusy(false); }
  }

  async function connect(register: boolean): Promise<void> {
    await perform(async () => {
      const server = authorityOrigin(origin);
      const existing = key.trim();
      if (!register && !keyPattern.test(existing)) throw new Error("Enter your online account key.");
      const registered = register && await request<{ token: string }>({ origin: server, key: "" }, "register", { name, activeClassId: active, alternateClassId: alternate });
      const connection = { origin: server, key: registered ? registered.token : existing };
      if (registered) { setNewKey(connection.key); setKey(connection.key); }
      await refresh(connection);
      setAccount(connection);
    });
  }

  const mutate = async (path: string, payload: Record<string, unknown> | (() => Record<string, unknown>)) => {
    if (!account) return;
    if (pendingPoll.current) await pendingPoll.current;
    await perform(async () => {
      try {
        const body = typeof payload === "function" ? payload() : payload;
        const response = await request<{ receipt?: { won?: boolean; damage100?: number; adds?: number; fights?: { outcome: string }[] }; gold?: number }>(account, path, body);
        if (path === "dungeons" && response.receipt) {
          const cleared = response.receipt.fights?.filter(fight => fight.outcome === "victory").length ?? 0;
          setResult(`${response.receipt.won ? "Dungeon cleared" : "Dungeon ended"} · ${cleared} waves won`);
        } else if (path === "raids/contribute" && response.receipt) {
          setResult(`Contribution recorded · ${number(Math.floor((response.receipt.damage100 ?? 0) / 100))} damage · ${response.receipt.adds ?? 0} adds`);
        } else if (path === "raids/claim") setResult(`${number(response.gold ?? 0)} Gold claimed`);
      } finally { await refresh(account); }
    });
  };

  const command = (value: Record<string, unknown> | null) => {
    if (!latest.current) return Promise.resolve();
    // Build the command after any in-flight clock sync returns its new revision.
    return mutate("commands", () => ({ format: "wyrdholt-command/1", requestId: crypto.randomUUID(), revision: latest.current!.profile.revision, command: value }));
  };

  const [returned, setReturned] = useState<number | null>(null);
  const encounter = online?.profile.uniqueEncounter;
  const watchUnique = Boolean(encounter?.active);
  const encounterScene = watchUnique || Boolean(encounter?.lastResult && returned !== encounter.lastResult.occurrenceId);
  useEffect(() => {
    if (!account) return;
    const sync = () => {
      if (document.hidden || running.current || !latest.current) return;
      const profile = latest.current.profile;
      const active = profile.adventure.activity !== "idle" || profile.ladders.some(ladder => ladder.active !== null);
      pendingPoll.current = perform(async () => {
        try {
          if (active) await request(account, "commands", { format: "wyrdholt-command/1", requestId: crypto.randomUUID(), revision: profile.revision, command: null });
        } finally {
          if (watchUnique && latest.current) {
            const profile = await request<OnlineProfile>(account, "profile");
            latest.current = { ...latest.current, profile };
            setOnline(latest.current);
          } else await refresh(account);
        }
      }, false).finally(() => { pendingPoll.current = null; });
    };
    const timer = setInterval(sync, watchUnique ? 1000 : 15_000);
    document.addEventListener("visibilitychange", sync);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", sync); };
  }, [account, watchUnique]);

  return (
    <main className={`screen online-screen stack${encounterScene ? " unique-scene" : ""}${encounter?.active ? " unique-battle" : ""}`} aria-label={encounterScene ? "Online unique encounter scene" : "Online adventure"}>
      {!encounterScene && <><button className="btn block" onClick={onBack}>Back to Wyrdholt</button>
      <h1>Online adventure</h1></>}
      {newKey && <section className="panel stack" aria-label="Save online credentials">
        <p className="small">Save this account key privately. It opens your online character on another device.</p>
        <input aria-label="New account key" readOnly value={newKey} onFocus={event => event.target.select()} />
        <button className="btn block" onClick={() => setNewKey(null)}>Hide account key</button>
      </section>}
      {message && <p className="panel small" role="alert">{message}</p>}
      {result && <p className="panel small" role="status">{result}</p>}
      {account && online ? <>
        <OnlineAdventure profile={online.profile} events={online.events} account={account} busy={busy} command={command} mutate={mutate}
          encounterScene={encounterScene} onReturn={setReturned} />
        {!encounterScene && <><OnlineSocial profileId={online.profile.profileId} social={online.social} busy={busy} mutate={mutate} />
        <button className="btn block" disabled={busy} onClick={() => { setAccount(null); setOnline(null); latest.current = null; setKey(""); setNewKey(null); setReturned(null); }}>Disconnect online account</button></>}
      </> : <>
        <section className="panel stack" aria-label="Connect online account">
          <p className="small muted">The server stores one character per account. Online progress and the save on this device are separate.</p>
          <label>Server origin<input placeholder="https://…" value={origin} onChange={e => setOrigin(e.target.value)} /></label>
          <label>Account key<input type="password" value={key} autoComplete="off" onChange={e => setKey(e.target.value)} /></label>
          <button className="btn primary block" disabled={busy || !origin.trim() || !key.trim()} onClick={() => void connect(false)}>Connect</button>
        </section>
        <section className="panel stack" aria-label="Create online character">
          <h2>Create an online character</h2>
          <label>Character name<input value={name} maxLength={16} onChange={e => setName(e.target.value)} /></label>
          <label>Active class<select value={active} onChange={e => setActive(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Alternate class<select value={alternate} onChange={e => setAlternate(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <button className="btn block" disabled={busy || !origin.trim() || active === alternate || name.trim().length < 2} onClick={() => void connect(true)}>Create online character</button>
        </section>
      </>}
    </main>
  );
}

function OnlineAdventure({ profile, events, account, busy, command, mutate, encounterScene, onReturn }: {
  profile: OnlineProfile; events: EventsView; account: Account; busy: boolean;
  command: (value: Record<string, unknown> | null) => Promise<void>; mutate: Action;
  encounterScene: boolean; onReturn: (id: number) => void;
}) {
  const content = session.content;
  const char = profile.character;
  const rank = masteryRank(content, char.activeClassId, char.masteryXp[char.activeClassId] ?? 0);
  const ladder = (id: string) => profile.ladders.find(candidate => candidate.id === id);
  const activeSeason = events.events.find(candidate => candidate.id === events.active);
  const season = activeSeason ?? events.events.find(candidate => candidate.startMs > events.atMs);
  const ashen = profile.adventure.zones.ashen_mountains?.cleared;
  const unique = profile.uniqueEncounter?.active;
  const last = profile.uniqueEncounter?.lastResult;
  const zone = content.zone(profile.adventure.zoneId);
  const fighting = profile.ladders.some(value => value.active !== null);
  const [rankings, setRankings] = useState<{ displayName: string; profileId: string; tier: number }[]>([]);
  const [fieldEntries, setFieldEntries] = useState<{ seasonId: string; displayName: string; profileId: string; seals: number }[] | null>(null);
  const board = profile.missionJournal && events.atMs >= FIRST_FIELD_EVENT ? fieldMissionBoard(profile.missionJournal, events.atMs) : undefined;
  const [rankingError, setRankingError] = useState("");
  const [slot, setSlot] = useState("weapon");
  const [copy, setCopy] = useState(0);
  const available = profile.inventory.filter(copy => {
    const item = content.items.get(copy.baseId);
    return item?.slot === slot && canUseItem(item, char.activeClassId, copy);
  });
  const current = available.find(item => item.id === copy);
  const selectedItem = current ? content.item(current.baseId) : undefined;
  const canEquip = selectedItem && canUseItem(selectedItem, profile.pendingClassId ?? char.activeClassId, current);
  const equipped = Object.entries(profile.equipment).find(([key]) => key === slot)?.[1];

  const start = (bossId: string, tier: number) => command({ type: "startBoss", tier, autoPush: false, bossId });
  async function loadRankings(seasonId: string) {
    setRankingError("");
    try { setRankings((await request<{ entries: typeof rankings }>(account, `leaderboard?season=${encodeURIComponent(seasonId)}`)).entries); }
    catch (error) { setRankingError(error instanceof Error ? error.message : "Leaderboard unavailable."); }
  }

  const gear = <section className="panel stack" aria-label="Online gear">
    <h2>Gear</h2>
    <label>Slot<select aria-label="Slot" value={slot} onChange={e => { setSlot(e.target.value); setCopy(0); }}>{["weapon", "head", "chest", "gloves", "boots", "ring"].map(value => <option key={value}>{value}</option>)}</select></label>
    <label>Owned copy<select aria-label="Owned copy" value={copy} onChange={e => setCopy(Number(e.target.value))}>
      <option value={0}>Select gear</option>{available.map(item => <option key={item.id} value={item.id}>{content.item(item.baseId).name} #{item.id}{item.id === equipped ? " · Equipped" : ""}</option>)}
    </select></label>
    {selectedItem && <ItemCard item={selectedItem} />}
    {selectedItem && current?.salvageGold !== undefined && <DetailPage title="Salvage selected copy">
      <p>Salvage {selectedItem.name} #{current.id} for {current.salvageGold} Gold and {content.rarity(selectedItem.rarity).order + 1} Scrap?</p>
      <button className="btn" disabled={busy} onClick={() => void command({ type: "salvage", input: {
        instanceId: current.id, expectedGold: current.salvageGold, rulesVersion: SALVAGE_RULES_VERSION,
      } })}>Confirm salvage</button>
    </DetailPage>}
    <button className="btn block" disabled={busy || !canEquip || copy === equipped} onClick={() => void command({ type: "equip", slot, instanceId: copy })}>Equip selected copy</button>
  </section>;
  if (encounterScene && (unique || last)) {
    const version = unique?.contentVersion;
    const encounterContent = version ? content.forFightVersion(version) : content;
    const region = encounterContent.zone((unique ?? last)!.zoneId);
    const occurrenceId = unique?.occurrenceId;
    const encounterClass = unique?.classId ?? char.activeClassId;
    return <>
      {!unique && <QuarryHeading zone={region} detail="Encounter ended" />}
      {unique && <div className="online-battle-hud"><QuarryHeading zone={region} detail="Battle in progress" />
        <div className="unique-fight" aria-label="Active unique encounter"><strong>Flees in <span role="timer">{countdown(unique.durationMs - unique.elapsedMs)}</span></strong>
          <span>{hp(unique.hp100)} / {hp(unique.maxHp100)} HP</span><progress aria-label="Unique enemy health" value={unique.hp100} max={unique.maxHp100}/></div></div>}
      {occurrenceId !== undefined && <><UniqueHuntGuide zone={region} active classId={encounterClass} discoveries={profile.discoveries} content={encounterContent} />
        <button className="btn small ghost" disabled={busy} onClick={() => void command({type:"leaveUniqueEncounter", occurrenceId})}>Leave encounter without gear</button></>}
      {!unique && last && <><UniqueResult result={last} copies={profile.inventory.filter(copy => copy.baseId === last.reward?.baseId).length} />
        <button className="btn primary" onClick={() => onReturn(last.occurrenceId)}>Return to online Adventure</button></>}
    </>;
  }
  return <>
    <section className="panel stack" aria-label="Online character">
      <h2>{char.name}</h2>
      <p className="small">Level {char.level} · {content.classDef(char.activeClassId).name} M{rank} · {number(profile.gold)} Gold</p>
      <p className="small muted">Share your character code for friend and guild invitations.</p>
      <input aria-label="Character code" readOnly value={profile.profileId} onFocus={event => event.target.select()} />
      <button className="btn block" disabled={busy} onClick={() => void command({ type: "setActiveClass", classId: char.alternateClassId })}>Switch to {content.classDef(char.alternateClassId).name}</button>
      <button className="btn block" disabled={busy} onClick={() => void command(null)}>Sync progress</button>
    </section>
    <section className="panel stack" aria-label="Online Adventure zones">
      <h2>Adventure</h2>
      <UniqueHuntGuide zone={zone} classId={char.activeClassId} discoveries={profile.discoveries} active={false} />
      {profile.uniqueEncounter?.lastResult && <UniqueResult result={profile.uniqueEncounter.lastResult} />}
      {profile.adventure.run && <p className="small">{profile.adventure.run.mode} · {content.zone(profile.adventure.run.zoneId).name} · Stage {profile.adventure.run.stageIndex + 1}</p>}
      {profile.adventure.lastResult && <p className="small muted">Last Push · {profile.adventure.lastResult.kind} at stage {profile.adventure.lastResult.stage}</p>}
      {content.snapshot.zones.filter(zone => zone.implemented && !zone.hidden).map(zone => {
        const progress = profile.adventure.zones[zone.id];
        return <div className="row spread" key={zone.id}>
          <b>{zone.name}</b>
          <button className="btn" disabled={busy || fighting || !progress?.unlocked} onClick={() => void command({ type: progress?.cleared ? "startFarm" : "startPush", zoneId: zone.id })}>{progress?.cleared ? "Farm" : progress?.unlocked ? "Push" : "Locked"}</button>
          {progress?.unlocked && !progress.cleared && <button className="btn" disabled={busy || fighting} onClick={() => void command({ type: "startFarm", zoneId: zone.id })}>Farm trail</button>}
        </div>;
      })}
    </section>
    {gear}
    <section className="panel stack" aria-label="Online boss challenges">
      <h2>Boss challenges</h2>
      {profile.dailyHunts?.map(({ id, claimed }) => {
        const hunt = content.hunts.get(id);
        return hunt && <button className="btn" key={id} disabled={busy || fighting || claimed} onClick={() => void start(id, 1)}>
          {hunt.rift ? "Rift" : "Hunt"} · {hunt.boss.name} · {claimed ? "Reward collected" : hunt.xp + " XP"}</button>;
      })}
      <p className="small muted">Clear Ashen Mountains to unlock the Ashen King and promotion trials.</p>
      {ashen && (ladder("ashen_king")?.cleared ?? 0) < 5 && <button className="btn block" disabled={busy || fighting} onClick={() => void start("ashen_king", (ladder("ashen_king")?.cleared ?? 0) + 1)}>Challenge Ashen King</button>}
      {[char.activeClassId, char.alternateClassId].map(classId => {
        const path = content.promotions.get(classId);
        if (!path) return null;
        const ready = ashen && classId === char.activeClassId && char.level >= path.level && rank >= path.mastery;
        return <div className="stack" key={classId}>
          <span className="small">{path.name} · Level {path.level} · M{path.mastery}</span>
          {ladder(path.boss.id)?.cleared ? <span className="tag gold">Promoted</span> : <button className="btn block" disabled={busy || fighting || !ready} onClick={() => void start(path.boss.id, 1)}>Enter {path.boss.name}</button>}
        </div>;
      })}
      {profile.ladders.map(value => <p className="small" key={value.id}>{content.soloBosses.get(value.id)?.name ?? value.id} · {value.active ? `Fighting tier ${value.active}` : `${value.cleared} tiers cleared${value.lastResult ? ` · ${value.lastResult.outcome}` : ""}`}</p>)}
    </section>
    <section className="panel stack" aria-label="Online seasons">
      {board && <DetailPage title="Online mission board">
        <FieldMissionBoard board={board} atMs={events.atMs} gold={profile.gold} busy={busy} submit={command} />
        {profile.adventure.run?.phase === "fight" && <button className="btn" disabled={busy || profile.adventure.run.surgeAtMs !== undefined || profile.adventure.run.elapsedMs < MANA_SURGE.chargeMs}
          onClick={() => void command({ type: "channelMana", runIndex: profile.adventure.run!.runIndex, stageIndex: profile.adventure.run!.stageIndex })}>Channel Mana</button>}
      </DetailPage>}
      {board && <DetailPage title="Event leaderboard">
        <h3>{board.theme.name}</h3>
        <p className="small">Ranked by event Seals earned, including Seals spent in the shop.</p>
        <button className="btn" disabled={busy || !board.orders.some(o => !o.daily && o.claimed)} onClick={() => void mutate("leaderboard",
          { format: "wyrdholt-leaderboard-submission/1", seasonId: "field_" + board.event, revision: profile.revision })}>Submit event score</button>
        <button className="btn" onClick={async () => {
          try {
            setRankingError("");
            const result = await request<{ entries: NonNullable<typeof fieldEntries> }>(account, "leaderboard?season=field_" + board.event);
            setFieldEntries(result.entries);
          } catch { setRankingError("Event standings unavailable."); }
        }}>View event standings</button>
        {fieldEntries?.filter(e => e.seasonId === "field_" + board.event).map((e, i) => <p key={e.profileId}>{i + 1}. {e.displayName} · {e.seals} Seals</p>)}
        {fieldEntries?.length === 0 && <p className="small">No scores submitted yet.</p>}
        {rankingError && <p role="alert">{rankingError}</p>}
      </DetailPage>}
      <h2>{season?.name ?? "Seasons"}</h2>
      {season ? <>
        <p className="small muted">{season.boss} · {season.rule}</p>
        <p className="small muted">{new Date(season.startMs).toLocaleDateString()} – {new Date(season.endMs).toLocaleDateString()}</p>
        {season.rewards.map((title, index) => <div className="row spread small" key={title}><span>{title}</span><span>{(ladder(season.id)?.cleared ?? 0) > index ? "Earned" : `+${pct(season.relicAttackBp[index] ?? 0)} ${season.relic} Attack`}</span></div>)}
        {activeSeason && (ladder(season.id)?.cleared ?? 0) < season.rewards.length && <button className="btn block" disabled={busy || fighting || !ashen || events.atMs < season.startMs + (ladder(season.id)?.cleared ?? 0) * season.tierIntervalMs} onClick={() => void start(season.id, (ladder(season.id)?.cleared ?? 0) + 1)}>Challenge next seasonal tier</button>}
        <button className="btn block" disabled={busy || !ladder(season.id)?.cleared} onClick={() => void mutate("leaderboard", { format: "wyrdholt-leaderboard-submission/1", seasonId: season.id, revision: profile.revision })}>Submit season result</button>
        <button className="btn block" onClick={() => void loadRankings(season.id)}>View season leaderboard</button>
        {rankings.map((entry, index) => <p className="small" key={entry.profileId}>{index + 1}. {entry.displayName} · Tier {entry.tier}</p>)}
        {rankingError && <p className="small" role="alert">{rankingError}</p>}
      </> : <p className="small muted">No seasonal boss is scheduled.</p>}
    </section>
  </>;
}

function OnlineSocial({ profileId, social, busy, mutate }: { profileId: string; social: SocialView; busy: boolean; mutate: Action }) {
  const [friend, setFriend] = useState("");
  const [guildName, setGuildName] = useState("");
  const [invite, setInvite] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const guild = social.guild;
  const leader = guild?.ownerId === profileId;
  const allies = [first, second];
  const partyReady = first !== second && allies.every(id => social.borrowable.some(person => person.id === id));
  const guildParty = partyReady && allies.every(id => guild?.members.includes(id));
  const raid = guild?.raids.find(value => value.endsAtMs > Date.now());
  const definition = raid && social.raids.find(value => value.id === raid.raidId);
  const phase = raid && definition?.phases[raid.phase];
  return <>
    <section className="panel stack" aria-label="Friends and party">
      <h2>Friends and party</h2>
      <label className="row"><input type="checkbox" checked={social.borrowing} disabled={busy} onChange={e => void mutate("borrowing", { enabled: e.target.checked })} />Allow friends and guildmates to borrow my build</label>
      <label>Friend character code<input value={friend} onChange={e => setFriend(e.target.value)} /></label>
      <button className="btn block" disabled={busy || !friend.trim()} onClick={() => void mutate("friends", { profileId: friend.trim(), add: true })}>Send friend request</button>
      <button className="btn block" disabled={busy || !friend.trim()} onClick={() => void mutate("friends", { profileId: friend.trim(), add: false })}>Remove friend or request</button>
      {social.friendRequests.map(id => <button className="btn block" key={id} disabled={busy} onClick={() => void mutate("friends", { profileId: id, add: true })}>Accept {id.slice(0, 8)}…</button>)}
      {[{ value: first, set: setFirst }, { value: second, set: setSecond }].map(({ value, set }, index) => <label key={index}>Companion {index + 1}<select value={value} onChange={e => set(e.target.value)}>
        <option value="">Choose companion</option>{social.borrowable.map(person => <option key={person.id} value={person.id}>{person.name} · L{person.level} {person.classId}</option>)}
      </select></label>)}
      {social.dungeons.map(dungeon => <button key={dungeon.id} className="btn block" disabled={busy || !partyReady || !dungeon.unlocked} onClick={() => void mutate("dungeons", { dungeonId: dungeon.id, requestId: crypto.randomUUID(), allies })}>{dungeon.unlocked ? `Enter ${dungeon.name}` : `${dungeon.name} · Clear Greenfields`}</button>)}
    </section>
    <section className="panel stack" aria-label="Guild and raids">
      <h2>{guild?.name ?? "Guild"}</h2>
      {guild ? <>
        <p className="small">{guild.members.length} {guild.members.length === 1 ? "member" : "members"} · {number(guild.marks)} guild marks</p>
        {social.guildDuty && <article className="hunt-row stack">
          <h3>Daily guild duty</h3>
          <p className="small">Claim {social.guildDuty.goal} daily {social.guildDuty.goal === 1 ? "order" : "orders"} after accepting. Earn 12 guild marks and 12 renown before 00:00 UTC.</p>
          <progress aria-label="Guild duty progress" value={social.guildDuty.progress} max={social.guildDuty.goal} />
          <button className="btn" disabled={busy || social.guildDuty.closed || social.guildDuty.accepted && social.guildDuty.progress < social.guildDuty.goal}
            onClick={() => void mutate("guilds/duty", { day: social.guildDuty.day, claim: social.guildDuty.accepted })}>
            {social.guildDuty.closed ? "Duty closed for today" : social.guildDuty.accepted ? "Turn in daily duty" : "Accept daily duty"}</button>
        </article>}
        <p className="small">Raid training {guild.training ?? 0}/5 · +{4 * (guild.training ?? 0)}% party Attack in raids</p>
        {leader && (guild.training ?? 0) < 5 && <button className="btn" disabled={busy || guild.marks < 36 * (1 + (guild.training ?? 0))}
          onClick={() => void mutate("guilds/training", { rank: 1 + (guild.training ?? 0) })}>Train raid party · {36 * (1 + (guild.training ?? 0))} marks</button>}
        <p className="small muted">Dungeon victories also earn marks. Build an Expedition Table to open raids.</p>
        {leader && <>
          <label>Invite character code<input value={invite} onChange={e => setInvite(e.target.value)} /></label>
          <button className="btn block" disabled={busy || !invite.trim()} onClick={() => void mutate("guilds/invite", { profileId: invite.trim() })}>Invite to guild</button>
          {!guild.expeditionTable && <button className="btn block" disabled={busy || guild.marks < 60} onClick={() => void mutate("guilds/project", {})}>Build Expedition Table · 60 marks</button>}
          {guild.expeditionTable && !raid && social.raids.map(value => <button className="btn block" key={value.id} disabled={busy} onClick={() => void mutate("raids", { raidId: value.id })}>Open {value.name}</button>)}
        </>}
        {raid && phase && <div className="stack">
          <b>{definition?.name} · Phase {raid.phase + 1}</b>
          <span className="small">{number(Math.floor(raid.damage100 / 100))}/{number(Math.floor(phase.damageGoal100 / 100))} boss damage · {raid.adds}/{phase.addGoal} adds</span>
          <button className="btn primary block" disabled={busy || !guildParty} onClick={() => void mutate("raids/contribute", { raidId: raid.id, requestId: crypto.randomUUID(), allies })}>Lead raid attempt</button>
        </div>}
        {raid?.complete && <p className="small">Raid complete. The current window ends {new Date(raid.endsAtMs).toLocaleDateString()}.</p>}
        <button className="btn block" disabled={busy} onClick={() => void mutate("guilds/leave", {})}>Leave guild</button>
      </> : <>
        <label>Guild name<input value={guildName} maxLength={24} onChange={e => setGuildName(e.target.value)} /></label>
        <button className="btn block" disabled={busy || guildName.trim().length < 3} onClick={() => void mutate("guilds", { name: guildName })}>Create guild</button>
        {social.invitations.map(guild => <button className="btn block" key={guild.id} disabled={busy} onClick={() => void mutate("guilds/join", { guildId: guild.id })}>Join {guild.name}</button>)}
      </>}
      {social.guildRankings && <DetailPage title="Guild standings">
        <p className="small">Weekly renown · Resets Monday at 00:00 UTC</p>
        {social.myGuildRank > 0 && <b>Your guild · #{social.myGuildRank}</b>}
        {social.guildRankings.length ? <ol>{social.guildRankings.map(g => <li key={g.id}>{g.name} · {g.score}</li>)}</ol> : <p>No guild has earned renown this week.</p>}
      </DetailPage>}
      {social.claimableRaids.map(raid => <button className="btn primary block" key={raid.id} disabled={busy} onClick={() => void mutate("raids/claim", { raidId: raid.id })}>Claim {raid.name} reward</button>)}
    </section>
  </>;
}
