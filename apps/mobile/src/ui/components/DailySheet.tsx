import { useEffect, useRef, useState } from "react";
import { firstDaysReady, FIELD_CHESTS, prepareSparringFight, SUPPLY_COST, type dailyChestPlan, type FieldCommand, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { zoneScenery } from "../../art/scenery";
import { dailyDuel, deviceKey, MAX_GOAL_PINS, readLocal, updateGoalPins, writeLocal, type Board, type dailyOrders, type Goal } from "../dailyModel";
import { LegendSeal } from "../screens/Legends";
import { CrucibleMark } from "../screens/Crucible";
import { Initial as ResearchIcon } from "../screens/Library";
import {
  ANCIENT_SETS, CRUCIBLE_WAVES, legendView, PATH_DAY, PATH_IDS, pathUnlocked, RESEARCH, researchProgress, crucibleWeekAt,
} from "@emberbound/game-core";
import { EventRewards } from "./EventRewards";
import { FirstDays } from "./FirstDays";
import { todayCollection } from "../todayCollection";
import { compactNumber, number } from "../format";
import { Sheet } from "./Common";
import { GoalIcon, type DailyRoutes } from "./DailyEntry";
import { OrderPayout, Treasure } from "./FieldMissionBoard";
import { CombatView } from "./CombatView";
import { MenuBackdrop, SheetBack } from "./MenuArt";
import { SpriteImage } from "./icons";
import { SetCrest } from "./SetCrest";

interface Props extends DailyRoutes {
  profile: Profile;
  board: Board | null;
  orders: ReturnType<typeof dailyOrders> | null;
  plan: ReturnType<typeof dailyChestPlan>;
  at: number;
  goals: Goal[];
  choose: (pin: string | null) => boolean;
  close: () => void;
}

const work = {
  channel: ["Channel Mana", "mana"], supply: ["Camp supplies", "supplies"], salvage: ["Salvage gear", "hammer"],
  hunt: ["Regional hunt", "track"], challenge: ["Challenge", "blade"], rift: ["Daily Rift", "rift"],
} as const;

function remaining(ms: number) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  if (m >= 1440) return Math.floor(m / 1440) + "d " + Math.floor(m % 1440 / 60) + "h";
  return m < 60 ? m + "m" : Math.floor(m / 60) + "h " + m % 60 + "m";
}

function Goals({ goals, select }: { goals: Goal[]; select: (goal: Goal) => void }) {
  const total = goals.reduce((n, g) => n + g.targets.length, 0);
  const earned = goals.reduce((n, g) => n + g.earned, 0);
  const count = goals.filter(g => g.pinned).length;
  return <>
    <div className="daily-caption"><strong>{count} / {MAX_GOAL_PINS} pinned</strong><span>{earned} / {total} milestones</span></div>
    {goals.map(goal => <div key={goal.id} className="daily-row goal-track" data-highlight={goal.pinned}>
      <GoalIcon icon={goal.icon}/>
      <details>
        <summary aria-label={goal.name + " milestones"}>
          <strong>{goal.name} <i aria-hidden="true">⌄</i></strong>
          <span>{number(goal.value)} / {number(goal.target)}{goal.value >= goal.target && " ✓"}</span>
          <progress aria-label={goal.name} max={goal.target} value={Math.min(goal.target, goal.value)} />
        </summary>
        <p>{goal.hint}</p>
        <div className="daily-marks">{goal.targets.map(n =>
          <span data-earned={n <= goal.value} key={n}>{n <= goal.value && "✓ "}{number(n)}</span>)}</div>
      </details>
      <div>
        {goal.pinned ? <button className="btn" aria-label={"Unpin " + goal.name} onClick={() => select(goal)}>Unpin</button>
          : goal.next ? <button className="btn" aria-label={"Pin " + goal.name} disabled={count >= MAX_GOAL_PINS} onClick={() => select(goal)}>Pin</button>
          : <strong>✓ All</strong>}
      </div>
    </div>)}
    <small>{count === MAX_GOAL_PINS ? "Unpin a goal to make room for another." :
      "Pin up to three goals per class on this device. Your first pin appears in Adventure."}</small>
  </>;
}

function Finds({ profile, visit }: { profile: Profile; visit: () => void }) {
  const { newCount, closest } = todayCollection(profile, session.content);
  if (!newCount && !closest) return null;
  return <div className="daily-finds">
    {newCount > 0 && <button aria-label={"View new gear in Inventory · " + number(newCount)} onClick={visit}>
      <Treasure token="supplies" size={24}/><strong>{compactNumber(newCount)} new</strong> ›
    </button>}
    {closest && <details>
      <summary aria-label={closest.name + " · " + closest.owned + " of " + closest.total + " slots · Show missing pieces"}>
        <SetCrest id={closest.id}/><strong>{closest.name}</strong><b>{closest.owned}/{closest.total} ⌄</b>
      </summary>
      <p>Missing · {closest.missing.join(", ")}</p>
      {ANCIENT_SETS.some(set=>set===closest.id)&&<p>Ancient Forge · {profile.paths?.wyrdsteel??0} Wyrdsteel · 10 random / 25 chosen</p>}
      <button className="btn" onClick={visit}>View inventory</button>
    </details>}
  </div>;
}

