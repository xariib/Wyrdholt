import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Profile } from "@emberbound/game-core";
import { previewCloud, signIn, type CloudPreview } from "../../game/cloudSync";
import { session } from "../../game/session";
import { authorityOrigin, keyPattern, phoneTest } from "../../platform/onlineAccount";
import { NavIcon, SpriteImage } from "../components/icons";
import { actionFailureText } from "./SaveRecovery";

export function useCloud() {
  return useSyncExternalStore(session.cloud.subscribe, session.cloud.snapshot, session.cloud.snapshot);
}

export function CloudMenuButton({ open }: { open: () => void }) {
  const { error, linked, syncing } = useCloud();
  return <button className="btn block menu-link" onClick={open}>
    <NavIcon name="cloud" />
    {error ? "Cloud save · Check sync" : linked ? "Cloud save · " + (syncing ? "Syncing…" : "Linked") : "Cloud save & login"}
  </button>;
}

function Hero({ profile, label }: { profile: Profile; label: string }) {
  const { activeClassId, alternateClassId, name, level } = profile.character;
  const active = session.content.classDef(activeClassId);
  return <div className="cloud-hero">
    <SpriteImage name={active.sprite} profile={profile} />
    <div><small>{label}</small><strong>{name} · Lv {level}</strong>
      <span>{active.name} · {session.content.classDef(alternateClassId).name}</span></div>
  </div>;
}

