import { useId, useRef, useState } from "react";
import { RUNE_IDS, RUNES, RUNEWORDS, type Profile } from "@emberbound/game-core";
import { LoreIcon, WORD_OFFSET } from "../components/LoreArt";

export function Runewords({ profile }: { profile: Profile }) {
  const known = profile.relics?.words ?? [];
  const [index, inspect] = useState(0);
  const details = useRef<HTMLDivElement>(null);
  const detailId = useId();
  const word = RUNEWORDS[index]!;
  const learned = known.includes(word.id);
  function show(i: number) {
    inspect(i);
    requestAnimationFrame(() => details.current?.scrollIntoView({ block:"nearest" }));
  }
  return <section className="word-book" aria-label="Runeword discoveries">
    <p><b>Runewords · {known.length}/{RUNEWORDS.length}</b> Set three different runes in one Awakened item, in any order.</p>
    <div className="lore-grid">{RUNEWORDS.map((recipe, i) => <button key={recipe.id} onClick={() => show(i)}
      aria-pressed={i===index} aria-controls={detailId} data-owned={known.includes(recipe.id)}
      aria-label={recipe.name + (known.includes(recipe.id) ? ", discovered" : ", clue")}>
      <LoreIcon index={WORD_OFFSET+i}/>{recipe.name}
      {known.includes(recipe.id) && <b>✓</b>}
    </button>)}</div>
    <div className="lore-description" id={detailId} aria-live="polite" aria-atomic="true" ref={details}>
      <strong>{word.name} · {learned ? "Discovered" : "Clue"}</strong>
      {learned ? <>
        <div className="word-key">{word.runes.map(id => <span key={id}>
          <LoreIcon index={RUNE_IDS.indexOf(id)}/>{RUNES[id].name}
        </span>)}</div>
        <p>{word.effect}</p>
      </> : <p>{word.hint}</p>}
    </div>
    <details className="guide-note">
      <summary>Stacking and removal</summary>
      <p>Runestones stack across gear. Each Runeword applies once. Removing a stone keeps your discovery.</p>
    </details>
  </section>;
}
