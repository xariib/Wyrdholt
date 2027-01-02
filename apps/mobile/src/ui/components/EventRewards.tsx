import { useRef, useState, useSyncExternalStore } from "react";
import { SPECIAL_MILESTONES, type dailyChestPlan, type DailyDrop, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { compactNumber, number } from "../format";
import "../../styles/event-rewards.css";

const currencies = {
  gold:"Gold", scrap:"Forge Scrap", dust:"Aether Dust", stones:"Waystones", sparks:"Elder Sparks",
};

function Receipt({ drop }: { drop: DailyDrop }) {
  return <span className="rewards-receipt" role="status">
    {(Object.keys(currencies) as (keyof DailyDrop)[]).map(id => drop[id] > 0 &&
      <span key={id} role="img" aria-label={drop[id] + " " + currencies[id]}>
        <i data-token={id} aria-hidden="true"/>{drop[id]}
      </span>)}
  </span>;
}

function timeLeft(ms: number) {
  const mins = Math.max(1, Math.ceil(ms / 60000));
  if (mins < 60) return mins + "m";
  if (mins < 1440) return Math.floor(mins / 60) + "h " + mins % 60 + "m";
  return Math.floor(mins / 1440) + "d " + Math.floor(mins % 1440 / 60) + "h";
}

export function EventRewards({ profile, at, plan }: { profile: Profile; at: number; plan: ReturnType<typeof dailyChestPlan> }) {
  const { ready, completed, orderIds, view } = plan;
  const { day, chest, points, paid, endsAt } = view;
  const next = SPECIAL_MILESTONES[paid];
  const sparks = profile.elderSparks ?? 0;
  const goal = profile.elder?.goal;
  const [chestPanel, showChest] = useState(false);
  const [eventPanel, showEvent] = useState(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const [notice, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [opened, mark] = useState<typeof plan>();
  const justOpened = chest && day === opened?.view.day;
  const bundle = justOpened ? opened : plan;
  const count = bundle.orderIds.length;
  const pending = useRef(false);
  async function open() {
    if (!ready || pending.current) return;
    pending.current = true;
    setBusy(true);
    notify("");
    try {
      const result = await session.openDailyChest(day, orderIds);
      if (result.ok) mark(plan);
      else notify(result.error);
    } catch { notify("Could not save. Check the Daily Chest before trying again."); }
    finally { pending.current = false; setBusy(false); }
  }
  return <section className="event-rewards" data-expanded={chestPanel || eventPanel} aria-label="Special rewards" data-quiet={quiet}>
    <div className="rewards-chest" data-ready={ready}>
      <details onToggle={e=>showChest(e.currentTarget.open)}>
        <summary aria-label={ready ? "Daily Chest ready · Show rewards" : undefined}>
          <i className="rewards-coffer" data-open={!!chest} data-play={!!justOpened} aria-hidden="true" />
          <div className="rewards-title">
            <strong>Daily Chest {chest && "✓ "}<i aria-hidden="true">⌄</i></strong>
            {chest ? <Receipt drop={chest}/> :
              <span>{completed}/3 orders</span>}
          </div>
        </summary>
        <p>Complete three Daily Orders and open the chest before 00:00 UTC.</p>
        {!chest && <p>Opening collects any orders still needed, earliest deadline first. You can also claim them separately.</p>}
        <p>Always 100 Gold and 2 Forge Scrap. Each bonus rolls separately.</p>
        <ul>
          <li><i data-token="dust"/>4 Aether Dust <b>50%</b></li>
          <li><i data-token="stones"/>2 Waystones <b>20%</b></li>
          <li><i data-token="sparks"/>2 Elder Sparks <b>10%</b></li>
        </ul>
      </details>
      {ready && <button className="btn primary" disabled={busy} onClick={open}
        aria-label="Open Daily Chest" aria-describedby={count ? "daily-bundle" : undefined}>Open chest</button>}
    </div>
    {count > 0 && <div className="rewards-bundle" id="daily-bundle" role="status">
      {justOpened ? "Collected" : "Also claims"} {count} {count === 1 ? "order" : "orders"}
      <b><i data-token="gold" aria-hidden="true"/>{bundle.gold} Gold</b>
      <b>+{bundle.points} pts</b>
      {bundle.sparks > 0 && <b>+{bundle.sparks}<i data-token="sparks" role="img" aria-label="Elder Sparks"/></b>}
    </div>}
    {notice && <p role="alert">{notice}</p>}
    <details className="rewards-event" onToggle={e=>showEvent(e.currentTarget.open)}>
      <summary>
        <i data-token="sparks" aria-hidden="true"/>
        <div className="rewards-title">
          <strong>{compactNumber(sparks)}{goal ? "/" + number(goal) + " Sparks" : " Elder Sparks"} <i aria-hidden="true">⌄</i></strong>
        </div>
        <div className="rewards-goal">
          {next ? <b>{points}/{next[0]} pts · +{next[1]}<i data-token="sparks" role="img" aria-label="Elder Sparks"/></b>
            : <b>All earned ✓</b>}
          <div className="rewards-track" aria-hidden="true">
            {SPECIAL_MILESTONES.map(([target], index) => {
              const from = SPECIAL_MILESTONES[index - 1]?.[0] ?? 0;
              const share = Math.max(0, Math.min(1, (points - from) / (target - from)));
              return <i key={target}><i style={{width:100 * share + "%"}}/></i>;
            })}
          </div>
        </div>
      </summary>
      {goal && <p><b>Elder Sparks · {number(sparks)} / {number(goal)}</b>
        {sparks >= goal ? "Goal reached ✓" : number(goal - sparks) + " left to save"}</p>}
      <p><b>14-day event · {timeLeft(endsAt - at)} left</b></p>
      <p>Earn 10 points per Daily Order claimed and 5 per daily Path reward. Elder Sparks arrive automatically.</p>
      <div className="rewards-marks">
        {SPECIAL_MILESTONES.map(([target, n], i) => <div key={target} data-paid={paid > i}>
          <span>{target} pts</span>
          <b>{paid > i ? "✓ " : "+"}{n}<i data-token="sparks" role="img" aria-label="Elder Sparks"/></b>
        </div>)}
      </div>
      <p>{number(points)} points this event · {number(sparks)} Elder Sparks saved</p>
    </details>
  </section>;
}
