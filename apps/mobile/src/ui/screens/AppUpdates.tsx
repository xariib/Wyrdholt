import { App } from "@capacitor/app";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { session } from "../../game/session";
import { AppUpdater, hasAppUpdater, type UpdateState } from "../../platform/appUpdater";
import { Sheet } from "../components/Common";
import { NavIcon } from "../components/icons";

const UPDATE_CHECK_INTERVAL = 30 * 60 * 1000;
const AUTOMATIC_RETRY_INTERVAL = 60 * 1000;

type UpdateControls = {
  state: UpdateState | null;
  busy: boolean;
  status: string;
  error: string;
  check: (automatic: boolean) => void;
  startUpdate: () => void;
};

const Updates = createContext<UpdateControls | null>(null);

export function AppUpdateGate({ children, startGame }: { children: ReactNode; startGame: () => void }) {
  const enabled = hasAppUpdater();
  const [starting, setStarting] = useState(enabled);
  const [state, setState] = useState<UpdateState | null>(null);
  const [phase, setPhase] = useState<"check" | "download" | "install" | null>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const working = useRef(false);
  const started = useRef(false);
  const lastCheck = useRef<number | null>(null);
  const lastAttempt = useRef<number | null>(null);

  const updateState = useCallback((next: UpdateState) => {
    session.setUpdateRequired(next.supported && next.available);
    setState(next);
  }, []);

  const check = useCallback((automatic: boolean) => {
    const now = Date.now();
    const recent = (at: number | null, interval: number) => at !== null && now >= at && now - at < interval;
    if (working.current || (automatic && (recent(lastCheck.current, UPDATE_CHECK_INTERVAL)
      || recent(lastAttempt.current, AUTOMATIC_RETRY_INTERVAL)))) return;
    working.current = true;
    lastAttempt.current = now;
    setError("");
    setNotice("");
    setPhase("check");
    void (async () => {
      try {
        const current = await AppUpdater.getState();
        updateState(current);
        if (current.supported) updateState(await AppUpdater.check());
        lastCheck.current = Date.now();
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "The update service could not be reached. Try again.");
      } finally {
        working.current = false;
        setStarting(false);
        setPhase(null);
      }
    })();
  }, [updateState]);

  useEffect(() => {
    if (!enabled) return;
    const refresh = () => check(true);
    refresh();
    const resume = App.addListener("resume", refresh).catch(() => null);
    const progress = AppUpdater.addListener("progress", ({ received, total }) => {
      if (total > 0) setPercent(Math.min(100, Math.floor(received * 100 / total)));
    }).catch(() => null);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, UPDATE_CHECK_INTERVAL);
    return () => {
      window.clearInterval(timer);
      void resume.then(handle => handle?.remove()).catch(() => {});
      void progress.then(handle => handle?.remove()).catch(() => {});
    };
  }, [check, enabled]);

  const required = Boolean(state?.supported && state.available);
  useEffect(() => {
    if (starting || required || started.current) return;
    started.current = true;
    startGame();
  }, [starting, required, startGame]);

  const startUpdate = () => {
    if (working.current || !state?.available) return;
    working.current = true;
    setError("");
    setNotice("");
    setPercent(0);
    setPhase(state.ready ? "install" : "download");
    void (async () => {
      try {
        if (session.profile && session.getSnapshot().save.gate.mode === "writable") {
          const saved = await session.saveNow();
          if (saved.status !== "saved") throw new Error("Your adventure could not be saved. Try again before installing.");
        }
        if (!state.ready) {
          const downloaded = await AppUpdater.download();
          updateState(downloaded);
          if (!downloaded.ready) throw new Error("The download did not finish. Try again.");
        }
        setPhase("install");
        await AppUpdater.install();
        setNotice("Tap Install update when you’re ready to confirm in Android.");
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "The update could not be completed. Try again.");
        try { updateState(await AppUpdater.getState()); } catch { /* Keep the known update available for retry. */ }
      } finally {
        working.current = false;
        setPhase(null);
      }
    })();
  };

  const status = phase === "check" ? "Checking for updates…"
    : phase === "download" ? (percent === 100 ? "Verifying update…" : `Downloading update… ${percent}%`)
    : phase === "install" ? "Confirm the update in Android."
    : notice || (required ? `Install version ${state?.version} to continue playing.`
      : state && !state.supported ? "Updates are available in the release-signed Android build."
      : state && !error ? (state.published ? "Wyrdholt is up to date." : "No Android release has been published yet.") : "");

  const controls = { state, busy: phase !== null, status, error, check, startUpdate };
  if (required) return <div className="app immersive">
    <main className="center-screen" aria-labelledby="required-update-title">
      <section className="panel stack">
        <h2 id="required-update-title">Update available</h2>
        <UpdateActions {...controls} required />
      </section>
    </main>
  </div>;
  if (starting) return <div className="app immersive">
    <main className="center-screen" role="status" aria-busy="true">
      <div className="spinner" />
      <p>Checking for updates…</p>
    </main>
  </div>;

  return <Updates.Provider value={enabled ? controls : null}>{children}</Updates.Provider>;
}

function UpdateActions({ state, busy, status, error, check, startUpdate, required = false }: UpdateControls & { required?: boolean }) {
  return <>
    {state && <p className="small muted">Installed version {state.currentVersion}</p>}
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    {required && <button className="btn primary block" disabled={busy} onClick={startUpdate}>{state?.ready ? "Install update" : "Download update"}</button>}
    {state?.supported !== false && <button className="btn block" disabled={busy} onClick={() => check(false)}>Check for updates</button>}
  </>;
}

export function AppUpdates({ menuOpen }: { menuOpen: boolean }) {
  const controls = useContext(Updates);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!menuOpen) setOpen(false); }, [menuOpen]);
  if (!controls || !menuOpen) return null;
  return <>
    <button className="btn block menu-link" onClick={() => setOpen(true)}><NavIcon name="update" />App updates{controls.state && <small>{controls.state.currentVersion}</small>}</button>
    {open && <Sheet label="App updates" onClose={() => setOpen(false)}>
      <div className="row spread">
        <h2>App updates</h2>
        <button className="btn small ghost sheet-close" aria-label="Close app updates" onClick={() => setOpen(false)}>×</button>
      </div>
      <UpdateActions {...controls} />
      {controls.state?.supported && <p className="small muted">Wyrdholt checks at startup. When an update is available, download it and confirm the installation in Android to continue your adventure.</p>}
    </Sheet>}
  </>;
}
