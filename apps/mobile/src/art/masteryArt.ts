import { brush, type Brush } from "./village/ink";

// Draw at the smallest live size. Each class keeps its own material vocabulary
// even on techniques that share a mechanic, such as a burst or a counter.
const white = "#fff4d8", ice = "#c8ebf3", steel = "#8eaac2", shade = "#4d5774";
const gold = "#efbc62", rust = "#a85c34", linen = "#ded3ae", fold = "#94836e";
const jade = "#6edaba", sea = "#338483", sky = "#70c2ef", iris = "#886ed1";
const lime = "#d2f392", moss = "#6eb558", pine = "#33836c";
const blood = "#bb3647", rose = "#ff735e", ember = "#f8863c", ink = "#231e30";

function glint({ line, box }: Brush, x: number, y: number, radius: number, hue = gold) {
  line(x - radius, y, x + radius, y, hue);
  line(x, y - radius, x, y + radius, hue);
  box(x - 1, y - 1, 3, 3, hue);
  box(x, y - 1, 1, 3, white);
}

function drop({ line, oval }: Brush, x: number, y: number, venom = false) {
  const dark = venom ? pine : blood, lit = venom ? lime : rose;
  line(x, y - 6, x - 1, y - 2, dark, 2);
  oval(x, y, 3, 3, dark);
  oval(x, y - 1, 2, 2, lit);
  line(x - 1, y, x - 1, y - 2, white);
}

function sword({ line, box }: Brush, flip = false) {
  const u = (x: number) => flip ? 23 - x : x;
  line(u(3),19,u(9),13,rust,2);
  line(u(3),19,u(8),14,gold);
  box(u(2),19,3,3,gold);
  box(u(2),19,2,1,white);
  // Parallel bevels meet only at the two-pixel tip. Keep the weapon solid
  // when a phone maps each texel to one and a half display pixels.
  const bevel = [white,ice,steel,shade,steel];
  for (let d=-2;d<=2;d++) {
    const tip = 21 - Math.abs(d) + Math.min(0,d);
    line(u(8),15+d,u(tip),23-tip+d,bevel[d+2]!);
  }
  line(u(17),4,u(20),2,white);
  line(u(18),4,u(20),2,ice);
  line(u(4),11,u(12),19,rust,2);
  line(u(4),11,u(12),19,gold);
  box(u(7),14,3,3,ink);
  box(u(8),15,2,2,rose);
}

function shield(p: Brush, magic: boolean) {
  const { box, line } = p;
  const face = magic ? iris : steel, rim = magic ? sky : ice;
  for (let y=0;y<18;y++) {
    const w = Math.min(7,4+y,Math.round((18-y)*.83));
    box(10-w,3+y,2*w+1,1,rim);
    if (y === 0 || w < 2) continue;
    box(11-w,3+y,2*w-1,1,shade);
    box(11-w,3+y,w-1,1,face);
    box(10,3+y,1,1,rim);
  }
  line(4,6,7,3,white);
  glint(p,10,10,4,magic ? jade : gold);
}

function flame({ box, line, oval }: Brush, x: number, y: number, r: number) {
  oval(x,y,r,r,blood);
  line(x+r*.26,y-r*2.35,x-r*.68,y-r*.56,blood,2);
  line(x-r*.68,y-r*.56,x-r*.85,y,blood,2);
  for (let i=0;i<r;i++) line(x+i*.25,y-r*1.9+i,x-r*.6+i,y,ember,2);
  oval(x,y,r-1,r-1,ember);
  oval(x-1,y+1,Math.max(1,r-2),r-1,gold);
  line(x,y-r*.75,x-1,y+1,white,2);
  box(x,y+2,1,1,white);
}

function arc({ line }: Brush, x: number, y: number, r: number, a: number, b: number, color: string) {
  const dx = (t: number) => x + r*Math.cos(t);
  const dy = (t: number) => y + r*Math.sin(t);
  for (let t=a;t<b;t+=.1) line(dx(t),dy(t),dx(t+.1),dy(t+.1),color);
}