function Activities({profile, at, onLibrary, onChallenges}: Pick<Props,"profile"|"at"|"onLibrary"|"onChallenges">) {
  const paths = PATH_IDS.filter(id => pathUnlocked(profile,id));
  const day = Math.floor(at / PATH_DAY);
  const claimed = paths.filter(id => (profile.paths?.progress[id]?.paidDay ?? -1) >= day).length;
  const weekly = profile.crucible?.submission.week === crucibleWeekAt(at) ? profile.crucible.score.completed : undefined;
  const library = profile.library;
  if (!paths.length && !library && weekly === undefined) return null;
  const projects = library?.slots.map((slot,i) => {
    if (!slot.job) return { label:"Idle" };
    const progress = researchProgress(library,i)!.progressBp;
    const label = RESEARCH[slot.job.id].name + " " + Math.floor(progress/100) + "%" + (slot.paused ? " paused" : "");
    return { label, id:slot.job.id, paused:slot.paused, progress };
  });
  return <div className="daily-activities">
    {projects && <button className="today-research" onClick={onLibrary}
      aria-label={"Grand Library · " + projects.map(row=>row.label).join(", ")}>
      <strong>Grand Library ›</strong>
      <span>{projects.map((row,i)=><span key={i} title={row.label} data-paused={row.paused}>
        {row.id ? <><ResearchIcon id={row.id} small/>
          <progress aria-hidden="true" value={row.progress} max={10000}/></> : "+"}
      </span>)}</span>
    </button>}
    {!!paths.length && <button onClick={()=>onChallenges("paths")}
      aria-label={"Daily Path rewards · "+claimed+" of "+paths.length+" claimed"}>
      <Treasure token="compass" size={24}/><span><strong>Paths</strong>{claimed}/{paths.length}</span>
    </button>}
    <button onClick={()=>onChallenges("crucible")} aria-label={"The Crucible · "+(weekly===undefined ?
      "Play this week" : "Best wave "+weekly+" of "+CRUCIBLE_WAVES+" this week")}>
      <CrucibleMark/><span><strong>Crucible</strong>{weekly===undefined ? "Play ›" : weekly+"/"+CRUCIBLE_WAVES}</span>
    </button>
  </div>;
}

type Practice = { fight: ReturnType<typeof prepareSparringFight>; scene: ReturnType<typeof zoneScenery>; name: string; improved: boolean; rule?: string };
const seconds = (ms: number) => (ms / 1000).toFixed(2) + "s";

