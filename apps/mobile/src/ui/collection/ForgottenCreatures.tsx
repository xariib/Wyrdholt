import { useState } from "react";
import { HAMMER_BLOW, type forgottenBestiary } from "@emberbound/game-core";
import { asset } from "../../art/manifest";
import { Sheet } from "../components/Common";

type Sighting = ReturnType<typeof forgottenBestiary>[number];

// Crop the native idle cel on the same grid as combat. Offscreen portraits
// stay lazy so opening the collection doesn't request every hidden atlas.
function Portrait({ entry }: { entry: Sighting }) {
  const plate = asset(`backgrounds/${entry.region.id}_combat_plate`)!;
  const actor = asset(`enemies/${entry.sprite}`)!;
  const base = import.meta.env.BASE_URL;
  return <span className="creature-portrait forgotten-portrait" aria-hidden="true">
    <img alt="" loading="lazy" src={base + plate.file}/>
    <span><img alt="" loading="lazy" src={base + actor.file}/></span>
  </span>;
}

export function ForgottenCreature({ entry }: { entry: Sighting }) {
  const [reading, inspect] = useState(false);
  const { name, region, boss, trails } = entry;
  const rooms = trails.reduce((total,t) => total + t.rooms.length, 0);
  const record = rooms + (rooms === 1 ? " room" : " rooms");
  const kind = boss ? "Boss" : "Hidden";
  return <>
    <button type="button" className="creature-tile" data-creature={entry.id} data-kind={kind}
      aria-label={[name, kind, region.name, record + " cleared"].join(", ")} aria-haspopup="dialog" onClick={() => inspect(true)}>
      <Portrait entry={entry}/>
      <span className="creature-kind">{kind}</span>
      <strong>{name}</strong>
      <span className="creature-caption"><span>{region.name}</span><b data-reached="true">✓{rooms}</b></span>
    </button>
    {reading && <Sheet label={name} className="bestiary-sheet" onClose={() => inspect(false)}>
      <div className="stack forgotten-notes">
        <div className="creature-profile"><Portrait entry={entry}/>
          <div><strong>{name}</strong><span>{region.name}</span>
            <span>{boss ? "Boss" : "Hidden path"} · {entry.id === "mirror_kingdom_boss" ? "Mirrors your attack"
              : entry.damage === "magic" ? "Magic" : "Physical"}</span></div>
        </div>
        <div className="creature-habitat"><strong>{record} cleared</strong><span>Forgotten Paths</span></div>
        {entry.id === "hollow_smith" && <p className="small">{HAMMER_BLOW}</p>}
        {trails.map(t => <section key={t.name} className="creature-stages">
          <div className="creature-habitat"><strong>{t.name}</strong><span>{t.phase}</span></div>
          <div className="creature-stage-track" aria-hidden="true">
            {Array.from({ length:10 }, (_,i) => <i key={i} data-present={t.rooms.includes(i+1)} data-reached={t.rooms.includes(i+1)}/>)}
          </div>
          {t.tell ? <p className="small">{t.tell}</p> :
            <small>{t.rooms.length === 1 ? "Room " : "Rooms "}{t.rooms.join(" · ")}</small>}
        </section>)}
        <p className="small muted">Each cleared room counts once, even when several fight together.</p>
        <button type="button" className="btn" onClick={() => inspect(false)}>Back to Bestiary</button>
      </div>
    </Sheet>}
  </>;
}
