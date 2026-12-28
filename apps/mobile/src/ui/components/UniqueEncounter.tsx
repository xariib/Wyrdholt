import { useEffect, useRef, useState } from "react";
import type { ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex, Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { hp, rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon, NavIcon, SpriteImage } from "./icons";
import { DetailPage } from "./Common";
import { MenuBackdrop } from "./MenuArt";
import { zoneScenery } from "../../art/scenery";

type EncounterState = NonNullable<Profile["uniqueEncounters"]>;
const rewardRule = "Defeat this enemy before time runs out to receive one random piece of its exclusive gear.";
const bellAdvice = "Ward absorbs the burn. A cleanse removes it. More Health helps you survive both pulses.";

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
  const [selectedId, selectItem] = useState<string>();
  const encounter = zone.uniqueEncounter;
  if (!encounter) return null;
  const inspecting = browse && selectedClassId ? selectedClassId : classId;
  const pool = content.uniqueRewardPool(zone.id, inspecting);
  const selected = content.item(selectedId && pool.includes(selectedId) ? selectedId : pool[0]!);
  const tuning = content.snapshot.config.uniqueEncounters!;
  const activeName = content.classDef(classId).name;
  const inspectingName = content.classDef(inspecting).name;
  const discovered = pool.filter(id => (discoveries?.[id]?.copies ?? 0) > 0).length;
  return <div className="unique-guide stack">
    {showRule && <>
      <div className="encounter-heading quarry-heading unique-habitat">
        <MenuBackdrop scene={zoneScenery(zone)} />
        <div><h3>{zone.name}</h3><span className="encounter-detail">May ambush after a victory</span>
          <span className="unique-limit">{tuning.durationMs / 1000}s limit · Class locked</span>
        </div>
        <span className="encounter-figure" aria-hidden="true"><SpriteImage name={encounter.sprite} portrait /></span>
      </div>
      <details className="unique-traits"><summary>Combat traits</summary>
        <p>{encounter.description}</p>
        {encounter.behavior.kind === "knell" && <p>{bellAdvice}</p>}
        {tuning.strengthBp && <p>+{tuning.strengthBp.min / 100 - 100}–{tuning.strengthBp.max / 100 - 100}% HP and damage per second vs. the zone boss formation.</p>}
      </details>
    </>}
    <div className="unique-collection-head"><h3>Exclusive gear</h3>
      {browse && encounter.classLootPools && <label className="small">Reward class <select aria-label={`Reward class for ${encounter.name}`} value={inspecting} onChange={event => { selectClass(event.target.value); selectItem(undefined); }}>
        {content.snapshot.classes.filter(cls => cls.id in encounter.classLootPools!).map(cls =>
          <option value={cls.id} key={cls.id}>{cls.name}{cls.id === classId ? " (active)" : ""}</option>)}
      </select></label>}
    </div>
    <div className="small unique-odds"><NavIcon name="lock" />1 locked drop per win · 1 in {pool.length} each · Repeats possible</div>
    {inspecting !== classId && <p className="small gold">Fight as {inspectingName} for these drops. Active class · {activeName}</p>}
    {encounter.classLootPools && <div className="unique-collection-count small">
      <label>Discovered <progress aria-label={`${inspectingName} gear discovered`} value={discovered} max={pool.length} /></label>
      <b>{discovered}/{pool.length}</b>
    </div>}
    <ul className="unique-drops" aria-label="Possible drops">
      {pool.map(id => {
        const item = content.item(id);
        const found = (discoveries?.[id]?.copies ?? 0) > 0;
        const status = found ? "Discovered" : "Undiscovered";
        return <li key={id}>
          <button type="button" className="unique-drop" aria-label={item.classId ? `${item.name}, ${status}` : item.name}
            title={item.name} aria-pressed={selected.id === id} onClick={() => selectItem(id)}>
            <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={40} />
            {item.classId && found && <span className="unique-found" aria-hidden="true">✓</span>}
          </button>
        </li>;
      })}
    </ul>
    <div className="unique-drop-detail" aria-live="polite">
      <strong>{selected.name}</strong>
      <span className="small muted">{content.rarity(selected.rarity).name} · {SLOT_LABELS[selected.slot]}
        {selected.classId && ` · ${inspectingName} only · ${(discoveries?.[selected.id]?.copies ?? 0) > 0 ? "Discovered" : "Undiscovered"}`}</span>
      {selected.effect && <p className="small"><b>{selected.effect.name}</b> · {selected.effect.description}</p>}
    </div>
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
    {item ? <>{!compact && <ItemIcon item={item} icon={item.icon} size={48} rarityColor={rarityColor(session.content, item.rarity)} />}
      <b>{name} defeated · {item.name} earned</b>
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
    {zone.uniqueEncounter.behavior.kind === "knell" ? <details className="menu-disclosure unique-hunt">
      <summary>Survive the third strike</summary>
      <p className="small">{zone.uniqueEncounter.description}</p>
      <p className="small">{bellAdvice}</p>
      <p className="small">{rewardRule}</p>
    </details> : <><p className="small">{zone.uniqueEncounter.description}</p><p className="small">{rewardRule}</p></>}
    <details className="menu-disclosure unique-hunt"><summary>Possible exclusive gear</summary>
      <UniqueLootGuide {...guide} showRule={false} />
    </details>
  </>;
  return <DetailPage title={`Unique encounter · ${zone.uniqueEncounter.name}`}><UniqueLootGuide {...guide} /></DetailPage>;
}