export function DailySheet({ profile, board, orders, plan, at, goals, choose, close, onGear, onBook, onLibrary, onLegends, onTrain, onDailyReplay, onChallenges }: Props) {
  const [tab, switchTab] = useState<"Today" | "Goals" | "14 Days">("Today");
  const [practice, watch] = useState<Practice>();
  const [finished, finish] = useState(false);
  useEffect(() => {
    if (!practice) return;
    onDailyReplay(true);
    return () => onDailyReplay(false);
  }, [practice, onDailyReplay]);
  const [notice, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const content = session.content;
  const arrival=legendView(profile);
  const pins = goals.filter(g => g.pinned);
  const pin = (goal: Goal, value: number | null) => {
    notify(choose(updateGoalPins(goals, goal.id, value)) ? "" : unsaved);
  };
  const visit = (goal: Goal) => {
    if (goal.value >= goal.target) {
      if (goal.next) pin(goal, goal.next);
      else switchTab("Goals");
    } else if (goal.action === "Today") switchTab("Goals");
    else go(goal.action === "Character" ? onTrain : goal.action === "Collection" ? onBook : undefined);
  };
  const recordKey = deviceKey(profile, "duel");
  const [local, remember] = useState(() => readLocal(recordKey));
  const duel = dailyDuel(profile, content, at, local);
  const chest = orders?.chest;
  const chapterReady = firstDaysReady(profile,at);
  const back = () => practice ? watch(undefined) : tab !== "Today" ? switchTab("Today") : close();
  const go = (route?: () => void) => { close(); route?.(); };
  const unsaved = "Local storage unavailable. Changes last until you leave.";
  useEffect(() => {
    if (duel && local !== duel.key && !duel.best) {
      remember(duel.key);
      if (!writeLocal(recordKey, duel.key)) notify(unsaved);
    }
  }, [duel?.key, local, recordKey]);

  function play(challenge: boolean) {
    if (!duel || saving.current) return;
    try {
      const rule = challenge ? duel.rule : undefined;
      const best = challenge ? duel.challengeBest : duel.best;
      const fight = prepareSparringFight(profile, content, duel.target, rule?.id);
      const improved = fight.summary.outcome === "victory" && (best === undefined || fight.summary.durationMs < best);
      if (improved) {
        const value = [duel.key, challenge ? duel.best : fight.summary.durationMs,
          challenge ? fight.summary.durationMs : duel.challengeBest].join("|");
        remember(value);
        if (!writeLocal(recordKey, value)) notify(unsaved);
      }
      finish(false);
      watch({ fight, scene: zoneScenery(duel.zone), name: duel.enemy.name, improved, rule: rule?.name });
    } catch { notify("Practice unavailable. Reopen Today to refresh the opponent."); }
  }

  async function submit(command: FieldCommand) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    notify("");
    try {
      const result = await session.fieldMission(command);
      if (!result.ok) notify(result.error);
    } catch { notify("Could not save. Check the order before trying again."); }
    finally { saving.current = false; setBusy(false); }
  }

  return <Sheet label="Daily adventures" className="daily-sheet" onClose={close} onBack={back} scrollKey={practice ? "practice" : tab}>
    <div className="daily-heading">
      {practice ? <><SheetBack label="Back to Today" onBack={back}/><h2>{practice.name}</h2></> :
        <div className="daily-tabs">{(["Today", "Goals", "14 Days"] as const).map(t =>
          <button key={t} aria-pressed={t === tab} aria-label={t === "14 Days" ? "The First 14 Days" : undefined}
            aria-description={t === "14 Days" && chapterReady ? "Reward ready" : undefined}
            onClick={() => switchTab(t)}>{t}{t === "14 Days" && chapterReady && <b className="gold"> !</b>}</button>)}</div>}
      <button className="sheet-close" aria-label="Close daily adventures" onClick={close}>×</button>
    </div>
    {notice && <span role="alert">{notice}</span>}
    {practice ? <>
      <div className="combat-frame" data-background={practice.scene}>
        <CombatView active onPracticeEnd={() => finish(true)} heroSprite={content.classDef(practice.fight.record.build.classId).sprite}
          background={practice.scene} practice={practice.fight} />
      </div>
      {finished ? <div className="daily-caption" role="status">
        <strong>{{ victory: "Victory", defeat: "Defeat", timeout: "Timeout" }[practice.fight.summary.outcome]} · {seconds(practice.fight.summary.durationMs)}</strong>
        <span>{practice.improved ? "New best" : "Practice only"}</span>
      </div> : <div className="daily-caption"><span>{practice.rule ?? "Practice · No loot"}</span>
        <button className="btn" onClick={() => finish(true)}>Show result</button></div>}
      <div className="daily-tabs">
        <button className="btn" onClick={() => go(onGear)}>Gear</button>
        <button className="btn primary" onClick={back}>Done</button>
      </div>
    </> : <>
      {tab === "14 Days" ? <FirstDays profile={profile} at={at} remaining={remaining}
        go={route => go(route === "library" ? onLibrary : route === "paths" ? () => onChallenges("paths") : undefined)}/>
      : tab === "Goals" ? <Goals goals={goals} select={goal => {
        pin(goal, goal.pinned ? null : goal.next!);
        if (!goal.pinned) switchTab("Today");
      }}/> : <>
        <EventRewards profile={profile} at={at} plan={plan} />
        {board && orders && <>
          <div className="daily-caption"><strong>Orders</strong><span>Next pair in {remaining(board.waveEnd - at)}</span></div>
          {orders.rows.map(({ order: o, ready, count, outstanding }) => <div className="daily-row" key={o.work} data-highlight={ready > 0}>
            <Treasure token={work[o.work][1]} size={32}/>
            {o.claimed ? <div><strong>{work[o.work][0]}</strong><span>Collected</span></div> :
              <details>
                <summary aria-label={work[o.work][0] + " order details"}>
                  <strong>{work[o.work][0]}{o.target > 1 && " " + o.progress + "/" + o.target} ⌄</strong>
                  <OrderPayout gold={o.reward} time={remaining(o.expiresAt - at)} count={count} />
                </summary>
                <p>{o.work === "channel" ? "Tap Channel Mana once it charges in a Farm or Push fight." :
                  o.work === "salvage" ? "Choose a spare copy in Inventory. Review and confirm salvage there." :
                  "Pay " + SUPPLY_COST + " Gold for one delivery. You have " + number(profile.gold) + " Gold."}</p>
                {count > 1 && <p>One action counts for both. Claim each reward separately.</p>}
                {outstanding.map(item => <p key={item.id}>{item.progress}/{item.target} · {item.reward} Gold · {remaining(item.expiresAt - at)} left</p>)}
              </details>}
            {o.claimed ? <b>✓</b> : ready ? <button disabled={busy} className="btn primary"
              onClick={() => submit({ type: "claimFieldMission", id: o.id })}>Claim{ready > 1 && " (1)"}</button> :
              o.work === "supply" ? <button disabled={busy || profile.gold < SUPPLY_COST} className="btn"
                onClick={() => submit({ type: "supplyFieldCamp", id: o.id, progress: o.totalProgress })}>Pay {SUPPLY_COST} Gold</button>
                : o.work === "salvage" ? <button className="btn" onClick={() => go(onGear)}>Inventory</button>
                : <button className="btn" onClick={close}>{profile.adventure.activity === "idle" ? "Farm / Push" : "To battle"}</button>}
          </div>)}
          <div className="daily-row daily-chest" data-highlight={orders.canOpen}>
            <Treasure token="chest" size={40}/>
            <details>
              <summary aria-label="Weekly chest rewards">
                <strong>Weekly chest {chest && board.state.weekClaims + "/" + chest.required} ⌄</strong>
                <span>{chest ? chest.gold + " Gold · " + chest.scrap + " Scrap" + (profile.library?" · 5 Dust":"") : "All opened ✓"}</span>
                {chest && <progress aria-label="Weekly chest" value={Math.min(board.state.weekClaims, chest.required)} max={chest.required}/>}
              </summary>
              <p>Claim orders before they expire. Week resets in {remaining(board.weekEnd - at)}.</p>
              {FIELD_CHESTS.map((c, i) => <p key={c.required}>{board.state.openedChests > i && "✓ "}{c.required} orders · {c.gold} Gold · {c.scrap} Scrap</p>)}
            </details>
            {orders.canOpen && <button className="btn primary" disabled={busy}
              onClick={() => submit({ type: "claimFieldChest", week: board.week, index: board.state.openedChests })}>Open</button>}
          </div>
        </>}
        <Activities profile={profile} at={at} onLibrary={()=>go(onLibrary)}
          onChallenges={section=>go(()=>onChallenges(section))} />
        {arrival.id!==undefined && <button className="btn block today-legend" onClick={()=>go(onLegends)}>
          <LegendSeal id={arrival.id}/> {arrival.story!.name} · {arrival.pending} waiting ›
        </button>}
        {pins.length ? <div className="daily-pins" role="group" aria-label="Pinned goals">
          {pins.map(g => {
            const reached = g.value >= g.target;
            const action = reached ? (g.next ? "Next · " + number(g.next) : "All reached") :
              g.action === "Today" ? "Goals" : g.action;
            const short = pins.length > 1 ? compactNumber : number;
            return <button key={g.id} onClick={() => visit(g)}
              aria-label={g.name + " · " + number(g.value) + " / " + number(g.target) + " · " + action}>
              <GoalIcon icon={g.icon}/>
              <span><strong>{g.name}</strong>{reached ? "✓ " + action : short(g.value) + " / " + short(g.target)}</span>
              {pins.length === 1 && !reached && <b>{action} ›</b>}
              <progress aria-hidden="true" value={Math.min(g.value,g.target)} max={g.target}/>
            </button>;
          })}
        </div> : <div className="daily-row daily-pin">
          <GoalIcon icon="compass"/>
          <div><strong>Personal goals</strong><span>Track up to three</span></div>
          <button className="btn" onClick={() => switchTab("Goals")}>Choose</button>
        </div>}
        <Finds profile={profile} visit={() => go(onGear)} />
        {duel && <div className="daily-practice">
          <button className="daily-duel" disabled={busy} onClick={() => play(false)} aria-label={"Practice against " + duel.enemy.name}>
            <MenuBackdrop scene={zoneScenery(duel.zone)} />
            <span className="hunt-figure"><SpriteImage name={duel.enemy.sprite} portrait /></span>
            <span>
              <small>{!duel.best && "Daily duel · "}{duel.zone.name} {duel.target.stageIndex + 1}</small>
              <strong>{duel.enemy.name}{duel.count > 1 && " +" + (duel.count - 1)}</strong>
              <small>{duel.best ? "Best " + seconds(duel.best) : "Win to try " + (duel.rule?.name.split(" · ")[0] ?? "a new build")}</small>
              <b>Practice · No loot ›</b>
            </span>
          </button>
          {duel.best && duel.rule && <button className="daily-hard" disabled={busy} onClick={() => play(true)}>
            <strong>{duel.rule.name}</strong><span>{duel.challengeBest ? seconds(duel.challengeBest) : "Try"} ›</span>
          </button>}
        </div>}
      </>}
    </>}
  </Sheet>;
}
