import type { ReactNode } from "react";
import { skillArt } from "../../art/skillArt";
import { spriteCanvas } from "../../render/pixelArt";
import { FarmIcon, NavIcon, PushIcon } from "./icons";

const skillIcons = {
  attack: "warrior_notch",
  armor: "warrior_brace",
  health: "monk_mending_palm",
  magic: "mage_cinder_spark",
  skill: "mage_mirror_veil",
} as const;

const masteryGlyphs: Readonly<Record<string, string>> = {
  monk_restoring_rhythm: "monk_mending_palm",
  monk_combo_strike: "monk_cross_palm",
  monk_flow_state: "monk_gale_step",
  monk_practiced_rhythm: "monk_light_hands",
  monk_flowing_combo: "monk_turning_palm",
  mastery_monk_ascendant: "monk_cross_palm",
  mage_ignition: "mage_cinder_spark",
  mage_arcane_ward: "mage_mirror_veil",
  mage_wildfire: "mage_fire_ring",
  mage_spell_echo: "mage_refraction",
  mage_kindled_flame: "mage_cinder_spark",
  mage_spellstorm: "mage_flashover",
  mastery_mage_ascendant: "mage_fire_ring",
  warrior_bleeding_strikes: "warrior_open_wound",
  warrior_retaliation: "warrior_riposte",
  warrior_execute: "warrior_sever",
  warrior_deep_wounds: "warrior_blood_price",
  warrior_relentless_finish: "warrior_sever",
  mastery_warrior_ascendant: "warrior_open_wound",
  ranger_poisoned_shots: "ranger_briar_arrow",
  ranger_split_arrow: "ranger_forked_shot",
  ranger_piercing_shot: "ranger_barbed_heads",
  ranger_lingering_hunt: "ranger_adder_bite",
  ranger_venom_burst: "ranger_adder_spasm",
  mastery_ranger_ascendant: "ranger_adder_spasm",
};

export function MasteryGlyph({ techniqueId }: { techniqueId: string }) {
  const sprite = masteryGlyphs[techniqueId];
  return sprite ? <img className="guide-icon pixelated" alt="" src={skillArt(sprite)} /> : <GuideIcon name="challenges" />;
}

const glyphs = {
  coin: ".......... ...YYYY... ..YQQQg... .YQQQggg.. .YQQYggT.. .YQYgggT.. .YgggggT.. ..gggTT... ...TTTT... ..........",
  clock: ".......... ...YIYY... ..YiWWiY.. .YiWWWWiY. .YWWTWWiY. .YWWTTWiY. .YiWWWiiY. ..YiiiiY.. ...YYYY... ..........",
  target: ".......... ...YYYY... ..Y....Y.. .Y......Y. .Y..YY..Y. .Y..YY..Y. .Y......Y. ..Y....Y.. ...YYYY... ..........",
  trail: ".......... ..II...I.. .IIII.II.. .iIIiIII.. .iiiIIii.. ...ii..... .....G.... ...Gg..... ..Gg.GG... ..........",
  pack: ".......... ...YYY.... ..YT.TY... .YYYYYYY.. .YGGGGgY.. .TYYWYYT.. .TgGWGgT.. .TGggggT.. ..TTTTT... ..........",
  bestiary: ".......... ..I....I.. ..II..II.. .IIIIIii.. .IViiVii.. ..iiiii... ...W.W.... ...iWi.... ....i..... ..........",
  forge: ".......II. ......Ii.. .....Ii... ...YIi.... ..YIIY.... ...Y.T.... ....TT.... ...TT..... ..TT...... ..........",
  upgrade: ".......... ....Y..... ...YYY.... ..YYQYY... .YYQQQYY.. ....Y..... ....Y..... ....T..... ....T..... ..........",
  check: ".......... .......... .......h.. ......hF.. .....hF... .h..hF.... .FhhF..... ..FF...... .......... ..........",
} as const;

type NavGlyph = "adventure" | "book" | "character" | "challenges" | "gear" | "lock" | "update";
export type GuideGlyph = keyof typeof glyphs | keyof typeof skillIcons | NavGlyph | "push" | "farm";
const glyphCache = new Map<string, string>();

export function GuideIcon({ name }: { name: GuideGlyph }) {
  if (name === "push") return <span className="guide-icon" aria-hidden="true"><PushIcon /></span>;
  if (name === "farm") return <span className="guide-icon" aria-hidden="true"><FarmIcon /></span>;
  if (name in skillIcons) return <img className="guide-icon pixelated" alt="" src={skillArt(skillIcons[name as keyof typeof skillIcons])} />;
  if (name in glyphs) {
    let source = glyphCache.get(name);
    if (!source) {
      source = spriteCanvas({ anchorX: 0, rows: glyphs[name as keyof typeof glyphs].split(" ") }).toDataURL();
      glyphCache.set(name, source);
    }
    return <img className="guide-icon pixelated" alt="" src={source} />;
  }
  return <span className="guide-icon" aria-hidden="true"><NavIcon name={name as NavGlyph} /></span>;
}

export interface GuideFact { icon: GuideGlyph; label: string; caption?: string }

export function GuideFacts({ facts, label, route = false }: { facts: readonly GuideFact[]; label: string; route?: boolean }) {
  const List = route ? "ol" : "ul";
  return <List role="list" aria-label={label} className={route ? "guide-facts guide-route" : "guide-facts"}>
    {facts.map(({ icon, label, caption }) => (
      <li key={`${icon}/${label}/${caption ?? ""}`}>
        <GuideIcon name={icon} />
        <span><b>{label}</b>{caption && <small>{caption}</small>}</span>
      </li>
    ))}
  </List>;
}

export function GuideDetail({ title, icon, requirement, children }: {
  title: string; icon: ReactNode; requirement?: string; children: ReactNode;
}) {
  return <li className="guide-node">
    <details>
      <summary>
        <span className="guide-medallion" aria-hidden="true">{icon}</span>
        <b>{title}</b>
        {requirement && <small>{requirement}</small>}
      </summary>
      <div className="guide-node-body">{children}</div>
    </details>
  </li>;
}