export function CloudSave({ profile, onRestored }: { profile?: Profile; onRestored: () => void }) {
  const { account, lastSync, error, linked, syncing } = useCloud();
  const [mode, setMode] = useState<"link" | "login" | "key">(profile ? "link" : "login");
  const [origin, setOrigin] = useState(account.origin);
  const [key, setKey] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<CloudPreview | null>(null);
  const [logout, setLogout] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const busy = pending || syncing;
  const registering = mode === "link" && !!profile;

  async function run(work: () => Promise<unknown>) {
    if (busy) return;
    setMessage(""); setPending(true);
    try { await work(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not connect."); }
    finally { setPending(false); }
  }

  async function restore(snapshot: CloudPreview) {
    const generation = session.getSnapshot().save.gate.generation;
    const current = await previewCloud(snapshot.account);
    if (!mounted.current || session.getSnapshot().save.gate.generation !== generation || (!profile && session.profile)) {
      throw new Error("Save changed. Review it again.");
    }
    if (current.cursor !== snapshot.cursor || current.revision !== snapshot.revision) {
      setPreview(current);
      throw new Error("Cloud save changed. Review it again.");
    }
    const reviewed = session.prepareImport(snapshot.save);
    if (reviewed.status !== "ready") throw new Error(actionFailureText(reviewed));
    const result = await session.importSave(snapshot.save, reviewed.intent, snapshot);
    if (result.status !== "imported") throw new Error(actionFailureText(result));
    setPreview(null);
    if (mounted.current) onRestored();
    void session.cloud.sync().catch(() => undefined);
  }

  async function review(snapshot: CloudPreview) {
    if (!session.content.classes.has(snapshot.profile.character.activeClassId)
      || !session.content.classes.has(snapshot.profile.character.alternateClassId)) throw new Error("Update Wyrdholt to load this save.");
    setPassword(""); setKey(""); setConfirmation("");
    if (profile || session.profile) setPreview(snapshot);
    else await restore(snapshot);
  }

  async function submit() {
    const name = username.trim().toLowerCase();
    if (mode === "key") {
      if (!keyPattern.test(key.trim())) throw new Error("Enter your private recovery key.");
      return review(await previewCloud({ origin: account.origin, key: key.trim() }));
    }
    if (!/^[a-z0-9_-]{3,32}$/.test(name)) throw new Error("Use 3–32 letters (a–z), digits, underscores or hyphens.");
    if (registering) {
      if (password.length < 12) throw new Error("Choose a password with at least 12 characters.");
      if (password !== confirmation) throw new Error("Passwords do not match.");
      await session.cloud.link(account.origin, name, password);
      setPassword(""); setConfirmation("");
    } else await review(await signIn(account.origin, name, password));
  }

  return <>
    <section className="panel stack cloud-panel" aria-label="Cloud save" aria-busy={busy}>
      {phoneTest && <strong className="small gold">Local test world · Use a disposable login only</strong>}
      {profile && <Hero profile={profile} label={linked ? account.username ?? "Linked" : "This device"} />}
      {preview ? <>
        <Hero profile={preview.profile} label="Cloud save" />
        <p className="small">{new Date(preview.profile.clock.lastSettledWallMs).toLocaleString()}</p>
        <p className="small">{profile ? "Restoring replaces this device’s progress. The two saves cannot be combined." : "Continue this adventure on your phone."}</p>
        <button className="btn primary block" disabled={busy} onClick={() => void run(() => restore(preview))}>
          {profile ? "Replace device save" : "Restore save"}</button>
        <button className="btn block" disabled={busy} onClick={() => { setPreview(null); setMessage(""); }}>Cancel</button>
      </> : account.key ? <>
        {linked ? <>
          {lastSync && <span className="small" role="status">Last sync · {new Date(lastSync).toLocaleString()}</span>}
          <button className="btn primary block" disabled={busy} onClick={() => void run(() => session.cloud.sync())}>
            {syncing ? "Syncing…" : "Sync now"}</button>
          <p className="small muted">Sync before switching phones. Log in on the new phone to continue.</p>
        </> : <p className="small">A login is saved here. {profile ? "Review the cloud save or log out to link this character." : "Restore your adventure to continue."}</p>}
        {(!linked || error) && <button className="btn block" disabled={busy} onClick={() => void run(async () => review(await previewCloud(account)))}>
          {profile ? "Review cloud save" : "Restore saved login"}</button>}
        <details className="world-settings"><summary>Recovery key</summary>
          <div className="stack">
            <p className="small">Keep this key private. Anyone with it can log in.</p>
            <button className="btn" onClick={() => setShowKey(!showKey)}>{showKey ? "Hide recovery key" : "Show recovery key"}</button>
            {showKey && <input aria-label="Recovery key" readOnly value={account.key} onFocus={event => event.target.select()} />}
          </div>
        </details>
        {logout && <p className="small">Keep your login or recovery key. Logging out stops sync and keeps your local save.</p>}
        <button className="btn block" disabled={busy} onClick={() => {
          if (!logout) { setLogout(true); return; }
          session.cloud.disconnect(); setLogout(false); setShowKey(false); setMessage(""); setMode(profile ? "link" : "login");
        }}>{logout ? "Confirm log out" : "Log out"}</button>
        {logout && <button className="btn block" onClick={() => setLogout(false)}>Cancel</button>}
      </> : !account.origin ? <p className="small">Select a world to use cloud saves.</p> : <>
        {profile && <div className="world-segments" role="group" aria-label="Save options">
          <button className="btn" disabled={busy} aria-pressed={registering} onClick={() => { setMode("link"); setMessage(""); }}>Link save</button>
          <button className="btn" disabled={busy} aria-pressed={!registering} onClick={() => { setMode("login"); setMessage(""); }}>Log in</button>
        </div>}
        <form className="stack" onSubmit={event => { event.preventDefault(); void run(submit); }}>
          {mode === "key" ? <label>Recovery key<input type="password" autoComplete="off" autoCapitalize="none" value={key} onChange={e => setKey(e.target.value)} /></label> : <>
            <label>Username<input autoCapitalize="none" spellCheck={false} autoComplete="username" value={username} maxLength={32}
              onChange={e => setUsername(e.target.value)} /></label>
            <label>Password<input type="password" autoComplete={registering ? "new-password" : "current-password"} value={password}
              placeholder={registering ? "At least 12 characters" : ""} maxLength={256} onChange={e => setPassword(e.target.value)} /></label>
            {registering && <label>Confirm password<input type="password" autoComplete="new-password" value={confirmation}
              maxLength={256} onChange={e => setConfirmation(e.target.value)} /></label>}
          </>}
          <button className="btn primary block" disabled={busy} type="submit">{pending ? "Connecting…" : registering ? "Create login & link save" : "Log in to restore"}</button>
        </form>
          {registering ? <p className="small muted">Link this hero for clans and sync on reconnect. Your hero’s name and best Adventure result appear on this world’s public leaderboard.</p>
          : <button className="btn block ghost" disabled={busy} onClick={() => { setMode(mode === "key" ? "login" : "key"); setMessage(""); }}>
            {mode === "key" ? "Use password" : "Use recovery key"}</button>}
      </>}
      {(message || error) && <p className="small" role="alert">{message || error}</p>}
    </section>
    {!account.key && !phoneTest && <details className="panel world-settings" open={!account.origin || undefined}>
      <summary>World settings</summary><div className="stack">
        <label>Server origin<input placeholder="https://…" value={origin} onChange={e => setOrigin(e.target.value)} autoCapitalize="none" /></label>
        <button className="btn" disabled={busy || !origin.trim()} onClick={() => void run(async () => {
          session.cloud.disconnect(authorityOrigin(origin)); setPassword(""); setConfirmation(""); setKey("");
        })}>Use this world</button>
      </div>
    </details>}
  </>;
}
