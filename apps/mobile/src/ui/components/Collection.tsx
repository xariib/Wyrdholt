import { watchLifecycle } from "../../platform/lifecycle";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { claimCampTrack, useMusicEnabled } from "./AdventureAudio";
import { styleFor, type Profile, type Stock, type Style } from "@emberbound/game-core";

const pigments = ["#ffba61","#99d482","#9fcedd","#90b58b","#ff8574","#82c9ad","#cdb7ed"];
export function equippedStyle(profile:Profile,style:Style) {
  return profile.fieldMissions?.wearing?.map(styleFor).find(o=>o?.style===style);
}
export function outfitThread(profile: Profile) {
  const theme = equippedStyle(profile, "outfit")?.theme;
  return theme === undefined ? undefined : pigments[theme];
}
export function paint(offer:Stock) {
  return {"--thread":pigments[offer.theme!]} as CSSProperties;
}

// The art uses stock order across seven rows, at 1x in the header or 2x in stores.
const columns: Record<Style, number> = {
  flare:0, archive:1, outfit:2, backdrop:3, frame:4, title:5, music:6, familiar:7, banner:8,
};
export function Insignia({offer,size=32}:{offer:Stock;size?:16|32}) {
  if (!offer.style || offer.theme === undefined) return null;
  return <i role="img" aria-label={offer.name} className="collection-enamel" style={{
    display:"block", width:size, height:size, imageRendering:"pixelated",
    backgroundImage:"url("+import.meta.env.BASE_URL+"art/regalia/enamel.png)",
    backgroundSize:size*9+"px "+size*7+"px",
    backgroundPosition:-size*columns[offer.style]+"px "+-size*offer.theme+"px",
  }}/>;
}

// The latest preview temporarily takes the audio channel from the equipped track.
const tracks: Array<() => void> = [];
export function CampMusic({theme}:{theme:number}) {
  const enabled = useMusicEnabled();
  useEffect(()=>{
    if (!enabled || typeof AudioContext === "undefined") return;
    let context: AudioContext | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let foreground = !document.hidden;
    const melody = [0,7,12,10,7,3,5,7,0,3,10,7,5,3,2,-5];
    const play = (audio: AudioContext)=>{
      melody.forEach((note,i)=>{
        const start = audio.currentTime+i*0.42;
        const voice = audio.createOscillator(), gain = audio.createGain();
        voice.frequency.value = 196 * 2**((note+theme*3)/12);
        gain.gain.setValueAtTime(0,start);
        gain.gain.linearRampToValueAtTime(0.035,start+0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001,start+1.2);
        voice.connect(gain).connect(audio.destination);
        voice.start(start); voice.stop(start+1.3);
      });
    };
    function stop() {
      clearTimeout(timer);
      void context?.close().catch(() => {});
      context = undefined;
    }
    function repeat() {
      if (!context) return;
      if (context.state === "running") {
        play(context);
        timer = setTimeout(repeat,6720);
      } else timer = setTimeout(repeat,500);
    }
    function sync() {
      if (!foreground || tracks[tracks.length-1] !== sync) { stop(); return; }
      if (!context && navigator.userActivation?.hasBeenActive === false) return;
      try {
        if (!context) {
          context = new AudioContext();
          repeat();
        }
        if (context.state === "suspended") void context.resume().catch(() => {});
      } catch { stop(); }
    }
    const release = claimCampTrack();
    tracks.push(sync);
    const unwatch = watchLifecycle({
      onForeground: () => { foreground = true; sync(); },
      onBackground: () => { foreground = false; stop(); }
    });
    tracks.forEach(update => update());
    document.addEventListener("pointerup",sync);
    document.addEventListener("keydown",sync);
    return () => {
      release();
      unwatch();
      stop();
      document.removeEventListener("pointerup",sync);
      document.removeEventListener("keydown",sync);
      tracks.splice(tracks.indexOf(sync),1);
      tracks.forEach(update => update());
    };
  },[theme, enabled]);
  return null;
}

export function Regalia({profile}:{profile:Profile}) {
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const music = equippedStyle(profile,"music");
  return <>{music && <CampMusic theme={music.theme!}/>}
    {(["familiar","archive","banner"] as const).map(slot=>{
      const offer = equippedStyle(profile,slot);
      return offer && <span data-quiet={quiet} className={"regalia "+slot} key={slot}><Insignia offer={offer} size={16}/></span>;
    })}</>;
}
