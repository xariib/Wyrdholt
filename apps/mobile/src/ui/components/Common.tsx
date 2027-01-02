import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { authorityRequest, type OnlineAccount } from "../../platform/onlineAccount";
import { dispatchBack, registerBackAction } from "../../platform/backNavigation";
import { session, type Toast } from "../../game/session";
import { curveProgress, masteryRank, type Profile } from "@emberbound/game-core";
import { equippedStyle, paint, Regalia } from "./Collection";
import { MasteryIcon, NavIcon, SpriteImage } from "./icons";
import { compactNumber, number } from "../format";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import "../../styles/progress-seal.css";

/** Twelve baked PixelFX frames. The final icon also serves as the reduced-motion version. */
export function ProgressSeal({kind,small=false}:{kind:"level"|"research";small?:boolean}) {
  const quiet = useSyncExternalStore(watchMotion,quietCombat);
  return <i className="progress-seal" data-kind={kind} data-small={small} data-quiet={quiet} aria-hidden="true"/>;
}

export function Bar({ value, max, kind, label }: { value: number; max: number; kind?: "mastery" | "hp"; label?: string }) {
  const width = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 100;
  return (
    <div className={`bar ${kind ?? ""}`} role="progressbar"
      aria-label={label ?? (kind === "hp" ? "Health" : kind === "mastery" ? "Mastery XP" : "Level XP")}
      aria-valuenow={Math.round(width)} aria-valuemax={100}>
      <span style={{ width: `${width}%` }} />
    </div>
  );
}

function WorldRank() {
  const { account, linked, lastSync } = useSyncExternalStore(session.cloud.subscribe, session.cloud.snapshot);
  const [result, setResult] = useState<{ account: OnlineAccount; rank: number | null }>();
  useEffect(() => {
    if (!linked || document.hidden) return;
    let active = true;
    void authorityRequest<{ rank: number | null }>(account, "leaderboard/me")
      .then(({ rank }) => { if (active) setResult({ account, rank }); })
      .catch(() => { if (active) setResult(undefined); });
    return () => { active = false; };
  }, [account, linked, lastSync]);
  if (!linked || result?.account !== account || !result.rank) return null;
  return <span className="world-rank" role="img" aria-label={"Adventure rank " + result.rank}>
    <NavIcon name="leaderboard" />#{result.rank}
  </span>;
}

export function Header({ profile, onDebug, onVillage }: { profile: Profile; onDebug?: () => void; onVillage?: () => void }) {
  const content = session.content;
  const c = profile.character;
  const progress = curveProgress(content.levelTotals, c.xp);
  const cls = content.classDef(c.activeClassId);
  return (
    <header className="header">
      <div className="portrait" style={{position:"relative",...(equippedStyle(profile,"frame") ? {...paint(equippedStyle(profile,"frame")!),outline:"2px solid var(--thread)"} : {})}}>
        <Regalia profile={profile}/>
        <SpriteImage name={cls.sprite} profile={profile} />
      </div>
      {onVillage ? <button className="header-brand village-brand" aria-label="Visit village" onClick={onVillage}>
        <img src="./brand/wordmark-brass.png" width="103" height="42" alt="Wyrdholt: Idle" />
        <span>Village</span>
      </button> : <div className="header-brand"><img src="./brand/wordmark-brass.png" width="103" height="42" alt="Wyrdholt: Idle" /></div>}
      <div className="header-main">
        <div className="hero-identity"><div className="header-name" style={equippedStyle(profile,"title") ? {...paint(equippedStyle(profile,"title")!),color:"var(--thread)"} : {}}>{equippedStyle(profile,"title") && "♛ "}{c.name}</div><WorldRank /></div>
        <div className="header-sub">
          <b>Lv. {c.level}</b> · {cls.name} <span data-testid="header-mastery" className="header-rank">
            <MasteryIcon /><span className="sr-only">Mastery </span>{masteryRank(content, cls.id, c.masteryXp[cls.id] ?? 0)}
          </span>
        </div>
        <Bar value={progress.intoLevel} max={progress.levelSize}
          label={progress.levelSize ? `Level XP · ${number(progress.intoLevel)} / ${number(progress.levelSize)}` : "Maximum level"} />
      </div>
      <div className="gold-chip" title={`${number(profile.gold)} gold`} aria-label={`${number(profile.gold)} gold`}>
        <span className="coin" />
        {compactNumber(profile.gold)}
      </div>
      {onDebug && (
        <button className="icon-btn" onClick={onDebug} aria-label="Developer tools">
          DEV
        </button>
      )}
    </header>
  );
}

const openDialogs: HTMLDivElement[] = [];
const tabStops = 'button:enabled, input:enabled, textarea:enabled, select:enabled, summary, a[href], [tabindex="0"]';

