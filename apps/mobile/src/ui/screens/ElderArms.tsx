import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import {
  ASCENSIONS, TEMPERED_COSTS as ASCENSION_COSTS, temperedOffer, ascensionQuote,
  ELDER_ARMS, ELDER_IDS, effectiveElderClock, elderRanks, elderClock, elderOffers, elderPreview, nextElderCost, syncPreview, unlockCost,
  type ElderCommand, type ElderStep, type LabBuild, type Profile,
} from "@emberbound/game-core";
import type { ElderClock, ElderId } from "@emberbound/shared-types";
import { elderOrder } from "../../art/elderFx";
import { SynergyCodex } from "../components/SynergyCodex";
import { AscensionMark } from "../components/AscensionMark";
import { session } from "../../game/session";
import { registerBackAction } from "../../platform/backNavigation";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { compactNumber, number, pct } from "../format";
import "../../styles/elder.css";

type Panel = "Codex" | "Arms" | "Unlock" | "Sync" | "Goal" | "Ascend";
type Branch = ElderStep["branch"];
type Review = Exclude<ElderCommand, { action:"goal" }>;
const branches: Branch[] = ["power", "secondary", "cooldown"];
const economy: ElderId[] = ["worldtree", "treasure", "starfall"];
const name = (id: ElderId) => ELDER_ARMS[id].name;
const label = (id: ElderId, b: Branch) =>
  b === "power" ? ELDER_ARMS[id].powerLabel : b === "secondary" ? ELDER_ARMS[id].secondaryLabel : "Cooldown";
const seconds = (ms: number) => ms / 1000 + "s";
const minute = 60_000;
const windows = [3, 15, 60, 480].map(n => n * minute);
function time(ms: number | null): string {
  if (ms === null) return "Never";
  if (ms >= 60 * minute) return number(Math.floor(ms / (60 * minute))) + "h" +
    (ms % (60 * minute) ? " " + time(ms % (60 * minute)) : "");
  if (ms < 60000) return seconds(ms);
  return number(Math.floor(ms / 60000)) + "m" + (ms % 60000 ? " " + seconds(ms % 60000) : "");
}
function stat(c: ElderClock, branch: Branch) {
  if (branch === "cooldown") return seconds(c.periodMs);
  if (branch === "power") return (["worldtree","treasure","eclipse"].includes(c.id) ? "+" : "") + pct(c.powerBp);
  return ["starfall", "storm", "pack"].includes(c.id) ? String(c.count) : seconds(c.durationMs);
}
function Sigil({ id, small }: { id: ElderId; small?: boolean }) {
  return <i className="elder-sigil" data-small={small} aria-hidden="true"
    style={{ backgroundPositionX:"calc(var(--sigil-size) * " + -elderOrder.indexOf(id) + ")" }}/>;
}
const Spark = () => <i className="elder-spark" role="img" aria-label="Elder Sparks"/>;
function Effect({ c }: { c: ElderClock }) {
  return <small>{label(c.id, "power")} {stat(c, "power")}<br/>
    {label(c.id, "secondary")} {stat(c, "secondary")} · {seconds(c.periodMs)} cooldown</small>;
}

// Name an affected pair even when the full set of active Arms never fires together.
function SyncWarning({ live, planned }: { live: ElderClock[]; planned: ElderClock[] }) {
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i]!, b = live[j]!;
      const before = syncPreview([a,b]);
      if (before.firstMs === null) continue;
      const after = syncPreview([planned[i]!,planned[j]!]);
      if (after.firstMs !== null && after.intervalMs <= before.intervalMs) continue;
      return <p className="elder-warning">{name(a.id)} + {name(b.id)} · {time(before.intervalMs)} → {time(after.intervalMs)}
        {after.firstMs === null && ". Their activations will no longer coincide."}</p>;
    }
  }
  return null;
}

