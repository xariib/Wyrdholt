import { useEffect, useRef, useSyncExternalStore } from "react";
import { session, type AdventureReward, type CombatFrame } from "../../game/session";
import { watchLifecycle } from "../../platform/lifecycle";

const preference = "ember.sound";
const subscribers = new Set<() => void>();
let enabled = true;
try { enabled = localStorage.getItem(preference) !== "0"; } catch { /* Session only. */ }

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

export function useSoundEnabled() {
  return useSyncExternalStore(subscribe, () => enabled);
}

export function SoundToggle() {
  const on = useSoundEnabled();
  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? "1" : "0"); } catch { /* Session only. */ }
    for (const notify of subscribers) notify();
  }
  return <button type="button" className="btn block" aria-label="Sound" aria-pressed={on} onClick={toggle}>
    Sound · {on ? "On" : "Off"}
  </button>;
}

// Original Wyrdholt effects synthesized here with Web Audio. No sampled assets.
type Cue = "crit" | "gear" | "rare" | "level" | "roots" | "bloom" | "timber";
const cooldownMs: Record<Cue, number> = { crit: 750, gear: 1500, rare: 3000, level: 1500, roots: 1000, bloom: 1000, timber: 1500 };

function play(audio: AudioContext, cue: Cue) {
  const now = audio.currentTime;
  function pulse(hz: number, endHz: number, duration: number, volume: number, delay = 0, type: OscillatorType = "sine") {
    const start = now + delay;
    const oscillator = audio.createOscillator(), envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, start);
    oscillator.frequency.exponentialRampToValueAtTime(endHz, start + duration);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
  switch (cue) {
    case "roots":
      pulse(104, 194, 0.39, 0.06, 0, "triangle");
      pulse(122, 275, 0.44, 0.057, 0.18, "triangle");
      break;
    case "bloom":
      pulse(390, 750, 0.3, 0.037);
      pulse(773, 1480, 0.32, 0.019, 0.06);
      break;
    case "timber":
      pulse(168, 45, 0.55, 0.08, 0, "triangle");
      pulse(625, 92, 0.13, 0.03, 0.07, "triangle");
      break;
    case "crit":
      pulse(295, 64, 0.13, 0.075, 0, "triangle");
      pulse(1800, 340, 0.052, 0.022);
      break;
    case "gear":
      pulse(720, 660, 0.22, 0.05, 0.04, "triangle");
      pulse(1710, 1630, 0.12, 0.018, 0.05);
      break;
    case "rare":
      pulse(1130, 1120, 0.34, 0.032, 0.04);
      pulse(2420, 2340, 0.28, 0.014, 0.08);
      pulse(1140, 1130, 0.41, 0.018, 0.12);
      break;
    case "level":
      pulse(225, 960, 0.38, 0.048, 0.12, "triangle");
      pulse(470, 1710, 0.31, 0.029, 0.17);
      break;
  }
}

// Match the renderer's fast-forward threshold. Never replay a hit when switching
// screens, resuming a suspended fight or replacing its log after Channel Mana.
const fastForwardMs = 450;
export function combatSounds(emit: (cue: Cue) => void) {
  const next = new Map<Cue, number>();
  let fight: CombatFrame["fight"] = null, cursor = 0, elapsed = 0, lastFrame = -Infinity;
  function cue(kind: Cue, now: number) {
    if (now < (next.get(kind) ?? 0)) return;
    next.set(kind, now + cooldownMs[kind]);
    emit(kind);
  }
  function draw(frame: CombatFrame) {
    const now = performance.now();
    const current = frame.fight ?? frame.lastFight;
    const time = frame.fight ? frame.elapsedMs : current?.summary.durationMs ?? 0;
    const continuous = now - lastFrame <= fastForwardMs && time >= elapsed && time - elapsed <= fastForwardMs;
    if (fight !== current || time < elapsed) cursor = 0;
    const events = current?.events;
    while (events && cursor < events.length && events[cursor]!.t <= time) {
      const event = events[cursor++]!;
      if (!continuous || fight !== current || event.t <= elapsed) continue;
      if (event.type === "hit" && event.src === "hero" && event.crit === 1) cue("crit", now);
      if (event.type === "status" && event.status === "root_pulse") cue("roots", now);
      if (event.type === "heal" && event.via === "root_pulse" && Number(event.eff) > 0) cue("bloom", now);
      if (event.type === "death" && event.actor === "e0" && current?.setup.enemies[1]?.rootHeal) cue("timber", now);
    }
    fight = current;
    elapsed = time;
    lastFrame = now;
  }
  function rewardSound(reward: AdventureReward) {
    const now = performance.now();
    if (fight !== reward.fight || now - lastFrame > fastForwardMs || fight.summary.durationMs - elapsed > fastForwardMs) return;
    if (reward.firstGear && reward.items.length) cue("gear", now);
    if (reward.items.some(item => session.content.rarity(item.rarity).notable)) cue("rare", now);
    if (reward.levelsGained > 0) cue("level", now);
  }
  return { draw, rewardSound };
}

export function listenForAdventureSounds(emit: (cue: Cue) => void) {
  const sounds = combatSounds(emit);
  const frames = session.onFrame(sounds.draw);
  const rewards = session.onAdventureReward(sounds.rewardSound);
  return () => { frames(); rewards(); };
}

export function useCombatAudio(active: boolean, practice: boolean) {
  const playback = useRef<((frame: CombatFrame) => void) | null>(null);
  const on = useSoundEnabled();
  useEffect(() => {
    if (!active || !on || typeof AudioContext === "undefined") return;
    let audio: AudioContext | undefined;
    let stop: (() => void) | undefined;
    function close() {
      stop?.();
      stop = undefined;
      void audio?.close().catch(() => {});
      audio = undefined;
    }
    function unlock() {
      if (!stop || document.hidden) return;
      try {
        audio ??= new AudioContext();
        if (audio.state === "suspended") void audio.resume().catch(() => {});
      } catch { /* A missing audio device must not interrupt combat. */ }
    }
    function start() {
      if (document.hidden || stop) return;
      function emit(cue: Cue) {
        if (document.hidden || audio?.state !== "running") return;
        try { play(audio, cue); } catch { close(); }
      }
      if (practice) {
        playback.current = combatSounds(emit).draw;
        stop = () => { playback.current = null; };
      } else stop = listenForAdventureSounds(emit);
      if (navigator.userActivation?.hasBeenActive) unlock();
    }
    start();
    const unwatch = watchLifecycle({ onBackground: close, onForeground: start });
    document.addEventListener("pointerup", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerup", unlock);
      document.removeEventListener("keydown", unlock);
      unwatch();
      close();
    };
  }, [active, on, practice]);
  return playback;
}

export function AdventureAudio({ active }: { active: boolean }) {
  useCombatAudio(active, false);
  return null;
}
