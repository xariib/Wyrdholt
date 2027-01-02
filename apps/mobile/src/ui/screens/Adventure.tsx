import { useSyncExternalStore } from "react";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { roadGearFor, journeyRate, roadRates, bossLevelDamageBonusBp, ASHEN_KING_ID, fightSeed, stageFormation, activeBossAttempt, canUseItem, findInstance, type Profile } from "@emberbound/game-core";
import { session, type Toast } from "../../game/session";
import type { GearFocus } from "./Gear";
import { zoneScenery } from "../../art/scenery";
import { playableZones, safeFarmZone } from "../adventureModel";
import { CombatView } from "../components/CombatView";
import { AdventureGoals } from "../components/AdventureGoals";
import { DailyEntry } from "../components/DailyEntry";
import { Watchfires } from "../components/Watchfires";
import { ProgressSeal } from "../components/Common";
import { BossTactics, bossGuide } from "../components/BossTell";
import type { ChallengeSection } from "./Challenges";
import { GameSymbol } from "../components/GameSymbol";
import { FarmIcon, ItemIcon, MasteryIcon, NavIcon, PushIcon } from "../components/icons";
import { AbilityIcon } from "../components/AbilityIcon";
import { EncounterHeading } from "../components/MenuArt";
import { number, rarityColor } from "../format";

