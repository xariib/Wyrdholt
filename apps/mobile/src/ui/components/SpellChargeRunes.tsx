import { useState } from "react";
import { skillArt } from "../../art/skillArt";
import type { MageSpellKit, SpellCharge } from "../../render/mageSpells";
import { Modal } from "./Common";

export function SpellChargeRunes({ charge }: { charge: SpellCharge | null }) {
  const [detail, setDetail] = useState<MageSpellKit | null>(null);
  const kit = charge?.kit;
  const glyph = kit?.path === "Cinderweaving" ? "mage_cinder_spark" : "mage_mirror_veil";
  return <>
    {charge && kit && (
      <button type="button" className="spell-charge" data-full={charge.filled === 4}
        style={{ left: charge.x * 2, top: charge.y * 2 }}
        aria-label={`Spell Charge${kit.path ? " · " + kit.path : ""} · ${charge.filled} of 4`}
        aria-haspopup="dialog" title="Spell Charge" onClick={() => setDetail(kit)}>
        {[1, 2, 3, 4].map(step => {
          const attack = charge.attacks - charge.filled + step;
          return <span key={step} data-lit={step <= charge.filled}
            data-wildfire={kit.wildfireEvery > 0 && attack % kit.wildfireEvery === 0} aria-hidden="true">
            <img src={skillArt(glyph)} width="20" height="20" alt="" />
          </span>;
        })}
      </button>
    )}
    {detail && <Modal label="Spell Charge" onClose={() => setDetail(null)}>
      <h2>Spell Charge</h2>
      {detail.path && <b>{detail.path}</b>}
      <p>Each basic attack lights one rune.{detail.wildfireEvery > 0 && " An amber notch marks a Mastery Wildfire attack."}</p>
      {detail.cadences.map(spell => <div key={spell.name} className="row spread small">
        <span>{spell.name}</span><b>Every {spell.every} attacks</b>
      </div>)}
      <button type="button" className="btn block" onClick={() => setDetail(null)}>Close</button>
    </Modal>}
  </>;
}
