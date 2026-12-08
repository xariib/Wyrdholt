import { activeBossAttempt } from "@emberbound/game-core";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { registerBackAction } from "./platform/backNavigation";
import { session } from "./game/session";
import { retryTarget } from "./game/attempts";
import { DEV_TOOLS } from "./platform/device";
import { Busy, Header, ToastView } from "./ui/components/Common";
import { NavIcon } from "./ui/components/icons";
import { MenuBackdrop } from "./ui/components/MenuArt";
import { DebugPanel, PerfOverlay } from "./ui/debug/DebugPanel";
import { totalNew } from "./ui/gearModel";
import { useUi } from "./ui/hooks";
import { readySkillCount, readySkillsLabel } from "./ui/skillTreeModel";
import { OfflineOverlay, RunResultOverlay } from "./ui/overlays/Overlays";
import { AdventureScreen } from "./ui/screens/Adventure";
import { ChallengesScreen, sectionForBoss, type ChallengeSection } from "./ui/screens/Challenges";
import { CharacterScreen } from "./ui/screens/Character";
import { CreateCharacterScreen } from "./ui/screens/CreateCharacter";
import { GearScreen, type GearFocus } from "./ui/screens/Gear";
import { OnlineScreen } from "./ui/screens/Online";
import { EncyclopediaScreen } from "./ui/screens/Encyclopedia";
import { AppUpdates } from "./ui/screens/AppUpdates";
import { UniqueEncounterScreen } from "./ui/screens/UniqueEncounter";
import { SaveRecoveryScreen } from "./ui/screens/SaveRecovery";
import { ResetSave } from "./ui/screens/ResetSave";

type NavTab = "adventure" | "character" | "gear" | "challenges" | "menu";
type Tab = NavTab | "encyclopedia" | "encounter";

