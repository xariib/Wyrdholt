import { ASHEN_KING_ID, heroStatsFor, plannedTalentIds, type Profile, type RunResult } from "@emberbound/game-core";
import { useState } from "react";
import { session, type OfflineView } from "../../game/session";
import { Bar, Modal } from "../components/Common";
import { MenuBackdrop } from "../components/MenuArt";
import { UniqueResult } from "../components/UniqueEncounter";
import { zoneScenery } from "../../art/scenery";
import { bossResultLabel, duration, hp, number } from "../format";
import { safeFarmZone } from "../adventureModel";
import { classInventory, isEquippedDuplicate, slotViews } from "../gearModel";
import { attemptHistory, attemptLabel, buildChanges, type Attempt } from "../../game/attempts";
import { skillTreeProgress, pointsLabel } from "../skillTreeModel";
import { SkillTree, type TreeSection } from "../screens/SkillTree";

/**
 * The last few Push attempts in this zone and what changed since the previous one, so the
 * player can see progress between meaningful upgrades (C1 retune).
 */
function AttemptTrail({ profile, zoneId }: { profile: Profile; zoneId: string }) {
  const content = session.content;
  const history: Attempt[] = attemptHistory(profile, zoneId);
  if (history.length === 0) return null;
  const last = history[history.length - 1]!;
  const prev = history.length >= 2 ? history[history.length - 2]! : null;
  const changes = prev ? buildChanges(prev, last, content) : [];
  return (
    <div className="small stack" data-testid="attempt-trail" style={{ gap: 2 }}>
      <span>
        <span className="muted">Your attempts: </span>
        {history.slice(-4).map((a, i, arr) => (
          <span key={a.atWallMs + ":" + i} style={i === arr.length - 1 ? { fontWeight: 700 } : undefined}>
            {i > 0 ? " → " : ""}
            {attemptLabel(a, content)}
          </span>
        ))}
      </span>
      {prev && (
        <span className="muted">
          {changes.length > 0
            ? changes.join(" · ")
            : "Same build · Train or equip gear before retrying."}
        </span>
      )}
    </div>
  );
}

export function OfflineOverlay({ data, onChallenge }: { data: OfflineView; onChallenge: (id: string) => void }) {
  const { summary: s, telemetry } = data;
  const content = session.content;
  const finds = content.raritiesByOrder.filter(r => (s.gearByRarity?.[r.id] ?? 0) > 0);
  const target = s.push.zoneId && content.zone(s.push.zoneId).name;
  const ashen = content.soloBosses.get(ASHEN_KING_ID);
  const newlyOpened = s.push.status === "cleared" && ashen?.unlockZoneId === s.push.zoneId;
  const bossId = s.boss ? s.boss.bossId ?? ASHEN_KING_ID : newlyOpened ? ASHEN_KING_ID : null;
  const signature = data.notable.map(i => content.item(i.baseId)).find(i => i.huntId || i.signature);
  return <Modal label="Offline rewards" onClose={() => session.dismissOffline()}>
    <header className="journal-heading"><MenuBackdrop scene={zoneScenery(content.zone(s.zoneAtStart))} /><h2>While you were away…</h2></header>
    <p>{duration(s.requestedMs)} away{s.capped && <> · {duration(s.simulatedMs)} rewarded</>}</p>
    <p>{number(s.victories)} victories · Level {s.levelBefore}{s.levelAfter !== s.levelBefore && <> → {s.levelAfter}</>}
      {" · "}Mastery {telemetry.masteryRankBefore}{telemetry.masteryRankAfter !== telemetry.masteryRankBefore && <> → {telemetry.masteryRankAfter}</>}</p>
    {target && <p>{s.push.status === "cleared" ? target + " cleared!" : target + " · reached encounter " + s.push.stage}</p>}
    {s.boss && <p>{content.soloBosses.get(s.boss.bossId ?? ASHEN_KING_ID)?.name} · {s.boss.result ? bossResultLabel(s.boss.result) : "in progress"}</p>}
    <strong>{s.gold >= 0 ? "+" : ""}{number(s.gold)} Gold · +{number(s.xp)} XP</strong>
    <div data-testid="offline-items">{finds.length ? finds.map(r => <span key={r.id} style={{color:r.color, marginRight:8}}>{r.name} ×{s.gearByRarity?.[r.id]}</span>) : s.lootHandled ? "No gear kept" : "No gear found"}</div>
      {s.lootHandled && <p className="small">{number(s.lootHandled.salvaged)} auto-salvaged · {number(s.lootHandled.merges)} merges · +{number(s.lootHandled.scrap)} Forge Scrap</p>}
    {signature && <p>{signature.name} delivered to inventory.</p>}
    {s.uniqueResults?.map(result => <UniqueResult key={result.occurrenceId} result={result} compact />)}
    {s.riftShards && <p>+{s.riftShards} Rift Shards</p>}
    {bossId && <button className="btn block" onClick={() => { session.dismissOffline(); onChallenge(bossId); }}>
      {s.boss ? s.boss.result ? "View Challenges" : `Watch Tier ${s.boss.tier} in Challenges` : `View ${ashen?.name} challenge`}
    </button>}
    <button className="btn primary block" onClick={() => session.dismissOffline()}>Continue</button>
  </Modal>;
}

