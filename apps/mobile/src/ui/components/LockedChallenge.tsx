import { NavIcon } from "./icons";

export function LockedChallenge({ title, requirement }: { title: string; requirement: string }) {
  return <div className="locked-challenge">
    <span className="challenge-lock"><NavIcon name="lock" /></span>
    <div>
      <h3>{title} <span className="small muted">· Locked</span></h3>
      <p className="small muted">{requirement}</p>
    </div>
  </div>;
}
