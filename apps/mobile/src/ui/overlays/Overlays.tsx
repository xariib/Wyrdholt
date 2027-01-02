import { RESOLVE_TRAINING, resolveRank, ASHEN_KING_ID, plannedTalentIds, type Profile, type RunResult } from "@emberbound/game-core";
import { useMemo, useState } from "react";
import { session, type OfflineView } from "../../game/session";
import { Bar, Modal, ProgressSeal } from "../components/Common";
import { returnFind } from "../returnFind";
import { useTracked } from "../components/GearSources";
import { FarmIcon, PushIcon, NavIcon, MasteryIcon } from "../components/icons";
import { MenuBackdrop } from "../components/MenuArt";
import { Treasure } from "../components/FieldMissionBoard";
import { ReturnRewards } from "./ReturnRewards";
import { zoneScenery } from "../../art/scenery";
import { BeaconLink } from "../components/BeaconLink";
import { BossTactics, bossGuide } from "../components/BossTell";
import { bossResultLabel, duration, hp, number } from "../format";
import { safeFarmZone } from "../adventureModel";
import { classInventory, isEquippedDuplicate, slotViews } from "../gearModel";
import { attemptHistory, attemptLabel, attemptProgress, buildChanges, buildState, type Attempt } from "../../game/attempts";
import { skillTreeProgress, pointsLabel } from "../skillTreeModel";
import { SkillTree, type TreeSection } from "../screens/SkillTree";
import type { GearFocus } from "../screens/Gear";

/** Only compare completed Push fights. Changes during Farm belong to the next try. */
function comparison(history: Attempt[]) {
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  const changes = last && prev ? buildChanges(prev, last, session.content) : [];
  return { last, prev, changes, summary: prev ? changes.join(" · ") || "Same build" : "" };
}

function StageTrack({ stage, total, previous }: { stage: number; total: number; previous?: number }) {
  return <div className="attempt-track" role="img" aria-label={`Stage ${stage} of ${total}`}>
    {Array.from({ length: total }, (_, i) =>
      <i key={i} className={i + 1 === stage ? "here" : i + 1 < stage ? "past" : ""}
        data-previous={previous === i + 1 && previous !== stage || undefined} />)}
  </div>;
}

