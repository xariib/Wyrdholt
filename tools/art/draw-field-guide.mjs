// Native drawings for the parts of the field guide that surround live sprites.
// Run with --ship to replace the packaged PNGs. The default writes a proof.
import { mkdirSync } from "node:fs";
import { mix, raster } from "./pixel-raster.mjs";

const dir = process.argv.includes("--ship") ? "apps/mobile/public/art/field-guide/" : "artifacts/field-guide/";
mkdirSync(dir, { recursive: true });

function dice(seed) {
  return n => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) % n;
}

// Seen from the road above Greenfields. Keep the sky low in contrast so the
// treeline and window lights survive even the shortest crop above the tabs.
function valley() {
  const art = raster(216, 92);
  const { rect, pixel, oval, line, poly } = art;
  const rand = dice(1647);
  const ink = 0x0d191f, pine = 0x16282d, eave = 0x17232b, slate = 0x273b42;
  const amber = 0xd19259, lamp = 0xf3cb81;
  for (let y = 0; y < 62; y++) {
    const t = Math.floor(y / 3) * 3 / 60;
    rect(0, y, 216, 1, mix(0x152329, 0x62827d, t * t));
  }
  for (let i = 0; i < 48; i++) pixel(rand(216), rand(37), rand(4) ? 0x547274 : 0x9cad98);
  oval(143, 30, 11, 11, 0x466160);
  oval(143, 30, 9, 9, 0xb5b694);
  oval(145, 28, 8, 8, 0x30474d);
  for (let i = 0; i < 27; i++) {
    const x = rand(216), y = 30 + rand(16);
    rect(x, y, 8 + rand(24), 1, 0x415b5e);
    rect(x + 5, y - 1, 3 + rand(11), 1, 0x415b5e);
  }
  for (const [x, y, w] of [[15,27,42],[41,34,37],[98,40,47],[117,35,34],[181,32,49],[209,20,45]]) {
    poly(0x31494f, x-w,62, x-w*.3,y+8, x,y, x+w*.4,y+11, x+w,62);
    poly(0x446161, x,y, x+w*.4,y+11, x+w,62, x+5,y+11, x+6,y+9);
    line(x-4,y+4, x,y, 0x66827a);
    line(x,y, x+6,y+5, 0x81a092);
  }
  function fir(x, y, h, color, rim) {
    rect(x,y-h,1,h,color);
    for (let i = 3; i < h; i += 2) {
      const b = Math.floor(i*.24) + rand(2);
      line(x,y-h+i-2, x-b,y-h+i, color,2);
      line(x,y-h+i-2, x+b-1,y-h+i, color,2);
      if (rand(3)) line(x+1,y-h+i-2, x+b,y-h+i, rim);
    }
  }
  for (let x = 0; x < 216; x++) {
    const y = Math.round(54 + 4*Math.sin(x*.066)) + rand(3);
    rect(x,y,1,62-y,slate);
    if (rand(4) === 0) fir(x, y+1, 3+rand(8), slate, slate);
  }
  rect(0,62,216,30,0x344f54);
  for (let i = 0; i < 122; i++) {
    const x = rand(216), y = 62 + rand(28);
    rect(x,y,1+rand(9),1,Math.abs(143-x) < rand(18) ? 0x7d9482 : rand(2) ? 0x263e48 : 0x466166);
  }
  // Tapered stone mill with a timber gallery, spokes and linen sails.
  poly(eave, 51,69,55,41,61,41,66,69);
  poly(0x435758, 59,44,61,44,65,66,60,66);
  poly(ink, 51,42,58,33,65,42);
  line(59,34,64,41,0x89876a);
  for (const [u,v] of [[15,-10],[10,15],[-15,10],[-10,-15]]) {
    const sail = (t,w) => [58+u*t-v*w, 40+v*t+u*w];
    poly(0x243239,...sail(.31,0),...sail(.96,0),...sail(.96,.22),...sail(.32,.11));
    for (let i = 4; i <= 10; i += 2) line(...sail(i/10,0), ...sail(i/10,.19), 0x586463);
    line(58,40,58+u,40+v,ink);
  }
  rect(57,39,3,3,0x966742);
  pixel(58,40,lamp);
  rect(56,50,2,4,amber);
  rect(56,51,1,2,lamp);
  rect(50,56,17,2,ink);
  rect(50,55,17,1,0x766849);
  for (let i=0;i<5;i++) rect(50+4*i,53,1,3,eave);
  poly(pine,0,45,33,61,57,63,78,66,98,71,0,78);
  poly(pine,216,46,184,60,156,64,121,68,215,73);
  for (const [x,y,w] of [[37,67,7],[70,69,9],[84,71,5],[176,64,7],[160,67,4],[191,63,9]]) {
    rect(x-w,y-5,w*2,6,eave);
    rect(x+2,y-9,2,6,ink);
    poly(ink,x-w-2,y-4,x-w+3,y-10,x+3,y-10,x+w+1,y-4);
    line(x-w-2,y-4,x-w+3,y-10,0x727965);
    rect(x-w+1,y-3,2,2,amber);
    pixel(x-w+1,y-3,lamp);
    rect(x+1,y-3,1,2,amber);
    rect(x-w+1,y+1,2,1,0x8c694d);
  }
  for (const side of [0,215]) for (let i=0;i<38;i++) {
    const d = rand(47), x = Math.abs(side-d);
    fir(x,79,Math.floor((50-d)*.75) + rand(14),pine,slate);
  }
  poly(ink,0,57,21,65,53,73,71,73,98,85,138,88,179,73,216,58,216,92,0,92);
  for (const side of [0,215]) for (let i=0;i<30;i++) {
    const d = rand(67);
    fir(Math.abs(side-d),90,Math.round((70-d)*.72)+rand(14),ink,pine);
  }
  for (let i=0;i<56;i++) {
    const x = rand(216), y = 76+rand(16);
    if (art.at(x,y) >>> 8 === ink) rect(x,y,rand(6)+1,1,pine);
  }
  art.save(dir + "millpond.png");
}

