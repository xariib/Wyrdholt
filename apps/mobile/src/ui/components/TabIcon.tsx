// The five tab emblems sit on dark iron. Inline action symbols keep their own palette.
const sword = (
  <>
    <path fill="#100e17" d="M1 0l6 1 11 12 2-2 2 3-2 2 4 5-3 3-5-4-2 2-3-2 2-2L1 7z" />
    <path fill="#8d9cb3" d="M2 2l5 1 11 12-3 3L3 7z" />
    <path fill="#f3f5e1" d="M2 2l5 1 11 12-2 1z" />
    <path fill="#9e5933" d="M16 17l2-1 5 5-2 2z" />
    <path fill="#e1a14c" d="M12 18l6-6h3v2h-2l-5 5v2h-2zM19 21l2-2 2 2-2 2z" />
    <path fill="#fff1ab" d="M12 18l6-6h2l-8 8zM20 20h2v1h-2z" />
  </>
);

const emblems = {
  character: (
    <>
      {/* Plumed helm, dark eye slot and brass nasal guard. */}
      <path fill="#9f3241" d="M3 9V4l3-3h7l3 3v4h-5V5H8L6 8z" />
      <path fill="#fa8156" d="M3 7V4l3-3h6l2 2H7z" />
      <path fill="#515970" d="M5 10l5-5h6l4 4 1 10-7 4h-3l-7-4z" />
      <path fill="#a0b2c2" d="M5 10l5-5h4l-1 7-8 2zm0 4 7 3v6l-7-4zM15 17l6-3v4l-6 4z" />
      <path fill="#e3e9dc" d="M6 10l4-4h2l-2 4-5 2zm0 5 3 2v3l-3-2zM15 6l4 4-4-1z" />
      <path fill="#120f19" d="M4 11l9 2 8-2v3l-8 3-9-3zm6 6 1 1v3l-1-1zm6 1 1-1v3l-1 1z" />
      <path fill="#d69950" d="M4 10l8 1V5l1-2 2 2-1 6 7-1v2l-7 1v6l-1 2-1-2v-6l-8-1z" />
      <path fill="#ffe5a0" d="M4 10l9 1v8l-1-2v-5l-8-1zm8-5 1-2v7h-1z" />
    </>
  ),
  gear: (
    <>
      {/* Banded oak chest with a recessed lock. */}
      <path fill="#804130" d="M1 8l3-4h16l3 4v12H1z" />
      <path fill="#c8733e" d="M2 8l3-3h14l3 3zM2 14h20v2H2z" />
      <path fill="#371e22" d="M1 10h22v4H1zm0 7h22v3H1z" />
      <path fill="#bb8549" d="M1 8l3-4h3l-2 5v11H1zm16-4h3l3 4v12h-4V9zM5 18h14v2H5z" />
      <path fill="#e8b861" d="M1 9l3-5h16l3 5h-3l-2-3H6L4 9zm0 2h22v2H1zM1 13h2v6H1zm18 0h2v6h-2z" />
      <path fill="#fff0b0" d="M1 8l3-4h11v1H5L3 8zm0 3h7v1H1z" />
      <path fill="#e6a84d" stroke="#382022" d="M9 10h6v5l-3 2-3-2z" />
      <path fill="#251322" d="M11 12h2v3h-2z" />
    </>
  ),
  adventure: (
    <>
      {sword}
      <g transform="translate(24 0) scale(-1 1)">{sword}</g>
    </>
  ),
  challenges: (
    <>
      {/* A horned skull with ember eyes. */}
      <path fill="#ba824a" d="M1 1l4 6 4 1-2 6-5-4-1-4zm22 0-4 6-4 1 2 6 5-4 1-4z" />
      <path fill="#ffda88" d="M1 1l4 6 4 1-2 2-4-2zm22 0-4 6-4 1 2 2 4-2z" />
      <path fill="#aca091" stroke="#281d26" d="M5 9l4-4h6l4 4v7l-3 2v3l-4 2-4-2v-3l-3-2z" />
      <path fill="#f4e3bf" d="M6 10l3-4h5l-2 3 3-1 3 3-2 4-4 2-6-2zm2 6 3 2h4v2h-2v2h-2v-2H9z" />
      <path fill="#22121c" d="M6 11l5 2-1 3H7l-1-2zm12 0-5 2 1 3h3l1-2zm-6 4 2 3h-4zm-2 5h1v2h-1zm3 0h1v2h-1z" />
      <path fill="#ff5936" d="M8 13h2v2H8zm6 0h2v2h-2z" />
    </>
  ),
  menu: (
    <>
      {/* Three gilt rules on a leather-bound journal. */}
      <path fill="#77343a" d="M3 5l3-3h15v19H5l-2-2z" />
      <path fill="#ab4540" d="M7 3h12L7 16z" />
      <path fill="#341d28" d="M5 5h2v13H5zm2 11h13v4H5v-2z" />
      <path fill="#ecd7ac" d="M6 17h13v2H5v-1z" />
      <path fill="#bf8445" d="M3 5l3-3h15v4h-2V4H7L5 6v10l-2 2zm16 8h2v8H5l-2-2h16z" />
      <path fill="#ffe2a1" d="M4 4l2-2h10v1H6L4 6zM9 6h8v2H9zm0 4h8v2H9zm0 4h6v1H9zM3 8h2v2H3zm0 5h2v2H3z" />
      <path fill="#e24f42" d="M13 18h4v5l-2-1-2 1z" />
    </>
  ),
};

export type NavTab = keyof typeof emblems;

export function TabIcon({ name }: { name: NavTab }) {
  return (
    <svg className="game-symbol" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      {emblems[name]}
    </svg>
  );
}
