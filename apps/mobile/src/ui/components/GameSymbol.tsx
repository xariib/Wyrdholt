// Interface symbols share a 24-unit view box. Leave margins for small screens
// and let the display rasterize the strokes at its actual device resolution.
const symbols = {
  character: (
    <>
      <path d="M4 10a8 8 0 0 1 16 0v8l-5 3v-6l3-2H6l3 2v6l-5-3z" />
      <path d="M12 2v6M4 9l8 2 8-2M12 13v5" />
      <path fill="currentColor" opacity=".22" stroke="none" d="M5 9a7 7 0 0 1 7-6v8z" />
    </>
  ),
  gear: (
    <>
      <path d="M9 5V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1M4 12H2v6h2m16-6h2v6h-2" />
      <rect x="4" y="5" width="16" height="16" rx="4" />
      <path d="M4 9q8 6 16 0M12 12v3M8 17v4m8-4v4" />
      <path fill="currentColor" opacity=".22" stroke="none" d="M5 9V7l2-2h10l2 2v2q-7 5-14 0" />
    </>
  ),
  adventure: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M17 7l-3 7-7 3 3-7zM10 10l4 4" />
      <path d="M17 7l-3 7-4-4z" fill="currentColor" stroke="none" />
    </>
  ),
  challenges: (
    <>
      <path d="M6 3h12v5c0 5-3 7-6 7s-6-2-6-7zM6 5H2c0 5 1 7 5 7m11-7h4c0 5-1 7-5 7M12 15v4m-5 2h10M9 19h6" />
      <path d="M12 6l2 3-2 3-2-3z" fill="currentColor" stroke="none" />
    </>
  ),
  menu: <path strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />,
  clan: <path d="M5 21V3m-2 0h18l-3 5 3 5H5m7-7 2 2-2 2-2-2z" />,
  party: (
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 20c0-7 14-7 14 0M16 5a3 3 0 0 1 0 6m2 4q4 1 4 5" />
    </>
  ),
  leaderboard: <path d="M3 20V10h6v10m0 0V5h6v15m0 0v-7h6v7H3" />,
  weapon: <path d="M7 14 18 3l3 0v3L10 17m-5-5 7 7m-4-3-5 5" />,
  chest: <path d="M8 3q4 6 8 0l6 3-2 6-3-1 1 9H6l1-9-3 1-2-6z" />,
  gloves: <path d="M8 21v-3L3 11q0-3 4 0V5q2-3 3 0v4-6q2-2 3 0v6-5q2-2 3 0v6-4q3-2 3 1v6l-2 5v3H8zm0-4h9" />,
  boots: <path d="M5 3h10v9l6 5v3H3v-7l2-3zm0 4h10M4 16h6" />,
  ring: (
    <>
      <circle cx="12" cy="14" r="7" />
      <path d="m8 5 2-3h4l2 3-4 4z" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2" />
      <path d="M2 12h4m12 0h4M12 2v4m0 12v4" />
    </>
  ),
  repeat: <path d="M4 10V8q0-3 3-3h12l-3-3m3 3-3 3m4 6v2q0 3-3 3H5l3 3m-3-3 3-3" />,
  time: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  sound: <path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q6 7 0 14" />,
  region: <path d="M2 19 9 5l4 7 3-4 6 11zM6 11l3 2 3-2" />,
  swap: <path d="M3 8h17l-4-4m5 12H4l4 4" />,
  check: <path strokeWidth="2.4" d="m4 13 5 5L20 6" />,
  shield: <path d="m12 2 8 3v6q0 6-8 11-8-5-8-11V5zM8 12l3 3 5-6" />,
  star: <path fill="currentColor" stroke="none" d="m12 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />,
};

export type SymbolName = keyof typeof symbols | "head";
export function GameSymbol({ name }: { name: SymbolName }) {
  return (
    <svg
      className="game-symbol"
      aria-hidden="true"
      focusable="false"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {symbols[name === "head" ? "character" : name]}
    </svg>
  );
}
