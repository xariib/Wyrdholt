import { activeBossAttempt } from "@emberbound/game-core";
import { BeaconDestination } from "./ui/components/BeaconLink";
import { Beacons } from "./ui/screens/Beacons";
import type { LabBuild } from "@emberbound/game-core";
import { Legends, LegendSeal } from "./ui/screens/Legends";
import { legendView } from "@emberbound/game-core";
import { BuildLab } from "./ui/screens/BuildLab";
import { ElderArms } from "./ui/screens/ElderArms";
import { Library } from "./ui/screens/Library";
import { Village } from "./ui/village/Village";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { registerBackAction } from "./platform/backNavigation";
import { session } from "./game/session";
import { retryTarget } from "./game/attempts";
import { DEV_TOOLS } from "./platform/device";
import { localAndroid, onlinePlayEnabled as ONLINE_PLAY_ENABLED } from "./platform/onlineMode";
import { Busy, Header, ToastView } from "./ui/components/Common";
import { NavIcon } from "./ui/components/icons";
import { TabIcon, type NavTab } from "./ui/components/TabIcon";
import { MenuBackdrop } from "./ui/components/MenuArt";
import { DebugPanel, PerfOverlay } from "./ui/debug/DebugPanel";
import { equippedStyle } from "./ui/components/Collection";
import { GearDestination, TrackedItem } from "./ui/components/GearSources";
import { gearAttention, slotViews, totalNew } from "./ui/gearModel";
import { useUi } from "./ui/hooks";
import { readySkillCount, readySkillsLabel } from "./ui/skillTreeModel";
import { OfflineOverlay, RunResultOverlay } from "./ui/overlays/Overlays";
import { AdventureScreen } from "./ui/screens/Adventure";
import { ChallengesScreen, sectionForBoss, type ChallengeSection } from "./ui/screens/Challenges";
import { CharacterScreen } from "./ui/screens/Character";
import { CreateCharacterScreen } from "./ui/screens/CreateCharacter";
import { GearScreen, type GearFocus } from "./ui/screens/Gear";
import { OnlineScreen, SocialLinks, type OnlineSection } from "./ui/screens/Online";
import { CloudMenuButton } from "./ui/screens/CloudSave";
import { EncyclopediaScreen } from "./ui/screens/Encyclopedia";
import { AppUpdates } from "./ui/screens/AppUpdates";
import { AdventureAudio, SoundToggle } from "./ui/components/AdventureAudio";
import { BattleEffects } from "./ui/components/BattleEffects";
import { UniqueEncounterScreen } from "./ui/screens/UniqueEncounter";
import { SaveRecoveryScreen } from "./ui/screens/SaveRecovery";
import { ResetSave } from "./ui/screens/ResetSave";

type Tab = NavTab | "encyclopedia" | "encounter" | "beacons" | "village" | "library" | "elder" | "lab" | "legends";

const TABS: { id: NavTab; label: string }[] = [
  { id: "character", label: "Character" },
  { id: "gear", label: "Gear" },
  { id: "adventure", label: "Adventure" },
  { id: "challenges", label: "Challenges" },
  { id: "menu", label: "Menu" },
];

function readOverlayPref(): boolean {
  try {
    return localStorage.getItem("ember.perfOverlay") === "1";
  } catch {
    return false;
  }
}

