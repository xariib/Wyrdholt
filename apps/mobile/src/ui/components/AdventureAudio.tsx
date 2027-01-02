import { GameSymbol } from "./GameSymbol";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { session, type AdventureReward, type CombatFrame } from "../../game/session";
import { watchLifecycle } from "../../platform/lifecycle";
import { bellSignals } from "../../game/bellSignals";
import { screenMusic, startRegionAudio } from "./regionAudio";
import { finisherCue, playFinisher, type FinisherCue } from "./finisherSounds";

const preference = "ember.sound";
const regionPreference = "ember.region-audio";
const subscribers = new Set<() => void>();
let enabled = true;
let regions = true;
let campTracks = 0;
export function claimCampTrack() {
  campTracks++;
  for (const notify of subscribers) notify();
  return () => { campTracks--; for (const notify of subscribers) notify(); };
}
export function useMusicEnabled() {
  return useSyncExternalStore(subscribe, () => enabled && regions, () => false);
}
try {
  enabled = localStorage.getItem(preference) !== "0";
  regions = localStorage.getItem(regionPreference) !== "0";
} catch { /* Session only. */ }

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

export function useSoundEnabled() {
  return useSyncExternalStore(subscribe, () => enabled, () => false);
}

export function SoundToggle() {
  const on = useSoundEnabled();
  const regional = useSyncExternalStore(subscribe, () => regions, () => false);
  function toggle(region: boolean) {
    if (region) regions = !regions;
    else enabled = !enabled;
    try { localStorage.setItem(region ? regionPreference : preference, (region ? regions : enabled) ? "1" : "0"); }
    catch { /* Session only. */ }
    for (const notify of subscribers) notify();
  }
  return <div className="audio-settings" role="group" aria-label="Audio settings">
    <button type="button" className="btn" aria-label="Sound" aria-pressed={on} onClick={() => toggle(false)}>
      <GameSymbol name="sound" />Sound<span className="audio-toggle" aria-hidden="true" />
    </button>
    <button type="button" className="btn" aria-label="Music and ambience" disabled={!on}
      aria-pressed={regional} onClick={() => toggle(true)}>
      <GameSymbol name="region" />Music<span className="audio-toggle" aria-hidden="true" />
    </button>
  </div>;
}

// Original Wyrdholt effects synthesized here with Web Audio. No sampled assets.
const cooldownMs = {
  crit: 750, gear: 1500, rare: 3000, level: 1500,
  roots: 1000, bloom: 1000, timber: 1500,
  skitter: 1200, hatch: 1200, spin: 1200, tear: 800, matronFall: 1500,
  rumble: 1400, blast: 1400, drakeFall: 1500,
  rush: 1000, crack: 1000, kingFall: 1500,
  bronze: 900, knell: 1000, hush: 700, bellFall: 1500,
};
type Cue = keyof typeof cooldownMs | FinisherCue;

