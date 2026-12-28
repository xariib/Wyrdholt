import { brass, brick, gilt, ink, jade, light, scatter, slate, timber, type Brush, type VillagePlace } from "./ink";
import { crown } from "./forest";

const tile = ["#4c2832", "#813737", "#b94f3b", "#e97f4b"] as const;
const blue = ["#242638", "#32435b", "#486382", "#78a6af"] as const;
const copper = ["#143038", "#205456", "#327e75", "#7bb49a"] as const;
const amber = "#ff9c40", coal = "#a3372c", steel = "#a9b5b4", chalk = "#dfd2ad";

// All buildings use a local origin at the front step. The east wall and
// receding roof planes are in shade. Each course has staggered joints.
function gable(p: Brush, x: number, y: number, width: number, height: number, depth: number, colors: readonly string[]) {
  const { box, line } = p;
  const [shadow, shade, main, rim] = colors;
  const rand = scatter(431 + x);
  for (let i = 0; i < height; i++) {
    const dx = Math.round(width * i / height);
    const v = y + i - height;
    box(x - dx, v, 2 * dx + depth + 1, 1, i % 4 ? main! : shade!);
    box(x - dx + 2, v, Math.max(0, 2 * dx - 3), 1, i > 5 ? "#aa7449" : brick);
    if (i > 6 && i % 3 === 1) box(x - dx + 2, v, dx * 2 - 3, 1, timber);
    for (let j = 0; j < depth; j += 5) {
      const u = x + dx + j + (Math.floor(i / 4) % 2 ? 2 : 0);
      if (i % 4 === 3) box(u - 1, v, 4, 1, rand(2) ? rim! : main!);
      else if (i % 4) box(u, v, 1, 1, shade!);
    }
  }
  box(x + width, y, depth + 2, 2, shadow!);
  box(x + width, y, depth + 1, 1, shade!);
  for (const s of [-1, 1]) {
    const end = x + s * width;
    line(x - 1, y - height, end - 2, y + 1, ink, 4);
    line(x - 1, y - height - 1, end - 2, y, shadow!, 3);
    line(x, y - height - 1, end - 1, y, s === -1 ? rim! : main!, 2);
    box(end - 2, y - 1, 4, 1, s === -1 ? chalk : brass);
  }
  box(x, y - height - 1, depth + 1, 2, shade!);
  box(x - 1, y - height - 1, depth + 2, 1, rim!);
  box(x - 1, y - height - 2, 2, 3, brass);
}

function post({ box }: Brush, x: number, y: number, height: number) {
  box(x - 1, y, 4, height, ink);
  box(x, y, 2, height - 1, timber);
  box(x, y, 1, height - 2, brass);
  box(x - 1, y + 2, 4, 1, slate);
  box(x - 1, y, 3, 1, chalk);
  box(x - 1, y + height - 4, 4, 2, slate);
}

function window(p: Brush, x: number, y: number, width = 4) {
  const { box } = p;
  box(x - 1, y - 1, width + 2, 8, ink);
  box(x, y, width, 6, "#e56f28");
  box(x, y + 1, width - 1, 4, "#ffe18d");
  box(x + Math.floor(width / 2), y, 1, 6, timber);
  box(x, y + 2, width, 1, timber);
  box(x - 2, y + 6, width + 4, 1, brass);
}

function cottage(p: Brush, roof: readonly string[]) {
  const { box, line } = p;
  box(-17, -15, 35, 16, ink);
  box(-16, -14, 21, 12, "#d5a469");
  box(6, -13, 11, 12, "#734442");
  for (const x of [-16, -6, 5, 16]) post(p, x, -14, 15);
  gable(p, -5, -12, 13, 13, 11, roof);
  line(-14, -12, -6, -17, timber, 2);
  line(2, -12, -6, -17, timber, 2);
  box(-15, -13, 19, 2, timber);
  box(-9, -10, 8, 11, ink);
  box(-8, -9, 6, 9, timber);
  box(-8, -8, 1, 8, brass);
  box(-5, -7, 2, 2, amber);
  box(-4, -4, 1, 1, gilt);
  box(-10, 0, 11, 1, "#928477");
  box(-12, 1, 14, 1, "#50434a");
  for (const x of [-14, 0, 9]) window(p, x, -10);
}

