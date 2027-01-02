// node --import tsx tools/art/elder-sigils.mjs [--check]
// Hand-cut silhouettes. The same 16 px marks stay legible in the HUD, planner and quiet combat.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";
import { elderOrder, elderSigils } from "../../apps/mobile/src/art/elderFx.ts";

const palette = {
  "t": "5b2b25", "v": "9a5138", "a": "c7783c", "g": "ffb24c",
  "G": "ffe08a", "W": "fff8e0", "b": "242d53", "i": "465483", "B": "4c87ce",
  "o": "77dafa", "O": "c0f2ff", "w": "f5feff", "d": "252039", "p": "593c90",
  "P": "9960cf", "u": "d0a4ff", "U": "f7d8ff", "k": "174043", "m": "228073",
  "M": "60d395", "L": "cefc9c", "l": "8dc55b", "s": "385c4d", "R": "f0443a",
  "r": "9e2941", "A": "ff9294", "y": "f66a34", "j": "48b4b8", "J": "93f1d4",
};
const sigils = {
  worldtree: [
    ".......LL.......",
    "......LWWL......",
    "...ML.MLLM.LM...",
    "..mLLM.GG.MLLm..",
    "....Mm.Gg.mM....",
    ".LM..mGagmM..ML.",
    ".mMM..GWa..MMm..",
    "...mg..GG..gm...",
    "..mmGG.Gg.GGmm..",
    ".MLMg.GWGG.gMLM.",
    "..m..ggGWgg..m..",
    "......gWGg......",
    ".....agGGga.....",
    "...gg.GggG.gg...",
    ".Gga.Gg..gG.agG.",
    ".v..av....va..v.",
  ],
  treasure: [
    "......jOOj......",
    "....moOWWOom....",
    "...jOWo..jOOj...",
    "..jOj......jOm..",
    ".mOj...GG...joj.",
    ".oW...GWGg...Om.",
    ".Oo..GWWGgv..oj.",
    ".Oj..Ggttgv..ok.",
    ".jj..Ggttgv..ok.",
    ".jj...gGga..Ggg.",
    ".mjo...aa..GWGga",
    "..moj.....GGavva",
    "...mjOOo...gava.",
    ".G...mjoj...aa..",
    "gWg.....oJm.....",
    ".a....jmm.......",
  ],
  starfall: [
    "...............o",
    "...........o..o.",
    ".........OO..Ob.",
    ".......oW...OB..",
    "......oO..OWo..j",
    ".....BO..OWO..o.",
    ".....gWG.Wo..Oj.",
    "..G..GWOoB..jo..",
    "...agGWgOooj....",
    "oGGGWWWWWGGG....",
    "...agWWWgoO.....",
    "..gggGWg.G......",
    ".G...aWG..G.....",
    ".....tGo........",
    ".....g..........",
    ".....a..........",
  ],
  storm: [
    ".......UWWWWuw..",
    "......uWWWooP...",
    ".....UWWoBBp....",
    "....uWWoBi......",
    "...uWWoB...j....",
    "..uWWOo...Oo....",
    ".UWWWWWWWOOooB..",
    ".POOOOWWWoOBi...",
    "...iBWWoOBi.....",
    "....oWoBi...O...",
    "...oWoBi..Oo....",
    "..OWoB...o......",
    "..OoB...B.......",
    ".oOB............",
    ".OB.............",
    "o...............",
  ],
  eclipse: [
    "...PuuUu......Gw",
    "..PUPp.......GWG",
    ".PUpp......GoWo.",
    ".uPp......GOWo..",
    ".uP.......OWo...",
    ".uP......OWo....",
    ".PUu....OWo..P..",
    "..PuG..OWo..uP..",
    "...PGgOWo..uP...",
    "....gGGg.uUP....",
    "....GogGgPp.....",
    "...Goa.Ggg......",
    "..Gga....g......",
    ".Gga............",
    "gGa.............",
    ".a..............",
  ],
  inferno: [
    ".......g........",
    "......gy........",
    ".....gGR...g....",
    "..g..gGy..gy....",
    "..yggGgy.ggR....",
    "..RgWGWggGgyy...",
    ".yyGWWWGGGGRyR..",
    ".yGWGrrGGrrGyR..",
    "RyGGrAArgAArgyR.",
    "RyGgrWARRRRrgRr.",
    ".RygrARRRRrrgR..",
    ".RRggrRRRrrgR...",
    "...RgggRrgyrR...",
    "....RgyRygyR....",
    ".....RggyR......",
    ".......R........",
  ],
  guardian: [
    ".......GG.......",
    "G....GGWWGG....G",
    "gGGGGGLMMlGGGGGg",
    "vgLMMmmggmmmMlga",
    ".gMLMmkGGkmlMga.",
    ".gMmMgmGGmgmMma.",
    ".aMmmGgGGgGmma..",
    ".agkmmgWGgmmka..",
    "..gMkkGWWGkkga..",
    "..aMgGgGGgGgma..",
    "...gMmmGGmmma...",
    "....gMkggkma....",
    ".....gMGGma.....",
    "......gGGa......",
    ".......ga.......",
    ".......v........",
  ],
  winter: [
    ".......oO.......",
    "...o..oWwB..o...",
    "...OO..Wo..OO...",
    "....OO.Wo.OO....",
    ".oOo.OWWoOO.oOo.",
    "...Oo.oWOO.oO...",
    "....OoWwwWOo....",
    "oOWWWWWWwwWWWOoo",
    "BoOOooWwwWooOoBB",
    "....oOWwWWOo....",
    "...Oo.Oowo.oO...",
    ".oOo.OOwoOO.oOo.",
    "....OO.Wo.OO....",
    "...OO..Wo..OO...",
    "...o..OWoB..o...",
    ".......Oo.......",
  ],
  blood: [
    ".......A........",
    ".......AR.......",
    "......ARRr......",
    "O.....AWRR.....O",
    "oO...AWWRRr...Oo",
    "iOW.AWWARRRr.WOi",
    ".oW.AWARRRRr.Wo.",
    ".iOAWARRRRRrrOi.",
    "..oAARRRrrrrro..",
    "..iARRRrrrrrAo..",
    "...oRRrrrrrAo...",
    "....oRrrrRAo....",
    ".....gRRrrg.....",
    "......gGGg......",
    ".......GG.......",
    ".......g........",
  ],
  pack: [
    ".J............J.",
    ".JO..........OJ.",
    ".JOj........jOJ.",
    ".JkOj..jj..jOkJ.",
    ".jkkoJJooJJokkJ.",
    ".jmoomjOOjmOOmj.",
    "jJOOjmkookmjOOJj",
    ".JOokkkjjkkkoOJ.",
    "JOOkGWkjjkWGkOOJ",
    "jOjjkgjoojgkjjOj",
    ".jjmOOkOOkOOmjj.",
    ".jk..oJwwJo..kj.",
    ".....jOwwOj.....",
    "......Okko......",
    "......jbbj......",
    ".......JJ.......",
  ],
};
const { atlasWidth: width, atlasHeight: height, file } = elderSigils;
const pixels = Buffer.alloc(width*height*4);
for (const [i,id] of elderOrder.entries()) {
  const rows = sigils[id];
  assert.equal(rows.length,16);
  rows.forEach((row,y) => {
    assert.equal(row.length,16,id+" row "+y);
    for(let x=0;x<16;x++) {
      if(row[x]===".") continue;
      assert(palette[row[x]],id+" missing colour "+row[x]);
      pixels.writeUInt32BE(Number.parseInt(palette[row[x]]+"ff",16),4*(x+i*16+width*y));
    }
  });
}
// One dark row under each cluster. Work upwards so the shadow never propagates.
for (let i=pixels.length-4; i>=4*width; i-=4) {
  if (!pixels[i+3] && pixels[i-4*width+3]) pixels.writeUInt32BE(0x171829ff,i);
}
const png = encodePNG(width,height,pixels);
const path = "apps/mobile/public/" + file;
if (process.argv.includes("--check")) assert.deepEqual(readFileSync(path),png);
else writeFileSync(path,png);
