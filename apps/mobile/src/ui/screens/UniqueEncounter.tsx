import { useEffect, useRef, useState } from "react";
import type { Profile } from "@emberbound/game-core";
import type { ZoneDef } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { zoneScenery } from "../../art/scenery";
import { CombatView, useVictoryTail } from "../components/CombatView";
import { MenuBackdrop } from "../components/MenuArt";
import { SpriteImage } from "../components/icons";
import { UniqueFightHud, UniqueHuntGuide, UniqueResult } from "../components/UniqueEncounter";

export function countdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function QuarryHeading({ zone, detail }: { zone: ZoneDef; detail: string }) {
  const def = zone.uniqueEncounter!;
  return <header className="encounter-heading quarry-heading">
    <MenuBackdrop scene={zoneScenery(zone)} />
    <div><span className="unique-label">{zone.name} · Unique encounter</span>
      <h1>{def.name}</h1><span className="encounter-detail">{detail}</span></div>
    <span className="encounter-figure" aria-hidden="true"><SpriteImage name={def.sprite} portrait /></span>
  </header>;
}

export function UniqueEncounterScreen({ profile, onReturn }: { profile: Profile; onReturn: () => void }) {
  const state = profile.uniqueEncounters!;
  const result = state.lastResult;
  const finalBlow = useVictoryTail(state.active, prior => result?.outcome === "victory" &&
    result.uniqueId === "bell_keeper" && result.occurrenceId === prior.occurrenceId);
  const attempt = state.active ?? finalBlow;
  const scene = useRef<HTMLElement>(null);
  const viewId = attempt ? `battle/${attempt.occurrenceId}` : `result/${result?.occurrenceId}`;
  useEffect(() => { scene.current?.focus({preventScroll: true}); scene.current?.scrollTo(0, 0); }, [viewId]);
  const version = attempt?.record.contentVersion;
  const content = version ? session.content.forFightVersion(version) : session.content;
  const zone = content.zone(attempt?.record.encounter.zoneId ?? result!.zoneId);
  const cls = session.content.classDef(attempt?.record.build.classId ?? profile.character.activeClassId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return <main className={`screen unique-scene stack${attempt ? " unique-battle" : ""}`} aria-label="Unique encounter scene" ref={scene} tabIndex={-1}>
    {attempt ? <>
      {finalBlow ? <div className="unique-fight" role="status"><h1>The bell falls silent</h1></div>
        : <UniqueFightHud attempt={attempt} zone={zone} />}
      <div className="combat-frame quarry-arena" data-background={zoneScenery(zone)}>
        <CombatView active finishing={!!finalBlow} heroSprite={cls.sprite} background={zoneScenery(zone)} />
      </div>
    </> : <QuarryHeading zone={zone} detail={result?.outcome === "victory" ? "Victory" : "Encounter ended"} />}
    {attempt && <UniqueHuntGuide zone={zone} classId={cls.id} discoveries={profile.discoveries} active content={content} />}
    {error && <p role="alert">{error}</p>}
    {attempt && !finalBlow && <button className="btn small ghost" disabled={saving} onClick={async () => {
      setSaving(true);
      try {
        const reply = await session.leaveUniqueEncounter(attempt.occurrenceId);
        if (!reply.ok) setError(reply.error);
      } finally { setSaving(false); }
    }}>Leave encounter without gear</button>}
    {!attempt && result && <>
      <UniqueResult result={result} copies={profile.inventory.instances.filter(copy => copy.baseId === result.reward?.baseId).length} />
      <button className="btn primary block" onClick={onReturn}>Return to Adventure</button>
    </>}
  </main>;
}
