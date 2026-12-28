import { useEffect, useRef, useState } from "react";
import { FIELD_CHESTS, prepareSparringFight, SUPPLY_COST, type FieldCommand, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { zoneScenery } from "../../art/scenery";
import { dailyDuel, deviceKey, readLocal, writeLocal, type Board, type dailyOrders, type Goal } from "../dailyModel";
import { number } from "../format";
import { Sheet } from "./Common";
import { GoalIcon, type DailyRoutes } from "./DailyEntry";
import { Treasure } from "./FieldMissionBoard";
import { CombatView } from "./CombatView";
import { MenuBackdrop, SheetBack } from "./MenuArt";
import { SpriteImage } from "./icons";

interface Props extends DailyRoutes {
  profile: Profile;
  board: Board | null;
  orders: ReturnType<typeof dailyOrders> | null;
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

function Goals({ goals, select }: { goals: Goal[]; select: Props["choose"] }) {
  const total = goals.reduce((n, g) => n + g.targets.length, 0);
  const earned = goals.reduce((n, g) => n + g.earned, 0);
  return <>
    <div className="daily-caption"><strong>Milestones</strong><span>{earned} / {total} reached</span></div>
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
        {goal.pinned ? <button className="btn" aria-label={"Unpin " + goal.name} onClick={() => select(null)}>Unpin</button>
          : goal.next ? <button className="btn" aria-label={"Pin " + goal.name} onClick={() => select(goal.id + "/" + goal.next)}>Pin</button>
          : <strong>✓ All</strong>}
      </div>
    </div>)}
    <small>Pin one goal per class on this device. Tap a goal to see every milestone.</small>
  </>;
}

type Practice = { fight: ReturnType<typeof prepareSparringFight>; scene: ReturnType<typeof zoneScenery>; name: string; improved: boolean; rule?: string };
const seconds = (ms: number) => (ms / 1000).toFixed(2) + "s";

export function DailySheet({ profile, board, orders, at, goals, choose, close, onGear, onBook, onTrain, onDailyReplay }: Props) {
  const [tab, switchTab] = useState<"Today" | "Goals">("Today");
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
  const goal = goals.find(g => g.pinned);
  const recordKey = deviceKey(profile, "duel");
  const [local, remember] = useState(() => readLocal(recordKey));
  const duel = dailyDuel(profile, content, at, local);
  const chest = orders?.chest;
  const back = () => practice ? watch(undefined) : tab === "Goals" ? switchTab("Today") : close();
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
      {practice && <SheetBack label="Back to Today" onBack={back}/>}
      <h2>{practice ? practice.name : "Daily adventures"}</h2>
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
      <div className="daily-tabs">{(["Today", "Goals"] as const).map(t =>
        <button key={t} aria-pressed={t === tab} onClick={() => switchTab(t)}>{t}</button>)}</div>
      {tab === "Goals" ? <Goals goals={goals} select={id => {
        const ok = choose(id);
        if (!ok) notify(unsaved);
        if (id) switchTab("Today");
        return ok;
      }}/> : <>
        {duel && <button className="daily-duel" disabled={busy} onClick={() => play(false)} aria-label={"Practice against " + duel.enemy.name}>
          <MenuBackdrop scene={zoneScenery(duel.zone)} />
          <span className="hunt-figure"><SpriteImage name={duel.enemy.sprite} portrait /></span>
          <span>
            <small>Daily duel · {duel.zone.name} {duel.target.stageIndex + 1}</small>
            <strong>{duel.enemy.name}{duel.count > 1 && " +" + (duel.count - 1)}</strong>
            <small>{duel.best ? "Best " + seconds(duel.best) : "Win to try " + (duel.rule?.name.split(" · ")[0] ?? "a new build")}</small>
            <b>Practice · No loot ›</b>
          </span>
        </button>}
        {duel?.best && duel.rule && <button className="daily-hard" disabled={busy} onClick={() => play(true)}>
          <strong>{duel.rule.name}</strong><span>{duel.challengeBest ? seconds(duel.challengeBest) : "Try"} ›</span>
        </button>}
        <div className="daily-row daily-pin">
          <GoalIcon icon={goal?.icon ?? "compass"}/>
          <div><strong>{goal ? goal.name : "Personal goal"}</strong>
            <span>{goal ? goal.value >= goal.target ? "✓ Milestone reached" : number(goal.value) + " / " + number(goal.target) : "Choose what to track"}</span></div>
          {!goal || goal.value >= goal.target ?
            <button className="btn" onClick={() => {
              if (goal?.next) { if (!choose(goal.id + "/" + goal.next)) notify(unsaved); }
              else switchTab("Goals");
            }}>{goal?.next ? "Next · " + number(goal.next) : "Choose"}</button>
            : <button className="btn" onClick={() => goal.action === "Today" ? switchTab("Goals") :
                go(goal.action === "Character" ? onTrain : goal.action === "Collection" ? onBook : undefined)}>
              {goal.action === "Today" ? "Goals" : goal.action}</button>}
        </div>
        {board && orders && <>
          <div className="daily-caption"><strong>Orders</strong><span>Next pair in {remaining(board.waveEnd - at)}</span></div>
          {orders.rows.map(({ order: o, ready, count, outstanding }) => <div className="daily-row" key={o.work} data-highlight={ready > 0}>
            <Treasure token={work[o.work][1]} size={32}/>
            {o.claimed ? <div><strong>{work[o.work][0]}</strong><span>Collected</span></div> :
              <details>
                <summary aria-label={work[o.work][0] + " order details"}>
                  <strong>{work[o.work][0]}{o.target > 1 && " " + o.progress + "/" + o.target} ⌄</strong>
                  <span>{(count > 1 ? count + " × " : "") + o.reward + " Gold · " + remaining(o.expiresAt - at)}</span>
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
                <span>{chest ? chest.gold + " Gold · " + chest.scrap + " Scrap" : "All opened ✓"}</span>
                {chest && <progress aria-label="Weekly chest" value={Math.min(board.state.weekClaims, chest.required)} max={chest.required}/>}
              </summary>
              <p>Claim orders before they expire. Week resets in {remaining(board.weekEnd - at)}.</p>
              {FIELD_CHESTS.map((c, i) => <p key={c.required}>{board.state.openedChests > i && "✓ "}{c.required} orders · {c.gold} Gold · {c.scrap} Scrap</p>)}
            </details>
            {orders.canOpen && <button className="btn primary" disabled={busy}
              onClick={() => submit({ type: "claimFieldChest", week: board.week, index: board.state.openedChests })}>Open</button>}
          </div>
        </>}
      </>}
    </>}
  </Sheet>;
}