const ONLINE_PLAY_ENABLED = import.meta.env.VITE_WYRDHOLT_ONLINE_PLAY === "true";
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
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [challengeSections, setChallengeSections] = useState<ChallengeSection[]>(["boss"]);
  const [overlay, setOverlayState] = useState(readOverlayPref);
  const [gearFocus, setGearFocus] = useState<GearFocus | "new" | null>(null);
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
      setOnlineOpen(false);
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
  if (ONLINE_PLAY_ENABLED && onlineOpen) return <div className="app immersive"><OnlineScreen onBack={() => setOnlineOpen(false)} /></div>;
  if (ui.phase === "create" || !ui.profile) {
    if (ui.save.gate.mode !== "verified-empty" || !ui.save.gate.canCreate) {
      return <div className="app immersive"><SaveRecoveryScreen /></div>;
    }
    return (
      <div className="app immersive">
        <CreateCharacterScreen onOnline={ONLINE_PLAY_ENABLED ? () => setOnlineOpen(true) : undefined} />
      </div>
    );
  }

  const { profile, runResult } = ui;
  const newCount = totalNew(profile, session.content);
  const readySkills = readySkillCount(profile, session.content);
  const retry = activeBossAttempt(profile) ? null : retryTarget(profile, session.content);
  const openGear = (focus: GearFocus | "new" | null) => {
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
      <ToastView toast={ui.toast} />
    </div>;
  }

  return (
    <div ref={shell} className={`app immersive${tab === "adventure" ? " adventure-active" : ""}`} data-screen={tab}>
      <Header profile={profile} {...(DEV_TOOLS ? { onDebug: () => setDebugOpen(true) } : {})} />
      <main className="screen adventure-screen" hidden={tab !== "adventure"}>
        <AdventureScreen profile={profile} active={tab === "adventure" && !debugOpen} onChallenges={() => {
          const attempt = activeBossAttempt(profile);
          setChallengeSections([attempt ? sectionForBoss(attempt.record.encounter.bossId) : "boss"]);
          setTab("challenges");
        }}
          onRifts={() => { setChallengeSections(["rifts"]); setTab("challenges"); }} retryZoneId={retry?.zoneId} nextAttempt={retry && !ui.runResult && !ui.offline && (
          <section className="panel stack" aria-label="Next attempt">
            <div className="panel-title">Next attempt</div>
            <p className="small muted">Last Push: {session.content.zone(retry.zoneId).name} · stage {retry.stage}</p>
            {newCount > 0 && <button className="btn block" onClick={() => openGear("new")}>Review new gear ({newCount})</button>}
          </section>
        )} />
      </main>
      {tab === "character" && (
        <main className="screen character-screen">
          <CharacterScreen profile={profile} />
        </main>
      )}
      {tab === "gear" && (
        <main className="screen gear-screen">
          <GearScreen key={profile.character.activeClassId} profile={profile} focus={gearFocus} onFocusHandled={clearFocus}
            retryAction={ui.offline || runResult ? null : retryAction} />
        </main>
      )}
      {tab === "challenges" && (
        <main className="screen">
          <ChallengesScreen profile={profile} active={!debugOpen} onReviewGear={() => openGear(null)}
            sections={challengeSections} setSections={setChallengeSections} />
        </main>
      )}
      <main className="screen menu-screen" aria-labelledby="menu-title" hidden={tab !== "menu"}>
        <section className="panel stack">
          <h2 id="menu-title">Menu</h2>
          <button className="btn block menu-encyclopedia" onClick={() => setTab("encyclopedia")}>
            <MenuBackdrop scene="archive" />
            <NavIcon name="book" />
            <span><b>Encyclopedia</b><small>Game rules, classes, gear and enemies</small></span>
          </button>
        </section>
        <section className="panel stack" aria-label="Save settings">
          <h3>Save &amp; updates</h3>
          <AppUpdates menuOpen={tab === "menu"} />
          <p className="small">Your adventure saves automatically on this device.{ui.save.lastSavedWallMs != null &&
            <> Last saved <time dateTime={new Date(ui.save.lastSavedWallMs).toISOString()}>{new Date(ui.save.lastSavedWallMs).toLocaleTimeString()}</time>.</>}</p>
          {ONLINE_PLAY_ENABLED ? <button className="btn block" onClick={() => setOnlineOpen(true)}>Open online adventure</button>
            : <p className="small muted">Cloud saves are unavailable.</p>}
        </section>
        {tab === "menu" && ui.save.gate.canReset && <ResetSave name={profile.character.name} onReset={() => {
          scrollPositions.current.clear();
          setGearFocus(null);
          setChallengeSections(["boss"]);
          returnToAdventure();
        }} />}
      </main>
      {tab === "encyclopedia" && <EncyclopediaScreen profile={profile} onBack={goBack}
        onFarm={async zoneId => { if ((await session.changeActivity("startFarm", zoneId)).ok) setTab("adventure"); }} />}

      <nav className="nav" aria-label="Game navigation">
        {TABS.map(({ id, label }) => {
          const current = tab === id || (id === "menu" && tab === "encyclopedia");
          const showSkillBadge = id === "character" && readySkills > 0;
          return (
            <button key={id} className={`nav-btn ${id === "adventure" ? "nav-adventure" : ""}${current ? " active" : ""}`}
              aria-current={current ? "page" : undefined} aria-describedby={showSkillBadge ? "nav-skills-ready" : undefined}
              onClick={() => id === "menu" && tab === "encyclopedia" ? goBack() : setTab(id)}>
              <span className="nav-icon" aria-hidden="true"><NavIcon name={id} /></span>
              <span className="nav-label">{label}</span>
              {id === "gear" && newCount > 0 && <span className="nav-badge" aria-hidden="true">{newCount > 99 ? "99+" : newCount}</span>}
              {showSkillBadge && <>
                <span className="nav-badge" aria-hidden="true">{readySkills}</span>
                <span id="nav-skills-ready" hidden>{readySkillsLabel(readySkills)} to learn</span>
              </>}
            </button>
          );
        })}
      </nav>

      {ui.offline && (
        <OfflineOverlay data={ui.offline} onChallenge={id => { setChallengeSections([sectionForBoss(id)]); setTab("challenges"); }} />
      )}
      {!ui.offline && runResult && (
        <RunResultOverlay result={runResult} profile={profile} newCount={newCount}
          onReview={openGear} onRetry={() => retryPush(runResult.zoneId)} />
      )}
      {ui.busy && <Busy text={ui.busy} />}
      {debugOpen && <DebugPanel onClose={() => setDebugOpen(false)} overlay={overlay} setOverlay={setOverlay} />}
      {DEV_TOOLS && overlay && <PerfOverlay />}
      <ToastView toast={ui.toast} />
    </div>
  );
}
