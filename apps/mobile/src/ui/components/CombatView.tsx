import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { session, type CombatFrame } from "../../game/session";
import type { CombatRenderer } from "../../render/CombatRenderer";
import { perfMonitor } from "../../platform/perfMonitor";
import { DEV_TOOLS } from "../../platform/device";
import { equippedAppearance, GEAR_SLOTS, isHeroClass } from "../../art/gearSkins";
import { loadRefinedHero, refinedReady } from "../../art/refinedPixelAssets";
import type { SpellCharge } from "../../render/mageSpells";
import { SpellChargeRunes } from "./SpellChargeRunes";
import { AdventureLoot } from "./AdventureLoot";
import { quietCombat } from "../../platform/combatMotion";
import { AdventureSurge } from "./AdventureSurge";
import { BossTell, bossPlayback, type BossMoment } from "./BossTell";
import { readReleases, type Release } from "../../game/releaseSignals";
import { ReleaseBadge } from "./ReleaseCount";
import { useCombatAudio } from "./AdventureAudio";
import { AdventureCompanion } from "../village/VillageCompanion";

/**
 * PixiJS (about 230 KB) is loaded on demand, after the first screen is interactive,
 * instead of being parsed at startup (device finding F6: slow cold start on the A40).
 * The module promise is shared, so remounts and context-loss rebuilds load it once.
 */
class DisposedError extends Error {}

let rendererModule: Promise<typeof import("../../render/CombatRenderer")> | null = null;

/** Timed encounters commit their result before leaving combat. Keep a visible
 * victory on screen just long enough for the final hit. No delay to settlement,
 * auto-push or rewards. A cold start goes straight to the saved receipt. */
export function useVictoryTail<T>(attempt: T | null | undefined, won: (previous: T) => boolean) {
  const [previous, remember] = useState(attempt);
  const finish = !!previous && !attempt && won(previous) && !document.hidden &&
    !quietCombat();
  useLayoutEffect(() => {
    if (!finish) { remember(attempt); return; }
    const timer = window.setTimeout(() => remember(null), 520);
    return () => clearTimeout(timer);
  }, [attempt, finish]);
  return finish ? previous : null;
}
function loadRendererModule() {
  rendererModule ??= import("../../render/CombatRenderer").catch((error: unknown) => {
    rendererModule = null; // allow Retry after a failed chunk load
    throw error;
  });
  return rendererModule;
}

// Start the body and gear decode alongside the Pixi chunk. A slow or missing
// sheet must still allow the renderer's fallback and must never gate simulation.
async function prepareRenderer(hero: string) {
  const module = loadRendererModule();
  if (!isHeroClass(hero) || refinedReady(hero)) return module;
  const artwork = new Promise<void>(resolve => {
    const timer = setTimeout(resolve, 220);
    const finish = () => { clearTimeout(timer); resolve(); };
    void loadRefinedHero(hero).then(finish, finish);
  });
  const [renderer] = await Promise.all([module, artwork]);
  return renderer;
}

/**
 * Hosts the PixiJS canvas. React never drives the combat loop: the renderer
 * subscribes to session frames directly. The renderer is disposable — it is
 * recreated after a WebGL context loss or a failed start.
 */
