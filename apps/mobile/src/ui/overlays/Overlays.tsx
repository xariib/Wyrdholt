import { ASHEN_KING_ID, findInstance, plannedTalentIds, type Profile, type RunResult } from "@emberbound/game-core";
import { useMemo, useState } from "react";
import { session, type OfflineView } from "../../game/session";
import { Bar, Modal } from "../components/Common";
import { returnFind } from "../returnFind";
import { ItemIcon, FarmIcon, PushIcon, NavIcon, MasteryIcon } from "../components/icons";
import { MenuBackdrop } from "../components/MenuArt";
import { UniqueResult } from "../components/UniqueEncounter";
import { zoneScenery } from "../../art/scenery";
import { TrainingLink } from "../components/TrainingLink";
import { BossTactics, bossGuide } from "../components/BossTell";
import { bossResultLabel, duration, hp, number, rarityColor } from "../format";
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

export function OfflineOverlay({ data, onChallenge, onReview }: {
  data: OfflineView;
  onChallenge: (id: string) => void;
  onReview: (focus: GearFocus | "new") => void;
}) {
  const { summary: s, telemetry } = data;
  const content = session.content;
  const finds = content.raritiesByOrder.filter(r => (s.gearByRarity?.[r.id] ?? 0) > 0);
  const target = s.push.zoneId && content.zone(s.push.zoneId).name;
  const history = data.kept && s.push.zoneId && s.push.status !== "none" ? attemptHistory(data.profileAfter, s.push.zoneId) : [];
  const { last, prev, summary } = comparison(history);
  const ashen = content.soloBosses.get(ASHEN_KING_ID);
  const newlyOpened = s.push.status === "cleared" && ashen?.unlockZoneId === s.push.zoneId;
  const bossId = s.boss ? s.boss.bossId ?? ASHEN_KING_ID : newlyOpened ? ASHEN_KING_ID : null;
  const profile = (data.kept && session.profile) || data.profileAfter;
  const [training, setTraining] = useState<TreeSection | null>(null);
  const tree = content.talentTrees.get(profile.character.activeClassId);
  const points = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const find = useMemo(() => returnFind(profile, content, telemetry.firstNewId, telemetry.endNewId,
    new Set(s.uniqueResults?.flatMap(r => r.reward ? [r.reward.instanceId] : []))),
  [data, content, profile, telemetry, s]);
  const bossName = s.boss && content.soloBosses.get(s.boss.bossId ?? ASHEN_KING_ID)?.name;
  const time = duration(s.requestedMs);
  const canTrain = data.kept && (points?.skillReady || points?.statsReady);
  return <><Modal label="Offline rewards" onClose={() => session.dismissOffline()}>
    <div className="return-report">
      <header className="journal-heading">
        <MenuBackdrop scene={zoneScenery(content.zone(s.zoneAtStart))} />
        <h2>While you were away…</h2>
        <div className="small muted">{time} away · {number(s.victories)} wins</div>
        {s.capped && <strong className="small gold">Time limit · {duration(s.simulatedMs)} rewarded</strong>}
        {!data.kept && <strong className="small">Preview only</strong>}
      </header>
      <div className="return-growth" aria-label="Character progress">
        <span>Level {s.levelBefore}{s.levelAfter !== s.levelBefore && <> → {s.levelAfter}</>}</span>
        <span><MasteryIcon /> Mastery {telemetry.masteryRankBefore}{telemetry.masteryRankAfter !== telemetry.masteryRankBefore && <> → {telemetry.masteryRankAfter}</>}</span>
      </div>
      {target && <div className="small"><strong>{s.push.status === "cleared" ? target + " cleared!" : target + " · " +
        (last ? attemptProgress(prev, last) : "reached encounter " + s.push.stage)}</strong>
        {summary && <div className="muted">{summary}</div>}</div>}
      {s.boss && <div className="small">{bossName} · {s.boss.result ? bossResultLabel(s.boss.result) : "in progress"}</div>}
      <div className="kept-rewards small">
        <span>{s.gold >= 0 ? "+" : ""}{number(s.gold)} Gold</span>
        <span>+{number(s.xp)} XP</span>
        <span>+{number(s.mastery)} Mastery</span>
        {!!s.riftShards && <span>+{s.riftShards} Rift Shards</span>}
      </div>
      {find && <div className="return-item">
        <ItemIcon item={find.item} icon={find.item.icon} rarityColor={rarityColor(content, find.item.rarity)} size={40} />
        <span><strong>{find.item.name}</strong>
          <small>{content.rarity(find.item.rarity).name} · {find.hint}</small>
        </span>
        {data.kept && <button className="btn primary" aria-label={(find.duplicate ? "Review " : "Compare ") + find.item.name}
          onClick={() => {
            const copy = findInstance(profile, find.instanceId);
            onReview(find.duplicate || copy?.baseId !== find.item.id ? "new" :
              { slot: find.item.slot, instanceId: find.instanceId, baseId: find.item.id, viaInventory: true });
          }}>
          {find.duplicate ? "Review" : "Compare"}
        </button>}
      </div>}
      {bossId ? <button className="btn block" onClick={() => { session.dismissOffline(); onChallenge(bossId); }}>
        {s.boss ? s.boss.result ? "View Challenges" : `Watch Tier ${s.boss.tier} in Challenges` : `View ${ashen?.name} challenge`}
      </button> : canTrain && !find && <button className="btn primary block" onClick={() => setTraining(points?.skillReady ? "paths" : "stats")}>
        {points?.skillReady ? "Learn a skill" : "Spend " + pointsLabel(points!.statAvailable, "stat")}
      </button>}
      {s.uniqueResults?.slice(-1).map(result => <UniqueResult key={result.occurrenceId} result={result} compact />)}
      <details className="guide-note small">
        <summary>All rewards · {number(s.itemsFound)} {s.itemsFound === 1 ? "item" : "items"}</summary>
        <div className="stack">
          <div data-testid="offline-items">{finds.length ? finds.map(r => <span key={r.id} style={{color:r.color, marginRight:8}}>{r.name} ×{s.gearByRarity?.[r.id]}</span>) : s.lootHandled ? "No gear kept" : "No gear found"}</div>
          {s.lootHandled && <div>{number(s.lootHandled.salvaged)} auto-salvaged · {number(s.lootHandled.merges)} merges · +{number(s.lootHandled.scrap)} Forge Scrap</div>}
          {data.notable.map(i => <div key={i.instanceId}>{content.item(i.baseId).name}</div>)}
          {s.uniqueResults?.slice(0,-1).map(result => <UniqueResult key={result.occurrenceId} result={result} compact />)}
          {Object.entries(telemetry.masteryByClass).map(([id, xp]) => <div key={id}>{content.classDef(id).name} · +{number(xp)} Mastery</div>)}
          {telemetry.targets.map((segment, i) => <div key={i}>{content.zone(segment.zoneId).name} · {segment.mode} · {duration(segment.ms)}</div>)}
          <div>{number(s.fights)} fights · {number(s.defeats)} defeats · {duration(s.simulatedMs)} rewarded</div>
          {data.kept && s.itemsFound > 0 && <button className="btn" onClick={() => onReview("new")}>Review new gear</button>}
        </div>
      </details>
      <button className="btn block" onClick={() => session.dismissOffline()}>Continue</button>
    </div>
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
  const targetLevel = failedStage?.levelPressure?.level;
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
            <TrainingLink compact target={{ zoneId: zone.id, stageIndex: result.stage - 1 }} />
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
