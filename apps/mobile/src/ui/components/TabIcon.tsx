// Reliefs for the five fixed tabs. The 48-unit drawing gives each CSS pixel
// two units of room for bevels on high-density screens.
import { type ReactNode, useId } from "react";

function Glass({ color, id }: { color: "red" | "blue"; id: string }) {
  const ruby = color === "red";
  return (
    <>
      <defs>
        <radialGradient id={id} cx=".43" cy=".35" r=".65">
          <stop stopColor={ruby ? "#ff6253" : "#7fbcff"} />
          <stop offset=".18" stopColor={ruby ? "#be1516" : "#2b62dc"} />
          <stop offset=".57" stopColor={ruby ? "#700709" : "#0d2993"} />
          <stop offset=".84" stopColor={ruby ? "#310409" : "#070d41"} />
          <stop offset="1" stopColor={ruby ? "#ae2314" : "#404fa4"} />
        </radialGradient>
      </defs>
      <circle cx="24" cy="21" r="20" stroke="#080709" strokeWidth="2" fill={`url(#${id})`} />
      <path d="M6 17Q9 3 24 2Q10 6 6 17M41 14L38 8L42 13L44 21Z"
        fill={ruby ? "#ff7351" : "#7cbafa"} />
      <path fill="#fff3db" d="M15 7h4v3h-4zM13 10h2v2h-2z" />
      <path fill="#fffae8" opacity=".45" d="M20 6h5v1h-5zM10 15l3-3-3 7z" />
    </>
  );
}

function Pair({ children }: { children: ReactNode }) {
  return <>{children}<g transform="translate(48) scale(-1 1)">{children}</g></>;
}

function Watcher({ id }: { id: string }) {
  return (
    <>
      <Glass color="red" id={id} />
      <path fill="#0a0809" d="M0 46l4-9 10-5-3-3 4-14 7-7h6l6 7 3 14-4 3 10 5 5 9z" />
      <path fill="#605e5c" d="M2 45l3-7 11-6-4-3 4-13 6-7h5l5 6 4 14-4 3 11 6 3 7-11-3-2 4H15l-3-4z" />
      <path fill="#adaaa0" d="M12 28l5-12 5-6 5-1-5 5 7-1 5 10-9-5-7 6-4 6zm-9 15 3-5 11-5 4 4-9-1 3 3-6 4 2-4z" />
      <path fill="#181619" d="M24 15l7 6 3 8-7 5-3 7-3-7-7-5 3-7zM11 45l6-6 6 4-1 3h-5l1-4zm15 1 4-10 8 3-6-1-1 4 12 3-12-1 1 2z" />
      <path fill="#030305" d="M16 28l4-6 5-4 6 6 1 4-5 4-3 5-3-5z" />
      <path fill="#e2dfcb" d="M13 27l4-11 5-5-4 7 5-2-6 6zM5 41l1-3 10-5-3 3zm9-11 8 4 2 6-4-5zM27 14l4 4-3-1zM30 33l4-2-5 5z" />
      <path fill="#b59660" d="M5 42l10-4 9 5 9-5 10 4-10-2-9 6-9-6zM16 27l7-10 2-1 8 11-9-8z" />
      <path fill="#f46236" d="M18 25h5v3h-3zm7 0h5l-2 3h-3z" />
      <path fill="#ffeca2" d="M20 25h2v2h-2zm6 0h2v2h-2zM22 42l2-2 2 2-2 2z" />
    </>
  );
}

function Cuirass({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x2=".95" y2=".3">
          <stop stopColor="#383842" />
          <stop offset=".21" stopColor="#9b9d9c" />
          <stop offset=".37" stopColor="#efeee0" />
          <stop offset=".56" stopColor="#858783" />
          <stop offset=".82" stopColor="#34343c" />
          <stop offset="1" stopColor="#77736a" />
        </linearGradient>
      </defs>
      <path fill="#581416" d="M8 16h32l4 28-8-4-3 6H14l-2-6-8 4z" />
      <path fill="#100f11" d="M1 22l1-10 4-5 10-3 3 3 5 2 5-2 3-3 10 3 4 5 1 10-9 4-3 10 2 7-13 4-13-4 2-7-3-10z" />
      <Pair>
        <path fill={`url(#${id})`} d="M2 17l1-6 4-4 8-2 4 4-7 5-1 8-8-2 9-1v-3zM2 21l8 2 1 3-8-2z" />
        <path fill="#e2c481" d="M2 15l10-2 1 2-11 2zm1 8 7 2v2l-7-2z" />
      </Pair>
      <path fill={`url(#${id})`} d="M12 16l5-6 7 3 7-3 5 6-2 11-10 6-10-6zm2 13 10 6 10-6-1 5-9 5-9-5zm1 7 9 5 9-5 2 6-11 3-11-3z" />
      <path fill="#434144" d="M18 13l6 4 7-4-7 7zM14 24l8 6-7-2zm12 6 9-7-2 5z" />
      <path stroke="#b28849" strokeWidth="2" fill="none" d="M15 5q9 13 18 0M13 41l11 4 11-4M24 18v12" />
      <path fill="#fff9dc" d="M4 13l3-5 7-2-5 3zM14 17l3-5 4 3-4-1zM18 20l5 3-5-1-3 1zm-3 9 8 4v2zm3 8 5 3v1zM33 8l2-1 3 1-3 1z" />
      <path fill="#472619" stroke="#efc36c" strokeWidth="1.5" d="M20 15l4-4 4 4-4 5z" />
      <path fill="#ff5631" d="M22 15l2-2 2 2-2 2z" />
    </>
  );
}