function flag({ line, box }: Brush, x: number, y: number, green: boolean) {
  box(x, y, 1, 18, timber);
  box(x, y - 1, 1, 2, gilt);
  for (let j = 0; j < 11; j++) {
    const top = y + 1 + Math.round(1.2 * Math.sin(j * .6));
    const h = 7 - Math.max(0, j - 6);
    box(x + j + 1, top, 1, h, green ? "#16744d" : "#973743");
    box(x + j + 1, top, 1, 1, green ? "#89d56f" : "#f68c55");
    box(x + j + 1, top + h, 1, 1, ink);
  }
  line(x + 2, y + 6, x + 6, y + 3, light);
  box(x + 3, y + 4, 2, 1, light);
}

function hall(p: Brush, level: number) {
  const { box, oval, line } = p;
  for (const s of [-1, 1]) {
    const x = 14 * s;
    box(x - 4, -15, 9, 16, ink);
    box(x - 3, -15, 6, 15, "#72666a");
    box(x - 4, -16, 8, 2, "#c8bc90");
    for (let i = 0; i < 3; i++) box(x - 3, -12 + i * 4, 6, 1, slate);
    box(x - 2, -9, 4, 7, "#7d3035");
    box(x - 1, -8, 2, 4, gilt);
    if (level > 1) {
      box(x - 5, -17, 10, 2, "#494659");
      for (let i = 0; i < 3; i++) box(x - 5 + i * 4, -20, 2, 3, "#867c79");
    }
  }
  box(-12, -13, 24, 14, ink);
  box(-10, -12, 20, 11, slate);
  for (const s of [-1, 1]) post(p, s * 9, -15, 16);
  gable(p, -1, -13, 13, 10, 3, blue);
  // Raised cup, two antler handles and its gold plinth.
  for (const s of [-1, 1]) {
    line(s * 2, -6, s * 6, -9, gilt);
    line(s * 6, -9, s * 6, -12, gilt);
    box(s * 5 - 1, -12, 3, 1, light);
  }
  oval(0, -9, 3, 3, "#ce763a");
  box(-3, -12, 7, 3, gilt);
  box(-4, -12, 9, 1, light);
  box(-2, -11, 1, 4, light);
  box(-1, -7, 2, 5, gilt);
  box(-4, -3, 8, 2, brass);
  box(-3, -3, 6, 1, light);
  if (level >= 3) {
    box(-8, -30, 17, 16, ink);
    for (const s of [-1, 1]) post(p, s * 7, -30, 16);
    gable(p, 0, -29, 10, 6, 2, tile);
    oval(0, -23, 4, 4, brass);
    box(-4, -23, 9, 5, "#b56738");
    box(-5, -20, 11, 2, "#c88c42");
    box(-6, -19, 13, 1, gilt);
    box(-3, -24, 2, 5, "#ffd172");
    box(-2, -26, 3, 1, light);
    box(-1, -17, 3, 2, brass);
  }
}

function clanHouse(p: Brush, level: number) {
  const { oval, box, line } = p;
  if (level >= 2) flag(p, 7, -32, false);
  cottage(p, blue);
  for (const s of [-1, 1]) {
    line(-5 + s * 4, -18, -5 + s * 10, -25, ink, 2);
    line(-5 + s * 4, -19, -5 + s * 10, -26, chalk);
    box(-6 + s * 10, -26, 3, 2, steel);
    box(-6 + s * 10, -27, 3, 1, light);
    box(s * 16, -11, 4, 9, "#a63638");
    box(s * 16, -11, 4, 1, gilt);
    box(s * 16 + 1, -8, 2, 3, gilt);
  }
  oval(-5, -16, 4, 4, ink);
  oval(-5, -16, 3, 3, gilt);
  oval(-5, -16, 2, 2, "#8c3742");
  box(-5, -17, 1, 3, light);
}

