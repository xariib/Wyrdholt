import { canUseItem, masteryRank, type Profile } from "@emberbound/game-core";
import type { BuildSnapshot, ItemInstance } from "@emberbound/shared-types";
import { SkillTree } from "./SkillTree";
import { useEffect, useRef, useState } from "react";
import { session } from "../../game/session";
import { authorityRequest as request, authorityOrigin, keyPattern, saveConnection, savedConnection, type OnlineAccount as Account } from "../../platform/onlineAccount";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { NavIcon } from "../components/icons";
import { ClanDirectory, WorldStandings } from "../components/WorldStandings";
import { RaidLobby, type OnlineRaid } from "../components/RaidLobby";
import "../../styles/world.css";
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
  training?: { build: BuildSnapshot; items: ItemInstance[]; talents?: NonNullable<Profile["pending"]>["talents"] };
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
  dungeons: { id: string; name: string; unlocked: boolean; rewardGold: number; ledToday?: boolean; guildMarks?: number }[];
  raids: { id: string; name: string; rewardGold?: number; phases: { damageGoal100: number; addGoal: number }[] }[];
}

interface EventsView {
  atMs: number;
  active: string | null;
  events: { id: string; name: string; boss: string; startMs: number; endMs: number; tierIntervalMs: number;
    rule: string; relic: string; relicAttackBp: number[]; rewards: string[] }[];
}

interface OnlineState { profile: OnlineProfile; social: SocialView; events: EventsView }
type ActionResult = { ok: true } | { ok: false; error: string };
type Action = (path: string, payload: Record<string, unknown>) => Promise<ActionResult>;
type Command = (value: Record<string, unknown> | null) => Promise<ActionResult>;

async function loadWorld(connection: Account): Promise<OnlineState> {
  const [profile, social, events] = await Promise.all([
    request<OnlineProfile>(connection, "profile"), request<SocialView>(connection, "social"), request<EventsView>(connection, "events"),
  ]);
  return { profile, social, events };
}

export type OnlineSection = "clan" | "party" | "leaderboard" | "adventure";
const sectionLabels = { clan: "Clan", party: "Party", leaderboard: "Leaderboard", adventure: "Online adventure" } as const;

export function SocialLinks({ onOpen }: { onOpen: (section: OnlineSection) => void }) {
  return <div className="world-links" role="group" aria-label="Community">
    {(["clan", "party", "leaderboard"] as const).map(section => <button key={section} onClick={() => onOpen(section)}>
      <NavIcon name={section} />{sectionLabels[section]}
    </button>)}
  </div>;
}