export function App() {
  const ui = useUi();
  const [tab, showTab] = useState<Tab>("adventure");
  const [beaconZone, setBeaconZone] = useState<string>();
  const [dailyReplay, setDailyReplay] = useState(false);
  const routes = useRef<Tab[]>(["adventure"]);
  const shell = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef(new Map<Tab, number>());
  const rememberScroll = useCallback(() => {
    const screen = shell.current?.querySelector<HTMLElement>("main.screen:not([hidden])");
    if (screen) scrollPositions.current.set(routes.current.at(-1)!, screen.scrollTop);
  }, []);
  const setTab = useCallback((next: Tab) => {
    if (routes.current.at(-1) === next) {
      shell.current?.querySelector("main.screen:not([hidden])")?.scrollTo(0, 0);
      return;
    }
    rememberScroll();
    routes.current = [...routes.current.slice(-31), next];
    showTab(next);
  }, [rememberScroll]);
  const [labPlan,setLabPlan]=useState<LabBuild>();
  function openLab(plan?:LabBuild) {
    setLabPlan(plan);
    scrollPositions.current.delete("lab");
    setTab("lab");
  }
  const goBack = useCallback(() => {
    if (routes.current.length <= 1) return false;
    rememberScroll();
    routes.current.pop();
    showTab(routes.current.at(-1)!);
    return true;
  }, [rememberScroll]);
  useLayoutEffect(() => {
    shell.current?.querySelector("main.screen:not([hidden])")?.scrollTo(0, scrollPositions.current.get(tab) ?? 0);
  }, [tab]);
  const [onlineOpen, setOnlineOpen] = useState<OnlineSection | null>(null);
  const [debugOpen, setDebugOpen] = useState(false);
  const [challengeSections, setChallengeSections] = useState<ChallengeSection[]>(["boss"]);
  const [overlay, setOverlayState] = useState(readOverlayPref);
  const [regionPreview,previewRegion] = useState<string>();
  const [collection, setCollection] = useState(false);
  function openBook(fromVillage: boolean, region?: string) {
    setCollection(fromVillage);
    previewRegion(region);
    scrollPositions.current.delete("encyclopedia");
    setTab("encyclopedia");
  }
  const [gearFocus, setGearFocus] = useState<GearFocus | "new" | "inventory" | null>(null);
  const clearFocus = useCallback(() => setGearFocus(null), []);
  // The save gate can retain an untrusted profile solely for recovery. Only a
  // live, writable character may trigger scene navigation.
  const liveProfile = ui.phase === "playing" && ui.save.gate.mode === "writable" ? ui.profile : null;
  const encounter = liveProfile?.uniqueEncounters;
  const owner = `${liveProfile?.masterSeed}/${liveProfile?.createdAtWallMs}`;
  const arriving = encounter?.active;
  const arrival = arriving ? `${owner}/${arriving.occurrenceId}` : null;
  const fighting = Boolean(encounter?.active);
  const resolved = encounter?.lastResult ? `${owner}/${encounter.lastResult.occurrenceId}` : null;
  const seen = useRef<string | null>(null);
  const returnToAdventure = useCallback(() => {
    routes.current = ["adventure"];
    showTab("adventure");
  }, []);
  useLayoutEffect(() => {
    if (ui.phase !== "playing" || onlineOpen) return;
    const finishedWhileAway = seen.current !== null && seen.current === resolved;
    seen.current = arrival;
    if (!arrival && !finishedWhileAway) return;
    setDebugOpen(false);
    setTab("encounter");
  }, [arrival, fighting, resolved, ui.phase, onlineOpen, setTab]);

  useEffect(() => registerBackAction(() => {
    if (onlineOpen) {
      setOnlineOpen(null);
      return true;
    }
    if (fighting) return true;
    if (routes.current.at(-1) === "encounter") {
      returnToAdventure(); return true;
    }
    return goBack();
  }), [fighting, goBack, onlineOpen, returnToAdventure]);

  const setOverlay = (value: boolean) => {
    setOverlayState(value);
    try {
      localStorage.setItem("ember.perfOverlay", value ? "1" : "0");
    } catch {
      /* per-viewer convenience only */
    }
  };

  // A retained profile is a paused observation, never permission to render/play.
  if (ui.phase === "storage-blocked" || ui.save.gate.mode === "blocked") {
    return <div className="app immersive"><SaveRecoveryScreen /></div>;
  }
  if (ui.phase === "loading" || ui.save.gate.mode === "uninspected") {
    return (
      <div className="app immersive">
        <div className="center-screen" role="status" aria-label="Checking saved adventure" aria-busy="true">
          <div className="spinner" />
        </div>
      </div>
    );
  }
  if (ui.phase === "error") {
    return (
      <div className="app immersive">
        <div className="center-screen">
          <h2>Something went wrong</h2>
          <div className="small muted">Your adventure is paused. Check the saved adventure before continuing.</div>
          <SaveRecoveryScreen />
        </div>
      </div>
    );
  }
  if (ONLINE_PLAY_ENABLED && onlineOpen) return <div className={"app immersive" + (onlineOpen === "clan" ? " clan-shell" : "")}><OnlineScreen section={onlineOpen}
    onSection={setOnlineOpen} profile={liveProfile ?? undefined} onBack={() => setOnlineOpen(null)}
    onRestored={() => {
      scrollPositions.current.clear();
      setGearFocus(null);
      setChallengeSections(["boss"]);
      returnToAdventure();
      setOnlineOpen(null);
    }} /></div>;
  if (ui.phase === "create" || !ui.profile) {
    if (ui.save.gate.mode !== "verified-empty" || !ui.save.gate.canCreate) {
      return <div className="app immersive"><SaveRecoveryScreen /></div>;
    }
    return (
      <div className="app immersive">
        <CreateCharacterScreen onOnline={ONLINE_PLAY_ENABLED ? () => setOnlineOpen("account") : undefined} />
      </div>
    );
  }

  const { profile, runResult } = ui;
  const newCount = runResult ? totalNew(profile, session.content) : 0;
  const gearSlots = slotViews(profile, session.content);
  const gearBadge = gearAttention(profile, session.content, DEV_TOOLS, gearSlots);
  const readySkills = readySkillCount(profile, session.content);
  const retry = activeBossAttempt(profile) ? null : retryTarget(profile, session.content);
  const openGear = (focus: GearFocus | "new" | "inventory" | null) => {
    setGearFocus(focus);
    setTab("gear");
  };
  const retryPush = async (zoneId: string) => {
    if (!(await session.changeActivity("startPush", zoneId)).ok) return;
    session.dismissOffline();
    setGearFocus(null);
    setTab("adventure");
  };
  const retryAction: ReactNode = retry && (
    <button className="btn primary block" onClick={() => retryPush(retry.zoneId)}>
      Retry {session.content.zone(retry.zoneId).name}
    </button>
  );

  if ((encounter?.active || tab === "encounter") && (encounter?.active || encounter?.lastResult)) {
    return <div ref={shell} className="app immersive">
      <Header profile={profile} />
      <UniqueEncounterScreen profile={profile} onReturn={returnToAdventure} />
      {ui.busy && <Busy text={ui.busy} />}
      <ToastView toast={ui.toast} inEncounter />
    </div>;
  }

  return (
    <BeaconDestination.Provider value={target => {
      if (runResult) {
        session.dismissRunResult();
        if (ui.toast?.tone === "info") session.clearToast(ui.toast.id);
      }
      setBeaconZone(target);
      scrollPositions.current.delete("beacons");
      setTab("beacons");
    }}>
    <GearDestination.Provider value={{ compare: (slot, baseId, instanceId) => openGear({ slot, baseId, instanceId }), go: (item, zoneId) => {
      const source=item.signature?.source;
      if (item.dungeonId && ONLINE_PLAY_ENABLED) {
        setTab("menu");
        setOnlineOpen("party");
      } else if (item.ancient || item.pathId || item.huntId || (source && session.content.soloBosses.has(source))) {
        setChallengeSections([item.ancient || item.pathId ? "paths" : sectionForBoss(item.huntId??source!)]);
        scrollPositions.current.delete("challenges");
        setTab("challenges");
      } else {
        const id = zoneId ?? item.uniqueZoneId ?? source;
        openBook(false, id ? session.content.zones.get(id)?.name ?? "" : "");
      }
    }}}>
    <div ref={shell} className={`app immersive${tab === "adventure" ? " adventure-active" : ""}`} data-screen={tab}>
      <AdventureAudio active={tab === "adventure" && !debugOpen && !ui.offline && !runResult && !dailyReplay}
        zone={equippedStyle(profile,"music") ? undefined : profile.adventure.zoneId} />
      <Header profile={profile} {...(DEV_TOOLS ? { onDebug: () => setDebugOpen(true) } : {})}
        onVillage={tab === "adventure" ? () => setTab("village") : undefined} />
      {tab === "adventure" && ONLINE_PLAY_ENABLED && <SocialLinks onOpen={setOnlineOpen} />}
      {tab !== "beacons" && tab !== "village" && <main className="screen adventure-screen" hidden={tab !== "adventure"}>
        <AdventureScreen profile={profile} active={tab === "adventure" && !debugOpen}
          onLegends={()=>setTab("legends")} onLibrary={()=>setTab("library")} dailyReplay={dailyReplay} onDailyReplay={setDailyReplay} onChallenges={section => {
          const attempt = activeBossAttempt(profile);
          setChallengeSections([section ?? (attempt ? sectionForBoss(attempt.record.encounter.bossId) : "boss")]);
          scrollPositions.current.delete("challenges");
          setTab("challenges");
        }}
          pastStage={ui.toast?.pastStage}
          milestone={ui.toast?.milestone ? ui.toast : null}
          onGear={openGear} onTrain={() => setTab("character")} onBook={() => openBook(true)}
          retryZoneId={retry?.zoneId} />
      </main>}
      {tab === "beacons" && <Beacons key={owner} profile={profile} initial={beaconZone} onClose={goBack}
        selectZone={setBeaconZone} onAdventure={returnToAdventure} onGear={() => openGear("inventory")} />}
      {tab === "village" && <Village key={owner} profile={profile} onBack={goBack}
        active={!ui.offline && !runResult && !debugOpen}
        onClan={() => setOnlineOpen("clan")} onAdventure={returnToAdventure}
        onCompare={(slot, baseId, instanceId) => openGear({ slot, baseId, instanceId })}
        onBook={() => openBook(true)}
        onChallenge={destination => {
          setChallengeSections([destination === "hunt" ? "hunts" : "boss"]);
          scrollPositions.current.delete("challenges");
          setTab("challenges");
        }} />}
      {tab==="legends" && <main className="screen"><Legends profile={profile} active={!ui.offline && !debugOpen && !runResult}/></main>}
      {tab==="lab" && <main className="screen"><BuildLab profile={profile} active={!ui.offline && !debugOpen && !runResult} {...(labPlan && {initialBuild:labPlan})}/></main>}
      {tab==="elder" && <main className="screen"><ElderArms profile={profile} onLab={openLab} active={!ui.offline && !debugOpen && !runResult}/></main>}
      {tab==="library" && <main className="screen"><Library profile={profile} active={!ui.offline && !debugOpen && !runResult}/></main>}
      {tab === "character" && (
        <main className="screen character-screen">
          <CharacterScreen profile={profile} />
        </main>
      )}
      {tab === "gear" && (
        <main className="screen gear-screen">
          <GearScreen onLab={()=>openLab()} slots={gearSlots} key={profile.character.activeClassId} profile={profile} focus={gearFocus} onFocusHandled={clearFocus}
            retryAction={ui.offline || runResult ? null : retryAction} />
        </main>
      )}
      {tab === "challenges" && (
        <main className="screen">
          <ChallengesScreen onLab={()=>openLab()} profile={profile} active={!debugOpen} onReviewGear={() => openGear(null)}
            sections={challengeSections} setSections={setChallengeSections} />
        </main>
      )}
      <main className="screen menu-screen" aria-labelledby="menu-title" hidden={tab !== "menu"}>
        <section className="panel stack">
          <h2 id="menu-title">Menu</h2><TrackedItem profile={profile}/>
          <button className="btn block menu-encyclopedia" onClick={()=>setTab("library")}>
            <MenuBackdrop scene="archive" /><NavIcon name="book" /><b>The Grand Library</b>
          </button>
          <button className="btn block menu-encyclopedia" onClick={()=>setTab("elder")}>
            <MenuBackdrop scene="archive" /><NavIcon name="skills" /><b>Elder Arms</b>
          </button>
          <button className="btn block menu-encyclopedia" onClick={()=>setTab("legends")}>
            <MenuBackdrop scene="greenfields"/><LegendSeal id={legendView(profile).id??0}/>
            <b>Legendary Encounters{legendView(profile).pending>0?" · "+legendView(profile).pending:""}</b>
          </button>
          <button className="btn block menu-encyclopedia village-entry" onClick={() => setTab("village")}>
            <MenuBackdrop scene="greenfields" />
            <NavIcon name="clan" />
            <b>Village</b>
          </button>
          {ONLINE_PLAY_ENABLED && <SocialLinks onOpen={setOnlineOpen} />}
          <button className="btn block menu-encyclopedia" onClick={() => openBook(false)}>
            <MenuBackdrop scene="archive" />
            <NavIcon name="book" />
            <b>Encyclopedia</b>
          </button>
        </section>
        <section className="panel stack" aria-label="Save settings">
          <div className="row spread menu-save-title">
            <h3>Save &amp; updates</h3>
            <span className="small muted">Autosave{ui.save.lastSavedWallMs != null &&
              <> · <time dateTime={new Date(ui.save.lastSavedWallMs).toISOString()}>{new Date(ui.save.lastSavedWallMs).toLocaleTimeString()}</time></>}</span>
          </div>
          {ONLINE_PLAY_ENABLED ? <CloudMenuButton open={() => setOnlineOpen("account")} />
            : localAndroid ? <div><strong>Cloud save · Offline</strong>
              <p className="small muted">This local test build saves on your device. Cloud sync is paused.</p></div>
            : <p className="small muted">Cloud saves are unavailable.</p>}
          <AppUpdates menuOpen={tab === "menu"} />
        </section>
        <SoundToggle />
        {tab === "menu" && <BattleEffects />}
        {tab === "menu" && ui.save.gate.canReset && <ResetSave name={profile.character.name} onReset={() => {
          scrollPositions.current.clear();
          setGearFocus(null);
          setChallengeSections(["boss"]);
          returnToAdventure();
        }} />}
      </main>
      {tab === "encyclopedia" && <EncyclopediaScreen key={regionPreview ?? (collection ? "collection" : "index")} collection={collection} region={regionPreview} profile={profile} onBack={goBack}
        onFarm={async zoneId => { if ((await session.changeActivity("startFarm", zoneId)).ok) setTab("adventure"); }} />}

      <nav className="nav" aria-label="Game navigation">
        {TABS.map(({ id, label }) => {
          const current = tab === id || (id === "menu" && (tab === "encyclopedia" || tab === "village" || tab === "library" || tab === "elder" || tab === "lab" || tab === "legends" || tab === "beacons"));
          const showSkillBadge = id === "character" && readySkills > 0;
          return (
            <button key={id} className={`nav-btn ${id === "adventure" ? "nav-adventure" : ""}${current ? " active" : ""}`}
              data-loot-target={id === "gear" ? "gear" : undefined}
              aria-current={current ? "page" : undefined} aria-describedby={showSkillBadge ? "nav-skills-ready" : id === "gear" && gearBadge ? "nav-gear-ready" : undefined}
              onClick={() => {
                if (id==="gear" && gearBadge?.kind==="upgrade") scrollPositions.current.delete("gear");
                if (id==="menu" && tab==="encyclopedia") goBack(); else setTab(id);
              }}>
              <span className="nav-icon" aria-hidden="true"><TabIcon name={id} /></span>
              <span className="nav-label">{label}</span>
              {id === "gear" && gearBadge && <>
                <span className={`nav-badge gear-${gearBadge.kind}`} aria-hidden="true">{gearBadge.kind === "upgrade" ? <span title={gearBadge.mark}>↑</span> : <NavIcon name="forge" />}</span>
                <span id="nav-gear-ready" hidden>{gearBadge.label}</span>
              </>}
              {showSkillBadge && <>
                <span className="nav-badge" aria-hidden="true">{readySkills}</span>
                <span id="nav-skills-ready" hidden>{readySkillsLabel(readySkills)} to learn</span>
              </>}
            </button>
          );
        })}
      </nav>

      {ui.offline && (
        <OfflineOverlay data={ui.offline} retryZone={retry?.zoneId} onRetry={retryPush} onReview={focus => {
          session.dismissRunResult();
          session.dismissOffline();
          openGear(focus);
        }} onChallenge={id => { setChallengeSections([sectionForBoss(id)]); setTab("challenges"); }} />
      )}
      {!ui.offline && runResult && (
        <RunResultOverlay result={runResult} profile={profile} newCount={newCount}
          onReview={openGear} onRetry={() => retryPush(runResult.zoneId)} />
      )}
      {ui.busy && <Busy text={ui.busy} />}
      {debugOpen && <DebugPanel onClose={() => setDebugOpen(false)} overlay={overlay} setOverlay={setOverlay} />}
      {DEV_TOOLS && overlay && <PerfOverlay />}
      <ToastView toast={ui.toast} inAdventure={tab === "adventure" && !activeBossAttempt(profile)}
        kingReceipt={tab === "challenges" && challengeSections.at(-1) === "boss" && !profile.ashenKing?.active} />
    </div>
    </GearDestination.Provider>
    </BeaconDestination.Provider>
  );
}
