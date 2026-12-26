import { useEffect, useRef } from "react";
import type { ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex, Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { hp, rarityColor, SLOT_LABELS } from "../format";
import { ItemIcon } from "./icons";

type EncounterState = NonNullable<Profile["uniqueEncounters"]>;
const rewardRule = "Defeat this enemy before time runs out to receive one random piece of its exclusive gear.";

export function uniqueGearSource(id: string) {
  return session.content.snapshot.zones.find(zone => zone.uniqueEncounter?.id === id);
}

export function UniqueLootGuide({ zone, showRule = true, content = session.content }: { zone: ZoneDef; showRule?: boolean; content?: ContentIndex }) {
  const encounter = zone.uniqueEncounter;
  if (!encounter) return null;
  const rarity = content.rarity(content.item(encounter.lootPool[0]!).rarity).name;
  return <div className="unique-guide stack">
    {showRule && <><p>{encounter.description}</p>
      <p className="small">Rarely appears after combat victories while pushing or farming {zone.name}. {rewardRule}</p></>}
    <p className="small">Each victory awards one of these {encounter.lootPool.length} pieces with equal odds. All are {rarity}. You can receive a piece you already own.</p>
    <ul className="unique-drops">
      {encounter.lootPool.map(id => {
        const item = content.item(id);
        return <li key={id}>
          <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={32} />
          <div><b>{item.name}</b> <span className="small muted">· {SLOT_LABELS[item.slot]}</span>
            <p className="small">{item.effect?.name} · {item.effect?.description}</p>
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

export function UniqueResult({ result, copies }: { result: NonNullable<EncounterState["lastResult"]>; copies?: number }) {
  const zone = session.content.zone(result.zoneId);
  const name = zone.uniqueEncounter!.name;
  const item = result.reward && session.content.item(result.reward.baseId);
  return <div className="unique-receipt" aria-label="Unique encounter result">
    <span className="unique-label">{zone.name} · Unique encounter</span>
    {item ? <><b>{name} defeated · {item.name} earned</b>
      <p className="small">{item.effect?.name} · {item.effect?.description}</p>
      {(copies ?? 0) > 1 && <span className="small muted">{copies} copies owned</span>}
    </> : <p>{name} escaped{result.outcome === "timeout" ? " when time ran out." : result.outcome === "left" ? " when you left the encounter." : " after defeating you."}</p>}
  </div>;
}

export function UniqueHuntGuide({ zone, active, content = session.content }: { zone: ZoneDef; active: boolean; content?: ContentIndex }) {
  if (!zone.uniqueEncounter) return null;
  return <>
    {active && <><p className="small">{zone.uniqueEncounter.description}</p><p className="small">{rewardRule}</p></>}
    <details className="menu-disclosure unique-hunt">
      <summary>{active ? "Possible exclusive gear" : `Unique encounter · ${zone.uniqueEncounter.name}`}</summary>
      <UniqueLootGuide zone={zone} showRule={!active} content={content} />
    </details>
  </>;
}
