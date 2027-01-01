import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { session } from "../../game/session";
import { AppUpdater, hasAppUpdater, type UpdateState } from "../../platform/appUpdater";
import { BUILD_ID } from "../../platform/device";
import { phoneTest } from "../../platform/onlineAccount";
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
  startUpdate: (signal?: AbortSignal) => void;
};

const Updates = createContext<UpdateControls | null>(null);

function requiredRelease(state: UpdateState | null) {
  return Boolean(state?.supported && state.available && !state.local);
}

async function saveLocalAdventure(profile: typeof session.profile) {
  const ready = () => profile && session.profile === profile && !document.hidden &&
    session.getSnapshot().phase === "playing" && session.getSnapshot().save.gate.mode === "writable";
  if (!ready()) throw new Error("Wait for your adventure to finish saving, then try again.");
  const saved = await session.saveNow();
  if (saved.status !== "saved" || session.getSnapshot().save.mainHash !== saved.mainHash || !ready()) {
    throw new Error("Save not confirmed. Check your save and try again.");
  }
}

export function AppUpdateGate({ children, startGame }: { children: ReactNode; startGame: () => void }) {
  const enabled = hasAppUpdater();
  const [starting, setStarting] = useState(enabled);
  const [state, setState] = useState<UpdateState | null>(null);
  const [phase, setPhase] = useState<"check" | "download" | "install" | null>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const working = useRef(false);
  const local = useRef(false);
  const started = useRef(false);
  const lastCheck = useRef<number | null>(null);
  const lastAttempt = useRef<number | null>(null);

  const updateState = useCallback((next: UpdateState) => {
    // A missing pairing in the native build must never select the official
    // update service or apply its cached mandatory gate to a local adventure.
    if (import.meta.env.VITE_WYRDHOLT_LOCAL_ANDROID === "true" && !next.local) {
      local.current = true;
      throw new Error("Local PC pairing is missing. Check the Android build on your PC.");
    }
    local.current = !!next.local;
    session.setUpdateRequired(requiredRelease(next));
    setState(next);
  }, []);

  const check = useCallback((automatic: boolean) => {
    const now = Date.now();
    const recent = (at: number | null, interval: number) => at !== null && now >= at && now - at < interval;
    if (working.current || (automatic && (local.current || recent(lastCheck.current, UPDATE_CHECK_INTERVAL)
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
        if (current.supported && (!automatic || !current.local)) {
          const checked = await AppUpdater.check();
          updateState(checked);
          if (checked.local && !checked.available) {
            setNotice(checked.published ? "Wyrdholt is up to date." : "No local update is ready on your PC.");
          }
        }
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

  const required = requiredRelease(state);
  useEffect(() => {
    if (starting || required || started.current) return;
    started.current = true;
    startGame();
  }, [starting, required, startGame]);

  const startUpdate = (signal?: AbortSignal) => {
    if (working.current || !state?.available) return;
    working.current = true;
    setError("");
    setNotice("");
    setPercent(0);
    setPhase(state.ready ? "install" : "download");
    void (async () => {
      try {
        const profile = session.profile;
        if (state.local) {
          await saveLocalAdventure(profile);
          if (signal?.aborted) return;
        } else if (session.profile && session.getSnapshot().save.gate.mode === "writable") {
          const saved = await session.saveNow();
          if (saved.status !== "saved") throw new Error("Your adventure could not be saved. Try again before installing.");
        }
        if (!state.ready) {
          const downloaded = await AppUpdater.download();
          updateState(downloaded);
          if (!downloaded.ready) throw new Error("The download did not finish. Try again.");
          // A local download does not stop play. Keep the verified file for a
          // later tap if the player left the sheet, or re-save before handoff.
          if (state.local) {
            if (signal?.aborted || document.hidden) return;
            await saveLocalAdventure(profile);
            if (signal?.aborted) return;
          }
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
      : state?.local ? (state.available ? `Version ${state.version} ${state.ready ? "ready to install" : "available"}.` : "")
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
    {state?.local && <p className="small muted">Local updates · Connect to the same Wi-Fi as your PC. Cloud sync is offline.</p>}
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    {(required || (state?.local && state.supported && state.available)) &&
      <button className="btn primary block" disabled={busy} onClick={() => startUpdate()}>{state?.ready ? "Install update" : "Download update"}</button>}
    {state?.supported !== false && <button className="btn block" disabled={busy} onClick={() => check(false)}>Check for updates</button>}
  </>;
}

async function localBuild(signal: AbortSignal) {
  const options: RequestInit = { cache: "no-store", mode: "same-origin", credentials: "omit", redirect: "error", signal };
  const response = await fetch("/phone-build.json", options);
  if (!response.ok) throw Error();
  const manifest = await response.json();
  if (manifest?.format !== "wyrdholt-phone/1" || typeof manifest.buildId !== "string"
    || !/^phone-[a-f0-9]{16}$/.test(manifest.buildId) || typeof manifest.entry !== "string"
    || !/^assets\/[a-zA-Z0-9_-]+\.js$/.test(manifest.entry)) throw Error();
  if (manifest.buildId !== BUILD_ID) {
    // A rebuild can be in progress. Never navigate to a URL from a manifest.
    const index = await fetch("/", options);
    if (!index.ok || !(await index.text()).includes(`"./${manifest.entry}"`)) throw Error();
    const entry = await fetch("/" + manifest.entry, options);
    if (!entry.ok || !(await entry.text()).includes(manifest.buildId)) throw Error();
  }
  return manifest.buildId as string;
}

function PhoneUpdates() {
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const close = () => {
    active.current?.abort();
    active.current = null;
    setOpen(false);
  };
  async function check(apply: boolean) {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    const timeout = window.setTimeout(() => request.abort(), 10_000);
    setBusy(true);
    setError("");
    let saving = false;
    try {
      const next = await localBuild(request.signal);
      if (request.signal.aborted) throw Error();
      setAvailable(next === BUILD_ID ? "" : next);
      if (!apply || next === BUILD_ID || next !== available) return;
      saving = true;
      await saveLocalAdventure(session.profile);
      if (request.signal.aborted) throw Error();
      saving = false;
      if (!navigator.onLine) throw Error();
      window.location.reload();
    } catch {
      if (active.current === request) {
        setAvailable("");
        setError(saving ? "Save not confirmed. Check your save and try again."
          : "Could not verify the local build. Check Wi-Fi and try again.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (active.current === request) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return <>
    <button className="btn block menu-link" aria-haspopup="dialog" onClick={() => { setOpen(true); void check(false); }}>
      <NavIcon name="update" />App updates<small>Local</small>
    </button>
    {open && <Sheet label="App updates" onClose={close}>
      <div className="row spread">
        <h2>App updates</h2>
        <button className="btn small ghost sheet-close" aria-label="Close app updates" onClick={close}>×</button>
      </div>
      <p className="small muted">Local browser build · {BUILD_ID}</p>
      {error ? <p role="alert">{error}</p> : <p role="status">{busy ? "Checking local build…"
        : available ? "New local build available. Save this adventure on your device and reload?" : "Local build is up to date."}</p>}
      {available && <button className="btn primary block" disabled={busy} onClick={() => void check(true)}>Save and reload</button>}
      <button className="btn block" disabled={busy} onClick={() => void check(false)}>{error ? "Retry" : "Check for updates"}</button>
    </Sheet>}
  </>;
}

export function AppUpdates({ menuOpen }: { menuOpen: boolean }) {
  const controls = useContext(Updates);
  const [open, setOpen] = useState(false);
  const handoff = useRef<AbortController | null>(null);
  const close = () => {
    handoff.current?.abort();
    setOpen(false);
  };
  useEffect(() => {
    if (!menuOpen) setOpen(false);
    return () => handoff.current?.abort();
  }, [menuOpen]);
  if (menuOpen && phoneTest && Capacitor.getPlatform() === "web") return <PhoneUpdates />;
  if (!controls || !menuOpen) return null;
  return <>
    <button className="btn block menu-link" aria-haspopup="dialog" onClick={() => setOpen(true)}><NavIcon name="update" />App updates{controls.state && <small>{controls.state.currentVersion}</small>}</button>
    {open && <Sheet label="App updates" onClose={close}>
      <div className="row spread">
        <h2>App updates</h2>
        <button className="btn small ghost sheet-close" aria-label="Close app updates" onClick={close}>×</button>
      </div>
      <UpdateActions {...controls} startUpdate={() => {
        handoff.current = new AbortController();
        controls.startUpdate(handoff.current.signal);
      }} />
      {controls.state?.supported && <p className="small muted">{controls.state.local
        ? "Updates are optional. Confirm installation in Android."
        : "Checks at startup. Confirm installation in Android."}</p>}
    </Sheet>}
  </>;
}