import { equippedStyle, paint, Insignia } from "../components/Collection";
export function AdventureScreen({ profile, active, retryZoneId, pastStage, onChallenges, milestone, onGear, onTrain, onBook, onLibrary, onLegends, dailyReplay, onDailyReplay }: {
  profile: Profile;
  active: boolean;
  retryZoneId?: string;
  pastStage?: number | undefined;
  milestone: Toast | null;
  onGear: (focus: GearFocus | "new" | "inventory") => void;
  onBook: () => void;
  onLibrary: () => void;
  onLegends: () => void;
  dailyReplay: boolean;
  onDailyReplay: (watching: boolean) => void;
  onTrain: () => void;
  onChallenges: (section?: ChallengeSection) => void;
}) {
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const boss = activeBossAttempt(profile);

  if (boss) {
    const enemy = session.content.soloBosses.get(boss.record.encounter.bossId);
    return (
      <section className="panel stack">
        {enemy && <EncounterHeading boss={enemy} detail="In combat" />}
        <button className="btn primary block" onClick={() => onChallenges()}>Watch Tier {boss.record.encounter.tier} in Challenges</button>
      </section>
    );
  }
  const content = session.content;
  const copy = milestone?.findId && findInstance(profile, milestone.findId);
  const item = copy ? content.item(copy.baseId) : null;
  const compare = item && copy && canUseItem(item, profile.character.activeClassId, copy)
    ? { slot: item.slot, baseId: item.id, instanceId: copy.id, viaInventory: true } : null;
  const ashenKing = content.soloBosses.get(ASHEN_KING_ID);
  const showAshenKing = !profile.ashenKing && ashenKing && profile.adventure.zones[ashenKing.unlockZoneId]?.cleared;
  const adv = profile.adventure;
  const zone = content.zone(adv.zoneId);
  const scenery = zoneScenery(zone);
  const fightZone = content.forFightVersion(profile.contentVersion).zones.get(zone.id) ?? zone;
  const rates = roadRates(fightZone, profile.character.level);
  const journey = journeyRate(fightZone, profile.character.level, profile.character.activeClassId);
  const zp = adv.zones[zone.id];
  const run = adv.run;
  const cleared = zp?.cleared === true;
  const goal = cleared && fightZone.crossingRewards?.find(r => r.clears > (zp?.completions ?? 0));
  const prize = goal && roadGearFor(content, zone.id, profile.character.activeClassId, goal.slot);
  const stageIndex = run ? run.stageIndex : 0;
  const stage = zone.stages[stageIndex]!;
  const guard = stage.role==="boss" && !profile.uniqueEncounters?.active ? fightZone.bossGuardBp?.[profile.character.activeClassId] : undefined;
  const nextBoss = run?.mode === "push" && bossGuide(content, zone.id, stageIndex + 1);
  const cache = milestone?.firstCache;
  const victor = cache && bossGuide(content, cache.zoneId, content.zone(cache.zoneId).stages.length - 1);
  const heroSprite = content.classDef(profile.character.activeClassId).sprite;
  const tidal = run && stage.floodEnemies && !profile.uniqueEncounters?.active;
  const members = tidal ? stageFormation(stage, fightSeed(profile.masterSeed, run.runIndex, stageIndex)) : stage.enemies;
  const high = members === stage.floodEnemies;
  const enemyNames = members.map((id) => content.enemy(id).name);
  const compact = zone.id === "sunken_kingdom" || zone.id === "hollow_realm" || zone.id === "worldtree";
  const enemyLabel = members[0] === "aldren" ? "Aldren" : members[0] === "orren" ? "Orren" : members[0] === "vaelora" ? "Vaelora" :
    stage.role === "boss" || enemyNames.length === 1 ? enemyNames[0] : `${enemyNames.length} enemies`;
  const modeLabel =
    adv.activity === "idle"
      ? "Resting"
      : run?.mode === "push"
        ? "Pushing"
        : run?.mode === "trail"
          ? "Farming the trail"
          : "Farming";
  const openZones = playableZones(content).filter(candidate => adv.zones[candidate.id]?.unlocked && !adv.zones[candidate.id]?.cleared);
  const pushZone = retryZoneId ? content.zone(retryZoneId) : !cleared ? zone :
    openZones.find(candidate => zone.unlocks.includes(candidate.id)) ?? openZones[0];
  // Farming an uncleared zone repeats its first stage (the "trail"): no Elite, Boss or cache,
  // slow fights for its level. From the A40 playtest save, the Darkwood trail paid 56% of the
  // Character XP and 41% of the Mastery XP per hour of a Greenfields Farm. So once any zone is
  // cleared, Farm means the strongest cleared zone; the trail is only the very first fallback.
  const farmZone = safeFarmZone(profile, content);
  const fireZone = !cleared && fightZone.watchfires ? fightZone : pushZone?.watchfires ? pushZone : fightZone.watchfires ? fightZone : undefined;
  const farmName = `${farmZone.name}${adv.zones[farmZone.id]?.cleared ? "" : " trail"}`;
  const pending = profile.pending;
  const queuedSkills = Object.keys(pending?.talents ?? {}).length > 0;
  const otherChanges = pending?.activeClassId || Object.keys(pending?.equipment ?? {}).length
    || Object.keys(pending?.riftArts ?? {}).length || Object.keys(pending?.tempering ?? {}).length;
  const showHpHint = profile.stats.runsStarted <= 2;
  const stageRole = adv.activity === "idle" ? "" : stage.role === "boss" ? "Boss" : stage.role === "elite" ? "Elite" : "";

  return (
    <>
      <section className="adventure-world">
        <div className="zone-card world-zone zone-context" data-zone={zone.id}>
          {active && <DailyEntry key={[profile.createdAtWallMs, profile.masterSeed, profile.character.activeClassId].join("/")}
            profile={profile} onGear={() => onGear("inventory")} onTrain={onTrain} onBook={onBook} onLibrary={onLibrary} onLegends={onLegends}
            onChallenges={onChallenges} onDailyReplay={onDailyReplay} />}
          {showAshenKing && (
            <section className="boss-unlock" aria-label={`${ashenKing.name} unlocked`}>
              <button type="button" aria-label={`View ${ashenKing.name} challenge`} onClick={() => onChallenges("boss")}>
                <AbilityIcon id="crown" />
              </button>
            </section>
          )}
          <div className="row spread">
            <h2 className="zone-name">{zone.name}</h2>
            {pastStage && run?.mode === "push"
              ? <span className="tag gold" role="status">Past stage {pastStage}!</span>
              : <span className="tag">{tidal && <span className="tide" role="img"
                  aria-label={(high ? "High tide" : "Low tide") + " · " + enemyNames.join(", ")}>
                  <AbilityIcon id={high ? "tidal_surge" : "ebb"} /><b aria-hidden="true">{high ? "↑" : "↓"}</b>
                </span>}{!tidal && compact && run && (run.mode === "push" ? <PushIcon /> : <FarmIcon />)}
                <span className={compact && run ? "sr-only" : undefined}>{modeLabel}</span></span>}
          </div>
          <div className="row spread">
            <StageDots total={zone.stages.length} current={stageIndex} roles={zone.stages.map((s) => s.role)} trail={run?.mode === "trail"} />
            <span className="zone-stage">{stageRole ? <b>{stageRole}</b> : "Stage"} {stageIndex + 1} / {zone.stages.length}</span>
          </div>
        </div>
        <div className="combat-frame" data-background={scenery} style={equippedStyle(profile,"backdrop") && paint(equippedStyle(profile,"backdrop")!)}>
          {equippedStyle(profile,"flare") && <span className="victory-sparks" data-quiet={quiet} key={profile.stats.victories}><Insignia offer={equippedStyle(profile,"flare")!}/></span>}
          <CombatView active={active && !dailyReplay} heroSprite={heroSprite} background={scenery} adventure />
          {milestone ? <div className="adventure-goals first-moment" key={milestone.id} role="status">
            <button type="button" className="goal-primary" onClick={() => {
              session.clearToast(milestone.id);
              if (milestone.milestone === "level") onTrain();
              if (milestone.milestone === "rift") onChallenges("rifts");
              if (milestone.milestone === "find") onGear(compare ?? "new");
            }}>
              {item ? <ItemIcon item={item} icon={item.icon} size={34} rarityColor={rarityColor(content, item.rarity)} />
                : victor ? <AbilityIcon id={victor.icon} />
                : milestone.milestone === "level" ? <ProgressSeal kind="level" />
                : <AbilityIcon id={milestone.milestone === "rift" ? "rift" : "crown"} />}
              <span className="goal-copy"><strong>{milestone.milestoneTitle ?? milestone.text}</strong>
                {cache && victor && <small>{victor.name} cache · {number(cache.xp)} XP · {number(cache.gold)} gold</small>}
                <small>{milestone.milestoneTitle ? milestone.text : milestone.milestone === "level" ? "Train in Character" : milestone.milestone === "rift" ? "View first Rift" :
                  milestone.milestone === "find" ? compare ? "Compare gear" : "View gear" : "Farming here · Tap to dismiss"}</small>
              </span><span className="goal-arrow" aria-hidden="true">›</span>
            </button>
          </div> : nextBoss ? <div className="adventure-goals upcoming-boss">
            <BossTactics guide={nextBoss} upcoming />
          </div> : <AdventureGoals profile={profile} active={active} onOpen={onChallenges} />}
          {adv.activity !== "idle" && (
            <div className="combat-names"><span title={enemyNames.join(" · ")}>{enemyLabel}</span></div>
          )}
        </div>
      </section>

      <section className="run-readout stack">
        <div className="row spread small run-rewards">
          <span data-loot-target="xp">
            <GameSymbol name="star" /><b>{number(run?.totals.xp ?? 0)}</b> <span className="sr-only">XP</span>
          </span>
          <span>
            <MasteryIcon /><b>{number(run?.totals.mastery ?? 0)}</b> <span className="sr-only">Mastery XP</span>
          </span>
          <span data-loot-target="gold">
            <i className="coin" aria-hidden="true" /><b>{number(run?.totals.gold ?? 0)}</b> <span className="sr-only">gold</span>
          </span>
          <span>
            <NavIcon name="gear" /><b>{run?.totals.items ?? 0}</b> <span className="sr-only">{run?.totals.items === 1 ? "item" : "items"}</span>
          </span>
          <span className="muted"><GameSymbol name="challenges" /><span className="sr-only">Best stage</span>{zp?.bestStage ?? 0}/{zone.stages.length}</span>
        </div>
        {fireZone && !pending && <Watchfires key={fireZone.id} zone={fireZone} profile={profile} quiet={quiet} journey={journey} />}
        {!fireZone && guard && <div className="small symbol-row"><GameSymbol name="shield" />Class guard · −{guard/100}% boss damage</div>}
        {goal && prize && !pending ? <div className="small symbol-row"><ItemIcon item={prize} icon={prize.icon} size={20} rarityColor={rarityColor(content,prize.rarity)} />{prize.name} · {zp?.completions}/{goal.clears} clears</div> : !guard && showHpHint && !pending && <div className="small faint symbol-row">{adv.activity === "farm"
          ? <><GameSymbol name="character" />Train <PushIcon />Push to retry</>
          : <><GameSymbol name="repeat" />Auto <GameSymbol name="shield" />Loot kept on defeat</>}</div>}
        {!fireZone && journey && <span className="small gold symbol-row"><GameSymbol name="star" />Journey · {journey / 100}% stage &amp; cache XP · Lv 25–39</span>}
        {(!fireZone || goal) && rates && <span className="small gold symbol-row"><GameSymbol name="star" />Road bonus · ×{rates.xp / 10000} XP · ×{rates.mastery / 10000} Mastery</span>}
        {!fightZone.watchfires && !cleared && stage.levelPressure && profile.character.level < stage.levelPressure.level && <p className="small gold">{stage.role==="elite"?"Elite":"Boss"} +{bossLevelDamageBonusBp(fightZone.stages[stageIndex] ?? stage,profile.character.level)/100}% damage · Lv {stage.levelPressure.level} removes bonus</p>}
        {pending && (
          <div className="row spread">
            <span className="tag queued">{queuedSkills ? "Skills · Next fight" : "Build · Next fight"}</span>
            {(!queuedSkills || !!otherChanges) && <button className="btn small ghost" onClick={() => session.dispatch({ type: "cancelPending" })}>
              {queuedSkills ? "Cancel other changes" : "Cancel"}
            </button>}
          </div>
        )}
      </section>

      <section className="activity" aria-label="Adventure actions">
        <button
          className={`activity-btn ${adv.activity === "farm" && run?.zoneId === farmZone.id ? "active" : ""}`}
          data-testid="farm-button"
          onClick={() => void session.changeActivity("startFarm", farmZone.id)}
        >
          <span>
            <span className="title"><FarmIcon /> Farm</span>
            <span className="sub">{adv.activity === "push" ? `Stop Push · ${farmName}` : farmName}</span>
          </span>
        </button>
        <button
          className={`activity-btn ${adv.activity === "push" ? "active" : ""}`}
          disabled={!pushZone}
          onClick={() => {
            if (pushZone) void session.changeActivity("startPush", pushZone.id);
          }}
        >
          <span>
            <span className="title"><PushIcon /> Push</span>
            <span className="sub">{pushZone ? `${retryZoneId ? "Retry · " : ""}${pushZone.name}` : "Zone cleared"}</span>
          </span>
        </button>
      </section>

    </>
  );
}

function StageDots({ total, current, roles, trail }: { total: number; current: number; roles: string[]; trail: boolean }) {
  return (
    <div className="stage-dots" aria-label={`Stage ${current + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const cls = [
          "stage-dot",
          !trail && i < current ? "done" : "",
          i === current ? "current" : "",
          roles[i] === "elite" ? "elite" : "",
          roles[i] === "boss" ? "boss" : "",
        ].join(" ");
        return <span key={i} className={cls} title={`Stage ${i + 1}${roles[i] === "normal" ? "" : ` · ${roles[i]}`}`} aria-label={`Stage ${i + 1} ${roles[i]}`}>{roles[i] === "elite" ? "◆" : roles[i] === "boss" ? "♜" : ""}</span>;
      })}
    </div>
  );
}
