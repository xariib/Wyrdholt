import { masteryArt } from "./masteryArt";
import { CONTENT } from "@emberbound/game-content";
import type { MechanicDef, MechanicKind } from "@emberbound/shared-types";
import { spriteCanvas } from "../render/pixelArt";
import { finisherIcon, isFinisher } from "./finisherGlyphs";

// Rank upgrades retain the same shape as their parent skill.
const skillGlyphs: Readonly<Record<string, string>> = {
  hammer_blow: ".....YY..... ....YWWY.... ...YIIIIY... ..YIiYYiIY.. ...IiWWYiIY. ....IYYiIYWY ....QiiIY.Y. ...YQ.IY.... ..YQ...Y.... .YQ......... YQ.......... Q...........",
  last_root: ".....WW..... ..Y..QQ..Y.. .YQ..YY..QY. ..QQ.YY.QQ.. ...QQYYQQ... ....QYYQ.... .....YY..... ....QYYQ.... ..QQQYYQQQ.. .QY..QQ..YQ. .Y..Q..Q..Y. Y..Y....Y..Y",
  mirror_magic: ".....uP..... ....uPPu.... .P..uWWu..P. ..PuPWWPuP.. ...PWooWP... uPPWoWWoWPPu uPPWoWWoWPPu ...PWooWP... ..PuPWWPuP.. .P..uWWu..P. ....uPPu.... .....uP.....",
  mirror_physical: ".........WWW ........WWQW .......WWYQ. ......WWYQ.. .....WWYQ... .Q..WWYQ.... .QQWWYQ..... ..QQYQ...... ...QQQQ..... ..YY.QQ..... .YY...Q..... QQ..........",
  tidal_surge: "............ .....WWWW... ...WWOOOOW.. ..WOOo..OWW. .WOoo....WW. .WOoo...W... WOooO....... WOooOO...WW. OooooOWWWOoW ooooooOOOooo ..oo...ooo.. ............",
  ebb: "............ ............ ............ ............ ............ ..WW....WW.. .WOOO..WOOO. WOoooWWOoooW OooooOOooooO ..oo....oo.. ............ ............",
  frost_mantle: ".....oo..... ..O..oo..O.. .OoO.OO.OoO. ..Oo.OO.oO.. ....OooO.... oOOOoWWoOOOo oOOOoWWoOOOo ....OooO.... ..Oo.OO.oO.. .OoO.OO.OoO. ..O..oo..O.. .....oo.....",
  death_knell: ".....YY..... ....Y..Q.... ....YQQQ.... ...YWWYQT... ..YWYYQQTT.. ..YQYYQQTT.. .qYQQQQQTTq. .qYQQQTQTTq. .YWWYYYYQQT. YYYYYQQQQQQT ....QYYT.... .....QQ.....",
  drake_eruption: "...q....q... ...Q...qQ... ...Q..qQe... .q.e..eQ.q.. .Q..qq..eQ.. .e.qYYq.Qe.. ..qYWYQqe... .qQYWYQQq... .QYYWYYQQq.. qQqQYQqqQQq. Qq.eQee.eqQq q...q.....eq",
  matron_cocoon: "..i...I...i. ...i.IWi.i.. ....IWWIi... ..iIWiiWIi.. .iIWiuuIWIi. ..IWuPPuWI.. ..iIWuuWII.. ..IIiWWIii.. ..iWWiiWIi.. ...iIWWIi... ....iIIi.... .....ii.....",
  root_pulse: "........XXXX .hhh...XhhXF .XhhX.XhhXF. ..FXhXhhXF.. ...FFJhFF... ....JWWJ.... ...JWWWWJ... ....JWWJ.... ....YQYT.... ..YYQTYQY... .YT.Y..TQY.. T..T.....YT.",
  crown: ".....Q...... .Y..QWQ..Y.. .W..YQY..W.. .YY.YQY.YY.. .YQYQQQYQY.. ..YQQWQQY... ..YYQJQYY... ..YTYQYTY... ..QQQQQQQ... ..YYYYYYY... ............ ............",
  rift: "....u...j... ...uP..jJ... ..uP..jJ.... .uP..jJJJ... .u..jOOJ.P.. .P...OJ..u.. ...JJJ..uP.. ..OOJ..uP... ...J..uP.... ..J..uP..... .J..P....... ............",

  warrior_path2_1: "..I....I.. .IIiiiiII. .IiIYYIiI. .iiIWWIii. .IiIYYIiI. .IiiiiiiI. ..IaIIaI.. ...IiiI... ....II.... ..........",
  warrior_path3_1: ".....I.... ....IIi... ...IIIii.. ..IiiiiiI. ...iY..i.. .V.Y..V... ..Y..V.... .Y.VV..V.. T....VV... ..........",
  monk_path2_1: "....Y..... .Y..Q..Y.. ...QQQ.... Y.QWWQQ.Y. ...QQQ.... ......WW.. .W..WWG... .GWWGG.... ..GGg..... ..........",
  monk_path3_1: "....YY.... ...Y..Y... ..YYYYYY.. ..YQYQQT.. .OYQYQQTO. O.YQYQQT.O OYYYYYYYYO .O..QT..O. ....TT.... ..........",
  mage_path2_1: "......JJJ. ..u..JJJ.. .u..JOJ... ...JOJ..u. ..JOJJJJ.. .JJJJOO... ....JO..u. ...JO..u.. ..JO...... .J........",
  mage_path3_1: "....J..... .J..OJ..J. ..O.JO.O.. ...OJJO... JOJJWWJJOJ ..OOJJOO.. ..O.JO.O.. .J..OJ..J. ....J..... ..........",
  ranger_path2_1: "....XX.... ..XXhhXX.. .X..hh..X. .X......X. Xh..YY..hX Xh..YY..hX .X......X. .X..hh..X. ..XXhhXX.. ....XX....",
  ranger_path3_1: "...h...h.. ..hX..hX.. .hX..hX... Xh..Xh.... .Xh..Xh... ..Xh..Xh.. ...X...X.. YY........ ..YYYY.... ......YY..",
  // Warrior steel edges, leather grips and the single crimson accent.
  warrior_notch: "........I. .......II. ......Ii.. .....Ii... ...VIi.... ...III.... ..YI...... ..Y....... .TY....... .T........",
  warrior_sword_grip: "....Ii.... ....Ii.... ....Ii.... ..YYYYY... ...HcH.... ..SiScc... .SiiScc... .ssiShc... ..sssH.... ...HH.....",
  warrior_open_wound: ".......V.. ......VV.. .....VR... ....VV.... ...VR..N.. ...V..NV.. ..R...VV.. ......VR.. .....RR... ..........",
  warrior_sever: ".....I.... ....III... ...IIii... ..IiIi.... .IiIi..... .YIi...... TY........ .......... .....V.... ......V...",
  warrior_riposte: ".......I.. ......Ii.. .IIIIii... .IYYIi.... .IYWIi.... .IIWIi.... ..III..... ...Io..... ....o..... ..........",
  warrior_brace: ".......... ...KKKK... ..KIIIIK.. ..KIGGiK.. ..KIWWiK.. ..KIWWiK.. ..KIGGiK.. ...KiiK... ....KK.... ..........",
  warrior_shield_sweep: "......ii.. ....IYYYi. ...IYWWYi. ..IYWWYi.. ..IYYYii.. ...Iiii... .I...i.... III....... .I.i...... ..i.......",
  warrior_blood_price: "....V..... ...NVV.... ...NVV.... ..NVVVR... .NVVVVR... .NVVVVR... ..VVVR.... ...RR..... ....Q..... ...QQQ....",

  // Monk hand poses share linen wraps and jade motion, with stance and
  // strike glyphs distinguished by their contours.
  monk_gale_step: "....OO.... ...OJ..... ..GG...... ..Gg..OO.. ...GGO.... ...Gg..... ..GGGw.... ...gg..... .......J.. ......O...",
  monk_light_hands: ".....J.... ......O... ...W...... ..WWi..J.. .WWwi..... WWWii..... WWgg...... .Wg....O.. ...J..J... ..........",
  monk_cross_palm: "......W... .....WW... ...W.WW... ...WWGW... ..WWGGW... .WWGGGg... .WGGGg.... ..GGg..O.. ....JOO... .....J....",
  monk_wheel_kick: "....OOO... ...O...O.. ..O....J.. ..O..GG... .J..GgWG.. ...GgGg... ..GG...... .gG....J.. .....OO... ...JJ.....",
  monk_mending_palm: ".......... ..NN.NN... .NNVNVVN.. .NNNNVVN.. ..NVVVN... ...VVN.... .....G.... ...WGGG... ..WGGgg... ...Gg.....",
  monk_rooted_feet: ".......... ..GG.GG... ..Gg.Gg... ..Gg.Gg... .GGg.GGg.. .ggg.ggg.. .F.F.F.F.. ..F.F.F... .D.D.D.D.. ..........",
  monk_turning_palm: ".....J.... ....JJJ... ......J... ..WGGG.... .WGGGg.... .WGGg..... ..Gg....O. ...J...O.. ....OOO... ..........",
  monk_stone_breaker: "....GG.... ...WGGg... ..WGgGg... ..WGGgg... ...Ggg.... ....G..... ..aaKaa... .aaaKaAa.. .aaKAAAA.. ..aaAAA...",

  // Mage facet shapes keep fire and mirror paths readable in grayscale.
  mage_cinder_spark: "......q... .....qe... ..q..qe... ..e.qqe... ..eqQqe... .eqQQqe... .eqQQe.... ..qee..... ...e...... ..........",
  mage_bellows: ".......... .....eee.. ...qQQQ... .YqQQ..... .Yqqee.... .YYYee.... ..YYYY.... ...Tgg.... ....gg.... ..........",
  mage_fire_ring: ".......... .....e.... ..qQeQq... .qQ...Qq.. .Q.....qe. .qQ...Qqe. ..qqQqe... ...eee.... .......... ..........",
  mage_flashover: "......Q... ..e..QQ... ..q.QQe... ..qQQe..e. .qQQe..e.. QQq..eee.. e....qQ... ...qQQ.... .eQQe..... ..........",
  mage_mirror_veil: "....J..... ...JjJ.... ..JjoOj... .Jjo.OjJ.. Jjo.P.OjJ. .Jo.P.oj.. ..JooOj... ...JoJ.... ....J..... ..........",
  mage_silver_glass: ".......... ...III.... ..IjjIi... ..IjOiIi.. ..IjoIi... ..IJIi.... ..Iii..... ...i...... .......... ..........",
  mage_refraction: ".......O.. ......O... ..j..O.... ..jJj..... .joJJO.... OOOJo.O... .JoJ...O.. ..J.....J. .......... ..........",
  mage_mirror_bolt: ".......j.. ......jOj. .....jOOJ. ....jOOJ.. ..O.OOJ... .O.OOJ.... .OOOJ..... ..JJ...j.. ....JJJ... ..........",

  // Ranger silhouettes separate nocked arrows, thorn, venom and fangs.
  ranger_forked_shot: ".....j..j. .....J.OJ. .....jOJ.. ...jjO.... ..jO.JO... ..JO..O... .YJ....J.. .Y......J. .T........ ..........",
  ranger_swift_draw: ".....YY... ....Y.YY.. ...T...YY. ..T...YY.. .YYYYYY... ..TYY..... ...TY..... ..OO...... .OO....... ..........",
  ranger_briar_arrow: ".......X.. ......hXf. .....hXF.. ....XXF... .F.XXF.f.. ..FXF.F... ..XFfF.... .D.F...... DD........ ..........",
  ranger_ricochet: "......j... .....JO... ..I.JJ.... ..Ii.....J ...Ii...O. ....i..O.. .....OO... ...JJ..... .JJ....... ..........",
  ranger_adder_bite: ".......... .Fh.hF.... .FX.XF.... ..X.X..... ..F.F..... .......X.. ......FX.. ......FF.. .......F.. ..........",
  ranger_barbed_heads: ".....I.... .....II... ....IiI... ..I.II.ii. .Ii.Ii.ii. ..I.II.i.. ...IIi.... ....T..... ....T..... ...TTT....",
  ranger_deep_fangs: ".......... ...GGGG... ..GWWWG... .GWW..WWG. .GWi..iWG. ..Gi..iG.. ..Gi..iG.. ...i..i... ...f..f... ..........",
  ranger_adder_spasm: "....f..... ...FXF.... ...FhF..X. .F.FhF.F.. ..XFXFX... ...FhF.... ..F.F.F... .F..F..F.. ....f..... ..........",
};

