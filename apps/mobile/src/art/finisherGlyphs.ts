import type { FinisherId } from "@emberbound/shared-types";
import { spriteCanvas } from "../render/pixelArt";

export type { FinisherId };

// Original 12 × 12 drawings on the same logical grid and palette as skillArt.
export const finisherGlyphs = {
  // Warrior
  finisher_crimson_harvest: "...IWWWII... ..IWiNNNVI.. .Wi....NVVI. .I......NVV. .i.......VV. ........NVI. ...N...NVI.. ..NV..YWY... ..NVV..YcY.. ..VVV...Yc.. ...V.....Yc. ..........YY",
  finisher_living_fortress: "WI...WI...WI WI...WI...WI WIIIIIIIIIII WiiaaYYaaiiI WIaIIWWIIiaI iI.IIYYII.Ii .IIaIYYIaII. .iIIaIIaIIi. ..iIIaaIIi.. ...IiiiiI... ....iIIi.... .....II.....",
  finisher_anvil_heart: "....N..N.... ...NqVNVV... ...NVqqVV... ....VeVV.... .....VV..... WIIIIIIIIIWW .WIIIIIIIIi. ..iiiaaaiii. ....aaia.... ....Iiiia... ...IIiiaaa.. ..IIIIIiiii.",
  finisher_earthshatter: "....A..q..A. .i.II.qQ.i.. .I..i.q.Ii.. ....qQ....i. .II.qQQq.II. .Wii..Q..iI. ..II.q..II.. .Ii.qq.Ii.i. .W.qQq..I.i. .i...qQ.i.a. .a..qQ.a.aa. ...q....aa..",

  // Mage
  finisher_wildfire: "....q....... ....Qe..q... ..q.Qqe.Q..q ..QqQqe.Qqq. .qQWQQq.eqQ. .qWWQqe.QQq. eQWQqe.qQQq. eQQqe.qQWQe. eqQe.qQWQqe. .eqqqQWQqe.. ..eeQQqqe... ....eeee....",
  finisher_mirror_army: ".....oJ..... ....oOJJ.... .u..oOjJ..u. uO..ojOJ..Ou uJ..oOOJ..Ju PJo.jOJP.oJP PJo.jOJP.oJP uJ..JOJP..Ju uP..JJJP..Pu .P..JOJP..P. ....uJPu.... .....uP.....",
  finisher_tempest: "...uoo..u... ..uoJJuuou.. .uOJJJJJJou. oOJJjjJJOJJJ uJuuJJJJuJJn ...oJ...oJ.. ..oJ...oJ... .ooOO.ooOO.. ...oJ...oJ.. ..oJ...oJ... .JJ...JJ.... .J....J.....",
  finisher_absolute_zero: ".....oo..... .J.O.OO.O.J. .OJ.oooo.JO. ..oo.OO.oo.. .O.OOjjOO.O. ooOoj..joOoo ooOoj..joOoo .O.OOjjOO.O. ..oo.OO.oo.. .OJ.oooo.JO. .J.O.OO.O.J. .....oo.....",

  // Ranger
  finisher_briar_volley: ".....WW..... ....WIIW.... WWW..II..WWW .WII.YY.IIW. .W.I.YY.I.W. ...X.YY.X... .X.XhYYhX.X. ..X.FYYF.X.. ...hXYYXh... ...FFXXFF... ....XYYX.... ...hF..Fh...",
  finisher_venom_nova: "..h......h.. ...X.XX.X... .X..hXXh..X. ..hXFFFFXh.. ..hW....Wh.. ..XW....WX.. ...W.XX.W... h..I.hh.I..h .X..hXXh..X. ....hXXF.... .....XF..... ..X......X..",
  finisher_execution: ".....YY..... .....YY..... ............ ...hXXXXh... ..hX.QY.Xh.. .hF.QWQY.Fh. hF..YWWY..Fh .hF.YQQY.Fh. ..hX.QY.Xh.. ...hXXXXh... .....YY..... .....YY.....",
  finisher_wild_hunt: ".Y........Y. .Y.Y....Y.Y. .Q.Y....Y.Q. ..QY.XX.YQ.. ...QhXXhQ... h..XhXXhX..h .hXXhXXhXXh. ...XWXXWX... ...FXhhXF... ....XhhX.... ....FXXF.... .....FF.....",

  // Monk
  finisher_thousand_palms: "....W....... ..W.W.W..... ..W.G.W.W... ..G.G.G.W... J.GGWWGGG..J O.GGWWGGG.WO O.WWGGGGGW.O O..GGGGGG..O .J.GWWGG..J. .J..GGgg.J.. ....WGGg.... ....gggg....",
  finisher_mountain_stance: "......W..... .....WWI.... ....WWWII... ...WWIiIIi.. ..IIii..IWi. ..Iii.W..Ii. .WIi.WWI..ii .Ii.WWIII..i II.WIiiIIi.I I..Iiiiiii.. ..IIiiiiiai. XXXXXhhXXXXX",
  finisher_ascension: ".....Q...... ....QWQ..... ...QWWQQ.... .Y..QWQ...Y. ..Y..Q...Y.. h..........h .hX..QQ..Xh. .XhXQWWQXhX. ..XhhQQhhX.. ...FXhhXF... ....FXXF.... .....FF.....",
  finisher_final_resonance: "....QYYQ.... ..QQ....YY.. .Q..OOOO..Y. .Y.O....O.Y. Q.O..QQ..O.Y Y.O.QWWQ.O.Y Y.O.QWWQ.O.Y Y.O..QQ..O.Y .Y.O....O.Y. .Y..OOOO..Y. ..YY....YY.. ....YYYY....",
} as const satisfies Record<FinisherId, string>;

export function isFinisher(id: unknown): id is FinisherId {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(finisherGlyphs, id);
}

const icons = new Map<FinisherId, string>();

export function finisherIcon(id: string): string | undefined {
  if (!isFinisher(id)) return;
  let url = icons.get(id);
  if (!url) {
    url = spriteCanvas({ anchorX: 0, rows: finisherGlyphs[id].split(" ") }).toDataURL();
    icons.set(id, url);
  }
  return url;
}