export function OfflineOverlay({ data, onChallenge, onReview, retryZone, onRetry }: {
  data: OfflineView;
  retryZone?: string;
  onRetry: (zoneId: string) => void;
  onChallenge: (id: string) => void;
  onReview: (focus: GearFocus | "new") => void;
}) {
  const { summary: s, telemetry } = data;
  const content = session.content;
  const target = s.push.zoneId && content.zone(s.push.zoneId).name;
  const history = data.kept && s.push.zoneId && s.push.status !== "none" ? attemptHistory(data.profileAfter, s.push.zoneId) : [];
  const { last, prev, changes, summary } = comparison(history);
  const ashen = content.soloBosses.get(ASHEN_KING_ID);
  const newlyOpened = s.push.status === "cleared" && ashen?.unlockZoneId === s.push.zoneId;
  const bossId = s.boss ? s.boss.bossId ?? ASHEN_KING_ID : newlyOpened ? ASHEN_KING_ID : null;
  const profile = (data.kept && session.profile) || data.profileAfter;
  const [training, setTraining] = useState<TreeSection | null>(null);
  const tree = content.talentTrees.get(profile.character.activeClassId);
  const points = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const trackedId = useTracked(profile, profile.character.activeClassId)?.id;
  const find = useMemo(() => returnFind(profile, content, telemetry.firstNewId, telemetry.endNewId,
    new Set(s.uniqueResults?.flatMap(r => r.reward ? [r.reward.instanceId] : [])), trackedId),
  [data, content, profile, telemetry, s, trackedId]);
  const bossName = s.boss && content.soloBosses.get(s.boss.bossId ?? ASHEN_KING_ID)?.name;
  const time = duration(s.requestedMs).replace(/ 0[ms]$/, "");
  const cap = duration(s.simulatedMs).replace(/ 0[ms]$/, "");
  const canTrain = data.kept && (points?.skillReady || points?.statsReady);
  const retry = data.kept && !bossId && retryZone;
  const compare = data.kept && !bossId && find && (!find.duplicate || find.tracked) ? find : null;
  const largestReward = Math.max(Math.abs(s.gold), s.xp, s.mastery);
  return <><Modal className="return-report" label="Offline rewards" onClose={() => session.dismissOffline()}>
    <div className="return-body">
      <header className="return-heading">
        <MenuBackdrop scene={zoneScenery(content.zone(s.zoneAtStart))} />
        <div>
          <h2>Welcome back</h2>
          <div>{time} away{s.capped && <strong> · {cap} cap</strong>}</div>
          {!data.kept && <strong>Preview only</strong>}
        </div>
        <Treasure token="chest" size={72} />
      </header>
      <div className="return-totals" data-size={largestReward >= 1_000_000 ? "millions" : largestReward >= 100_000 ? "large" : undefined}>
        <div><span><i className="coin" aria-hidden="true" /> Gold</span>
          <b>{s.gold > 0 ? "+" : ""}{number(s.gold)}</b>
        </div>
        <div><span><svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
          <path d="M7 0h2v4h2v2h2v1h3v2h-4v1h-1v2H9v4H7v-4H5v-2H4V9H0V7h3V6h2V4h2Z"/>
          <path fill="#efffea" d="M7 5h2v2h2v2H9v2H7V9H5V7h2Z"/>
        </svg> XP</span><b>{s.xp > 0 ? "+" : ""}{number(s.xp)}</b></div>
        <div className="return-mastery-xp"><span><MasteryIcon /> Mastery XP</span> <b>{s.mastery > 0 ? "+" : ""}{number(s.mastery)}</b></div>
      </div>
      {s.research && <div className="small" role="status">
        {s.research.completed > 0 && <ProgressSeal kind="research" small/>}
        Grand Library · {s.research.completed} completed
        {!!s.research.paidGold && " · "+number(s.research.paidGold)+" Gold spent (included above)"}
        {!!s.research.dust && " · +"+s.research.dust+" Aether Dust"}
      </div>}
      <div className="return-growth">
        <div><span>Wins</span> <b>{number(s.victories)}</b></div>
        <div><span>{s.levelAfter > s.levelBefore && <ProgressSeal kind="level" small/>}Level</span>
          <b>{s.levelBefore}{s.levelAfter !== s.levelBefore && <> → <em>{s.levelAfter}</em></>}</b></div>
        <div><span><MasteryIcon /> Mastery</span> <b>{telemetry.masteryRankBefore}{telemetry.masteryRankAfter !== telemetry.masteryRankBefore && <> → <em>{telemetry.masteryRankAfter}</em></>}</b></div>
      </div>
      <div className="return-options">
        {!!s.riftShards && <strong className="small gold">+{number(s.riftShards)} Rift Shards</strong>}
        {target && <div className="small"><strong>{s.push.status === "cleared" ? target + " cleared!" : target + " · " +
          (last ? attemptProgress(prev, last) : "reached encounter " + s.push.stage)}</strong>
          {summary && <div className="muted">{changes.length > 2 ? changes[0] + " · +" + (changes.length - 1) + " more" : summary}</div>}</div>}
        {s.boss && <div className="small">{bossName} · {s.boss.result ? bossResultLabel(s.boss.result) : "in progress"}</div>}
        {data.kept && bossId ? <button className="btn block" onClick={() => { session.dismissOffline(); onChallenge(bossId); }}>
          {s.boss ? s.boss.result ? "View Challenges" : `Watch Tier ${s.boss.tier} in Challenges` : `View ${ashen?.name} challenge`}
        </button> : (canTrain || compare || retry) && <div className="return-choices" role="group" aria-label="Next steps">
          {canTrain && <button className="btn primary"
            aria-label={points?.skillReady ? "Train · Learn a skill" : "Train · Spend " + pointsLabel(points!.statAvailable, "stat")}
            onClick={() => setTraining(points?.skillReady ? "paths" : "stats")}>
            <NavIcon name={points?.skillReady ? "skills" : "stats"} />Train
          </button>}
          {compare && <button className="btn" aria-label={"Gear · Compare " + compare.item.name + " · " + compare.hint}
            onClick={() => onReview({ slot: compare.item.slot, baseId: compare.item.id, instanceId: compare.instanceId, viaInventory: true })}>
            <NavIcon name="gear" />Gear
          </button>}
          {retry && <button className="btn" aria-label={"Push · Retry " + content.zone(retry).name} onClick={() => onRetry(retry)}>
            <PushIcon />Push
          </button>}
        </div>}
        <ReturnRewards data={data} featured={find?.item.id} changes={summary} onReview={() => onReview("new")} />
      </div>
    </div>
    <footer><button className="btn gold block" onClick={() => session.dismissOffline()}>Continue{retry && profile.adventure.activity === "farm" && <span aria-hidden="true"> · Farming</span>}</button></footer>
  </Modal>
  {tree && training && <SkillTree profile={profile} tree={tree} section={training} onClose={() => setTraining(null)} />}</>;
}