function Timeline({ live, planned, restart, simulate, hasPlan }: {
  live: ElderClock[]; planned: ElderClock[]; restart: boolean; simulate: (restart: boolean) => void; hasPlan: boolean;
}) {
  const [windowMs, setWindow] = useState(15 * minute);
  const [offsetMs, setOffset] = useState(0);
  const clocks = restart ? planned.map(c => ({ ...c, nextMs:c.periodMs, fresh:true as const })) : planned;
  const before = syncPreview(live, windowMs);
  const after = restart || hasPlan ? syncPreview(clocks, windowMs) : before;
  const compare = (a: number | null, b: number | null) => a === b ? time(b) : time(a) + " → " + time(b);
  const count = (a: number, b: number) => a === b ? number(b) : number(a) + " → " + number(b);
  // Keep the ticks distinct on small screens. All lanes share the same slice.
  // At 4s minimum cooldown even the fastest Arm draws at most 46 ticks.
  const span = Math.min(windowMs, (clocks.some(c => c.periodMs < 15_000) ? 3 : 15) * minute);
  const last = windowMs / span - 1;
  const page = Math.floor(offsetMs / span);
  const start = page * span;
  const range = time(start) + " – " + time(start + span);
  const single = clocks.length === 1;
  return <div className="elder-chart">
    <div className="elder-line">
      <strong>Sync Timeline</strong>
      <small>{restart ? "Current → restarted" : hasPlan ? "Current → planned" : "Tap Arms to compare"}</small>
    </div>
    <div className="elder-actions">
      <select aria-label="Forecast window" value={windowMs}
        onChange={event => { setWindow(Number(event.target.value)); setOffset(0); }}>
        {windows.map(ms => <option key={ms} value={ms}>Next {time(ms)}</option>)}
      </select>
      <button aria-pressed={restart} onClick={() => simulate(!restart)}>Preview restart</button>
    </div>
    <dl>
      <div><dt>{single ? "Next activation" : "First together"}</dt><dd>{compare(before.firstMs, after.firstMs)}</dd></div>
      <div><dt>{after.firstMs === null ? "Cycle length" : "Repeat interval"}</dt><dd>{compare(before.intervalMs, after.intervalMs)}</dd></div>
      <div><dt>{single ? "Starts" : "Joint starts"} in {time(windowMs)}</dt><dd>{count(before.jointStarts, after.jointStarts)}</dd></div>
      <div><dt>{single ? "Active" : "Overlap"} in {time(windowMs)}</dt><dd>{compare(before.overlapMs, after.overlapMs)}</dd></div>
    </dl>
    {last > 0 && <label className="elder-window">
      <small>{range}</small>
      <input type="range" min={0} max={last} step={1} value={page}
        aria-label="Visible section" aria-valuetext={range} onChange={event => setOffset(Number(event.target.value) * span)}/>
    </label>}
    {after.timeline.map(({id,times}) => {
      const clock = effectiveElderClock(clocks.find(c => c.id === id)!);
      const visible = times.filter(ms => ms >= start && ms <= start + span);
      const preceding = visible[0] !== undefined ? visible[0] - clock.periodMs : clock.nextMs - clock.periodMs;
      const carry = (!clock.fresh || preceding >= clock.nextMs) && preceding + clock.durationMs > start;
      const starts = carry ? [preceding, ...visible] : visible;
      return <details key={id}>
        <summary aria-label={name(id) + " · " + times.length + " activations in " + time(windowMs) + " · Show times"}>
          <Sigil id={id} small/>
          <svg aria-hidden="true" viewBox={"0 0 " + span/1000 + " 14"} preserveAspectRatio="none">
            <path fill="none" stroke="#55a896" strokeWidth="10"
              d={clock.durationMs ? starts.map(ms => "M" + (ms-start)/1000 + " 7h" + clock.durationMs/1000).join("") : ""}/>
            <path fill="none" stroke="#ffcf77" strokeWidth="1.5" vectorEffect="non-scaling-stroke"
              d={visible.map(ms => "M" + (ms-start)/1000 + " 1v12").join("")}/>
          </svg>
          <b>{number(times.length)}×</b>
        </summary>
        <p>{name(id)} · {seconds(clock.periodMs)} cooldown · {clock.durationMs ?
          seconds(clock.durationMs) + (id === "starfall" ? " mark" : " active") : "Instant"}</p>
        <p>{visible.map(ms => time(ms).replaceAll(" ", "\u00a0")).join(" · ")}</p>
      </details>;
    })}
  </div>;
}

