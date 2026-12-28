import { useEffect, type CSSProperties } from "react";
import { useSoundEnabled } from "./AdventureAudio";
import { styleFor, type Profile, type Stock, type Style } from "@emberbound/game-core";

const pigments = ["#ffba61","#99d482","#9fcedd","#90b58b","#ff8574","#82c9ad","#cdb7ed"];
export function equippedStyle(profile:Profile,style:Style) {
  return profile.fieldMissions?.wearing?.map(styleFor).find(o=>o?.style===style);
}
export function paint(offer:Stock) {
  return {"--thread":pigments[offer.theme!],"--dye":(offer.theme!+1)*39+"deg"} as CSSProperties;
}

const shapes:Record<Style,string> = {
  familiar:"M4 1h2v1H4zM3 3h4v1h1v4H2V4h1zM4 9h2v1H4z",
  frame:"M0 0h10v10H0zM2 2v6h6V2z",
  banner:"M1 0h8v9H7V8H6V7H4v1H3v1H1z",
  outfit:"M2 1h2v2h2V1h2v1h2v3H8v4H2V5H0V2h2z",
  music:"M3 1h6v7H6V6h2V3H4v6H1V7h2z",
  backdrop:"M0 8h1V6h1V4h2V2h2v2h1v2h2v2h1v2H0z",
  title:"M0 2h2v2h2V1h2v3h2V2h2v6H0z",
  archive:"M4 0h2v2h2v2h2v2H8v2H6v2H4V8H2V6H0V4h2V2h2z",
  flare:"M4 0h2v4h4v2H6v4H4V6H0V4h4zM1 1h1v1H1zM8 8h1v1H8z",
};
export function Insignia({offer,size=32}:{offer:Stock;size?:number}) {
  if (!offer.style) return null;
  return <svg width={size} height={size} viewBox="0 0 10 10" role="img" aria-label={offer.name} shapeRendering="crispEdges">
    <path d={shapes[offer.style]} fillRule="evenodd" fill={pigments[offer.theme!]}/>
    <path d="M3 3h2v1H3zM4 4h1v2H4z" fill="#ffefd4"/>
    <path d="M2 7h6v1H2z" fill="#514257"/>
  </svg>;
}

export function CampMusic({theme}:{theme:number}) {
  const enabled = useSoundEnabled();
  useEffect(()=>{
    if (!enabled) return;
    const audio = new AudioContext();
    const melody = [0,7,12,10,7,3,5,7,0,3,10,7,5,3,2,-5];
    const play = ()=>{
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
    const resume=()=>{ if (audio.state==="suspended") void audio.resume(); };
    document.addEventListener("pointerdown",resume);
    play();
    const timer = setInterval(play,6720);
    return ()=>{clearInterval(timer);document.removeEventListener("pointerdown",resume);void audio.close();};
  },[theme, enabled]);
  return null;
}

export function Regalia({profile}:{profile:Profile}) {
  const music = equippedStyle(profile,"music");
  return <>{music && <CampMusic theme={music.theme!}/>}
    {(["familiar","archive","banner"] as const).map(slot=>{
      const offer = equippedStyle(profile,slot);
      return offer && <span className={"regalia "+slot} key={slot}><Insignia offer={offer} size={16}/></span>;
    })}</>;
}
