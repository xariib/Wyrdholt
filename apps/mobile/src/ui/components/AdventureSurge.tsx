import { useEffect, useRef, useState } from "react";
import { MANA_SURGE } from "@emberbound/game-core";
import { skillArt } from "../../art/skillArt";
import { session, type CombatFrame } from "../../game/session";

type Channel = { run: number; stage: number; phase: "charging" | "ready" | "active" | "spent"; step: number };
const { chargeMs, durationMs, hasteBp } = MANA_SURGE;
const effect = "+" + hasteBp / 100 + "% attack speed for " + durationMs / 1000 + "s";

function readChannel(frame: CombatFrame): Channel | null {
  const { run, fight, elapsedMs } = frame;
  if (!run || run.phase !== "fight" || frame.activity === "idle" || !fight
    || fight.record.format === "emberbound-boss-fight-record/1" || fight.record.encounter.uniqueId) return null;
  const ids = { run: run.runIndex, stage: run.stageIndex };
  if (run.surgeAtMs !== undefined) {
    const remaining = run.surgeAtMs + durationMs - elapsedMs;
    return { ...ids, phase: remaining > 0 ? "active" : "spent", step: Math.max(0, Math.ceil(remaining / 1000)) };
  }
  return { ...ids, phase: elapsedMs < chargeMs ? "charging" : "ready", step: Math.min(4, Math.floor(4 * elapsedMs / chargeMs)) };
}

export function AdventureSurge() {
  const [channel, setChannel] = useState<Channel | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const last = useRef<Channel | null>(null);
  useEffect(() => session.onFrame(frame => {
    const next = readChannel(frame);
    const previous = last.current;
    if (previous?.run === next?.run && previous?.stage === next?.stage && previous?.phase === next?.phase && previous?.step === next?.step) return;
    if (previous?.run !== next?.run || previous?.stage !== next?.stage) setError("");
    last.current = next;
    setChannel(next);
  }), []);
  if (!channel) return null;
  const { phase, step } = channel;
  const label = phase === "charging" ? "Charging" : phase === "active" ? "Surge · " + step + "s" : phase === "spent" ? "Spent" : "Channel Mana";
  async function activate() {
    if (pending || channel?.phase !== "ready") return;
    setPending(true);
    const result = await session.channelMana(channel.run, channel.stage);
    setPending(false);
    if (!result.ok && last.current?.run === channel.run && last.current.stage === channel.stage) setError(result.error);
  }
  return <div className="mana-channel" data-state={phase}>
    {error && <span role="status">{error}</span>}
    <button type="button" disabled={pending || phase !== "ready"} onClick={activate}
      aria-label={`Channel Mana · ${label === "Channel Mana" ? "Ready" : label} · ${effect} · Once per fight`}
      title={`Channel Mana · ${effect} · Once per fight`}>
      <img src={skillArt("mage_refraction")} width="22" height="22" alt="" />
      <span>{label}<i aria-hidden="true"><b style={{ width: Math.min(100, step * 25) + "%" }} /></i></span>
    </button>
  </div>;
}