export function ElderArms({ profile, active, onLab }: {
  profile: Profile; active: boolean; onLab: (build: LabBuild) => void;
}) {
  const revision = profile.elder?.revision ?? 0;
  const levels = profile.elder?.owned ?? {};
  const owned = ELDER_IDS.filter(id => levels[id]);
  const enabled = owned.filter(id => levels[id]?.enabled);
  const offers = elderOffers(profile);
  const quoted = temperedOffer(profile);
  const credit = (quoted.elderSparks ?? 0) - (profile.elderSparks ?? 0);
  const price = unlockCost(quoted);
  const sparks = quoted.elderSparks ?? 0;
  const goal = profile.elder?.goal ?? 0;
  const [panel, show] = useState<Panel>(owned.length ? "Arms" : "Unlock");
  const [focus, select] = useState<ElderId>();
  const current = focus && levels[focus] ? focus : owned[0];
  const ascending = focus ?? current ?? ELDER_IDS[0]!;
  const [steps, plan] = useState<ElderStep[]>([]);
  const [review, check] = useState<Review>();
  const [accepted, accept] = useState(false);
  const [target, setTarget] = useState("");
  const [subset, choose] = useState<ElderId[]>();
  const [restart, simulate] = useState(false);
  const [error, fail] = useState("");
  const [busy, saving] = useState(false);
  const pending = useRef(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const [, refresh] = useReducer((tick:number) => tick + 1, 0);
  const ticking = active && !!enabled.length && (panel === "Arms" || panel === "Sync");
  useEffect(() => {
    if (!ticking) return;
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, [ticking]);
  const reset = () => { check(undefined); accept(false); fail(""); };
  const go = (to: Panel) => { reset(); show(to); simulate(false); };
  const home = () => go(owned.length ? "Arms" : "Unlock");
  useEffect(() => {
    if (!active) return;
    return registerBackAction(() => {
      if (busy) return true;
      if (review) { reset(); return true; }
      if (panel === "Ascend" || panel === "Codex" || panel === "Goal" || panel === "Sync" || (panel === "Unlock" && owned.length)) { home(); return true; }
      return false;
    });
  }, [active, busy, review, panel, owned.length]);
  const send = async (input: ElderCommand) => {
    if (pending.current || !active) return;
    pending.current = true;
    saving(true);
    fail("");
    try {
      const result = await session.elder({...input,temper:true});
      if (!result.ok) fail(result.error);
      else {
        if (input.action === "plan") plan([]);
        if (input.action === "unlock") select(input.id);
        if (input.action === "toggle") choose(undefined);
        go(input.action === "ascend" ? "Ascend" : input.action === "align" ? "Sync" :
          owned.length || input.action === "unlock" ? "Arms" : "Unlock");
      }
    } catch { fail("Could not save. Check your Arms before trying again."); }
    finally { pending.current = false; saving(false); }
  };
  const preview = elderPreview(quoted, steps);
  const now = steps.length ? elderPreview(quoted) : preview;
  const edit = (wanted: number) => { setTarget(String(wanted)); go("Goal"); };
  const chosen = (subset ?? (enabled.some(id => economy.includes(id)) ? economy : enabled.slice(0,3)))
    .filter(id => enabled.includes(id));

  function savings() {
    const amount = Number(target);
    return <div className="elder-card">
      <strong>Elder Sparks · {number(sparks)} saved</strong>
      <p>Earn Sparks from the 14-day event, The Crucible and rare Daily Chest drops.</p>
      <label>Target for Today
        <input aria-label="Savings goal" inputMode="numeric" value={target} onChange={e => setTarget(e.target.value)}/>
      </label>
      <div className="elder-actions">
        {offers.length > 0 && <button onClick={() => setTarget(String(price))}>Unlock · {price}</button>}
        {!!steps.length && <button onClick={() => setTarget(String(preview.cost))}>Plan · {number(preview.cost)}</button>}
        {!!goal && <button disabled={busy} onClick={() => void send({ action:"goal", revision, amount:0 })}>Clear goal</button>}
      </div>
      <div className="elder-actions">
        <button onClick={home}>Back</button>
        <button className="elder-main" disabled={busy || !/^\d{1,5}$/.test(target) || !amount || amount === goal}
          onClick={() => void send({ action:"goal", revision, amount })}>Save goal</button>
      </div>
    </div>;
  }

  function unlock() {
    return <>
      <div className="elder-line"><strong>Choose one · <Spark/> {number(price)}</strong>
        <small>{owned.length} / {ELDER_IDS.length} owned</small></div>
      {offers.map(id => <button key={id} className="elder-offer" disabled={busy}
        onClick={() => check({ action:"unlock", revision, id })}>
        <Sigil id={id}/><span><strong>{name(id)}</strong><Effect c={elderClock(id, levels)}/></span><b>›</b>
      </button>)}
      <p>These choices stay until you buy. All owned Arms can run together.</p>
      {sparks < price && <button onClick={() => edit(price)}>Set a savings goal · {price}</button>}
    </>;
  }

  function grid(sync: boolean) {
    return <div className="elder-grid" role="group" aria-label={sync ? "Choose Arms to compare" : "Owned Elder Arms"}>
      {(sync ? enabled : owned).map(id => {
        const c = now.clocks.find(clock => id === clock.id);
        const selected = sync ? chosen.includes(id) : current === id;
        const value = c ? Math.ceil(c.nextMs/1000) + "s" : "Off";
        return <button key={id} aria-pressed={selected} aria-label={name(id) + " · " + value}
          data-pending={steps.some(s => s.id === id)} disabled={busy}
          onClick={() => sync ? choose(selected ? chosen.filter(k => k !== id) : [...chosen,id]) : select(id)}>
          <Sigil id={id}/>{value}
          {c && <progress aria-hidden="true" max={c.periodMs} value={c.periodMs - c.nextMs}/>}
        </button>;
      })}
    </div>;
  }

  function statClock(id:ElderId, selected:typeof levels){
    const c=elderClock(id,selected);
    const study=elderRanks(profile,id);
    if(study.some(Boolean))c.study=study;
    return effectiveElderClock(c);
  }

  function arm(id: ElderId) {
    const from = statClock(id, levels);
    const to = statClock(id, preview.levels);
    const enabled = !!levels[id]?.enabled;
    return <>
      {grid(false)}
      <div className="elder-card">
        <div className="elder-line">
          <div><strong>{name(id)}</strong><small>{levels[id]?.ascension ?
            <><AscensionMark id={id}/> {ASCENSIONS[id].name} · {levels[id]?.ascension}/5</> : "Upgrade Planner"}</small></div>
          <button role="switch" aria-label={"Activate " + name(id)} aria-checked={enabled} disabled={busy}
            onClick={() => check({ action:"toggle", revision, id, enabled:!enabled })}>{enabled ? "On" : "Off"}</button>
        </div>
        {branches.map(branch => {
          const cost = nextElderCost(id, branch, preview.levels, true);
          const title = label(id, branch);
          const index = steps.findIndex(s => s.id === id && s.branch === branch);
          return <div className="elder-branch" key={branch}>
            <div>{title}<b>{stat(from,branch)}{index >= 0 && " → " + stat(to,branch)}</b></div>
            <button disabled={busy || index < 0} aria-label={"Remove one " + title + " level"}
              onClick={() => plan(steps.filter((_,i) => i !== index))}>−</button>
            <button aria-label={"Plan " + title + (cost === null ? " · Max" : " · " + cost + " Sparks")}
              disabled={busy || cost === null || steps.length >= 400}
              onClick={() => plan([...steps,{ id, branch }])}>{cost === null ? "Max" : <>+ <Spark/>{cost}</>}</button>
          </div>;
        })}
      </div>
    </>;
  }

  function sync() {
    const selected = (list: ElderClock[]) => list.filter(c => chosen.includes(c.id));
    if (!enabled.length) return <p>Turn on an Arm to see its cooldown.</p>;
    return <>
      {grid(true)}
      {!chosen.length ? <p>Tap the Arms you want to compare.</p> : <>
        <div className="elder-card">
          <Timeline live={selected(now.clocks)} planned={selected(preview.clocks)} restart={restart} simulate={simulate} hasPlan={!!steps.length}/>
          {restart && chosen.length >= 2 && !steps.length &&
            <button onClick={() => check({ action:"align", revision, ids:chosen })}>Restart together</button>}
        </div>
      </>}
    </>;
  }

  function ascend(id:ElderId, order?:Extract<Review, {action:"ascend"}>) {
    const { rank, cost, locked, affordable } = ascensionQuote(quoted,id);
    const next = Math.min(rank + 1, ASCENSION_COSTS.length);
    const changed = !!order && order.revision !== revision;
    return <>
      {!order && <div className="elder-grid elder-crowns" role="group" aria-label="Ascension ranks">
        {ELDER_IDS.map(key => {
          const value = levels[key]?.ascension ?? 0;
          return <button key={key} aria-pressed={key === id} disabled={busy}
            aria-label={name(key) + " · Ascension rank " + value + (levels[key] ? "" : " · Not owned")}
            onClick={() => select(key)}>
            <AscensionMark id={key} large/>
            <span aria-hidden="true">{ASCENSION_COSTS.map((price,i) => <i key={price} data-lit={i < value}/>)}</span>
          </button>;
        })}
      </div>}
      <div className="elder-card">
        <div className="elder-offer">
          {order ? <AscensionMark id={id} large/> : <Sigil id={id}/>}
          <span><strong>{ASCENSIONS[id].name}</strong><small>{name(id)}</small></span>
          <strong>{order ? rank + " → " + next : rank + "/" + ASCENSION_COSTS.length}</strong>
        </div>
        <p>Per rank · {ASCENSIONS[id].effect}</p>
        {order ? <>
          <p>Permanent purchase. No refunds. Applies from the next fight and keeps the current cooldown.</p>
          {changed && <p role="alert">Your Arms changed. Go back to review them.</p>}
          <div className="elder-actions">
            <button onClick={reset} disabled={busy}>Back</button>
            <button className="elder-main" disabled={busy || changed || !affordable}
              onClick={() => void send(order)}>Spend {cost} Sparks</button>
          </div>
        </> : <>
          <div className="elder-prices" aria-label="Elder Spark costs per rank" role="group">
            <Spark/>{ASCENSION_COSTS.map((price,i) =>
              <span key={price} aria-current={i === rank ? "step" : undefined} data-owned={i < rank}>{price}</span>)}
          </div>
          {locked ? <p>Own all ten Elder Arms to ascend · {owned.length}/10</p> :
            cost === null ? <strong>Fully ascended</strong> :
            affordable ? <button className="elder-main" disabled={busy}
              onClick={() => check({action:"ascend",id,revision})}>Review rank {next} · <Spark/> {cost}</button> :
              <button onClick={() => edit(cost)}>Save for rank {next} · <Spark/> {cost}</button>}
        </>}
      </div>
      {!order && <div className="elder-actions">
        <button onClick={() => go("Codex")} disabled={busy}>Synergy Codex ›</button>
        <button disabled={busy} aria-label={"Try rank " + next + " in Build Lab"}
          onClick={() => onLab({arms:{[id]:{enabled:true,ascension:next}}})}>
          Rank {next} in Build Lab ›
        </button>
      </div>}
    </>;
  }

  function confirmation(action: Review) {
    if (action.action === "ascend") return ascend(action.id,action);
    const buy = action.action === "plan" || action.action === "unlock";
    const cost = action.action === "plan" ? preview.cost : price;
    const warning = action.action === "plan" && preview.breaksSync;
    const ids = action.action === "plan" ? [...new Set(steps.map(s => s.id))] :
      action.action === "align" ? action.ids : [action.id];
    const title = action.action === "plan" ? "Review upgrades" : action.action === "unlock" ? "Unlock Arm" :
      action.action === "align" ? "Restart together" : action.enabled ? "Activate" : "Deactivate";
    return <div className="elder-card">
      <strong>{title}</strong>
      {ids.map(id => <div key={id} className="elder-offer">
        <Sigil id={id}/><span>{name(id)}
          {action.action === "plan" ? branches.map(branch =>
            steps.some(s => s.id === id && s.branch === branch) && <small key={branch}>{label(id,branch)} · {
              stat(statClock(id, levels),branch)} → {stat(statClock(id,preview.levels),branch)}</small>) :
            <Effect c={statClock(id,levels)}/>}
        </span>
      </div>)}
      {buy && <p>Permanent purchase. No refunds. Changes apply from your next fight.</p>}
      {action.action === "plan" ? <>
        {steps.some(s => s.branch === "cooldown") && <p>Upgraded cooldowns restart in full. You cannot switch back.</p>}
        {warning && <>
          <SyncWarning live={now.clocks} planned={preview.clocks}/>
          {cost <= sparks && <label className="elder-warning"><input type="checkbox" checked={accepted}
            onChange={e => accept(e.target.checked)}/>I understand this breaks synchronization.</label>}
        </>}
      </> : <p>{action.action === "toggle" && !action.enabled ?
        "Turning this Arm off removes its effect. Reactivation starts a full cooldown." : action.action === "align" ?
        "Restart all selected cooldowns in full. Active effects end. Current fights stay unchanged." :
        "Activation starts a full cooldown."}</p>}
      {action.revision !== revision && <p role="alert">Your Arms changed. Go back to review them.</p>}
      <div className="elder-actions">
        <button onClick={reset} disabled={busy}>Back</button>
        {buy && cost > sparks ? <button onClick={() => edit(cost)}>Save for {number(cost)}</button> :
          <button className="elder-main" disabled={busy || action.revision !== revision || (warning && !accepted)}
            onClick={() => void send(action.action === "plan" ? { ...action, confirmBreak:warning && accepted } : action)}>
            {buy ? "Spend " + number(cost) + " Sparks" : title}
          </button>}
      </div>
    </div>;
  }

  if(panel==="Codex")return <div className="elder-arms" data-quiet={quiet || !active}>
    <SynergyCodex profile={profile} onLab={onLab} onBack={home}/>
  </div>;
  return <section className="elder-arms" data-panel={panel} data-quiet={quiet || !active} aria-label="Elder Arms" aria-busy={busy}>
    <header>
      <h2>{panel === "Ascend" ? "Ascension" : "Elder Arms"}</h2>
      <button onClick={() => edit(goal || (panel === "Ascend" ? ascensionQuote(quoted,ascending).cost : 0) || preview.cost || price || 0)} disabled={busy}
        aria-label={number(sparks) + " Elder Sparks · Set savings goal"}>
        <Spark/> {compactNumber(sparks)}{goal > 0 && " / " + number(goal)} ›
      </button>
    </header>
    {(credit > 0 || (panel === "Ascend" && !review)) && <details>
      <summary>{credit > 0 ? "+" + number(credit) + " Sparks · Price adjustment" : "Aldren’s ward · Last Root"}</summary>
      {credit > 0 && <small>Your balance includes the difference from lower prices. Your next saved change credits it once.</small>}
      {panel === "Ascend" && <small>Active ascended Arms awaken Aldren’s ward during Last Root. He resists 75% of direct Arm damage and 40% of other direct hits for 3s.</small>}
    </details>}
    {error && <p role="alert">{error}</p>}
    {!review && panel !== "Goal" && owned.length > 0 && <div className="elder-actions">
      {(["Arms","Sync","Unlock","Ascend"] as const).map(tab => (tab !== "Unlock" || offers.length > 0) &&
        <button key={tab} disabled={busy} aria-pressed={panel === tab} onClick={() => go(tab)}>{tab}</button>)}
    </div>}
    {review ? confirmation(review) : panel === "Goal" ? savings() : panel === "Sync" ? sync() :
      panel === "Ascend" ? ascend(ascending) : panel === "Arms" && current ? arm(current) : unlock()}
    {!review && (panel === "Arms" || panel === "Sync") && !!steps.length && <>
      {preview.error && <p role="alert">{preview.error}</p>}
      {preview.breaksSync && <p className="elder-warning">This plan breaks synchronization.</p>}
      <div className="elder-actions">
        <button onClick={() => plan([])}>Clear plan · {steps.length}</button>
        <button className="elder-main" disabled={busy || !!preview.error}
          onClick={() => check({ revision, action:"plan", steps, confirmBreak:false })}>
          Review · <Spark/>{number(preview.cost)}
        </button>
      </div>
    </>}
    {!review && panel !== "Goal" && panel !== "Ascend" && <div className="elder-actions">
      <button onClick={()=>go("Codex")} disabled={busy}>Synergy Codex ›</button>
      <button aria-label="Build Lab" disabled={busy || !!preview.error} onClick={() => {
      const arms: LabBuild["arms"] = {};
      for (const id of owned) {
        const { enabled, power, secondary, cooldown } = preview.levels[id]!;
        arms[id] = { enabled, power, secondary, cooldown };
      }
      onLab({ arms, ...(panel === "Sync" && restart && chosen.length > 0 ? { align: chosen } : {}) });
    }}>{steps.length ? "Try plan in Build Lab" : "Build Lab"} ›</button></div>}
    {!review && panel !== "Goal" && <details className="elder-rules">
      <summary>How Elder Arms work</summary>
      <p>Own all ten Arms to unlock five permanent Ascension ranks each. Ranks keep your timers intact.</p>
      {panel === "Sync" && <>
        <p>Gold ticks mark activations. Green bars show duration. Slide to inspect longer forecasts. Counts cover the full window.</p>
        <p>Joint starts count exact matches, including one at the end of the window. Overlap counts time all selected effects are active inside the window. Instant hits add no time.</p>
      </>}
      <p>Timers run on earned Adventure time, including offline Farm up to its cap. Changes apply from the next fight.</p>
      <p>Cooldown purchases restart the upgraded Arms. Reset selected timers together from Sync.</p>
      <p>Direct hits and burns scale with Attack. Stormcaller hits a repeated target at half power.</p>
      <p>Starfall starts with a 6s mark. It multiplies active Worldtree and Treasure bonuses by ×1.25 before research. Rare currencies never multiply.</p>
    </details>}
  </section>;
}
