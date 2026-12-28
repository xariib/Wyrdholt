import { useLayoutEffect, useRef } from "react";
import type { VillageChapter } from "@emberbound/game-content";
import { brass, brush, gilt, ink, light, type Brush } from "../../art/village/ink";

type Guest = VillageChapter["name"];
const russet = "#773834", rust = "#bd5d37", ochre = "#e29149";
const iron = "#343748", steel = "#646c84", silver = "#adb6bb", bone = "#efdbb7";
const pine = "#1f3a3b", reed = "#3e6760", leaf = "#749173";
const navy = "#203040", blue = "#3b6072", mist = "#79aaa9";
const wine = "#582639", rose = "#9c4052", coral = "#cd6860";

// Original 48 × 52 busts. Each person sits to the left of the player at
// the same table, turned towards the keeper of the lantern on the right.
function coat(b: Brush, dark: string, mid: string, rim: string) {
  const { oval, box, line } = b;
  oval(23, 52, 23, 15, ink);
  oval(23, 52, 22, 14, dark);
  oval(18, 49, 16, 10, mid);
  line(4, 45, 15, 39, rim, 2);
  line(5, 48, 14, 43, rim);
  line(13, 51, 19, 44, dark, 2);
  line(16, 52, 20, 46, dark);
  line(37, 45, 39, 51, ink, 2);
  line(39, 43, 42, 48, mid);
  box(17, 33, 14, 10, ink);
  box(19, 34, 11, 9, "#824339");
  line(20, 40, 27, 44, "#b66845", 2);
}

function face(b: Brush, guest: Guest) {
  const { oval, box, line } = b;
  const older = guest === "Orri" || guest === "Vesna";
  const beard = guest === "Brann" || guest === "Orri";
  const shadow = guest === "Orri" ? "#5d3233" : "#954943";
  const cheek = guest === "Orri" ? "#9d5940" : guest === "Vesna" ? "#bf6c4e" : "#dd9266";
  const lit = guest === "Orri" ? "#c77e52" : guest === "Vesna" ? "#e59a68" : "#f7bc84";
  const brow = older ? "#c3a584" : guest === "Brann" ? russet : "#522a2e";
  oval(25, 23, 13, 15, ink);
  oval(25, 23, 12, 14, shadow);
  oval(27, 25, 10, 12, cheek);
  oval(27, 20, 8, 8, lit);
  box(17, 22, 18, 4, cheek);
  oval(14, 26, 3, 4, ink);
  oval(14, 26, 2, 3, cheek);
  line(13, 24, 15, 25, lit);
  box(14, 26, 2, 2, shadow);
  line(17, 24, 17, 28, shadow);
  // Brows and eyes step away on the far cheek.
  line(19, 21, 22, 20, brow, 2);
  line(22, 20, 26, beard ? 22 : 21, brow, 2);
  line(32, 21, 35, 20, brow, 2);
  box(20, 24, 7, 1, ink);
  box(21, 25, 5, 2, bone);
  box(23, 24, 3, 3, ink);
  box(24, 25, 1, 1, light);
  box(32, 24, 5, 1, ink);
  box(32, 25, 4, 2, bone);
  box(34, 24, 2, 3, ink);
  box(35, 25, 1, 1, light);
  line(29, 23, 31, 28, lit);
  box(29, 28, 4, 1, lit);
  box(28, 29, 4, 1, shadow);
  box(27, 29, 1, 1, russet);
  line(19, 27, 23, 28, lit);
  line(24, 32, 31, 32, "#693034");
  box(31, 31, 2, 1, shadow);
  box(26, 33, 4, 1, lit);
  if (older) {
    line(20, 27, 24, 28, shadow);
    box(18, 25, 2, 1, shadow);
    line(24, 30, 22, 33, shadow);
    line(22, 17, 29, 17, cheek);
  }
  if (guest === "Brann") {
    // Broad bridge and heavy eyebrows above the ember light.
    line(20, 20, 26, 22, russet, 2);
    box(28, 27, 5, 2, lit);
    box(31, 29, 2, 1, russet);
    box(28, 20, 1, 2, cheek);
  } else if (guest === "Nessa") {
    // Wide eyes in the shade of her hood.
    box(20, 23, 6, 1, ink);
    box(21, 24, 2, 1, bone);
    box(23, 26, 3, 1, pine);
    box(34, 26, 2, 1, pine);
    box(19, 24, 2, 1, ink);
    line(26, 34, 30, 34, shadow);
  } else if (guest === "Vesna") {
    line(18, 23, 23, 24, brow);
    line(19, 23, 22, 22, brow);
    line(22, 32, 24, 33, shadow);
    line(24, 33, 30, 33, shadow);
    box(25, 32, 5, 1, bone);
  }
}

