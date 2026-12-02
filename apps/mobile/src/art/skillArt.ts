import { spriteCanvas } from "../render/pixelArt";

// Native ten-pixel glyphs. Rank upgrades retain the same shape as their parent skill.
const skillGlyphs: Readonly<Record<string, string>> = {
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

export function skillArt(id: string): string {
  const skill = id.split("_focus_")[0]!;
  const rows = skillGlyphs[skill] ?? fallback;
  let url = cache.get(rows);
  if (!url) {
    url = spriteCanvas({ anchorX: 0, rows: rows.split(" ") }).toDataURL();
    cache.set(rows, url);
  }
  return url;
}