function refuge(p: Brush, level: number) {
  const { box, line, oval } = p;
  for (const s of [-1, 1]) {
    line(-1, -4, s * 12 - 2, -20, timber, 5);
    line(-1, -5, s * 12 - 2, -20, brass, 2);
    crown(p, s * 12, -18, 8, s === -1);
  }
  crown(p, -1, -24, 9, true);
  oval(-1, -4, 12, 10, "#354d37");
  oval(0, -3, 8, 9, timber);
  oval(0, -3, 6, 7, ink);
  box(-12, -2, 24, 6, "#42603b");
  // A sleeping russet fox in the hollow.
  oval(2, -3, 6, 3, "#bc4c35");
  oval(-2, -4, 4, 3, "#e7803e");
  for (const u of [-5, 0]) {
    box(u, -9, 2, 4, "#e7803e");
    box(u, -9, 1, 1, ink);
    box(u, -5, 2, 1, ink);
  }
  oval(-2, -3, 2, 1, chalk);
  box(-2, -4, 1, 1, ink);
  line(7, -3, 12, -6, "#cf5e35", 2);
  line(11, -6, 13, -8, light, 2);
  for (const s of [-1, 1]) {
    box(s > 0 ? 11 : -20, -3, 11, 2, timber);
    for (let i = 0; i < 3; i++) post(p, s * (11 + i * 4), -5 + i % 2, 7);
    if (level >= 2) {
      line(s * 2, -11, s * 8, -17, chalk, 2);
      line(s * 2, -11, s * 4, -18, light);
      box(s * 8, -20, 1, 4, light);
    }
  }
}

function alchemy(p: Brush, level: number) {
  const { box, line, oval } = p;
  // A round, copper-tiled tower with a crooked cap.
  oval(-2, -9, 12, 11, ink);
  box(-14, -15, 25, 16, ink);
  box(-12, -15, 21, 14, "#997765");
  box(3, -15, 6, 14, "#604954");
  for (let y = -11; y < -1; y += 3) box(-11, y, 18, 1, "#785653");
  const height = level >= 4 ? 18 : 13;
  for (let i = 0; i < height; i++) {
    const r = Math.round(2 + 14 * (i / height) ** 1.4);
    const x = Math.round(-2 + (height - i) ** 2 / 38);
    const y = -12 - height + i;
    box(x - r, y, r * 2 + 1, 2, ink);
    box(x - r + 1, y, r * 2 - 1, 1, i % 4 ? copper[1] : copper[0]);
    box(x - r + 1, y, r - 1, 1, i % 4 ? copper[2] : copper[3]);
  }
  box(-18, -13, 32, 2, slate);
  box(-17, -13, 30, 1, jade);
  oval(-4, -6, 6, 6, "#23545a");
  box(-6, -13, 5, 6, ink);
  box(-5, -12, 3, 7, "#7dc1b8");
  oval(-4, -5, 4, 4, "#34a680");
  box(-8, -7, 9, 1, "#a6f37f");
  box(-7, -6, 2, 3, "#d8ffc5");
  box(-6, -13, 5, 1, brass);
  box(-4, -4, 1, 1, light);
  window(p, 3, -10);
  box(9, -4, 13, 2, timber);
  for (let i = 0; i < 3; i++) {
    const x = 11 + i * 4;
    line(x, -8 - i % 2, x, -5, chalk);
    oval(x, -6, 1, 1, ["#bc87f1", "#fb8466", jade][i]!);
    box(x, -7, 1, 1, light);
  }
}

function training(p: Brush, level: number) {
  const { box, oval, line } = p;
  for (const x of [-17, -12, -7, -2, 3, 8, 13, 18]) {
    const top = level >= 1 ? -17 - Math.abs(x) % 4 : -7;
    post(p, x, top, -top - 2);
    if (level >= 1) box(x, top - 2, 2, 2, brass);
  }
  if (level >= 1) box(-18, -15, 38, 2, timber);
  for (const s of [-1, 1]) {
    line(-8, -12, -8 + s * 6, 0, ink, 3);
    line(-8, -12, -8 + s * 6, 0, brass);
  }
  for (const [radius, color] of [[10, ink], [9, brass], [8, chalk], [6, coal], [4, light], [2, coal]] as const) {
    oval(-7, -13, radius, radius, color);
  }
  line(-7, -13, -18, -24, ink, 2);
  line(-7, -13, -18, -24, steel);
  box(-20, -26, 3, 3, tile[3]);
  post(p, 11, -19, 20);
  box(3, -14, 17, 3, ink);
  box(3, -14, 17, 1, brass);
  box(8, -13, 8, 8, tile[1]);
  box(9, -12, 5, 6, tile[2]);
  oval(11, -18, 4, 3, brass);
  box(6, -20, 12, 2, slate);
  box(8, -22, 8, 2, steel);
  box(10, -17, 1, 1, ink);
  box(13, -17, 1, 1, ink);
}