function portrait(b: Brush, guest: Guest) {
  const { oval, box, line } = b;
  switch (guest) {
    case "Ylva":
      coat(b,iron,steel,silver);
      oval(22,23,20,22,ink);
      oval(22,23,18,21,wine);
      line(6,23,13,8,rose,3);
      line(13,8,22,3,coral,2);
      face(b,guest);
      line(10,21,24,7,wine,5);
      line(23,7,37,15,wine,5);
      line(14,19,24,9,brass);
      line(24,9,37,16,gilt);
      for(let j=0;j<7;j++){
        const x=12+j%2*2,y=23+j*3;
        oval(x,y,3,3,ink);
        oval(x,y,2,2,silver);
        line(x-1,y,x+1,y-1,bone);
      }
      line(20,40,26,47,brass);
      line(26,47,34,40,brass);
      oval(26,47,3,4,ink);
      oval(26,47,2,3,gilt);
      box(25,45,2,3,light);
      break;
    case "Edda":
      coat(b,wine,rose,coral);
      oval(22,21,19,19,ink);
      oval(21,21,17,18,iron);
      oval(12,9,8,8,ink);
      oval(12,9,7,7,steel);
      line(7,9,15,4,silver,2);
      face(b,guest);
      line(8,19,20,6,steel,4);
      line(14,15,25,6,silver,3);
      line(23,7,35,13,iron,4);
      line(23,6,32,10,silver);
      oval(20,21,6,6,ink);
      oval(20,21,5,5,gilt);
      oval(20,21,4,4,navy);
      line(17,21,20,18,mist,2);
      box(19,18,1,1,light);
      line(15,23,14,30,gilt);
      for(let j=0;j<5;j++){
        const x=8+j%2,y=21+j*4;
        oval(x,y,4,4,ink);
        oval(x,y,3,3,steel);
        line(x-1,y,x+1,y-2,silver);
      }
      box(7,38,5,2,gilt);
      line(12,26,12,34,brass);
      box(11,32,3,4,"#e1a3ff");
      line(11,37,29,44,wine,5);
      line(12,37,28,43,gilt,2);
      oval(29,43,4,4,brass);
      box(28,41,3,4,"#ebbcff");
      break;
    case "Tor":
      coat(b, pine, reed, mist);
      oval(21,22,20,20,ink);
      oval(21,22,19,19,brass);
      oval(22,22,16,17,navy);
      face(b,guest);
      line(9,16,36,13,iron,5);
      line(10,14,35,11,gilt,2);
      for (const x of [19,32]) {
        oval(x,19,7,6,ink);
        oval(x,19,6,5,brass);
        oval(x,19,5,4,navy);
        line(x-3,19,x,16,mist,2);
        line(x-2,17,x,16,light);
      }
      line(5,24,8,36,ink,5);
      line(6,23,9,36,steel,3);
      line(10,35,27,42,brass,4);
      oval(28,43,5,5,ink);
      oval(28,43,4,4,mist);
      oval(27,42,2,2,light);
      break;
    case "Runa":
      coat(b, navy, blue, mist);
      oval(22, 21, 19, 20, ink);
      oval(22, 21, 18, 19, blue);
      oval(21, 22, 16, 17, navy);
      face(b, guest);
      for (const [x,y] of [[6,29],[5,21],[7,14],[11,8],[17,5],[24,4],[31,6],[36,11]] as const) {
        oval(x,y,5,4,silver);
        line(x-3,y-2,x+1,y-3,light,2);
      }
      line(15,21,28,10,iron,5);
      line(14,22,27,11,silver,2);
      line(12,26,15,41,steel,4);
      line(11,28,14,39,bone);
      line(14,39,35,42,navy,5);
      line(15,39,34,41,mist,2);
      box(23,40,5,5,brass);
      box(24,41,3,3,"#a4fff9");
      break;
    case "Brann":
      coat(b, iron, steel, silver);
      line(7, 44, 14, 41, bone);
      line(3, 49, 12, 45, iron, 2);
      line(11, 40, 20, 51, "#4c2b2b", 6);
      line(13, 42, 19, 50, rust, 2);
      box(14, 44, 3, 3, gilt);
      oval(22, 18, 16, 13, ink);
      oval(21, 17, 14, 11, russet);
      face(b, guest);
      // Swept copper crest, scorched temple, forked beard and brass bands.
      oval(21, 11, 12, 6, russet);
      line(9, 14, 18, 6, rust, 5);
      line(12, 12, 24, 6, ochre, 2);
      line(16, 13, 29, 7, rust, 3);
      line(20, 13, 31, 9, ochre);
      line(14, 16, 16, 24, russet, 3);
      line(12, 18, 14, 21, silver, 2);
      oval(26, 36, 11, 7, ink);
      oval(26, 35, 10, 7, russet);
      line(16, 26, 21, 35, rust, 4);
      line(17, 30, 22, 41, ochre, 2);
      line(20, 34, 23, 44, rust, 3);
      line(26, 35, 28, 45, rust, 3);
      line(31, 35, 32, 41, "#9a503b", 2);
      box(21, 40, 5, 2, gilt);
      box(27, 41, 5, 2, brass);
      line(28, 30, 21, 33, ochre, 2);
      line(31, 30, 34, 32, rust, 2);
      box(26, 33, 6, 1, ink);
      break;
    case "Nessa":
      coat(b, pine, reed, leaf);
      oval(20, 22, 18, 19, ink);
      oval(20, 22, 17, 18, reed);
      oval(24, 23, 15, 17, pine);
      line(6, 15, 15, 5, leaf, 3);
      line(4, 21, 8, 12, leaf, 2);
      line(5, 32, 9, 20, pine, 2);
      oval(24, 24, 14, 16, ink);
      face(b, guest);
      line(14, 21, 25, 10, "#502d2b", 5);
      line(18, 20, 25, 14, russet, 2);
      line(25, 10, 35, 15, russet, 3);
      line(10, 17, 23, 6, reed, 4);
      line(10, 21, 23, 10, leaf, 2);
      line(23, 6, 36, 14, reed, 4);
      line(24, 10, 38, 17, leaf, 2);
      line(25, 11, 35, 16, gilt);
      line(19, 39, 36, 45, pine, 5);
      line(18, 39, 34, 45, leaf, 2);
      for (let i = 0; i < 5; i++) {
        const x = 12 + i, y = 31 + 4 * i;
        oval(x, y, 3, 3, ink);
        line(x - 2, y - 2, x, y, rust, 2);
        line(x + 1, y - 1, x, y + 1, russet, 2);
      }
      box(14, 47, 5, 2, gilt);
      line(19, 29, 20, 31, pine);
      line(21, 29, 22, 30, reed);
      break;
    case "Orri":
      coat(b, "#452f34", "#985733", brass);
      line(10, 42, 14, 51, ink, 4);
      line(11, 42, 15, 51, gilt);
      line(33, 40, 32, 51, ink, 4);
      box(15, 47, 20, 5, "#6a4437");
      box(15, 48, 2, 2, gilt);
      box(32, 48, 2, 2, gilt);
      oval(22, 17, 15, 14, ink);
      face(b, guest);
      for (const [x, y] of [[11,18],[10,12],[15,9],[20,6],[25,8],[30,7],[34,10],[24,12]] as const) {
        oval(x, y, 5, 4, iron);
        oval(x, y - 1, 4, 3, steel);
        line(x - 3, y - 2, x, y - 3, silver, 2);
      }
      line(14, 29, 20, 35, iron, 5);
      line(16, 30, 21, 36, steel, 2);
      line(19, 35, 29, 37, iron, 4);
      line(23, 35, 28, 38, steel, 2);
      line(28, 30, 22, 31, silver, 2);
      line(31, 30, 34, 31, steel, 2);
      // A brass jeweller's lens clipped to the temple.
      line(14, 21, 20, 24, brass, 2);
      oval(23, 25, 5, 5, gilt);
      oval(23, 25, 4, 4, blue);
      oval(24, 25, 3, 3, pine);
      line(20, 25, 23, 22, mist, 2);
      box(21, 23, 2, 1, light);
      break;
    case "Vesna":
      coat(b, navy, blue, mist);
      oval(22, 21, 16, 17, ink);
      oval(21, 20, 14, 16, steel);
      face(b, guest);
      line(10, 24, 11, 35, silver, 4);
      line(14, 19, 18, 16, silver, 4);
      line(16, 20, 16, 26, steel, 2);
      oval(14, 31, 3, 4, gilt);
      oval(14, 31, 2, 3, iron);
      oval(21, 11, 15, 8, navy);
      oval(19, 11, 12, 7, blue);
      line(11, 9, 20, 5, mist, 2);
      line(7, 17, 33, 12, navy, 5);
      line(8, 17, 33, 12, mist, 2);
      line(9, 20, 34, 15, brass);
      box(29, 12, 4, 5, gilt);
      box(30, 13, 2, 3, mist);
      line(12, 36, 30, 40, navy, 7);
      line(13, 36, 32, 40, blue, 3);
      line(16, 39, 28, 41, mist);
      line(34, 38, 17, 47, blue, 3);
      line(36, 39, 19, 48, mist, 2);
      for (let i = 0; i < 6; i++) line(9 - i, 31 + i * 3, 12 - i, 34 + i * 3, i % 2 ? silver : steel, 3);
      break;
    case "Tove":
      coat(b, wine, rose, coral);
      line(15, 38, 25, 50, bone, 5);
      line(34, 38, 26, 50, silver, 4);
      line(15, 38, 21, 46, light, 2);
      oval(15, 10, 10, 9, ink);
      oval(15, 10, 9, 8, russet);
      line(8, 8, 14, 3, rust, 3);
      line(9, 8, 14, 4, ochre);
      oval(21, 22, 17, 15, ink);
      oval(21, 21, 16, 14, russet);
      face(b, guest);
      line(11, 16, 24, 8, rust, 6);
      line(13, 19, 27, 11, russet, 4);
      line(16, 17, 24, 11, ochre, 2);
      line(27, 9, 36, 15, russet, 4);
      line(29, 11, 35, 14, rust, 2);
      line(8, 12, 13, 16, gilt, 2);
      line(10, 19, 10, 29, rust, 2);
      line(10, 29, 13, 34, russet, 2);
      box(13, 30, 2, 3, gilt);
      box(21, 29, 1, 1, russet);
      box(23, 30, 1, 1, rust);
      box(24, 28, 1, 1, russet);
      line(24, 31, 25, 32, wine);
      line(25, 33, 30, 33, rose);
      break;
  }
}