function Dawnblade({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop stopColor="#ffba38" />
          <stop offset=".42" stopColor="#ec4608" />
          <stop offset="1" stopColor="#a20d03" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="23" cy="26" r="23" fill={`url(#${id})`} />
      <path fill="#c13e0e" d="M6 33Q4 21 9 19l1 7 5-17 1 10 5-5-4 14zm9 7 22-18-1 9 7-6-4 10-9 2 4 2-12 2z" />
      <path fill="#ffab31" d="M9 29l6-12-1 7 7-5-5 11zm10 8 14-10-3 6 8-3-5 4z" />
      <path fill="#130f0d" stroke="#0a0809" strokeWidth="2" d="M10 32L4 22l4 1 5 4L36 5l10-3-3 10-22 23 5 5 1 4-11-6-6 6-6 2-2-4z" />
      <path fill="#9ea8b5" d="M12 28L36 6l9-3-3 9-22 23z" />
      <path fill="#faf7e3" d="M13 28L36 6l9-3-28 29z" />
      <path fill="#505360" d="M17 29L39 9 20 33z" />
      <path fill="#a76b30" d="M3 42l9-11 6 6-12 9H3zM4 21l4 2 7 5 6 2 1 5 5 5 1 5-4-4-9-5-4-4-4-8z" />
      <path fill="#48201b" d="M5 40l6-7 4 4-7 6z" />
      <path fill="#ffe0a0" d="M4 20l11 8 6 1 1 4-4-2-6-1zm15 16 6 3 2 4zm-17 6 3-3 3 3-3 2zm6-4 1-1 3 2-1 1z" />
      <path fill="#791b0d" stroke="#351813" d="M11 32l5-5 5 5-5 5z" />
      <path fill="#ffc650" d="M13 31l3-2 2 2-3 2zM6 15h2v3H6zm33 6h2v3h-2zM25 6h2v2h-2z" />
    </>
  );
}

function DeathMask({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx=".38" cy=".29" r=".7">
          <stop stopColor="#fff5ce" />
          <stop offset=".46" stopColor="#c9b894" />
          <stop offset=".8" stopColor="#887357" />
          <stop offset="1" stopColor="#4c382a" />
        </radialGradient>
      </defs>
      <Pair>
        <path fill="#392f26" stroke="#080707" strokeWidth="2" d="M17 21C9 23 0 17 2 9L7 1C6 10 10 11 19 10z" />
        <path fill="#a58454" d="M7 1L4 9l2 5 5 3 6-1-2-6C11 12 6 9 7 1" />
        <path fill="#f3d9a3" d="M7 1L3 9l1 5 1-6zm0 8 3 1-2 2-1 2zm4 2h3l-2 5-2-1z" />
      </Pair>
      <path fill={`url(#${id})`} stroke="#140e0b" strokeWidth="1.5"
        d="M10 15l4-7 7-3h7l7 4 3 7-2 8 2 5-6 4-2 10-6 3-7-3-1-9-6-4 2-6z" />
      <path fill="#443124" d="M26 6l-4 6 4 2-3 5 6-6-5-2zM13 18l9 4-3 6-7-3zm23 0-3 9-5 1-3-6zM14 31l6 2 1 4-3 2zm20-1-6 3-1 6 4-2z" />
      <path fill="#100908" d="M12 19l10 4-3 6-6-2zm14 4 10-4-1 8-7 2zm-2 3 3 7-3-1-3 1zM17 38l7 1 7-2-2 4H19z" />
      <path fill="#ff5315" d="M15 23l5 1-1 2h-3zm13 1 5-1-1 3h-3z" />
      <path fill="#f5deb2" d="M12 17l3-7 5-2-4 5-1 4 6 3zm-1 12 6 1 1 3zm19 1 6-3-2 3zM18 34l11-1 1 3-2 3-2-4-1 4h-2l-1-4-1 4h-2zM20 41h7l-4 2z" />
      <path fill="#fff5da" d="M17 12l3-3h3l-3 3zm-1 11h2v2h-2zm14 0h2v2h-2z" />
    </>
  );
}

function Grimoire({ id }: { id: string }) {
  return (
    <>
      <Glass color="blue" id={id} />
      <path fill="#4a1713" stroke="#080708" strokeWidth="2"
        d="M1 22l13-1 10 5 11-5 12 1-2 21H31l-7 4-7-4H3z" />
      <Pair>
        <path fill="#957551" d="M3 19l12 1 9 5v18L5 39z" />
        <path fill="#efe2b6" d="M4 17q11 0 19 8v16Q14 35 6 36z" />
        <path fill="#c6a674" d="M8 19q8 1 15 6v15l-4-5-2-11z" />
        <path fill="#5b3820" d="M8 22l12 5v2L8 24zm1 5 10 3v2L9 29zm0 4 8 2v2L9 33z" />
        <path fill="#ffe5a0" d="M2 36l4 4 7 1H3z" />
      </Pair>
      <path fill="#ab1c16" d="M30 33l4-2v15l-2-3-3 4z" />
      <path fill="#ff955c" d="M30 34h1v9h-1z" />
      <path fill="#443022" d="M23 27h2v17h-2z" />
      <path fill="#d0e7ff" d="M31 9l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" />
    </>
  );
}

const emblems = {
  character: Watcher,
  gear: Cuirass,
  adventure: Dawnblade,
  challenges: DeathMask,
  menu: Grimoire,
};

export type NavTab = keyof typeof emblems;

export function TabIcon({ name }: { name: NavTab }) {
  const id = useId();
  const Emblem = emblems[name];
  return (
    <svg className="game-symbol" aria-hidden="true" focusable="false" viewBox="0 0 48 48">
      <Emblem id={id} />
    </svg>
  );
}