function smith(p: Brush, level: number) {
  const { box, line, oval } = p;
  if (!level) {
    // A smith's wagon, striped cloth, iron wheels and a rack of tongs.
    box(-18, -9, 32, 6, timber);
    box(-18, -9, 32, 1, brass);
    for (const x of [-13, 8]) {
      oval(x, -3, 5, 5, ink);
      oval(x, -3, 4, 4, brass);
      oval(x, -3, 3, 3, timber);
      line(x - 2, -5, x + 2, -1, chalk);
      line(x - 2, -1, x + 2, -5, chalk);
    }
    for (const x of [-16, 12]) post(p, x, -18, 13);
    for (let i = 0; i < 8; i++) {
      const x = -18 + i * 4;
      const y = -21 + Math.round(4 * ((i - 3.5) / 4) ** 2);
      box(x, y, 4, -y - 12, i % 2 ? "#e4c487" : "#ba4c3b");
      oval(x + 1, -13, 2, 1, i % 2 ? "#c28858" : "#7c3336");
    }
    for (let i = 0; i < 4; i++) box(-12 + i * 4, -12, 1, 4, steel);
  } else {
    box(-18, -12, 37, 13, ink);
    gable(p, -7, -13, 12, 9, 13, tile);
    box(2, -27, 12, 27, ink);
    box(3, -26, 10, 25, "#824943");
    box(10, -27, 3, 26, timber);
    box(1, -29, 14, 4, "#4e3540");
    box(1, -29, 14, 1, chalk);
    for (let i = 0; i < 6; i++) {
      box(3, -25 + i * 3, 10, 1, "#533239");
      box(4 + i % 2 * 4, -24 + i * 3, 3, 1, "#c77852");
    }
    post(p, -17, -14, 15);
    post(p, 17, -12, 13);
    for (let i = 0; i < 3; i++) {
      line(-13 + i * 4, -11, -11 + i * 4, -4, steel);
      box(-14 + i * 4, -10, 4, 1, brass);
    }
    oval(7, -6, 6, 6, brick);
    oval(7, -5, 5, 5, ink);
    box(2, -6, 11, 6, coal);
    box(0, -1, 15, 2, brass);
    box(3, -2, 10, 1, amber);
  }
  // Anvil and hammer on a cut oak block.
  box(-14, -5, 12, 7, timber);
  box(-13, -4, 3, 5, brass);
  box(-13, -7, 10, 2, steel);
  box(-11, -10, 7, 4, "#58657a");
  box(-15, -11, 14, 3, "#84979f");
  box(-16, -12, 16, 1, "#d4e4dc");
  line(-3, -12, -9, -19, brass, 2);
  line(-12, -16, -7, -21, ink, 4);
  line(-12, -16, -7, -21, steel, 2);
  // Brann at the workbench, rolled sleeves and a forked copper beard.
  const u = level ? -18 : 16;
  oval(u, -1, 5, 1, ink);
  box(u - 3, -9, 7, 9, ink);
  box(u - 2, -8, 5, 6, "#75423b");
  box(u - 2, -4, 5, 1, brass);
  box(u - 4, -10, 9, 3, "#be6b46");
  box(u - 3, -12, 7, 4, ink);
  box(u - 3, -12, 6, 3, "#e29c68");
  box(u - 3, -13, 6, 1, chalk);
  box(u - 3, -9, 6, 3, "#943f29");
  box(u - 2, -8, 1, 3, "#e57c39");
  box(u, -8, 1, 3, "#e57c39");
  box(u - 2, -11, 1, 1, ink);
  box(u + 1, -11, 1, 1, ink);
  box(u - 1, -3, 1, 3, ink);
}

function board(p: Brush, level: number) {
  const { box, line } = p;
  if (level >= 2) {
    flag(p, 11, -31, true);
    flag(p, -17, -29, true);
  }
  for (const x of [-16, 13]) post(p, x, -20, 22);
  box(-15, -17, 29, 14, ink);
  for (let i = 0; i < 4; i++) box(-14, -16 + i * 3, 27, 2, brick);
  for (let i = 0; i < 3; i++) {
    const x = -12 + i * 8, y = -14 + i % 2;
    box(x + 1, y + 1, 7, 9, timber);
    box(x, y, 7, 8, i % 2 ? "#eebc69" : chalk);
    box(x + 3, y, 1, 1, ink);
    box(x + 1, y + 2, 5, 1, brick);
    box(x + 1, y + 4, 3, 1, brick);
    box(x + 4, y + 6, 2, 2, coal);
  }
  for (let i = 0; i < 5; i++) box(-15 - i, -22 + i, 29 + i * 2, 1, i % 2 ? copper[2] : copper[1]);
  box(-20, -17, 39, 2, ink);
  box(-19, -18, 37, 1, copper[3]);
  line(-20, -1, -12, -9, "#526473", 2);
  line(-20, -1, -12, -9, steel);
  line(-22, -6, -17, -1, gilt);
}