const fallback = ".......... ....II.... ...Ii.i... ..Ii...i.. ..I...ii.. ..ii.ii... ...iii.... ....i..... .......... ..........";
const cache = new Map<string, string>();

// The level 11 fork, level 26 and Hunt choices keep their historic node
// IDs. Match the art to the actual mechanic, including its conditions.
const triggerIcons: Partial<Record<MechanicKind, string>> = {
  execute: "warrior_execute", opening_strike: "warrior_notch", armor_pierce: "ranger_piercing_shot",
  ward: "mage_arcane_ward", health_threshold: "warrior_brace", basic_finish: "warrior_relentless_finish",
  critical_heal: "monk_restoring_rhythm", nth_hit_heal: "monk_mending_palm",
  nth_hit_extra_damage: "warrior_sword_grip", nth_attack_split: "ranger_split_arrow",
  nth_attack_splash: "monk_wheel_kick", on_hit_chain: "ranger_ricochet",
  on_damaged_retaliate: "warrior_retaliation", new_target_haste: "monk_gale_step",
  wounded_haste: "monk_flow_state", nth_hit_haste: "ranger_swift_draw",
};

function triggerIcon(m: MechanicDef): string | undefined {
  if (m.kind === "path_finisher") return m.id;
  if (m.kind === "nth_hit_extra_damage") {
    if (m.spendWardBp) return "mage_mirror_bolt";
    if (m.requiresOwnDotStacks) return "warrior_deep_wounds";
    if (m.consecutive) return "ranger_piercing_shot";
  }
  if (m.kind === "new_target_haste" && m.healMaxHpBp) return "monk_mending_palm";
  if (m.kind === "health_threshold" && m.wardBp) return "mage_mirror_veil";
  return triggerIcons[m.kind];
}