function useDialog(onClose?: () => void, priority = 10) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    openDialogs.push(dialog);
    const app = dialog.closest(".app");
    app?.classList.add("dialog-open");
    dialog.focus({ preventScroll: true });
    const unregister = registerBackAction(() => { close.current?.(); return true; }, priority);
    const onFocus = (event: FocusEvent) => {
      if (openDialogs.at(-1) === dialog && event.target instanceof Node && !dialog.contains(event.target)) {
        dialog.focus({ preventScroll: true });
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (openDialogs.at(-1) !== dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        dispatchBack();
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = Array.from(dialog.querySelectorAll<HTMLElement>(tabStops)).filter(el => el.getClientRects().length);
      const edge = event.shiftKey ? nodes[0] : nodes.at(-1);
      if (document.activeElement === edge || document.activeElement === dialog || !dialog.contains(document.activeElement)) {
        event.preventDefault();
        ((event.shiftKey ? nodes.at(-1) : nodes[0]) ?? dialog).focus();
      }
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    return () => {
      const top = openDialogs.at(-1) === dialog;
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      if (!openDialogs.length) app?.classList.remove("dialog-open");
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
      unregister();
      if (top) {
        const parent = openDialogs.at(-1);
        const target = previous?.isConnected && (!parent || parent.contains(previous)) ? previous : parent;
        target?.focus({ preventScroll: true });
      }
    };
  }, [priority]);
  return ref;
}

export interface SheetPosition { key?: string | null; top: number }

export function Sheet({ children, onClose, onBack = onClose, label = "Dialog", scrollKey, position, className }: {
  children: ReactNode; onClose: () => void; onBack?: () => void; label?: string;
  scrollKey?: string | null; position?: RefObject<SheetPosition | null>; className?: string;
}) {
  const ref = useDialog(onBack);
  const start = useRef<number | null>(null);
  useLayoutEffect(() => {
    const saved = position?.current;
    if (ref.current) ref.current.scrollTop = saved && saved.key === scrollKey ? saved.top : 0;
  }, [scrollKey, position]);

  return (
    <div className="scrim" onClick={onClose}>
      <div
        className={className ? `sheet ${className}` : "sheet"}
        ref={ref}
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-label={label}
        onScroll={position && (e => { position.current = { key: scrollKey, top: e.currentTarget.scrollTop }; })}
        onClick={e => e.stopPropagation()}
      >
        {/* Only this handle owns a drag. Content retains native vertical scrolling. */}
        <div
          className="sheet-drag"
          aria-label="Swipe down to close"
          onPointerDown={e => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerUp={e => {
            if (start.current !== null && e.clientY - start.current > 60) onClose();
            start.current = null;
          }}
          onPointerCancel={() => { start.current = null; }}
        ><div className="sheet-grip" /></div>
        {children}
      </div>
    </div>
  );
}

export function DetailPage({ title, trigger, children, className = "btn block" }: {
  title: string; trigger?: ReactNode; children: ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{trigger ?? title}</button>
    {open && <Sheet label={title} onClose={() => setOpen(false)}>
      <div className="row spread"><h2>{title}</h2><button className="btn small" onClick={() => setOpen(false)}>Back</button></div>
      <div className="stack">{children}</div>
    </Sheet>}
  </>;
}

/** Put paging before long lists so the next page never requires a scroll to the end. */
export function MenuPages({ page, pages, onChange, noun = "items" }: {
  page: number; pages: number; onChange: (page: number) => void; noun?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const previous = useRef(page);
  useEffect(() => {
    if (previous.current !== page) ref.current?.scrollIntoView({ block: "start" });
    previous.current = page;
  }, [page]);
  if (pages <= 1) return null;
  return <nav className="menu-pages" ref={ref} aria-label={`${noun} pages`}>
    <button className="btn" disabled={page === 0} onClick={() => onChange(page - 1)}>Previous {noun}</button>
    <span className="small" role="status">{page + 1} / {pages}</span>
    <button className="btn" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)}>Next {noun}</button>
  </nav>;
}

export function Modal({ children, onClose, label, className }: { children: ReactNode; onClose?: () => void; label: string; className?: string }) {
  const ref = useDialog(onClose);
  return (
    <div className="scrim center" onClick={onClose}>
      <div className={className ? `modal ${className}` : "modal"} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function ToastView({ toast, inAdventure, inEncounter, kingReceipt }: {
  toast: Toast | null; inAdventure?: boolean; inEncounter?: boolean; kingReceipt?: boolean;
}) {
  const duplicate = (inEncounter && toast?.encounterNotice) || (kingReceipt && toast?.kingNotice);
  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    if (duplicate) { session.clearToast(id); return; }
    const timer = setTimeout(() => session.clearToast(id), toast.milestone ? 4200 : 2600);
    return () => clearTimeout(timer);
  }, [toast, duplicate]);
  if (!toast?.text || (inAdventure && toast.milestone) || duplicate) return null;
  return (
    <div key={toast.id} className={`toast ${toast.tone}`} role="status">
      {toast.milestone === "level" && <ProgressSeal kind="level" small/>}
      {toast.milestoneTitle && <strong>{toast.milestoneTitle} </strong>}
      {toast.text}
    </div>
  );
}

export function Busy({ text }: { text: string }) {
  const ref = useDialog(undefined, 20);
  return (
    <div className="scrim center" style={{ zIndex: 70 }}>
      <div className="modal" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={text} style={{ alignItems: "center", textAlign: "center" }}>
        <div className="spinner" />
        <div>{text}</div>
      </div>
    </div>
  );
}
