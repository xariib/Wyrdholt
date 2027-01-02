import { useEffect, useMemo, useState } from "react";
import { firstDaysReady, dailyChestPlan, fieldMissionBoard, FIRST_FIELD_EVENT, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { dailyOrders, deviceKey, personalGoals, readLocal, writeLocal, type Goal } from "../dailyModel";
import { compactNumber, number } from "../format";
import { Sheet } from "./Common";
import { Treasure } from "./FieldMissionBoard";
import { MasteryIcon } from "./icons";
import "../../styles/daily.css";

export function GoalIcon({ icon }: { icon: Goal["icon"] }) {
  return icon === "mastery" ? <MasteryIcon /> : <Treasure token={icon} size={24} />;
}

export interface DailyRoutes {
  onGear: () => void;
  onTrain: () => void;
  onBook: () => void;
  onLibrary: () => void;
  onLegends: () => void;
  onChallenges: (section:"paths"|"crucible") => void;
  onDailyReplay: (watching: boolean) => void;
}

type DailyModule = typeof import("./DailySheet");
let loaded: DailyModule | undefined;

export function DailyEntry({ profile, ...routes }: DailyRoutes & { profile: Profile }) {
  const key = deviceKey(profile, "goal");
  const [pin, select] = useState(() => readLocal(key));
  const [open, show] = useState(false);
  const [failed, fail] = useState(false);
  const [module, setModule] = useState(loaded);
  const [now, refresh] = useState(Date.now);
  const at = Math.max(profile.clock.lastSettledWallMs, now);
  const minute = Math.floor(at / 60000);
  const board = useMemo(() => at < FIRST_FIELD_EVENT ? null : fieldMissionBoard(profile, at),
    [profile.fieldMissions, minute, profile.createdAtWallMs]);
  const orders = useMemo(() => board && dailyOrders(board), [board]);
  const goals = personalGoals(profile, session.content, pin);
  const pinned = goals.filter(g => g.pinned);
  const goal = pinned[0];
  const plan = useMemo(() => dailyChestPlan(profile, at, board ?? undefined), [board, minute, profile.special]);
  const ready = (orders?.available ?? 0) + (plan.ready ? 1 : 0) + Number(firstDaysReady(profile,at));
  useEffect(() => {
    const update = () => refresh(Date.now());
    const clock = setTimeout(update, Math.max(1, 60000 - Date.now() % 60000));
    document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(clock); document.removeEventListener("visibilitychange", update); };
  }, [now]);
  useEffect(() => {
    if (!open || module) return;
    let active = true;
    void import("./DailySheet").then(m => {
      loaded = m;
      if (active) setModule(m);
    }, () => { if (active) fail(true); });
    return () => { active = false; };
  }, [open, module]);

  function choose(id: string | null) {
    select(id);
    return writeLocal(key, id);
  }
  const close = () => show(false);
  return <>
    <button className="daily-entry" aria-label={"Today · Daily adventures and player goals" +
      (ready ? " · " + ready + (ready === 1 ? " reward ready" : " rewards ready") : "") +
      pinned.map(g => " · " + g.name + " " + number(g.value) + "/" + number(g.target)).join("")}
      onClick={() => { refresh(Date.now()); fail(false); show(true); }}>
      {goal ? <><span><GoalIcon icon={goal.icon} />Today</span>
        <b>{goal.value >= goal.target ? "✓ Done" : compactNumber(goal.value) + "/" + compactNumber(goal.target)}</b></>
        : <><Treasure token={ready ? "chest" : "compass"} size={24} />Today</>}
      {ready > 0 && <i>{ready}</i>}
    </button>
    {open && (module ? <module.DailySheet {...routes} profile={profile} goals={goals} choose={choose}
      board={board} orders={orders} plan={plan} at={at} close={close} /> :
      <Sheet label="Loading daily adventures" onClose={close}>
        <p role="status">{failed ? "Unable to open daily adventures. Try again." : "Opening daily adventures…"}</p>
        <button className="btn" onClick={close}>Close</button>
      </Sheet>)}
  </>;
}
