import { useEffect, useRef, useState } from "react";
import type { ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex, Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { hp, rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon } from "./icons";
import { DetailPage, MenuPages } from "./Common";
import { inventoryPage } from "../inventoryModel";

type EncounterState = NonNullable<Profile["uniqueEncounters"]>;
const rewardRule = "Defeat this enemy before time runs out to receive one random piece of its exclusive gear.";

export function uniqueGearSource(id: string) {
  return session.content.snapshot.zones.find(zone => zone.uniqueEncounter?.id === id);
}

interface LootGuideProps {
  zone: ZoneDef;
  classId: string;
  discoveries?: Profile["discoveries"];
  showRule?: boolean;
  browse?: boolean;
  content?: ContentIndex;
}

export function UniqueLootGuide({ zone, classId, discoveries, showRule = true, browse = false, content = session.content }: LootGuideProps) {
  const [selectedClassId, selectClass] = useState<string>();
  const [page, setPage] = useState(0);
  const encounter = zone.uniqueEncounter;
  if (!encounter) return null;
  const inspecting = browse && selectedClassId ? selectedClassId : classId;
  const pool = content.uniqueRewardPool(zone.id, inspecting);
  const drops = inventoryPage(pool, page, 4);
  const tuning = content.snapshot.config.uniqueEncounters!;
  const rarity = content.rarity(content.item(pool[0]!).rarity).name;
  const activeName = content.classDef(classId).name;
  const inspectingName = content.classDef(inspecting).name;
  const discovered = pool.filter(id => (discoveries?.[id]?.copies ?? 0) > 0).length;
  return <div className="unique-guide stack">
    {showRule && <><p>{encounter.description}</p>
      <p className="small">Can strike immediately after a victory in {zone.name}. Your class stays locked for the fight. Win within {tuning.durationMs / 1000}s for one locked item.</p>
      {tuning.strengthBp && <p className="small">Each encounter rolls {tuning.strengthBp.min / 100 - 100}–{tuning.strengthBp.max / 100 - 100}% more health and damage per second than the zone boss formation.</p>}</>}
    {encounter.classLootPools ? <>
      {browse && <label className="small">Reward class <select aria-label={`Reward class for ${encounter.name}`} value={inspecting} onChange={event => { selectClass(event.target.value); setPage(0); }}>
        {content.snapshot.classes.filter(cls => cls.id in encounter.classLootPools!).map(cls =>
          <option value={cls.id} key={cls.id}>{cls.name}{cls.id === classId ? " (active)" : ""}</option>)}
      </select></label>}
      <strong>{encounter.name} · {inspectingName}</strong>
      <p className="small">{rarity} · Collection {discovered}/{pool.length} discovered</p>
      {inspecting !== classId && <p className="small">{activeName} encounters award gear from the {activeName} pool. These pieces drop for {inspectingName}.</p>}
      <p className="small">Each victory awards one of {pool.length} equally likely pieces. Duplicates are possible.</p>
    </> : <p className="small">Each victory awards one of these {pool.length} pieces with equal odds. All are {rarity}. You can receive a piece you already own.</p>}
    <MenuPages page={drops.page} pages={drops.pages} onChange={setPage} noun="drops" />
    <ul className="unique-drops">
      {drops.rows.map(id => {
        const item = content.item(id);
        return <li key={id}>
          <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={32} />
          <div><b>{item.name}</b> <span className="small muted">· {SLOT_LABELS[item.slot]}{item.classId ? ` · ${inspectingName} only · ${100 / pool.length}%` : ""}</span>
            <p className="small">{item.effect?.name} · {item.effect?.description}</p>
            {item.classId && <span className="small muted">{(discoveries?.[id]?.copies ?? 0) > 0 ? "Discovered" : "Undiscovered"}</span>}
          </div>
        </li>;
      })}
    </ul>
  </div>;
}

/** Project the authoritative event log onto accessible labels, including on devices without WebGL. */
export function UniqueFightHud({ attempt, zone }: { attempt: NonNullable<EncounterState["active"]>; zone: ZoneDef }) {
  const timer = useRef<HTMLSpanElement>(null);
  const health = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLProgressElement>(null);
  const durationMs = session.content.forFightVersion(attempt.record.contentVersion).snapshot.config.uniqueEncounters!.durationMs;
  useEffect(() => {
    let cursor = 0, lastTime = -1;
    let lastSeconds = -1, lastHp = -1;
    return session.onFrame(frame => {
      const { fight, elapsedMs } = frame;
      if (!fight || fight.record !== attempt.record) return;
      const enemy = fight.setup.enemies[0]!;
      const seconds = Math.max(0, Math.ceil((durationMs - elapsedMs) / 1000));
      if (seconds !== lastSeconds && timer.current) timer.current.textContent = `${seconds}s`;
      lastSeconds = seconds;
      if (elapsedMs < lastTime) { cursor = 0; lastHp = -1; }
      let hp100 = lastHp < 0 ? enemy.maxHp100 : lastHp;
      const events = fight.events ?? [];
      while (cursor < events.length && events[cursor]!.t <= elapsedMs) {
        const event = events[cursor++]!;
        if (event.tgt === enemy.id && typeof event.hp === "number") hp100 = event.hp;
      }
      if (hp100 !== lastHp) {
        if (health.current) health.current.textContent = `${hp(hp100)} / ${hp(enemy.maxHp100)} HP`;
        if (bar.current) { bar.current.max = enemy.maxHp100; bar.current.value = hp100; }
      }
      lastTime = elapsedMs;
      lastHp = hp100;
    });
  }, [attempt.record, durationMs]);

  return <div className="unique-fight" aria-label="Active unique encounter">
    <div><span className="unique-label">{zone.name} · Unique encounter battle</span><h1>{zone.uniqueEncounter!.name}</h1></div>
    <div className="unique-deadline"><span className="small">Flees in</span> <b role="timer" ref={timer}>{Math.max(0, Math.ceil((durationMs - attempt.elapsedMs) / 1000))}s</b></div>
    <progress ref={bar} aria-label="Unique enemy health" />
    <span ref={health} className="unique-health small"></span>
  </div>;
}

export function UniqueResult({ result, copies, compact = false }: { result: NonNullable<EncounterState["lastResult"]>; copies?: number; compact?: boolean }) {
  const zone = session.content.zone(result.zoneId);
  const name = zone.uniqueEncounter!.name;
  const item = result.reward && session.content.item(result.reward.baseId);
  return <div className="unique-receipt" aria-label="Unique encounter result">
    <span className="unique-label">{zone.name} · Unique encounter</span>
    {item ? <><b>{name} defeated · {item.name} earned</b>
      {compact ? <p className="small">{session.content.rarity(item.rarity).name}{item.classId ? ` · ${session.content.classDef(item.classId).name} only` : ""} · Locked on delivery</p>
        : <p className="small">{item.effect?.name} · {item.effect?.description}</p>}
      {(copies ?? 0) > 1 && <span className="small muted">{copies} copies owned</span>}
    </> : <p>{name} escaped{result.outcome === "timeout" ? " when time ran out." : result.outcome === "left" ? " when you left the encounter." : " after defeating you."}</p>}
  </div>;
}

export function UniqueHuntGuide({ active, ...guide }: LootGuideProps & { active: boolean }) {
  const { zone } = guide;
  if (!zone.uniqueEncounter) return null;
  if (active) return <>
    <p className="small">{zone.uniqueEncounter.description}</p><p className="small">{rewardRule}</p>
    <details className="menu-disclosure unique-hunt"><summary>Possible exclusive gear</summary>
      <UniqueLootGuide {...guide} showRule={false} />
    </details>
  </>;
  return <DetailPage title={`Unique encounter · ${zone.uniqueEncounter.name}`}><UniqueLootGuide {...guide} /></DetailPage>;
}