export function RunResultOverlay({ result, profile, newCount, onReview, onRetry }: {
  result: RunResult; profile: Profile; newCount: number;
  onReview: (focus: GearFocus | "new" | null) => void; onRetry: () => void;
}) {
  const content = session.content;
  const zone = content.zone(result.zoneId);
  // After a failed Push the safe choice is the strongest cleared zone (or the first trail).
  // The session already started that safe Farm, so progress continues while this is open.
  const run = profile.adventure.run;
  const farming = profile.adventure.activity === "farm" && run !== null;
  const farmZone = farming ? content.zone(run.zoneId) : safeFarmZone(profile, content);
  const farmName = run?.mode === "trail" || !profile.adventure.zones[farmZone.id]?.cleared ? `the ${farmZone.name} trail` : farmZone.name;
  const farmLabel = farming ? `Keep farming ${farmName}` : `Farm ${farmName}`;
  const failedStage = zone.stages[Math.max(0, result.stage - 1)];
  const guide = bossGuide(content, zone.id, result.stage - 1);
  const resolve=profile.adventure.zones[zone.id]?.resolve;
  const help=resolve?.stage===result.stage ? resolve : undefined;
  const rank=resolveRank(help);
  const practice=content.snapshot.zones.find(z=>z.unlocks.includes(zone.id));
  const classTip: Record<string,string>={
    warrior:"Train Armor and equip a stronger chest piece.",
    mage:"Train HP and try a ward against heavy hits.",
    ranger:"Train Attack and compare your bow in Gear.",
    monk:"Train HP and try a healing skill.",
  };
  const fire=zone.watchfires?.find(w=>w.stage===result.stage);
  const relief=rank===5 && help?.practice===RESOLVE_TRAINING;
  const targetLevel = fire ? fire.level-(relief?2:0) : failedStage?.levelPressure?.level;
  const [training, setTraining] = useState<TreeSection | null>(null);
  const tree = content.talentTrees.get(profile.character.activeClassId);
  const points = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const train = points?.skillReady ? "Learn a skill" : points?.statsReady ? "Spend " + pointsLabel(points.statAvailable, "stat") : null;
  const history = attemptHistory(profile, zone.id);
  const { last, prev, changes, summary } = comparison(history);
  const progress = last && attemptProgress(prev, last);
  const next = last?.details ? buildChanges(last, buildState(profile, content), content) : [];
  const trained = next.length > 0;
  const retryPrimary = trained || (!train && !newCount);
  const equipped = new Map(slotViews(profile, content).map(slot => [slot.slot, slot.equipped?.instance]));
  const inventory = classInventory(profile, content);
  const find = newCount === 1 ? inventory.find(item => item.isNew) : null;
  const hasBuildOption = inventory.some(item => {
    const worn = equipped.get(content.item(item.baseId).slot);
    return item.id !== worn?.id && !isEquippedDuplicate(item, worn);
  });
  const review = (focus: GearFocus | "new" | null) => {
    session.dismissRunResult();
    onReview(focus);
  };
  return (
    <><Modal label={result.kind === "timeout" ? "Out of time" : "Defeated"} onClose={() => session.dismissRunResult()}>
      <div className="rematch">
        <header className="journal-heading">
          <MenuBackdrop scene={zoneScenery(zone)} />
          <div className="small muted">{zone.name} · <span>{result.kind === "timeout" ? "Out of time" : "Defeated"}</span></div>
          <div className="row spread">
            <h2>{progress?.startsWith("Stage") ? progress : `Stage ${result.stage}`}</h2>
            {result.newBest && <span className="tag gold">New best</span>}
          </div>
          <StageTrack stage={result.stage} total={result.stagesTotal} previous={prev?.stage} />
        </header>
        <div className="small rematch-hp">
          {progress?.startsWith("Enemy") ? <strong>{progress}</strong> :
            <div className="row spread"><span>Enemy HP left</span><strong>{hp(result.enemyHp100)} / {hp(result.enemyMaxHp100)}</strong></div>}
          <Bar value={result.enemyHp100} max={result.enemyMaxHp100} kind="hp" label="Enemy HP left" />
          {summary && <div className="muted">{changes.length > 2 ? changes[0] + " · +" + (changes.length - 1) + " more" : summary}</div>}
          {targetLevel !== undefined && profile.character.level < targetLevel && <p className="gold">Recommended · Lv {targetLevel}</p>}
        </div>
        <div className="small kept-rewards">
          <strong>✓ Kept</strong>
          <span>{number(result.totals.xp)} XP</span>
          <span><MasteryIcon />{number(result.totals.mastery)} <span className="sr-only">Mastery</span></span>
          <span><i className="coin" aria-hidden="true" />{number(result.totals.gold)} <span className="sr-only">gold</span></span>
          <span><NavIcon name="gear" />{number(result.totals.items)} {result.totals.items === 1 ? "drop" : "drops"}</span>
        </div>
        <div className="stack retry-options">
          {trained && <div className="small gold" role="status">{profile.pending ? "Queued" : "Next try"} · {next.slice(0, 2).join(" · ")}</div>}
          {help && <details className="guide-note small">
            <summary>Resolve {rank}/5 · {rank===5?"Full strength":(3-help.defeats%3)+(help.defeats%3===2?" loss to next rank":" losses to next rank")}</summary>
            <p>Stage {result.stage} only · −{rank*6}% enemy damage · −{rank*3}% enemy HP. Clears on victory.</p>
            <Bar value={rank} max={5} kind="mastery" label="Resolve" />
            <p>One rank per 3 defeats.{practice && " Farm "+practice.name+" · "+number(help.practice)+" clears (+1 at 30 and 60)."}</p>
            {fire && practice && <p>{relief?"Trained · counts as 2 levels higher against this fire.":"At rank 5 and "+number(RESOLVE_TRAINING)+" clears, lower this target by 2 levels."}</p>}
            <p>{result.kind==="timeout"?"Time ran out. Upgrade your weapon in Forge.":classTip[profile.character.activeClassId]}</p>
          </details>}
          {!help && !trained && farming && <div className="small muted">{train
            ? "Farm is running. Train before your next Push."
            : newCount ? "Farm is running. Check your drops before retrying."
            : "Farm for gear or choose a beacon to light."}</div>}
          {train && <button className={retryPrimary ? "btn block" : "btn primary block"} onClick={() => setTraining(points?.skillReady ? "paths" : "stats")}>
            <NavIcon name={points?.skillReady ? "skills" : "stats"} />{train}
          </button>}
          {newCount > 0 ? <button className={train || trained ? "btn block" : "btn primary block"}
            onClick={() => review(find ? { slot: content.item(find.baseId).slot, baseId: find.baseId, instanceId: find.id, viaInventory: true } : "new")}>
            <NavIcon name="gear" />{find ? "Compare " + content.item(find.baseId).name : `Review new gear (${newCount})`}</button>
            : hasBuildOption && <button className="btn block" onClick={() => review(null)}>Change build</button>}
          <div className="rematch-actions">
            <button className="btn" aria-label={farmLabel} onClick={() => farming ? session.dismissRunResult() : void session.changeActivity("startFarm", farmZone.id)}>
              <FarmIcon />{farming ? "Keep farming" : "Farm"}
            </button>
            <BeaconLink zoneId={zone.id} />
            <button className={retryPrimary ? "btn primary" : "btn"} aria-label={"Retry " + zone.name} onClick={onRetry}><PushIcon />Retry</button>
          </div>
        </div>
        {guide && <BossTactics guide={guide} />}
        <details className="guide-note small"><summary>Battle details</summary>
          {last && failedStage && <p>Lv {last.level} {content.classDef(last.classId).name} · M{last.rank} vs. {result.enemiesAlive} {result.enemiesAlive === 1 ? "enemy" : "enemies"} · Lv {failedStage.level}</p>}
          <p>Enemy HP left · {hp(result.enemyHp100)} / {hp(result.enemyMaxHp100)}</p>
          <p>XP and Mastery count up to their caps. Drops include gear processed by loot rules.</p>
          <p>{farmLabel}. {farming && "Farming XP and gear, even offline."} Retry from stage 1.</p>
          {history.length > 0 && <div data-testid="attempt-trail">
            {history.slice(-4).map(a => attemptLabel(a, content)).join(" → ")}
            {summary && <p>{summary}</p>}
            {trained && <p>Next try · {next.join(" · ")}</p>}
          </div>}
          {targetLevel !== undefined && profile.character.level < targetLevel && <p>{zone.description}</p>}
        </details>
      </div>
    </Modal>
    {tree && training && <SkillTree profile={profile} tree={tree} section={training} onClose={() => setTraining(null)} />}</>
  );
}
