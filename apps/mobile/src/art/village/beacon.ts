import { brass, brick, gilt, ink, light, slate, timber, type Brush } from "./ink";

// Drawn at the same grid in the village and along the ridge. Each new light
// occupies its own brazier, so the tier stays legible without color.
export function beacon(p: Brush, lights: number) {
  const { box, oval, line } = p;
  for (const side of [-1, 1]) {
    const x = 12 * side;
    line(0, -11, x, 0, ink, 3);
    line(0, -12, x, -1, brass);
    box(x - 3, -3, 8, 4, ink);
    box(x - 2, -3, 6, 2, "#7b716a");
    line(0, -8, x, -15, ink, 3);
    line(0, -8, x, -15, timber, 2);
    line(0, -8, x, -15, brass);
  }
  for (let i = 0; i < 5; i++) {
    const w = 8 - i;
    const y = -3 - i * 4;
    box(-w, y, w * 2 + 1, 4, ink);
    box(1-w, y, w, 3, "#747375");
    box(2, y, w-2, 3, slate);
    box(1-w, y, w, 1, "#aea493");
    box(i % 2 ? -2 : -4, y, 1, 3, "#43404b");
  }
  box(-2,-6,5,7,ink);
  box(-1,-7,3,7,timber);
  box(-1,-13,3,4,ink);
  box(0,-12,1,2,lights ? gilt : "#809590");
  function brazier(x: number, y: number, burning: boolean, size: number) {
    oval(x, y, size, 3, ink);
    oval(x, y, size-1, 2, brick);
    box(x-size-1,y-2,2*size+3,2,ink);
    box(x-size,y-2,2*size+1,1,brass);
    box(x-size+1,y-1,size,1,gilt);
    if (!burning) return;
    p.glow(x,y-5,14,"#fe902678");
    for (let i=0;i<size+3;i++) {
      const w = Math.max(0,Math.floor((size+1-i)*.51));
      const u = x + (i>size ? 2 : i>3 ? 1 : 0);
      box(u-w,y-3-i,w*2+1,1,"#e76230");
      if (w) box(u-w+1,y-3-i,w*2-1,1,i<3 ? light : gilt);
    }
    box(x-3,y-10,1,2,gilt);
    box(x+3,y-size-8,1,1,light);
  }
  brazier(-12,-15,lights>=2,4);
  brazier(12,-15,lights>=3,4);
  brazier(0,-21,lights>=1,7);
}