export function CombatView({ active, heroSprite, background, practice, practiceStartedAt, adventure, finishing = false, onPracticeEnd }: {
  active: boolean; heroSprite: string; background: string; practice?: NonNullable<CombatFrame["fight"]>; practiceStartedAt?:number; adventure?: boolean;
  finishing?: boolean;
  onPracticeEnd?: () => void;
}) {
  const practiceEnd = useRef(onPracticeEnd);
  practiceEnd.current = onPracticeEnd;
  const hostRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const [spellCharge, setSpellCharge] = useState<SpellCharge | null>(null);
  const [moment, setMoment] = useState<BossMoment | null>(null);
  const [release, setRelease] = useState<Release | null>(null);
  const bossHud = useRef<ReturnType<typeof bossPlayback> | null>(null);
  const localAudio = useCombatAudio(active && !adventure, true);
  const tail = useRef(false);
  tail.current = finishing;
  const vitalsRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<CombatRenderer | null>(null);
  const [generation, setGeneration] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  // Latest props, applied when an (asynchronously created) renderer becomes ready.
  const activeRef = useRef(active);
  const heroRef = useRef(heroSprite);
  const backgroundRef = useRef(background);
  activeRef.current = active;
  heroRef.current = heroSprite;
  backgroundRef.current = background;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let rebuildTimer: ReturnType<typeof setTimeout> | undefined;
    const debug = window as Window & { __emberRenderer?: CombatRenderer };
    let unsubscribe: (() => void) | null = null;
    session.ready
      .then(() => prepareRenderer(heroRef.current))
      .then(({ CombatRenderer }) => (disposed ? Promise.reject(new DisposedError()) : CombatRenderer.create(host, {
        background: backgroundRef.current, canvasParent: planeRef.current!,
      })))
      .then((renderer) => {
        if (disposed) {
          renderer.destroy();
          return;
        }
        rendererRef.current = renderer;
        renderer.setVisible(activeRef.current);
        renderer.setHeroSprite(heroRef.current);
        renderer.setBackground(backgroundRef.current);
        perfMonitor.mark("combatDrawn");
        if (DEV_TOOLS && activeRef.current) debug.__emberRenderer = renderer;
        renderer.onContextLost = () => {
          // Rebuild the whole renderer; the simulation is unaffected.
          clearTimeout(rebuildTimer);
          rebuildTimer = setTimeout(() => setGeneration((g) => g + 1), 250);
        };
        const hud = vitalsRef.current;
        const label = hud?.querySelector<HTMLElement>(".vitals-label");
        const fill = hud?.querySelector<HTMLElement>(".vitals-fill");
        const ward = hud?.querySelector<HTMLElement>(".vitals-ward");
        let lastText = "", lastWidth = "", lastWard = "";
        let appearanceFight: CombatFrame["fight"] = null;
        let appearanceKey = "";
        let appearanceProfile = session.getSnapshot().profile;
        let lastCharge: SpellCharge | null | undefined;
        bossHud.current = bossPlayback(setMoment);
        const read = readReleases(setRelease);
        setRelease(null);
        const draw = (frame: CombatFrame, victoryAt?: number) => {
          const profile = session.getSnapshot().profile;
          if (profile) {
            // The current fight owns its build. A queued equip must not change its skin.
            const build = frame.fight?.record.build;
            const equipment = build?.equipment ?? profile.equipment;
            const classId = build?.classId ?? profile.character.activeClassId;
            // A new fight can pin different items under the same slot IDs. Between
            // fights show live equipment and recompute after a profile replacement.
            const key = frame.fight ? "" : `${classId}:${GEAR_SLOTS.map(s => equipment[s] ?? "-").join("|")}`;
            if (frame.fight !== appearanceFight || profile !== appearanceProfile || key !== appearanceKey) {
              renderer.setHeroAppearance(equippedAppearance(profile, session.content, equipment, classId, frame.fight?.record.itemInstances));
              appearanceFight = frame.fight;
              appearanceKey = key;
              appearanceProfile = profile;
            }
          }
          renderer.onFrame(frame, victoryAt);
          if (!activeRef.current) return;
          bossHud.current?.draw(frame);
          read(frame);
          localAudio.current?.(frame);
          if (renderer.spellCharge !== lastCharge) {
            lastCharge = renderer.spellCharge;
            setSpellCharge(lastCharge);
          }
          const vitals = renderer.heroVitals();
          if (!hud || !vitals) return;
          const text = `${Math.ceil(vitals.hp100 / 100)} / ${Math.ceil(vitals.max100 / 100)} HP`;
          if (label && lastText !== text) label.textContent = lastText = text;
          const width = `${Math.max(0, Math.min(100, vitals.hp100 / Math.max(1, vitals.max100) * 100))}%`;
          if (fill && lastWidth !== width) fill.style.width = lastWidth = width;
          if (ward) {
            const hidden = vitals.wardCap100 === 0;
            if (ward.hidden !== hidden) ward.hidden = hidden;
            const text = `Ward ${Math.ceil(vitals.ward100 / 100)} / ${Math.ceil(vitals.wardCap100 / 100)}`;
            if (lastWard !== text) ward.textContent = lastWard = text;
          }
        };
        if (practice) {
          let presentationMs = practiceStartedAt===undefined ? 0 : Math.max(0,Date.now()-practiceStartedAt), previous = performance.now(), request = 0, frameId = 0;
          const play = (now: number) => {
            if (activeRef.current && !document.hidden) {
              // Let the final contact and fall settle without advancing combat.
              presentationMs += Math.max(0, Math.min(100, now - previous));
              const elapsedMs = Math.min(practice.summary.durationMs, presentationMs);
              draw({ activity: "idle", run: null, fight: practice, lastFight: null, elapsedMs,
                heroMaxHp100: practice.hero.maxHp100, carriedHp100: null, frameId: ++frameId });
            }
            previous = now;
            if (presentationMs < practice.summary.durationMs + 650) request = requestAnimationFrame(play);
            else practiceEnd.current?.();
          };
          request = requestAnimationFrame(play);
          unsubscribe = () => cancelAnimationFrame(request);
        } else {
          let previous: CombatFrame | undefined;
          let victoryAt: number | undefined;
          unsubscribe = session.onFrame(frame => {
            if (tail.current) {
              const fight = previous?.fight;
              if (previous && fight?.summary.outcome === "victory") {
                victoryAt ??= performance.now();
                draw({ ...previous, elapsedMs: fight.summary.durationMs }, victoryAt);
              }
              return;
            }
            victoryAt = undefined;
            previous = frame;
            draw(frame);
          });
        }
        setFailed(null);
      })
      .catch((error: unknown) => {
        if (!disposed && !(error instanceof DisposedError)) setFailed(String(error));
      });
    return () => {
      disposed = true;
      clearTimeout(rebuildTimer);
      if (DEV_TOOLS && debug.__emberRenderer === rendererRef.current) delete debug.__emberRenderer;
      unsubscribe?.();
      rendererRef.current?.destroy();
      rendererRef.current = null;
    };
  }, [generation, practice, practiceStartedAt]);

  useEffect(() => {
    rendererRef.current?.setVisible(active);
    if (DEV_TOOLS && active && rendererRef.current) {
      (window as Window & { __emberRenderer?: CombatRenderer }).__emberRenderer = rendererRef.current;
    }
  }, [active, generation]);

  useEffect(() => {
    rendererRef.current?.setHeroSprite(heroSprite);
  }, [heroSprite, generation]);

  useEffect(() => {
    rendererRef.current?.setBackground(background);
  }, [background, generation]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && rendererRef.current?.isContextLost) {
        setGeneration((g) => g + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const adventureProfile = adventure && active && !failed ? session.getSnapshot().profile : null;
  return (
    <><div className={(moment || release) && active && !finishing ? "combat-host with-tell" : "combat-host"} ref={hostRef}>
      {moment && active && !finishing && <BossTell moment={moment} skip={() => bossHud.current?.skip()} />}
      {release && active && !finishing && <ReleaseBadge release={release} compact={!!moment} />}
      {adventure && active && <AdventureLoot renderer={rendererRef} />}
      <div className={`combat-plane${spellCharge && active ? " with-spell-charge" : ""}`} ref={planeRef}>
        {active && <SpellChargeRunes charge={spellCharge} />}
        {adventureProfile && <AdventureCompanion profile={adventureProfile} />}
      </div>
      {failed && (
        <div className="small muted" style={{ padding: 12 }}>
          Combat view unavailable: {failed}
          <br />
          <button className="btn small" onClick={() => setGeneration((g) => g + 1)}>
            Retry
          </button>
        </div>
      )}
    </div><div className="combat-vitals" ref={vitalsRef}>
      <div className="vitals-values">
        <span className="vitals-label">HP</span><span className="vitals-track"><i className="vitals-fill"/></span>
        <span className="vitals-ward" hidden title="Arcane Ward absorbs damage before health. Blue shield numbers show ward gained."/>
      </div>
      {adventure && active && <AdventureSurge />}
    </div></>
  );
}