const pathIcons = new Map<string, string>();
for (const tree of CONTENT.talentTrees ?? []) for (const { nodes, hunt } of tree.branches) {
  for (const node of [nodes[3], nodes[3]?.alternative, nodes[8], nodes.at(-1), ...hunt ?? []]) {
    if (!node?.mechanic) continue;
    const icon = triggerIcon(node.mechanic);
    if (icon) pathIcons.set(node.id, icon);
  }
}

// Repeated tier names still represent different techniques in each path. Give
// those previews a path-specific motif instead of reusing the generic icon for
// their shared combat mechanic (for example every "Cover" becoming one ward).
const namedPathIcons: Readonly<Record<string, string>> = {
  warrior_path0_6: "warrior_brace", warrior_path1_6: "warrior_shield_sweep",
  warrior_path2_6: "warrior_blood_price", warrior_path3_6: "warrior_brace",
  warrior_path0_7: "warrior_sever", warrior_path1_7: "warrior_riposte",
  warrior_path2_7: "warrior_notch", warrior_path3_7: "warrior_open_wound",
  warrior_path0_8: "warrior_shield_sweep", warrior_path1_8: "warrior_blood_price",
  warrior_path2_8: "warrior_riposte", warrior_path3_8: "warrior_sever",
  monk_path0_6: "monk_rooted_feet", monk_path1_6: "monk_stone_breaker",
  monk_path2_6: "monk_mending_palm", monk_path3_6: "monk_turning_palm",
  monk_path0_7: "monk_wheel_kick", monk_path1_7: "monk_cross_palm",
  monk_path2_7: "monk_light_hands", monk_path3_7: "monk_gale_step",
  monk_path0_8: "monk_cross_palm", monk_path1_8: "monk_turning_palm",
  monk_path2_8: "monk_wheel_kick", monk_path3_8: "monk_light_hands",
  mage_path0_6: "mage_fire_ring", mage_path1_6: "mage_mirror_veil",
  mage_path2_6: "mage_refraction", mage_path3_6: "mage_silver_glass",
  mage_path0_7: "mage_flashover", mage_path1_7: "mage_mirror_bolt",
  mage_path2_7: "mage_cinder_spark", mage_path3_7: "mage_refraction",
  mage_path0_8: "mage_mirror_bolt", mage_path1_8: "mage_fire_ring",
  mage_path2_8: "mage_flashover", mage_path3_8: "mage_mirror_veil",
  ranger_path0_6: "ranger_barbed_heads", ranger_path1_6: "ranger_deep_fangs",
  ranger_path2_6: "ranger_forked_shot", ranger_path3_6: "ranger_swift_draw",
  ranger_path0_7: "ranger_adder_spasm", ranger_path1_7: "ranger_briar_arrow",
  ranger_path2_7: "ranger_ricochet", ranger_path3_7: "ranger_adder_bite",
  ranger_path0_8: "ranger_ricochet", ranger_path1_8: "ranger_forked_shot",
  ranger_path2_8: "ranger_deep_fangs", ranger_path3_8: "ranger_briar_arrow",
};

