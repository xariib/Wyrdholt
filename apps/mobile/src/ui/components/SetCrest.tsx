// A 12-unit cut in a brass bezel. Keep silhouettes distinct in grayscale.
const crests: Record<string, { trait: string; color: string; path: string }> = {
  moonveil: { trait: "Haste & magic", color: "#9ceff7", path: "M5 0h3L4 3v5l3 2h3l-2 2H4L1 9V3zM9 2l2 3-2 2-2-2z" },
  ironroot: { trait: "Armor & ward", color: "#efb669", path: "M5 0h2v3L10 1h2L8 5H7v2h3l2 3v2l-3-3H7v3H5V9H3l-3 3v-2l2-3h3V5H4L0 1h2l3 2z" },
  wayfarer: { trait: "Haste & healing", color: "#99e4f4", path: "M6 0l2 4 4 2-4 2-2 4-2-4-4-2 4-2zM6 3l2 3-2 3-2-3zM0 0h2v2H0zM10 10h2v2h-2z" },
  thornbound: { trait: "Block & Ward", color: "#becf67", path: "M0 1l4 4L3 0l3 4 3-4-1 5 4-4-1 5H9L6 9 3 6H1zM2 8l4 2 4-2v2l-4 2-4-2z" },
  molten: { trait: "Cinder & burst", color: "#ff963d", path: "M5 0l4 4v2l2-3 1 4-2 4-4 1-4-1-2-4 2-4 1 3 2-2zM6 5L4 9l2 2 2-2z" },
  crimson: { trait: "Critical healing", color: "#ff8397", path: "M6 0l5 7v2l-2 2-3 1-3-1-2-2V7zM5 5v2H3v1h2v2h2V8h2V7H7V5z" },
  precision: { trait: "Critical hits", color: "#ffce70", path: "M5 0h2v1h2v2H7v1H5V3H3V1h2zM1 3h2v2h1v2H3v2H1V7H0V5h1zM9 3h2v2h1v2h-1v2H9V7H8V5h1zM3 9h2V8h2v1h2v2H7v1H5v-1H3zM5 5h2v2H5z" },
  tempo: { trait: "Attack speed", color: "#76f3df", path: "M0 1h3l5 5-5 5H0l5-5zM5 1h3l5 5-5 5H5l5-5z" },
  bulwark: { trait: "Defense", color: "#b1d6ff", path: "M6 0l6 2v4l-1 2-5 4-5-4-1-2V2zM6 2v8l3-3 1-2V3z" },
  stillbell: { trait: "Healing", color: "#93efaa", path: "M4 0h4v4h4v4H8v4H4V8H0V4h4z" },
  glassfire: { trait: "Ward & fire", color: "#e5b3ff", path: "M6 0l2 4 4 2-4 2-2 4-2-4-4-2 4-2zM6 4 5 6l1 2 1-2z" },
  anvilwatch: { trait: "Armor & Bleed", color: "#ff977a", path: "M0 1h12v2L9 6H8v2l2 1v2H2V9l2-1V6H3L0 3z" },
  thornrunner: { trait: "Poison", color: "#c5ed76", path: "M1 9V6l2-3 4-2 5-1-1 5-2 4-3 2H3l-1 1H0v-2zM3 8l1 1 4-4 1-2-2 1z" },
};

export function setTrait(id: string) { return crests[id]?.trait; }

export function SetCrest({ id, label }: { id: string; label?: string }) {
  const crest = crests[id];
  if (!crest) return null;
  return <svg className="set-crest" viewBox="0 0 20 20" focusable="false"
    role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <path fill="#0c101a" d="M4 0h12v2h2v2h2v12h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2z"/>
    <path fill="#ac793d" d="M4 1h12v2h2v2h1v10h-1v2h-2v2H4v-2H2v-2H1V5h1V3h2z"/>
    <path fill="#ffe2a1" d="M4 1h12v2H5v2H3v9H1V5h1V3h2z"/>
    <path fill="#111d29" d="M5 3h10v1h1v1h1v10h-2v2H5v-2H3V5h2z"/>
    <path className="set-symbol" transform="translate(4 4)" fill={crest.color} fillRule="evenodd" d={crest.path}/>
  </svg>;
}