export function OnlineScreen({ onBack, section, onSection, localCharacter }: {
  onBack: () => void; section: OnlineSection; onSection: (section: OnlineSection) => void; localCharacter?: Profile["character"];
}) {
  const classes = session.content.snapshot.classes.filter(c => c.implemented && c.tier === 1);
  const [initial] = useState(savedConnection);
  const [server, setServer] = useState(initial.origin);
  const [origin, setOrigin] = useState(initial.origin);
  const [key, setKey] = useState("");
  const [name, setName] = useState(localCharacter?.name ?? "");
  const [active, setActive] = useState(localCharacter?.activeClassId ?? "monk");
  const [alternate, setAlternate] = useState(localCharacter?.alternateClassId ?? "mage");
  const [account, setAccount] = useState<Account | null>(initial.key ? initial : null);
  const [online, setOnline] = useState<OnlineState | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const pendingPoll = useRef<Promise<ActionResult> | null>(null);
  const latest = useRef<OnlineState | null>(null);
  const activeAccount = useRef(account);

  async function refresh(connection: Account): Promise<void> {
    const updated = await loadWorld(connection);
    if (activeAccount.current === connection) { latest.current = updated; setOnline(updated); }
  }

  async function perform(work: () => Promise<void>, foreground = true): Promise<ActionResult> {
    if (running.current) return { ok: false, error: "Another action is finishing. Try again." };
    running.current = true;
    if (foreground) {
      setBusy(true);
      setMessage("");
      setResult("");
    }
    try { await work(); return { ok: true }; }
    catch (error) {
      const description = error instanceof Error ? error.message : "Online action failed.";
      setMessage(description); return { ok: false, error: description };
    }
    finally { running.current = false; if (foreground) setBusy(false); }
  }

  async function connect(register: boolean): Promise<void> {
    await perform(async () => {
      // Registration always uses the selected world. A recovery key goes only to the explicitly entered origin.
      const selectedOrigin = authorityOrigin(register ? server : origin);
      const existing = key.trim();
      if (!register && !keyPattern.test(existing)) throw new Error("Enter your online account key.");
      const registered = register && await request<{ token: string }>({ origin: selectedOrigin, key: "" }, "register", { name, activeClassId: active, alternateClassId: alternate });
      const connection = { origin: selectedOrigin, key: registered ? registered.token : existing };
      const restored = registered ? null : await loadWorld(connection);
      activeAccount.current = connection;
      setAccount(connection); setServer(selectedOrigin); setOrigin(selectedOrigin); setKey("");
      if (!saveConnection(connection)) {
        setShowKey(true); setMessage("This device could not save your login. Keep your recovery key to return.");
      }
      if (restored) { latest.current = restored; setOnline(restored); }
      else await refresh(connection);
    });
  }

  useEffect(() => {
    if (!initial.key) return;
    let mounted = true;
    void loadWorld(initial).then(updated => {
      if (mounted && activeAccount.current === initial) { latest.current = updated; setOnline(updated); }
    }).catch(error => { if (mounted && activeAccount.current === initial) setMessage(error.message); });
    return () => { mounted = false; };
  }, [initial]);

  const mutate = async (path: string, payload: Record<string, unknown> | (() => Record<string, unknown>)): Promise<ActionResult> => {
    if (!account) return { ok: false, error: "Reconnect your online character." };
    if (pendingPoll.current) await pendingPoll.current;
    return perform(async () => {
      try {
        const body = typeof payload === "function" ? payload() : payload;
        const response = await request<{ receipt?: { won?: boolean; fights?: { outcome: string }[] }; gold?: number }>(account, path, body);
        if (path === "dungeons" && response.receipt) {
          const cleared = response.receipt.fights?.filter(fight => fight.outcome === "victory").length ?? 0;
          setResult(`${response.receipt.won ? "Dungeon cleared" : "Dungeon ended"} · ${cleared} waves won`);
        } else if (path === "raids/claim") setResult(`${number(response.gold ?? 0)} Gold claimed`);
        else if (path === "friends") setResult(body.add ? "Friend request saved" : "Friend or request removed");
      } finally { await refresh(account); }
    });
  };

  const command: Command = async value => {
    if (!latest.current) return { ok: false, error: "Reconnect your online character." };
    // Build the command after any in-flight clock sync returns its new revision.
    return mutate("commands", () => ({ format: "wyrdholt-command/1", requestId: crypto.randomUUID(), revision: latest.current!.profile.revision, command: value }));
  };

  const [returned, setReturned] = useState<number | null>(null);
  const encounter = online?.profile.uniqueEncounter;
  const watchUnique = Boolean(encounter?.active);
  const encounterScene = section === "adventure" && (watchUnique || Boolean(encounter?.lastResult && returned !== encounter.lastResult.occurrenceId));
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
            if (activeAccount.current === account && latest.current) {
              latest.current = { ...latest.current, profile };
              setOnline(latest.current);
            }
          } else await refresh(account);
        }
      }, false).finally(() => { pendingPoll.current = null; });
    };
    const timer = setInterval(sync, watchUnique ? 1000 : 15_000);
    document.addEventListener("visibilitychange", sync);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", sync); };
  }, [account, watchUnique]);

  const missionBoard = online?.profile.missionJournal && online.events.atMs >= FIRST_FIELD_EVENT
    ? fieldMissionBoard(online.profile.missionJournal, online.events.atMs) : undefined;
  const submitted = () => mutate("leaderboard", () => ({ format: "wyrdholt-leaderboard-submission/1",
    seasonId: "field_" + missionBoard!.event, revision: latest.current!.profile.revision }));

  return (
    <main className={`screen online-screen stack${encounterScene ? " unique-scene" : ""}${encounter?.active && encounterScene ? " unique-battle" : ""}`} aria-label={encounterScene ? "Online unique encounter scene" : sectionLabels[section]}>
      {!encounterScene && <>
        <header className="world-heading">
          <MenuBackdrop scene={section === "clan" ? "armory" : section === "leaderboard" ? "archive" : "darkwood"} />
          <SheetBack label="Back to Wyrdholt" onBack={onBack} /><h1>{sectionLabels[section]}</h1>
          <NavIcon name={section === "adventure" ? "adventure" : section} />
        </header>
        <nav className="world-tabs" aria-label="Online navigation">{(["clan","party","leaderboard","adventure"] as const).map(value =>
          <button key={value} aria-current={section === value ? "page" : undefined} onClick={() => {
            setResult(""); setMessage(""); onSection(value);
          }}>
            {value === "adventure" ? "Character" : sectionLabels[value]}</button>)}</nav>
      </>}
      {message && <p className="panel small" role="alert">{message}</p>}
      {result && <p className="panel small" role="status">{result}</p>}
      {server && section === "leaderboard" && <WorldStandings origin={server} profileId={online?.profile.profileId} guildId={online?.social.guild?.id}
        busy={busy} canSubmit={Boolean(missionBoard && missionBoard.earnedSeals > 0)} onSubmit={submitted} />}
      {!server && <section className="panel stack" aria-label="World server unavailable">
        <h2>{section === "clan" ? "The clan hall is offline" : section === "leaderboard" ? "Standings are offline" : "Online play is offline"}</h2>
        <p className="small muted">This build has no shared world connected. Your adventure on this device is available.</p>
      </section>}
      {account && online ? <>
        {section === "adventure" && <OnlineAdventure profile={online.profile} events={online.events} account={account} busy={busy} command={command} mutate={mutate}
          encounterScene={encounterScene} onReturn={setReturned} />}
        {section === "clan" && <OnlineSocial profileId={online.profile.profileId} social={online.social} busy={busy} mutate={mutate}
          missionBoard={missionBoard} now={online.events.atMs} gold={online.profile.gold} command={command} origin={server} openParty={() => onSection("party")} />}
        {section === "party" && <PartyScreen account={account} online={online} busy={busy} mutate={mutate} onSection={onSection}
          refresh={() => void perform(() => refresh(account), false)} />}
      </> : account ? <section className="panel stack" aria-label="Restore online character">
        {message ? <button className="btn" disabled={busy} onClick={() => void perform(() => refresh(account))}>Reconnect character</button>
          : <p className="small" role="status">Opening your online character…</p>}
      </section> : <>
        {server && <section className="panel stack world-registration" aria-label="Create online character">
          <h2>{localCharacter ? "Play as " + localCharacter.name : "Create an online character"}</h2>
          {section === "party" && <p className="small gold">Dungeon · 3 heroes &nbsp; / &nbsp; Clan raid · 3–6 online</p>}
          <p className="small muted">Start online at Lv 1. Your device adventure stays separate.</p>
          {localCharacter ? <p className="small">{session.content.classDef(active).name} · {session.content.classDef(alternate).name}</p> : <>
            <label>Character name<input value={name} maxLength={16} onChange={e => setName(e.target.value)} /></label>
            <label>Active class<select value={active} onChange={e => setActive(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Alternate class<select value={alternate} onChange={e => setAlternate(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          </>}
          <button className="btn primary block" disabled={busy || active === alternate || name.trim().length < 2}
            onClick={() => void connect(true)}>{localCharacter ? "Start online character" : "Create online character"}</button>
        </section>}
        {server && section === "clan" && <ClanDirectory origin={server} busy={busy} />}
      </>}
      {!encounterScene && <details key={(account?.origin ?? "guest") + section} className="panel world-settings">
        <summary>{account ? "Account & recovery" : "World settings & account recovery"}</summary>
        <div className="stack">
          {account ? <>
            <p className="small muted">Keep your recovery key private. It opens your online character on another device.</p>
            <button className="btn" onClick={() => setShowKey(!showKey)}>{showKey ? "Hide recovery key" : "Show recovery key"}</button>
            {showKey && <input aria-label="Recovery key" readOnly value={account.key} onFocus={event => event.target.select()} />}
            <p className="small muted">Save the key before disconnecting this device.</p>
            <button className="btn" disabled={busy} onClick={() => {
              activeAccount.current = null; setAccount(null); setOnline(null); latest.current = null;
              setShowKey(false); setReturned(null); setMessage(""); setResult("");
              saveConnection({ origin: server, key: "" });
            }}>Disconnect online account</button>
          </> : <>
            <label>Server origin<input placeholder="https://…" value={origin} onChange={e => setOrigin(e.target.value)} autoCapitalize="none" /></label>
            <button className="btn" disabled={busy || !origin.trim()} onClick={() => {
              try {
                const selected = authorityOrigin(origin);
                setServer(selected); setOrigin(selected); setMessage(""); saveConnection({ origin: selected, key: "" });
              } catch (error) { setMessage(error instanceof Error ? error.message : "Invalid server address."); }
            }}>Use this world</button>
            <label>Account key<input type="password" value={key} autoComplete="off" autoCapitalize="none" onChange={e => setKey(e.target.value)} /></label>
            <button className="btn" disabled={busy || !origin.trim() || !key.trim()} onClick={() => void connect(false)}>Connect</button>
          </>}
        </div>
      </details>}
    </main>
  );
}

function OnlineAdventure({ profile, events, account, busy, command, mutate, encounterScene, onReturn }: {
  profile: OnlineProfile; events: EventsView; account: Account; busy: boolean;
  command: Command; mutate: Action;
  encounterScene: boolean; onReturn: (id: number) => void;
}) {
  const content = session.content;
  const char = profile.character;
  const tree = content.talentTrees.get(char.activeClassId);
  const [training, setTraining] = useState(false);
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
      <div className="world-segments">
        {tree && profile.training && <button className="btn primary" disabled={busy} onClick={() => setTraining(true)}>Skill tree</button>}
        <button className="btn" disabled={busy} onClick={() => void command({ type: "setActiveClass", classId: char.alternateClassId })}>Switch to {content.classDef(char.alternateClassId).name}</button>
      </div>
      {tree && profile.training && training && <SkillTree key={char.activeClassId} tree={tree} onClose={() => setTraining(false)}
        profile={{ character: char, pending: profile.training.talents ? { talents: profile.training.talents } : null }}
        online={{ ...profile.training, submit: talentIds => command({ type: "setTalents", classId: char.activeClassId, talentIds }) }} />}
      <details className="world-settings"><summary>Character code</summary>
        <input aria-label="Character code" readOnly value={profile.profileId} onFocus={event => event.target.select()} />
      </details>
    </section>
    <section className="panel stack" aria-label="Online Adventure zones">
      <div className="row spread"><h2>Adventure</h2>
        <button className="btn" disabled={busy} onClick={() => void command(null)}>Sync progress</button>
      </div>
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
    <details className="panel world-settings"><summary>Gear · {profile.inventory.length} items</summary>{gear}</details>
    <details className="panel world-settings"><summary>Boss challenges</summary><div className="stack">
      {profile.dailyHunts?.map(({ id, claimed }) => {
        const hunt = content.hunts.get(id);
        return hunt && <button className="btn" key={id} disabled={busy || fighting || claimed} onClick={() => void start(id, 1)}>
          {hunt.rift ? "Rift" : "Hunt"} · {hunt.boss.name} · {claimed ? "Reward collected" : hunt.xp + " XP"}</button>;
      })}
      {!ashen && <p className="small muted">King &amp; trials · Clear Ashen Mountains</p>}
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
    </div></details>
    <details className="panel world-settings"><summary>Seasons &amp; missions</summary><div className="stack">
      {board && <DetailPage title="Online mission board">
        <FieldMissionBoard board={board} atMs={events.atMs} gold={profile.gold} busy={busy} submit={command} />
        {profile.adventure.run?.phase === "fight" && <button className="btn" disabled={busy || profile.adventure.run.surgeAtMs !== undefined || profile.adventure.run.elapsedMs < MANA_SURGE.chargeMs}
          onClick={() => void command({ type: "channelMana", runIndex: profile.adventure.run!.runIndex, stageIndex: profile.adventure.run!.stageIndex })}>Channel Mana</button>}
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
    </div></details>
  </>;
}

function OnlineSocial({ profileId, social, busy, mutate, missionBoard, now, gold, command, origin, openParty }: {
  profileId: string; social: SocialView; busy: boolean; mutate: Action; missionBoard?: ReturnType<typeof fieldMissionBoard>; now: number;
  gold: number; command: Command; origin: string; openParty: () => void;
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
        <p className="small">{guild.members.length} {guild.members.length === 1 ? "member" : "members"} · {number(guild.marks)} clan marks</p>
        <button className="btn block" onClick={openParty}>{raid && !raid.complete
          ? `${definition?.name} · ${raid.lobby?.players.length ?? 0}/6 online` : "Dungeon & raid"}</button>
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
    </section> : <>
      {social.invitations.length > 0 && <section className="panel stack"><h2>Invitations</h2>
        {social.invitations.map(guild => <button className="btn block" key={guild.id} disabled={busy} onClick={() => void mutate("guilds/join", { guildId: guild.id })}>Accept invitation to {guild.name}</button>)}
      </section>}
      <details className="panel world-settings"><summary>Start a clan</summary><div className="stack">
        <label>Clan name<input value={guildName} maxLength={24} onChange={e => setGuildName(e.target.value)} /></label>
        <label className="row"><input type="checkbox" checked={openClan} onChange={e => setOpenClan(e.target.checked)} />Open to anyone</label>
        <button className="btn primary block" disabled={busy || guildName.trim().length < 3} onClick={() => void mutate("guilds", { name: guildName, open: openClan })}>Create clan</button>
      </div></details>
      <ClanDirectory origin={origin} busy={busy} onJoin={guildId => void mutate("guilds/join", { guildId })} />
    </>}
  </>;
}

function PartyScreen({ account, online, busy, mutate, onSection, refresh }: {
  account: Account; online: OnlineState; busy: boolean; mutate: Action; onSection: (section: OnlineSection) => void; refresh: () => void;
}) {
  const { social, profile: { profileId, character }, events } = online;
  const raid = social.guild?.raids.find(r => r.endsAtMs > events.atMs);
  const definition = raid && social.raids.find(r => r.id === raid.raidId);
  const [tab, setTab] = useState(raid && !raid.complete ? "Raid" : "Dungeon");
  const [friend, setFriend] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const allies = [first, second];
  const partyReady = first !== second && allies.every(id => social.borrowable.some(person => person.id === id));
  return <>
    <div className="world-segments" role="group" aria-label="Party activities">
      {["Dungeon", "Raid", "Friends"].map(value =>
        <button key={value} className="btn" aria-pressed={tab === value} onClick={() => setTab(value)}>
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
      <label>Your character code<input value={profileId} readOnly onFocus={e => e.target.select()} /></label>
      <label className="row"><input type="checkbox" checked={social.borrowing} disabled={busy} onChange={e => void mutate("borrowing", { enabled: e.target.checked })} />Share my dungeon build with friends &amp; clan</label>
      {social.friendRequests.map(id => <button className="btn block" key={id} disabled={busy} onClick={() => void mutate("friends", { profileId: id, add: true })}>Accept {id.slice(0, 8)}…</button>)}
      <label>Friend character code<input value={friend} onChange={e => setFriend(e.target.value)} /></label>
      <button className="btn block" disabled={busy || !friend.trim()} onClick={() => void mutate("friends", { profileId: friend.trim(), add: true })}>Send friend request</button>
      <button className="btn block" disabled={busy || !friend.trim()} onClick={() => void mutate("friends", { profileId: friend.trim(), add: false })}>Remove friend or request</button>
    </section>}
    {tab === "Dungeon" && social.dungeons.map(dungeon => <section key={dungeon.id} className="panel stack">
      <header className="journal-heading">
        <MenuBackdrop scene="darkwood" />
        <h2>{dungeon.name}</h2>
        <span className="small gold">{dungeon.rewardGold} Gold{dungeon.guildMarks && ` · ${dungeon.guildMarks} clan marks`}</span>
      </header>
      <div className="row spread"><strong>{character.name} · Lv {character.level}</strong><span>Party {1 + allies.filter(id => social.borrowable.some(p => p.id === id)).length}/3</span></div>
      {[{ value: first, set: setFirst }, { value: second, set: setSecond }].map(({ value, set }, index) => <label key={index}>Companion {index + 1}<select value={value} onChange={e => set(e.target.value)}>
        <option value="">Choose companion</option>{social.borrowable.map(person => <option key={person.id} value={person.id} disabled={allies[1 - index] === person.id}>{person.name} · Lv {person.level} {person.classId}</option>)}
      </select></label>)}
      {social.borrowable.length < 2 && <button className="btn block" onClick={() => setTab("Friends")}>Find friends · Shared builds</button>}
      {dungeon.unlocked ? <button className="btn primary block" disabled={busy || !partyReady || dungeon.ledToday}
        onClick={() => void mutate("dungeons", { dungeonId: dungeon.id, requestId: crypto.randomUUID(), allies })}>
        {dungeon.ledToday ? "Resets at 00:00 UTC" : `Enter ${dungeon.name}`}</button>
        : <button className="btn block" onClick={() => onSection("adventure")}>Clear Greenfields online</button>}
      <details className="guide-note small"><summary>Dungeon rules</summary>
        <p>Lead once per UTC day. Bring two shared builds, even offline. Earn Gold on up to three wins a day. Marks go to the leader’s clan.</p>
      </details>
    </section>)}
  </>;
}