// Several nodes deliberately share the same mechanic or branch crest.
export function skillGlyphId(id: string): string {
  id = namedPathIcons[id] ?? pathIcons.get(id) ?? id;
  if (isFinisher(id)) return id;
  const skill = id.startsWith("promotion-") ? "crown" : id.includes("_rift_") ? "rift" : id.split("_focus_")[0]!;
  const motif = /_path(\d)_(.+)/.exec(skill);
  const glyph = motif && ["warrior_notch","mage_mirror_veil","monk_gale_step","ranger_deep_fangs","mage_cinder_spark","ranger_swift_draw","ranger_ricochet","monk_mending_palm"];
  if (skillGlyphs[skill] || !motif || !glyph) return skill;
  const crest = skill.replace(/_path(\d)_.+$/, "_path$1_1");
  return skillGlyphs[crest] ? crest : glyph[(Number(motif[1])*2 + Number(motif[2]!=="1"))%8]!;
}

export function skillArt(id: string): string {
  const key = skillGlyphId(id);
  const mastery = masteryArt(key);
  if (mastery) return mastery;
  const finisher = finisherIcon(key);
  if (finisher) return finisher;
  const rows = skillGlyphs[key] ?? fallback;
  let url = cache.get(rows);
  if (!url) {
    url = spriteCanvas({ anchorX: 0, rows: rows.split(" ") }).toDataURL();
    cache.set(rows, url);
  }
  return url;
}