function isFinisherCue(cue: Cue): cue is FinisherCue {
  return cue.includes(":");
}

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
  if (isFinisherCue(cue)) return playFinisher(cue, pulse);
  switch (cue) {
    case "bronze":
      pulse(675, 632, 0.3, 0.025);
      pulse(1237, 1206, 0.19, 0.02);
      break;
    case "knell":
      pulse(182, 180, 0.94, 0.053);
      pulse(368, 366, 0.68, 0.031);
      pulse(890, 863, 0.45, 0.021);
      break;
    case "hush":
      pulse(1010, 1740, 0.11, 0.023);
      break;
    case "bellFall":
      pulse(317, 216, 0.64, 0.043);
      pulse(719, 485, 0.68, 0.026);
      pulse(830, 710, 0.29, 0.019, 0.13);
      break;
    case "rush":
      for (let n = 0; n < 3; n++) pulse(185, 71, 0.13, 0.064, 0.12 * n, "triangle");
      break;
    case "crack":
      pulse(1850, 80, 0.09, 0.043, 0, "triangle");
      pulse(903, 440, 0.27, 0.028, 0.035);
      break;
    case "kingFall":
      pulse(310, 50, 0.49, 0.067, 0, "triangle");
      pulse(1381, 1202, 0.29, 0.025, 0.26);
      break;
    case "rumble":
      pulse(76, 222, 0.89, 0.05, 0, "triangle");
      pulse(82, 231, 0.56, 0.049, 0.27, "triangle");
      break;
    case "blast":
      pulse(420, 53, 0.41, 0.07, 0, "triangle");
      pulse(610, 84, 0.2, 0.031, 0.03, "triangle");
      break;
    case "drakeFall":
      pulse(177, 64, 0.74, 0.057, 0, "triangle");
      pulse(191, 74, 0.42, 0.044, 0.07, "triangle");
      break;
    case "skitter":
      for (let n = 0; n < 4; n++) pulse(1760 - 157 * n, 470, 0.065, 0.018, 0.095 * n, "triangle");
      break;
    case "hatch":
      pulse(1045, 230, 0.12, 0.034, 0, "triangle");
      pulse(223, 91, 0.24, 0.046, 0.04);
      break;
    case "spin":
      pulse(460, 925, 0.45, 0.031, 0, "triangle");
      pulse(484, 910, 0.36, 0.02, 0.1);
      break;
    case "tear":
      pulse(275, 1230, 0.15, 0.024, 0, "triangle");
      pulse(1170, 320, 0.11, 0.024, 0.025);
      break;
    case "matronFall":
      pulse(828, 93, 0.46, 0.036, 0, "triangle");
      pulse(197, 50, 0.27, 0.077, 0.18);
      break;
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
  let bell: ReturnType<typeof bellSignals>;
  function cue(kind: Cue, now: number) {
    if (now < (next.get(kind) ?? 0)) return;
    next.set(kind, now + (isFinisherCue(kind) ? 450 : cooldownMs[kind]));
    emit(kind);
  }
  function draw(frame: CombatFrame) {
    const now = performance.now();
    const current = frame.fight ?? frame.lastFight;
    const time = frame.fight ? frame.elapsedMs : current?.summary.durationMs ?? 0;
    const continuous = now - lastFrame <= fastForwardMs && time >= elapsed && time - elapsed <= fastForwardMs;
    const enemy = current?.setup?.enemies[0];
    if (fight !== current || time < elapsed) {
      cursor = 0;
      bell = bellSignals(enemy?.behavior);
    }
    const events = current?.events;
    while (events && cursor < events.length && events[cursor]!.t <= time) {
      const event = events[cursor++]!;
      const signal = bell?.(event);
      if (!continuous || fight !== current || event.t <= elapsed) continue;
      const effect = finisherCue(event);
      if (effect) cue(effect, now);
      if (signal?.kind === "warning") cue("bronze", now);
      if (signal?.kind === "knell") cue("knell", now);
      if (signal?.kind === "cleanse") cue("hush", now);
      if (signal?.kind === "fall") cue("bellFall", now);
      if (event.type === "status" && event.status === "drake_eruption") cue("rumble", now);
      if (event.type === "hit" && event.via === "drake_eruption") cue("blast", now);
      if (event.type === "status" && (event.status === "frost_mantle" || event.status === "tidal_surge")) cue("rumble", now);
      if (event.type === "hit" && (event.via === "frost_mantle" || event.via === "tidal_surge")) cue("blast", now);
      if (event.type === "status" && event.status === "king_haste") cue("rush", now);
      if (event.type === "status" && event.status === "king_exposed") cue("crack", now);
      if (event.type === "death" && event.actor === "e0" && enemy?.kingForms) cue("kingFall", now);
      if (event.type === "death" && event.actor === "e0" && enemy?.drakeEruption) cue("drakeFall", now);
      if (event.type === "hit" && event.src === "hero" && event.crit === 1) cue("crit", now);
      if (event.type === "status" && event.status === "root_pulse") cue("roots", now);
      if (event.type === "heal" && event.via === "root_pulse" && Number(event.eff) > 0) cue("bloom", now);
      if (event.type === "death" && event.actor === "e0" && current?.setup?.enemies[1]?.rootHeal) cue("timber", now);
      if (event.type === "status" && event.status === "matron_hatch") cue("skitter", now);
      if (event.type === "status" && event.status === "matron_weave") cue("spin", now);
      if (event.type === "status_end" && event.status === "matron_hatch" && event.reason === "hatched") cue("hatch", now);
      if (event.type === "status_end" && (event.status === "matron_cocoon" || event.status === "matron_weave") &&
        (event.reason === "broken" || event.reason === "brood_down")) cue("tear", now);
      if (event.type === "death" && event.actor === "e0" && enemy?.cocoon) cue("matronFall", now);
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

export function useCombatAudio(active: boolean, practice: boolean | "screen", zone?: string) {
  const positions = useRef(new Map<string, number>());
  const playback = useRef<((frame: CombatFrame) => void) | null>(null);
  const on = useSoundEnabled();
  useEffect(() => {
    if (!active || !on || typeof AudioContext === "undefined") return;
    let audio: AudioContext | undefined;
    let stop: (() => void) | undefined;
    let stopRegion: (() => void) | undefined;
    function close() {
      stopRegion?.();
      stopRegion = undefined;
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
        if (zone && !stopRegion) stopRegion = startRegionAudio(audio, zone, positions.current);
      } catch { /* A missing audio device must not interrupt combat. */ }
    }
    function start() {
      if (document.hidden || stop) return;
      function emit(cue: Cue) {
        if (document.hidden || audio?.state !== "running") return;
        try { play(audio, cue); } catch { close(); }
      }
      if (practice === "screen") {
        let last = -Infinity;
        function tap(event: MouseEvent) {
          if (!audio || audio.state !== "running" || document.hidden || audio.currentTime-last < .095) return;
          const control = event.target instanceof Element && event.target.closest("button:enabled, [role=tab], summary");
          if (!control || control.closest(".audio-settings")) return;
          last = audio.currentTime;
          try {
            const voice = audio.createOscillator(), gain = audio.createGain();
            const metal = zone === "smithy", rune = zone === "stars" || zone === "scriptorium";
            voice.type = metal ? "triangle" : "sine";
            voice.frequency.setValueAtTime(metal ? 990 : rune ? 880 : 364,last);
            voice.frequency.exponentialRampToValueAtTime(metal ? 438 : rune ? 1174 : 131,last+.055);
            gain.gain.setValueAtTime(0,last);
            gain.gain.linearRampToValueAtTime(.026,last+.004);
            gain.gain.exponentialRampToValueAtTime(.0001,last+(rune ? .23 : .095));
            voice.connect(gain).connect(audio.destination);
            voice.start(last);
            voice.stop(last+.24);
          } catch { /* Optional tap feedback. */ }
        }
        document.addEventListener("click",tap,true);
        stop = () => document.removeEventListener("click",tap,true);
      } else if (practice) {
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
  }, [active, on, practice, zone]);
  return playback;
}

export function AdventureAudio({ active, zone }: { active: boolean; zone?: string }) {
  const regional = useSyncExternalStore(subscribe, () => regions && !campTracks, () => false);
  useCombatAudio(active, false, regional ? zone : undefined);
  return null;
}

export function ScreenAudio({screen}: {screen?: keyof typeof screenMusic}) {
  const music = useSyncExternalStore(subscribe, () => regions && !campTracks, () => false);
  useCombatAudio(!!screen, "screen", screen && music ? screenMusic[screen] : undefined);
  return null;
}
