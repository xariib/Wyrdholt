import type { HeroClass } from "./gearSkins";
import { Pixels, type PixelPoint } from "./pixels";

// These cuts are drawn once on the same two-texel figure as the ordinary
// wardrobe. Shoulder and scarf are separate so a raised hand stays in front.
const colors = {
  warrior: ["#1e1932", "#342449", "#59334d", "#b65b33", "#f0ac48", "#ffe29a", "#fffde6"],
  mage: ["#121833", "#233061", "#315493", "#3f8ddd", "#82e4f8", "#ceddfa", "#f3ffff"],
  ranger: ["#12252c", "#184038", "#21685b", "#45a56f", "#9bd96c", "#eeefa0", "#ffffda"],
  monk: ["#26152b", "#4b152e", "#8d1d39", "#cc333e", "#ff8c51", "#ffda8b", "#fff8d8"],
} as const;

// Armament leads, the silk follows a beat later. Four breaths trail the
// eight swing keys. Folding the cloth prevents clipping after a fall.
const billow = [0, -3, 3, 8, 11, 8, 5, 2, 0, 2, 3, 1, 0];
export function regaliaTrain(ctx: CanvasRenderingContext2D, id: HeroClass, key: number, strike: boolean, folded: boolean) {
  const c = colors[id], lift = billow[key] ?? 0;
  const p = new Pixels(ctx, (x, y) => {
    const fall = Math.max(0, Math.min(1, (y-47)/38));
    const u = folded && x < 49 ? 49 - (49-x)*.29 : x - lift*fall*.54;
    return [u + (strike ? 3 : 0), y - fall*lift + (strike ? 1 : 0)];
  });
  const line = (col: number, x: number, y: number, u: number, v: number, w=1) => p.line(c[col]!,[x,y],[u,v],w);
  function trail(col: number, pts: PixelPoint[], w=1) {
    for(let i=1;i<pts.length;i++) p.line(c[col]!,pts[i-1]!,pts[i]!,w);
  }
  function gem(x: number, y: number, w: number, h: number, bright = 4) {
    p.poly(c[0], [[x-w-1,y],[x,y-h-2],[x+w+1,y],[x,y+h+2]]);
    p.poly(c[bright]!, [[x-w,y],[x,y-h],[x+w,y],[x,y+h]]);
    p.poly(c[2], [[x,y-h],[x+w,y],[x,y+h]]);
    line(6,x,y-h+1,x,y);
  }
  function glint(x: number, y: number, r: number) {
    line(4,x-r,y,x+r,y);
    line(4,x,y-r,x,y+r);
    line(6,x-1,y,x+1,y);
  }
  if (id === "warrior") {
    // Sunwheel. Three swallowtails and four banded, hammered pinions.
    p.poly(c[0],[[61,45],[55,105],[33,99],[28,105],[16,97],[22,92],[8,89],[17,84],[10,79],[25,64],[41,45]]);
    p.poly(c[1],[[52,46],[41,98],[28,101],[19,96],[27,91],[13,88],[21,84],[14,79],[27,64],[40,48]]);
    p.poly(c[2],[[44,49],[35,80],[18,87],[24,80],[18,79],[34,62]]);
    p.poly(c[3],[[46,60],[31,93],[21,97],[29,86]]);
    p.poly(c[3],[[48,71],[41,93],[31,98],[38,88]]);
    trail(4,[[35,58],[14,79],[21,84],[13,88],[26,91],[19,96],[28,101],[49,92]],2);
    trail(5,[[48,64],[28,91],[24,88],[29,83],[32,86]]);
    trail(6,[[26,88],[31,81],[29,76]]);
    for(let i=0;i<4;i++) {
      const x=18+i*4,y=29+i*10;
      p.poly(c[0],[[51,47+i*3],[42,60+i*2],[x+5,y+13],[x-3,y-3],[x+12,y+5]]);
      p.poly(c[3],[[47,49+i*3],[42,57+i*2],[x+6,y+11],[x,y],[x+13,y+8]]);
      p.poly(c[4],[[46,49+i*3],[x+6,y+8],[x,y],[x+9,y+6]]);
      line(6,x,y,x+9,y+6);
      line(4,x+2,y+5,x+6,y+11);
      line(2,x+7,y+10,41,56+i*2,2);
    }
    gem(31,53,4,6);
    line(5,18,79,31,66);
    line(3,18,77,32,63);
    glint(13+key%3,48-lift,2);
  } else if (id === "mage") {
    // A sky-blue velvet train with an astrolabe and a drifting silver crown.
    p.poly(c[0],[[57,42],[61,108],[40,103],[26,110],[32,97],[11,103],[26,83],[18,84],[26,73],[36,55]]);
    p.poly(c[1],[[53,45],[54,102],[40,99],[30,106],[35,93],[15,100],[32,79],[22,81],[30,73],[38,55]]);
    p.poly(c[2],[[48,46],[32,83],[19,96],[34,75],[24,80],[36,62]]);
    p.poly(c[3],[[48,47],[35,72],[29,76],[40,57]]);
    trail(4,[[41,50],[34,65],[21,82],[30,80],[14,101],[33,94],[29,107],[41,99],[49,103]]);
    trail(5,[[18,97],[33,88],[41,75],[38,96],[32,103]]);
    trail(4,[[27,60],[19,70],[25,84],[39,76],[40,64],[27,60]]);
    trail(3,[[18,66],[21,75],[33,78],[42,72]]);
    gem(28,71,5,10);
    for(const [x,y,h] of [[37,40,9],[26,44,7],[18,52,5]] as const) {
      gem(x, y-lift*.45-key%3, Math.round(h*.58),h);
      line(3,x,y+h+3,x+4,y+h+7);
    }
    glint(16,87-key%4,2);
    glint(27,71,3);
    trail(4,[[30,39],[41,45],[36,49],[32,47],[27,44]]);
  } else if (id === "ranger") {
    // The outer emerald primaries overlap the inner golden coverts.
    p.poly(c[0],[[58,42],[52,97],[39,90],[36,99],[24,93],[18,98],[22,82],[12,86],[23,68],[19,62],[38,45]]);
    p.poly(c[1],[[55,47],[47,91],[37,85],[34,96],[25,89],[21,93],[26,77],[17,82],[27,66],[23,62],[39,47]]);
    for(let i=0;i<5;i++) {
      const x=12+i*5, y=82+i*4;
      p.poly(c[0],[[43,49+i],[x+12,y-8],[x-2,y+2],[x+4,y-15],[35,56]]);
      p.poly(c[2],[[40,54+i],[x+11,y-10],[x,y],[x+6,y-15],[35,58]]);
      line(4,x,y,x+6,y-14,2);
      line(3,x+3,y-5,40,56+i);
      line(5,x+1,y-2,x+5,y-7);
    }
    for(let i=0;i<4;i++) {
      const x=20+i*4, y=59-i*9;
      p.poly(c[0],[[47,47],[39,58],[x+3,y+8],[x-4,y-3],[31,y-2]]);
      p.poly(c[3],[[45,49],[40,54],[x+5,y+6],[x,y],[29,y]]);
      line(5,x,y,43,52);
      line(4,x+2,y+2,41,53);
      line(2,x+6,y+5,41,55,2);
    }
    trail(6,[[28,57],[29,65],[33,60],[29,74]]);
    trail(5,[[26,59],[29,66],[22,66]]);
    glint(13,59-key%4,2);
    for (let i=0;i<3;i++) gem(34+i*3,59+i*4,2,2);
    glint(32,87-lift*.4,2);
  } else {
    // Prayer knots. A weighted bead strand pulls against two free ribbons.
    trail(0,[[53,41],[30,42],[18,37],[16,47],[25,52],[46,49]],3);
    trail(3,[[53,41],[30,42],[18,37],[16,47],[25,52],[46,49]]);
    p.poly(c[0],[[62,44],[48,65],[33,68],[21,63],[10,66],[17,60],[11,54],[27,51],[37,53],[51,42]]);
    p.poly(c[2],[[51,46],[45,61],[34,65],[23,60],[15,62],[19,60],[15,56],[28,54],[38,55]]);
    p.poly(c[4],[[53,45],[37,59],[22,56],[16,59],[18,55],[26,54],[37,56]]);
    trail(5,[[51,49],[38,61],[33,62],[25,60],[19,60]]);
    p.poly(c[0],[[55,43],[46,75],[28,91],[28,101],[21,94],[10,97],[17,80],[34,70],[40,48]]);
    p.poly(c[2],[[51,47],[44,73],[25,91],[26,97],[21,91],[14,94],[19,82],[36,71],[42,50]]);
    p.poly(c[3],[[46,51],[39,73],[20,85],[14,94],[19,82],[36,71]]);
    trail(4,[[51,49],[39,74],[20,86],[15,94]],2);
    trail(5,[[46,59],[40,76],[27,87],[27,94]]);
    trail(6,[[37,71],[31,79],[33,73],[24,80],[29,80]]);
    for (let i=0;i<=10;i++) {
      const x=47-i*3, y=43-Math.round(Math.sin(i*.31)*11)+Math.round(lift*i/14);
      gem(x,y,i%3===0?3:2,i%3===0?3:2);
      if(i===10) {
        line(4,x,y+3,x-3,y+9,2);
        line(6,x,y+3,x-2,y+7);
      }
    }
    glint(12,75-key%4,2);
    line(6,23,56,31,57);
    line(5,30,57,27,60);
  }
}