function inn(p: Brush, level: number) {
  const { box, line, oval } = p;
  box(7, -27, 6, 19, timber);
  box(6, -27, 8, 2, brick);
  box(7, -24, 3, 4, "#bc6c4a");
  cottage(p, tile);
  window(p, -7, -20);
  if (level >= 5) flag(p, -5, -34, false);
  box(-23, -15, 11, 2, timber);
  line(-21, -13, -21, -10, gilt);
  oval(-21, -8, 5, 5, ink);
  oval(-21, -8, 4, 4, "#66392d");
  box(-23, -10, 4, 6, amber);
  box(-19, -9, 2, 3, gilt);
  box(-24, -11, 6, 2, light);
  box(-22, -10, 1, 5, light);
  oval(16, -2, 4, 4, timber);
  for (const y of [-5, -2, 0]) box(13, y, 7, 1, brass);
}

function yard(p: Brush, id: VillagePlace, level: number) {
  const { box, line, oval } = p;
  if (id === "trophy" || id === "clan" || id === "tavern") {
    // Two recessed wings support the main gable.
    for (const s of [-1, 1]) {
      const x = s * 18;
      box(x - 6, -16, 13, 15, ink);
      box(x - 5, -12, 11, 10, brick);
      gable(p, x - 1, -13, 7, 7, 3, id === "tavern" ? tile : blue);
      window(p, x + (s === 1 ? 1 : -4), -11, 3);
      if (id === "trophy" && level >= 3) flag(p, x, -29, false);
    }
  } else if (id === "guild" || id === "smith" && level > 0) {
    box(-21, -19, 42, 16, timber);
    for (const x of [-21, -10, 0, 10, 20]) post(p, x, -23, 23);
    gable(p, -5, -21, 17, 9, 13, id === "guild" ? copper : tile);
    if (id === "guild") {
      box(-7, -28, 4, 6, gilt);
      box(-6, -27, 2, 4, "#2c7150");
    }
  } else if (id === "training") {
    for (const x of [-19, -13, -7, -1, 5, 11, 17, 23]) {
      line(x - 2, -29, x - 2, -12, timber, 3);
      box(x - 2, -29, 1, 12, brass);
      box(x - 1, -31, 1, 2, steel);
    }
    box(-21, -24, 45, 3, timber);
    box(-21, -24, 45, 1, brass);
  } else if (id === "alchemy") {
    box(-23, -12, 44, 9, timber);
    for (let i = 0; i < 10; i++) {
      const x = -22 + i * 5, y = -14 - i % 3;
      oval(x, y, 4, 3, "#496343");
      box(x, y - 4, 1, 4, "#9aab6b");
      oval(x + 1, y - 4, 1, 1, i % 2 ? "#ac85dc" : "#efd990");
    }
    gable(p, 14, -15, 7, 8, 2, copper);
  } else if (id === "sanctuary") {
    for (const side of [-1, 1]) {
      line(0, -16, 12 * side, -31, timber, 4);
      crown(p, side * 13, -28, 10, side < 0);
    }
    crown(p, 1, -34, 9);
  }
}

export function paintPlace(p: Brush, id: VillagePlace, x: number, y: number, level: number, spacious: boolean) {
  p.ctx.save();
  p.ctx.translate(x, y);
  p.oval(2, 1, 21, 4, "#22212da3");
  p.oval(0, 0, 18, 3, "#1c2030");
  if (spacious) yard(p, id, level);
  switch (id) {
    case "trophy": hall(p, level); break;
    case "clan": clanHouse(p, level); break;
    case "sanctuary": refuge(p, level); break;
    case "alchemy": alchemy(p, level); break;
    case "training": training(p, level); break;
    case "smith": smith(p, level); break;
    case "guild": board(p, level); break;
    case "tavern": inn(p, level); break;
  }
  p.ctx.restore();
}
