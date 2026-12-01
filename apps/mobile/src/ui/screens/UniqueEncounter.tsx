import { useEffect, useRef, useState } from "react";
import type { Profile } from "@emberbound/game-core";
import type { ZoneDef } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { notificationStatus, requestEncounterNotifications } from "../../platform/encounterNotifications";
import { zoneScenery } from "../../art/scenery";
import { CombatView } from "../components/CombatView";
import { MenuBackdrop } from "../components/MenuArt";
import { SpriteImage } from "../components/icons";
import { UniqueFightHud, UniqueHuntGuide, UniqueResult } from "../components/UniqueEncounter";
import { SkillTree } from "./SkillTree";

type Preparation = NonNullable<NonNullable<Profile["uniqueEncounters"]>["preparation"]>;

export function countdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function PreparationTimer({ preparation }: { preparation: Preparation }) {
  const timer = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let displayed = "";
    return session.onFrame(() => {
      const current = session.profile?.uniqueEncounters?.preparation;
      if (current?.occurrenceId !== preparation.occurrenceId || !timer.current) return;
      const value = countdown(current.remainingMs);
      if (value !== displayed) timer.current.textContent = displayed = value;
    });
  }, [preparation.occurrenceId]);
  return <span role="timer" ref={timer}>{countdown(preparation.remainingMs)}</span>;
}

export function PreparationBanner({ preparation, onOpen }: { preparation: Preparation; onOpen: () => void }) {
  const zone = session.content.forFightVersion(preparation.contentVersion).zone(preparation.zoneId);
  return <button type="button" className="prep-banner" onClick={onOpen}>
    <b>{zone.uniqueEncounter!.name}</b><span>Battle in <PreparationTimer preparation={preparation} /> ›</span>
  </button>;
}

export function EncounterAlerts() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof notificationStatus>>>();
  const [requesting, setRequesting] = useState(false);
  useEffect(() => {
    let current = true;
    const refresh = () => { void notificationStatus().then(value => { if (current) setStatus(value); }).catch(() => { if (current) setStatus("unavailable"); }); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { current = false; window.removeEventListener("focus", refresh); };
  }, []);
  if (!status) return null;
  if (status !== "prompt") {
    const label = status === "granted" ? "Encounter notifications enabled." : status === "denied"
      ? "Allow notifications in your device or browser settings to receive encounter alerts."
      : "Device notifications are unavailable here. Encounter warnings appear in the game.";
    return <p className="small muted">{label}</p>;
  }
  return <button className="btn small" disabled={requesting} onClick={async () => {
    setRequesting(true);
    try {
      const permission = await requestEncounterNotifications();
      setStatus(permission);
      if (permission === "granted") await session.refreshEncounterAlert();
    }
    catch { setStatus("unavailable"); }
    finally { setRequesting(false); }
  }}>Enable encounter notifications</button>;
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

export function UniqueEncounterScreen({ profile, onGear, onReturn }: { profile: Profile; onGear: () => void; onReturn: () => void }) {
  const [skills, setSkills] = useState(false);
  const state = profile.uniqueEncounters!;
  const prep = state.preparation;
  const attempt = state.active;
  const result = state.lastResult;
  const scene = useRef<HTMLElement>(null);
  const viewId = attempt ? `battle/${attempt.occurrenceId}` : prep ? `preparation/${prep.occurrenceId}` : `result/${result?.occurrenceId}`;
  useEffect(() => { scene.current?.focus({preventScroll: true}); scene.current?.scrollTo(0, 0); }, [viewId]);
  const version = attempt?.record.contentVersion ?? prep?.contentVersion;
  const content = version ? session.content.forFightVersion(version) : session.content;
  const zone = content.zone(attempt?.record.encounter.zoneId ?? prep?.zoneId ?? result!.zoneId);
  const cls = session.content.classDef(profile.character.activeClassId);
  const tree = session.content.talentTrees.get(cls.id);
  const id = prep?.occurrenceId ?? attempt?.occurrenceId;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return <main className={`screen unique-scene stack${attempt ? " unique-battle" : ""}`} aria-label="Unique encounter scene" ref={scene} tabIndex={-1}>
    {attempt ? <>
      <UniqueFightHud attempt={attempt} zone={zone} />
      <div className="combat-frame quarry-arena" data-background={zoneScenery(zone)}>
        <CombatView active heroSprite={cls.sprite} background={zoneScenery(zone)} />
      </div>
    </> : <QuarryHeading zone={zone} detail={prep ? "Battle approaching" : result?.outcome === "victory" ? "Victory" : "Encounter ended"} />}
    {prep && <section className="prep-card stack" aria-label="Encounter preparation">
      <div className="row spread"><h2>Battle begins in</h2><strong><PreparationTimer preparation={prep} /></strong></div>
      <p>Your {zone.name} run is paused. Equip gear or adjust your skills before the battle starts automatically.</p>
      <div className="row"><button className="btn primary" onClick={onGear}>Change gear</button>
        {tree && <button className="btn" onClick={() => setSkills(true)}>Edit skills</button>}</div>
      <EncounterAlerts />
      {skills && tree && <SkillTree profile={profile} tree={tree} onClose={() => setSkills(false)} />}
    </section>}
    {(prep || attempt) && <UniqueHuntGuide zone={zone} active content={content} />}
    {error && <p role="alert">{error}</p>}
    {id !== undefined && <button className="btn small ghost" disabled={saving} onClick={async () => {
      setSaving(true);
      try {
        const reply = await session.leaveUniqueEncounter(id);
        if (!reply.ok) setError(reply.error);
      } finally { setSaving(false); }
    }}>Leave encounter without gear</button>}
    {!prep && !attempt && result && <>
      <UniqueResult result={result} copies={profile.inventory.instances.filter(copy => copy.baseId === result.reward?.baseId).length} />
      <button className="btn primary block" onClick={onReturn}>Return to Adventure</button>
    </>}
  </main>;
}
