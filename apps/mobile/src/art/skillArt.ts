import { CONTENT } from "@emberbound/game-content";
import type { MechanicDef, MechanicKind } from "@emberbound/shared-types";
import { spriteCanvas } from "../render/pixelArt";
import { finisherIcon, isFinisher } from "./finisherGlyphs";

// Rank upgrades retain the same shape as their parent skill.
const skillGlyphs: Readonly<Record<string, string>> = {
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
  // Mastery uses a 12 × 12 grid. Look up by technique, since ranks may be shared.
  mage_ignition: ".......q.... ......qq.... .....qQe.... ....qQQq..e. ..q.qQQqe.e. ..qqQQQqqqe. .eqQQWQQQqe. .eqQWWQQQqe. .eqQWWQqqe.. ..eqQQqqe... ...eqqee.... ....ee......",
  mage_arcane_ward: ".....oO..... ...ooOJOO... .ooOJJJJOJJ. .jJJnJJnnOJ. .OnnJOJnnJO. .OJJOoOJJOJ. ..OJOoOJJO.. ..JOnJJnOJ.. ...JOnnOJ... ....JOoJ.... .....OJ..... .....J......",
  mage_wildfire: "......q..... .....q.e.... ..q..Qq...q. ..QqqQQe..qe e.QQqQQe.qqe qeqQQWQqqQQe qqQQWWWQQQq. eqQWWWWQQqe. .eqqQWQQqe.. ..eeQqqee... .q..eee..q.. ............",
  mage_spell_echo: "....u..u.... ...uP..Pu... ..uP....Pu.. .uP..oo..Pu. uP..ojJO..Pu u...oJJO...u u...OOJJ...u Pu...JJ...uP .Pu......uP. ..Pu....uP.. ...Pu..uP... ....P..P....",
  mage_kindled_flame: "...q.....q.. ..qQe...qQe. ..qQQ...qQQ. .eqWQq.eqWQq .qQWQe.qQWQe .eqQqe.eqQqe ..eee...eee. .....Y...... ...YYWYY.... ..YQWWWQY... .....Q...... .....Y......",
  mage_spellstorm: "...u.....O.. ..uP..jj.OJ. .uP..jjO..OJ .P..jjO...OJ ...jjO...OO. ..jjjjjj..J. .JJJOjO..J.. ....jO..J... ...jO..uP... ..JO..uP.... ..O..uP..... .J..........",
  mastery_mage_ascendant: ".....QQ..... .Q...WW...Q. .qq.QWWQ.qq. ..QqQWWQqQ.. ..qQWWWWQq.. eqQWWWWWWQQe ..qQWQQWQq.. .eqqQWWQqqe. .qq.eQQe.qq. qe..qQQq..eq ....q..q.... ...e....e...",
  monk_restoring_rhythm: "............ ...JJ..JJ... ..JooJJooJ.. ..JooooooJ.. ..JOoooOOJ.. ...JOOOJJ... W...JOJJ...W GW...JJ...WG .GWWW..WWWG. ..GGWWWWGG.. ...ggGGgg... ....gGGg....",
  monk_combo_strike: "........J... ...OOO...O.. .O.WGWWG..J. ..WWGWWGW... O.WWGWGGW..J ..GGGGGWG... ..gWWWGWG.J. ...GGGGg.... JJ..WWG..JJ. ...JGGgJJ... ...WGGg..... ...GGgg.....",
  monk_flow_state: "....JJJO.... ..JJ...OOJ.. .J..OO..oOJ. .J..JJO..OJ. J.....O..O.J J..OOJJ...J. J.OO....JJ.. .Jo..JJJ.... .JOOO....J.. ..JOOOJJJ... ....JJJ..... ............",
  monk_practiced_rhythm: ".....W...... ....WWW..... ...GWGWG.... ..GGG.GGG... .....J...... ....JOJ..... ...JOoOJ.... ..JOJWJOJ... .JOJWWWJOJ.. .OOWGWGWOO.. ..GGG.GGG... ............",
  monk_flowing_combo: ".......OJJ.. ..JJJ.Oo..J. .J...Oo...J. J..WGWWG..J. ..WWGWGGW.O. ..GGGGGWGO.. ..gWWWWGO... ..OOGGgO...J .Oo.WGO...J. .J..GG..JJ.. ..JJ...J.... ............",
  mastery_monk_ascendant: "....OOO..... ..OO...O.O.. .O..WGW.OOO. O..WGWGW.O.. O..WWGWGW..O O..GGGGWG..O .O.GWWWG...O ..O.GGG...O. .OOO.WG..O.. ..O.O.GOO... .....OO..... ............",
  warrior_bleeding_strikes: ".........WW. ........WIi. .......WIi.. ......WIi... .....WIi.... ..Y.WIi..N.. ...YIi..NVV. ...YY..NVVV. ..Tc.Y.VVVV. .YT.....VV.. YY.......... ............",
  warrior_retaliation: "......W..... ..WIIIIWI... .WIIiiIIi... .WiiaaIi...Q .WiaYaii..Q. .IiYQYIiQQQQ ..IiYWIi..Q. ..IiiIIi...Q ...Iiii..... ....Ii...... ............ ............",
  warrior_execute: ".....c..II.. ....IYIWIii. ...IYYIIWIi. ....IYI.IWi. ....YT..IWi. ...YT..IWI.. ...Y...II... ..YT..ii..V. ..T......NV. .Y......NVV. .T.......V.. ............",
  warrior_deep_wounds: "......N...N. .....NN..NN. ....NV..NV.. ...NVV.NVV.. ...VV..VV... ..NV..NV.... .NVV.NVV..N. .V..NVV..NV. .V..VV..NVVV ...VV...VVVV ...V.....VV. ............",
  warrior_relentless_finish: "W.........W. IWi......WI. .IIi....WIi. ..IIi..WIi.. ...IIiWIi... ....IWIi.... ....WIii.... .Y.WIi.Ii.Y. ..YIi...iY.. .TcY....YcT. YT..Y..Y..TY ............",
  mastery_warrior_ascendant: ".....N...... ....NNV..... ....NVV..N.. .N.NNNVV.VV. .NVNNWVVVVV. .VNNWWWVVVV. .VNWWWWWVVV. ..VNNWVVVV.. ...VNWVVV... ....VVV..... ..I..V..I... .....I......",
  ranger_poisoned_shots: "......hhhhh. .......hXXF. ......XhhXF. .....XhX.hF. ..X.XhX..h.. ..FXhX...... ..XhX...h... .hTX...hX... .XT...hXXF.. TF....XXXF.. F......FF... ............",
  ranger_split_arrow: ".IIII...III. ..WI....IWI. ...WI..WI.I. ....WIWI.... .....WI..... ....WIWI.... ...YI..Ii... ..YI....Ii.. .XY......Ii. XX......XX.. F.......FF.. ............",
  ranger_piercing_shot: "........IWI. .......WWWI. ....i.WWI.I. ....iIWI.... ...iIWI.i... ...WWI.i.... ..IWI.i..... ..Yi..i..... .YT......... YT.....X.... T....X..X... ............",
  ranger_lingering_hunt: "....XXXXX... ..XX.....X.. .X...h....X. .X...h....X. F....h.....X F....hhX...X F......XX..F .X.......XF. .X......XX.. ..XX...XF... ....XXXF.... ............",
  ranger_venom_burst: ".....hh..... .X...hh...X. .XX..XX..XX. ..FF.XX.FF.. ....hXXh.... hhXXhWWhXXhh ..XXhWWhXX.. ....hXXh.... ..FF.XX.FF.. .XX..XX..XX. .X...FF...X. ............",
  mastery_ranger_ascendant: "....XXXX.... ..XXhhhhXX.. .XhhWWWhhXF. .XhhhhhhhXF. hXFFXhhXFFXF hX..FhhF..XF XX..FhhF..XF .XXhhhhhhXF. ..XXhFFhXF.. ...XhXXhF... ...F.FF.F... ............",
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

// Several nodes deliberately share the same mechanic or branch crest.
export function skillGlyphId(id: string): string {
  id = pathIcons.get(id) ?? id;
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