// Nine-slice strapwork. Its center and the gaps between fittings stay clear.
function fittings() {
  const art = raster(30, 30);
  for (const u of [1,-1]) for (const v of [1,-1]) {
    const x = u === 1 ? 0 : 29, y = v === 1 ? 0 : 29;
    const pin = (i,j,c) => art.pixel(x+u*i,y+v*j,c);
    for (const flip of [true,false]) {
      const colors = [0x11181d,0x684a35,0xa67d4c,0xe0b874,0xffdea1];
      const rows = [
        "3333333222221", "244322211111", "2311110", "221.12", "22113",
        "2212", "210", "21", "21", "21", "21", "1",
      ];
      rows.forEach((row,j) => [...row].forEach((n,i) => {
        if (n !== "." && i >= j) pin(flip ? j : i,flip ? i : j, colors[n]);
      }));
    }
    pin(3,3,0x302a2a); pin(4,4,0xf5c775);
    pin(6,2,0xb18a54); pin(2,6,0xb18a54);
    pin(13,0,0xdfb66f); pin(0,13,0xdfb66f);
  }
  art.save(dir + "fittings.png");
}

// The plinth sits behind the dressed figure. Perspective joints follow the
// existing foot line. Broad faces and a chipped lip replace the flat strip.
function plinth() {
  const art = raster(192, 22);
  const { rect, line, pixel } = art;
  const rand = dice(9603);
  rect(0,0,192,22,0x171f23);
  for (const [y,h,offset] of [[0,5,11],[5,9,0]]) {
    for (let x=-14+offset; x<204; x+=31) {
      const tone = mix(0x37423f,0x777865,rand(5)*.045 + (1-Math.abs(x-79)/120)*.68);
      const tilt = Math.round((x-96)/16);
      for (let j=0;j<h-1;j++) rect(x+Math.round(tilt*j/h),y+j,30+Math.round(j/h*2),1,tone);
      line(x+2,y,x+22,y,0x82826c);
      for (let i=0;i<8;i++) rect(x+rand(27),y+rand(h-1),2+rand(5),1,mix(tone,0x272b2c,rand(4)*.085));
      line(x+tilt,y+h-2,x+tilt+29,y+h-2,0x9b9478);
      rect(x+tilt+1,y+h-2,rand(5)+1,1,0x40473f);
      pixel(x+tilt+1,y+h-3,0x323d38);
      if (y === 5) {
        rect(x+tilt+1,14,32,5,0x353c3a);
        rect(x+tilt+2,14,29,1,0x565c50);
        rect(x+tilt+14,16,5,1,0x68523e);
        rect(x+tilt+16,15,1,3,0xa18553);
        rect(x+tilt+4,20,27,1,0x50574a);
      }
    }
  }
  art.save(dir + "plinth.png");
}

valley();
fittings();
plinth();