function fist({ box, line }: Brush) {
  box(6,7,12,7,fold);
  for (let i=0;i<4;i++) {
    const x = 6+3*i, y = 5+Math.abs(i-1);
    box(x,y,2,5,linen);
    box(x,y,2,1,white);
    box(x,y+4,2,1,ink);
  }
  line(17,11,14,14,linen,2);
  line(16,10,12,10,white,2);
  box(12,12,4,1,fold);
  box(8,14,8,5,sea);
  line(8,14,15,16,jade);
  line(8,16,15,18,linen);
}

function arrow({ line, box }: Brush, flip = false, poison = false) {
  const u = (x: number) => flip ? 23-x : x;
  line(u(3),19,u(18),4,rust,2);
  line(u(3),19,u(18),4,gold);
  line(u(2),16,u(6),12,pine,2);
  line(u(5),20,u(9),16,moss,2);
  for (let i=0;i<8;i++) {
    box(u(21-i),2+Math.floor(i*.25),1,Math.max(1,8-i),poison ? moss : steel);
  }
  line(u(13),4,u(21),2,poison ? lime : white);
  line(u(21),2,u(19),10,poison ? pine : shade);
  line(u(15),8,u(20),3,ice);
}

const techniques: Record<string, (p: Brush) => void> = {
  warrior_bleeding_strikes(p) {
    sword(p);
    drop(p,18,17);
  },
  warrior_retaliation(p) {
    shield(p,false);
    glint(p,18,10,4);
    p.line(18,6,21,3,gold);
    p.line(18,14,21,17,ember);
  },
  warrior_execute({ line, box }) {
    line(3,20,15,3,rust,3);
    line(3,20,15,3,gold);
    for (let i=0;i<10;i++) {
      const x = 9+i, y = 2+Math.floor(i*.6);
      box(x,y,1,6+Math.floor(i*.54),shade);
      box(x,y,1,4,steel);
      box(x,y,1,1,white);
      box(x,y+5+Math.floor(i*.54),1,1,ice);
    }
    line(10,4,15,7,gold,2);
    line(19,8,20,15,ice,2);
    line(20,12,18,18,rose);
  },
  warrior_deep_wounds(p) {
    for (const [x,y] of [[11,2],[17,3],[21,6]] as const) {
      p.line(x,y,x-9,y+13,blood,2);
      p.line(x-1,y+2,x-7,y+9,rose);
      p.line(x-9,y+13,x-10,y+16,blood);
    }
    drop(p,18,18);
  },
  warrior_relentless_finish(p) {
    sword(p,true);
    sword(p);
    glint(p,11,11,3);
  },
  mastery_warrior_ascendant(p) {
    for (const s of [-1,1]) {
      p.line(11+s*3,11,11+s*9,6,blood,2);
      p.line(11+s*4,11,11+s*8,8,rose);
      p.line(11+s*2,14,11+s*7,18,steel,2);
    }
    p.oval(11,12,6,6,blood);
    p.line(11,2,9,10,rose,2);
    glint(p,11,12,5,rose);
    p.line(11,18,11,21,ice);
  },
  mage_ignition(p) {
    flame(p,11,14,6);
    p.line(5,12,4,8,ember,2);
    p.line(16,11,19,6,rose);
    p.box(17,3,2,2,gold);
  },
  mage_arcane_ward(p) {
    shield(p,true);
    arc(p,11,11,10,-1.2,.7,iris);
    glint(p,19,6,2,sky);
  },
  mage_wildfire(p) {
    flame(p,5,15,3);
    flame(p,18,14,3);
    flame(p,11,14,5);
    p.line(3,6,5,8,rose);
    p.line(17,6,19,3,ember);
  },
  mage_spell_echo(p) {
    for (const x of [3,6,17,20]) {
      const d = x<11 ? 1 : -1;
      p.line(x,11,x+d*4,4,iris);
      p.line(x,12,x+d*4,19,sky);
    }
    glint(p,11,11,4,jade);
  },
  mage_kindled_flame(p) {
    flame(p,6,10,4);
    flame(p,17,10,4);
    glint(p,11,17,4);
  },
  mage_spellstorm(p) {
    arc(p,11,11,9,3,4.7,iris);
    arc(p,11,11,9,0,1.5,sky);
    for (let i=0;i<4;i++) {
      const c = [ice,sky,iris,shade][i]!;
      p.line(13+i,2,6+i,12,c);
      p.line(6+i,12,13+i,10,c);
      p.line(13+i,10,7+i,21,c);
    }
    glint(p,19,6,2,sky);
  },
  mastery_mage_ascendant(p) {
    for (const s of [-1,1]) {
      p.line(11+s*5,12,11+s*9,3,ember,2);
      p.line(11+s*4,13,11+s*8,18,blood,2);
    }
    flame(p,11,12,4);
    glint(p,11,12,9);
    glint(p,11,12,4,white);
  },
  monk_restoring_rhythm(p) {
    for (const s of [-1,1]) {
      p.oval(11+s*3,8,4,4,sea);
      p.oval(11+s*3,7,3,3,jade);
      p.line(11,18,11+s*9,13,linen,2);
      p.line(11,18,11+s*8,14,white);
    }
    for (let i=0;i<6;i++) p.box(5+i,9+i,13-2*i,1,i<3 ? jade : sea);
    p.line(6,7,8,5,white);
  },
  monk_combo_strike(p) {
    for (const x of [2,19]) {
      p.box(x,6,2,4,sea);
      p.box(x,12,2,3,jade);
    }
    fist(p);
    p.line(7,3,11,1,jade);
  },
  monk_flow_state(p) {
    arc(p,11,11,9,.3,5.7,sea);
    arc(p,11,11,8,3,5.9,jade);
    arc(p,8,11,4,2.1,6.1,jade);
    arc(p,15,11,4,-.9,3.2,sky);
    p.oval(8,11,1,1,white);
    p.oval(15,11,1,1,white);
  },
  monk_practiced_rhythm(p) {
    for (const s of [-1,1]) for (let i=0;i<3;i++) {
      p.line(11+s*i,7+i*4,11+s*(4+2*i),11+i*4,i===2 ? jade : linen,2);
    }
    glint(p,11,5,3,jade);
  },
  monk_flowing_combo(p) {
    arc(p,11,11,10,1.5,4,jade);
    arc(p,11,11,10,4.7,7.2,sky);
    fist(p);
    p.line(2,17,18,6,sea,2);
    p.line(3,17,18,7,jade);
  },
  mastery_monk_ascendant(p) {
    arc(p,11,11,10,.2,6,sea);
    arc(p,11,11,9,3.7,5.8,jade);
    fist(p);
    glint(p,5,6,3,jade);
    glint(p,18,16,3,jade);
  },
  ranger_poisoned_shots(p) {
    arrow(p,false,true);
    drop(p,17,18,true);
  },
  ranger_split_arrow(p) {
    arrow(p,true);
    arrow(p);
    p.box(10,10,3,3,lime);
  },
  ranger_piercing_shot(p) {
    arc(p,11,11,7,1.6,4.55,pine);
    arc(p,11,11,7,-.3,1.15,moss);
    arrow(p);
    glint(p,12,10,3,lime);
  },
  ranger_lingering_hunt(p) {
    arc(p,11,11,9,0,6.3,pine);
    arc(p,11,11,8,3,5.4,moss);
    p.line(11,5,11,11,ice,2);
    p.line(11,11,16,14,lime,2);
    p.line(4,20,11,13,gold);
    p.box(10,10,3,3,white);
  },
  ranger_venom_burst(p) {
    for (const [x,y] of [[2,3],[20,3],[2,19],[20,19]] as const) {
      p.line(11,11,x,y,pine,2);
      p.line(11,11,x,y,moss);
    }
    p.oval(11,11,5,5,moss);
    glint(p,11,11,9,lime);
    glint(p,11,11,3,white);
  },
  mastery_ranger_ascendant(p) {
    p.oval(11,10,9,8,pine);
    p.oval(11,9,8,7,moss);
    arc(p,11,10,7,3.5,5.4,lime);
    for (const s of [-1,1]) {
      p.oval(11+s*4,11,2,2,ink);
      p.line(11+s*5,8,11+s*2,10,lime);
      p.line(11+s*3,16,11+s*2,20,lime,2);
    }
    p.box(10,14,3,2,ink);
    glint(p,11,6,2,lime);
  },
};

const cache = new Map<string, string>();
export function masteryArt(id: string): string | undefined {
  const draw = techniques[id];
  if (!draw || !Object.prototype.hasOwnProperty.call(techniques,id)) return;
  let url = cache.get(id);
  if (!url) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    draw(brush(canvas.getContext("2d")!));
    url = canvas.toDataURL();
    cache.set(id,url);
  }
  return url;
}
