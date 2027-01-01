import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { effectFile, type MeadowEffect } from "../../art/greenfieldsEffects";
import { greenfieldsClips } from "../../render/greenfieldsClips";
import { quietCombat, setQuietCombat, systemReducesMotion, watchMotion } from "../../platform/combatMotion";
import { Sheet } from "./Common";

/** Reuse the combat strip for the menu and the short-lived loot receipt. */
export function EffectCel({ clip, still, onEnd }: { clip: MeadowEffect; still?: number; onEnd?: () => void }) {
  const c = greenfieldsClips.clips[clip];
  const size = greenfieldsClips.size * 2;
  const style = {
    backgroundImage: `url("${import.meta.env.BASE_URL}${effectFile}")`,
    backgroundPositionY: -c.row * size,
    backgroundPositionX: -(still ?? 0) * size,
    "--travel": -c.frames * size + "px",
    animation: still === undefined ? `battle-strip ${c.frames * c.frameMs}ms steps(${c.frames}) forwards` : "none",
  } as CSSProperties;
  return <i className="battle-cel" style={style} aria-hidden="true" onAnimationEnd={onEnd} />;
}

export function BattleEffects() {
  const [open, setOpen] = useState(false);
  const [play, setPlay] = useState(0);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const system = useSyncExternalStore(watchMotion, systemReducesMotion);
  useEffect(() => { if (quiet) setPlay(0); }, [quiet]);
  const close = () => { setOpen(false); setPlay(0); };
  return <>
    <button className="btn block menu-link" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      Battle effects<small>{quiet ? "Reduced" : "Full"}</small>
    </button>
    {open && <Sheet label="Battle effects" onClose={close}>
      <div className="stack">
        <h2>Battle effects</h2>
        <div className="audio-settings motion-setting">
          <button type="button" className="btn" aria-pressed={quiet} disabled={system} onClick={() => setQuietCombat(!quiet)}>
            Reduce motion<span className="audio-toggle" aria-hidden="true" />
          </button>
        </div>
        <small>{system ? "Your device has reduced motion turned on." : "Limits combat movement, particles and loot effects on this device."}</small>
        <h3>Starfall · Elder Arm preview</h3>
        <div className="starfall-stage" role="img" aria-label="Falling stars strike the Greenfields trail. Visual preview only.">
          <EffectCel key={play} clip="starfall" still={quiet || !play ? 3 : undefined} onEnd={() => setPlay(0)} />
        </div>
        {!quiet && <button className="btn gold" onClick={() => setPlay(n => n + 1)}>Play Starfall</button>}
        <button className="btn" onClick={close}>Close</button>
      </div>
    </Sheet>}
  </>;
}