export function RunResultOverlay({ result, profile, newCount, onReview, onRetry }: {
  result: RunResult; profile: Profile; newCount: number;
  onReview: (focus: "new" | null) => void; onRetry: () => void;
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
  const targetLevel = failedStage?.levelPressure?.level;
  const [training, setTraining] = useState<TreeSection | null>(null);
  const tree = content.talentTrees.get(profile.character.activeClassId);
  const points = tree && skillTreeProgress(profile, tree, plannedTalentIds(profile, tree));
  const train = points?.skillReady ? "Learn a skill" : points?.statsReady ? "Spend " + pointsLabel(points.statAvailable, "stat") : null;
  const rank = heroStatsFor(profile, content).masteryRank;
  const equipped = new Map(slotViews(profile, content).map(slot => [slot.slot, slot.equipped?.instance]));
  const hasBuildOption = classInventory(profile, content).some(item => {
    const worn = equipped.get(content.item(item.baseId).slot);
    return item.id !== worn?.id && !isEquippedDuplicate(item, worn);
  });
  const review = (focus: "new" | null) => {
    session.dismissRunResult();
    onReview(focus);
  };
  return (
    <><Modal label={result.kind === "timeout" ? "Out of time" : "Defeated"}>
      <header className="journal-heading">
        <MenuBackdrop scene={zoneScenery(zone)} />
        <h2 style={{ fontSize: 22 }}>{result.kind === "timeout" ? "Out of time" : "Defeated"}</h2>
        <div className="muted small">
          {zone.name} · stage {result.stage} / {result.stagesTotal}
          {result.newBest && <span className="tag gold" style={{ marginLeft: 8 }}>New best</span>}
        </div>
        {targetLevel !== undefined && profile.character.level < targetLevel && <p className="small gold">Recommended · Lv {targetLevel}</p>}
      </header>
      <div className="stack small">
        <div className="row spread"><span>Enemy HP left</span><strong>{hp(result.enemyHp100)} / {hp(result.enemyMaxHp100)}</strong></div>
        <Bar value={result.enemyHp100} max={result.enemyMaxHp100} kind="hp" label="Enemy HP left" />
      </div>
      <div className="small kept-rewards">
        <strong>✓ Kept</strong>
        <span>{number(result.totals.xp)} XP</span><span>{number(result.totals.mastery)} Mastery</span>
        <span>{number(result.totals.gold)} gold</span>{result.totals.items > 0 && <span>{result.totals.items} {result.totals.items === 1 ? "item" : "items"}</span>}
      </div>
      <div className="stack retry-options">
        <p className="small muted">{farming ? "Farming XP and gear, even offline." : "Farm for XP and gear."}</p>
        {train && <button className="btn primary block" onClick={() => setTraining(points?.skillReady ? "paths" : "stats")}>{train}</button>}
        {newCount > 0 ? <button className={train ? "btn block" : "btn primary block"} onClick={() => review("new")}>Review new gear ({newCount})</button>
          : hasBuildOption && <button className="btn block" onClick={() => review(null)}>Change build</button>}
        <button className={newCount || train ? "btn block" : "btn primary block"} onClick={() => farming ? session.dismissRunResult() : void session.changeActivity("startFarm", farmZone.id)}>
          {farmLabel}
        </button>
        {result.mode === "push" && <button className="btn ghost block" onClick={onRetry}>Retry {zone.name}</button>}
      </div>
      <details className="guide-note small"><summary>Battle details</summary>
        {failedStage && <p>Lv {profile.character.level} {content.classDef(profile.character.activeClassId).name} · M{rank} vs. {result.enemiesAlive} {result.enemiesAlive === 1 ? "enemy" : "enemies"} · Lv {failedStage.level}</p>}
        {result.mode === "push" && <><p>Retry from stage 1.</p><AttemptTrail profile={profile} zoneId={result.zoneId} /></>}
        {targetLevel !== undefined && profile.character.level < targetLevel && <p>{zone.description}</p>}
      </details>
    </Modal>
    {tree && training && <SkillTree profile={profile} tree={tree} section={training} onClose={() => setTraining(null)} />}</>
  );
}