export function regaliaClasp(ctx: CanvasRenderingContext2D, id: HeroClass, strike: boolean) {
  const c = colors[id], p = new Pixels(ctx, (x,y)=>[x + (strike ? 3 : 0), y + (strike ? 2 : 0)]);
  const w = id === "warrior" ? 11 : id === "monk" ? 6 : 8;
  p.poly(c[0], [[52-w,48],[49,40],[59,42],[62,50],[53,57],[50-w,54]]);
  p.poly(c[3], [[53-w,48],[50,41],[58,43],[60,49],[53,55],[52-w,53]]);
  p.poly(c[1], [[51,43],[59,47],[56,53],[49,53],[48,47]]);
  p.line(c[5],[53-w,48],[50,41],2);
  p.line(c[4],[50,41],[58,43],2);
  p.line(c[4],[52-w,52],[53,55]);
  p.line(c[5],[53,55],[59,51]);
  p.poly(c[4], [[48,48],[52,43],[57,48],[52,53]]);
  p.poly(c[2], [[52,43],[57,48],[52,53]]);
  if (id === "warrior") {
    // Layer each sun pinion with a brass lip.
    for(let i=0;i<3;i++) {
      const x=34+i*2, y=42+i*5;
      p.poly(c[0],[[x,y],[46,46+i*3],[50,52+i*2],[x+5,y+5]]);
      p.line(c[4],[x,y],[46,47+i*3],2);
      p.line(c[6],[x,y],[46,47+i*3]);
    }
    p.line(c[6],[52,44],[52,51]);
    p.line(c[5],[50,47],[54,47]);
  } else if (id === "ranger") {
    p.line(c[6],[51,45],[52,52]);
    p.line(c[6],[52,48],[55,45]);
    p.line(c[6],[51,49],[49,47]);
  } else if (id === "mage") {
    p.poly(c[5],[[47,48],[50,47],[52,42],[54,47],[58,48],[54,49],[52,54],[50,49]]);
    p.rect(c[6],51,47,3,3);
  } else {
    p.line(c[6],[50,47],[52,45]);
    p.line(c[6],[52,45],[54,47]);
    p.line(c[6],[54,47],[52,50]);
    p.line(c[6],[52,50],[50,47]);
  }
}
