import { useEffect, useRef, useState } from "react";
import type { BellwardenFight } from "@emberbound/game-core";
import { equippedAppearance, starterAppearance } from "../../art/gearSkins";
import { session } from "../../game/session";
import { expeditionPainter } from "../../render/bellwarden";
import "../../styles/bellwarden.css";

interface Props { phase: number; fight?: BellwardenFight; reducedMotion?: boolean }

export function BellwardenScene(props: Props) {
  // A social refresh delivers a fresh copy of the receipt every few seconds.
  // Keep the playback clock and the equipment snapshot until the fight changes.
  return <Screening key={props.fight?.hash ?? props.phase} {...props} />;
}

function Screening({ phase, fight, reducedMotion }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<() => void>(() => {});
  const [mode, setMode] = useState<"Loading" | "Pause" | "Resume" | "Replay" | "Unavailable">("Loading");
  const [receipt] = useState(fight);
  useEffect(() => {
    const node = canvas.current!;
    const ctx = node.getContext("2d");
    if (!ctx) { setMode("Unavailable"); return; }
    const profile = session.getSnapshot().profile;
    const member = receipt?.record.member;
    const look = profile ? equippedAppearance(profile, session.content, member?.build.equipment,
      member?.build.classId, member?.itemInstances) : starterAppearance("warrior", session.content);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let paint: Awaited<ReturnType<typeof expeditionPainter>> | undefined;
    let closed = false, paused = false, frame = 0, prev = 0, elapsed = 0, drawn = -100;
    const end = receipt ? receipt.summary.durationMs + 620 : 0;
    const redraw = () => {
      if (!paint) return;
      const width = Math.max(204, Math.round(node.clientWidth));
      if (node.width !== width) node.width = width;
      paint(ctx,elapsed,reducedMotion ?? media.matches);
      drawn = elapsed;
    };
    const step = (now: number) => {
      if (closed || paused || document.hidden) return;
      if (prev) elapsed = Math.min(end,elapsed + now - prev);
      prev = now;
      if (elapsed - drawn >= 32 || elapsed===end) redraw();
      if (elapsed<end) frame = requestAnimationFrame(step);
      else if (receipt) setMode("Replay");
    };
    const resume = () => {
      prev = 0;
      cancelAnimationFrame(frame);
      if (receipt && !document.hidden && !paused && elapsed<end) frame = requestAnimationFrame(step);
    };
    const resize = new ResizeObserver(redraw);
    resize.observe(node);
    media.addEventListener("change",redraw);
    document.addEventListener("visibilitychange",resume);
    void expeditionPainter(look,phase,receipt).then(draw => {
      if (closed) return;
      paint = draw;
      redraw();
      control.current = () => {
        if (elapsed===end) { elapsed = 0; redraw(); }
        else paused = !paused;
        setMode(paused ? "Resume" : "Pause");
        resume();
      };
      if (receipt) { setMode("Pause"); resume(); }
    }).catch(() => { if (!closed) setMode("Unavailable"); });
    return () => {
      closed = true;
      resize.disconnect();
      media.removeEventListener("change",redraw);
      document.removeEventListener("visibilitychange",resume);
      cancelAnimationFrame(frame);
    };
  },[phase,receipt,reducedMotion]);

  const result = receipt?.summary;
  return <div className="bellwarden-scene">
    {mode!=="Unavailable" && <canvas ref={canvas} width="300" height="134" role="img"
      aria-label={["", "The Bellwarden and two drowned singers", "The Bellwarden in bronze shields", "The Bellwarden with a burning halo"][phase]} />}
    {mode==="Unavailable" && <span role="status">Arena art unavailable</span>}
    {result && <div>
      <span>{result.outcome} · {(result.durationMs / 1000).toFixed(1)}s</span>
      {mode!=="Unavailable" && <button className="btn" type="button" disabled={mode==="Loading"}
        onClick={() => control.current()}>{mode}</button>}
    </div>}
  </div>;
}