function token(b: Brush, guest: Guest) {
  const { oval, box, line } = b;
  switch (guest) {
    case "Ylva":
      oval(8,9,6,6,ink);
      oval(8,9,5,5,brass);
      oval(8,9,4,4,wine);
      line(8,11,8,4,gilt,2);
      line(8,9,4,6,light);
      line(8,9,12,6,light);
      box(7,3,2,2,light);
      break;
    case "Edda":
      for(let j=0;j<13;j++){
        const w=Math.floor((6-Math.abs(j-6))*.8);
        box(7-w,j+1,2*w+3,1,brass);
        box(8-w,j+1,w+1,1,"#e5b6ff");
      }
      line(5,7,8,3,light);
      break;
    case "Tor":
      oval(7,7,7,6,ink);
      oval(7,7,6,5,coral);
      oval(6,6,4,4,bone);
      oval(6,6,3,3,brass);
      oval(7,6,2,2,light);
      line(4,10,13,14,ink,2);
      line(6,10,14,13,bone,2);
      break;
    case "Runa":
      for (const dx of [-1,1]) {
        line(8,8,8+dx*6,8,mist,2);
        line(8,8,8,8+dx*7,bone,2);
        line(8,8,8+dx*4,3,"#bdf9fc",2);
        line(8,8,8+dx*4,13,"#bdf9fc",2);
      }
      oval(8,8,3,3,brass);
      box(7,7,3,3,light);
      break;
    case "Brann":
      oval(8, 8, 7, 6, iron);
      oval(8, 7, 6, 6, silver);
      oval(8, 8, 5, 5, steel);
      oval(8, 7, 3, 4, ink);
      box(5, 0, 7, 6, ink);
      box(2, 1, 4, 2, bone);
      box(10, 1, 4, 2, bone);
      line(8, 10, 7, 12, ink);
      line(7, 12, 9, 14, ink);
      box(3, 7, 1, 2, ink);
      box(12, 7, 1, 2, ink);
      break;
    case "Nessa":
      box(3, 2, 10, 9, reed);
      box(3, 3, 4, 10, pine);
      line(3, 14, 6, 10, pine);
      line(12, 14, 9, 10, reed);
      line(3, 3, 10, 3, leaf);
      box(1, 1, 14, 2, brass);
      box(2, 1, 10, 1, gilt);
      line(7, 7, 10, 5, light);
      line(7, 8, 6, 6, gilt);
      box(7, 7, 1, 4, gilt);
      break;
    case "Orri":
      oval(8, 3, 2, 2, gilt);
      box(7, 2, 2, 2, ink);
      oval(8, 8, 5, 5, brass);
      box(3, 8, 11, 4, brass);
      box(5, 5, 2, 6, gilt);
      box(5, 6, 1, 3, light);
      box(2, 11, 13, 2, gilt);
      box(4, 12, 8, 1, brass);
      box(7, 13, 3, 2, ochre);
      break;
    case "Vesna":
      oval(8, 4, 3, 3, brass);
      oval(8, 4, 2, 2, ink);
      box(4, 4, 9, 10, blue);
      box(5, 6, 7, 6, mist);
      box(7, 7, 3, 4, "#b8ffff");
      box(8, 8, 1, 2, light);
      box(3, 4, 11, 2, brass);
      box(4, 4, 6, 1, gilt);
      box(3, 12, 11, 2, brass);
      box(5, 13, 7, 1, gilt);
      break;
    case "Tove":
      line(9, 5, 2, 12, brass, 2);
      line(8, 5, 2, 11, gilt);
      line(3, 12, 5, 14, gilt, 2);
      line(5, 10, 7, 12, brass, 2);
      oval(11, 5, 4, 4, brass);
      oval(10, 4, 3, 3, gilt);
      oval(11, 5, 2, 2, ink);
      box(8, 2, 2, 1, light);
      break;
  }
}

export function TavernArt({ chapter, small = false }: { chapter: VillageChapter; small?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 48, 52);
    (small ? token : portrait)(brush(ctx), chapter.name);
  }, [small, chapter]);
  return <canvas ref={ref} className={small ? "tavern-token" : "tavern-guest"}
    width={small ? 16 : 48} height={small ? 16 : 52}
    role="img" aria-label={small ? chapter.keepsake : chapter.name + ", " + chapter.trade} />;
}
