import type { PixelInk } from "./pixelInk";

/** Small, pixel-snapped accents. All timing comes from combat playback, never simulation. */
export type AttackStyle = "fist" | "slash" | "palm" | "arcane" | "arrow" | "fang" | "venom" | "fire" | "earth";
export type EffectPoint = readonly [number, number];

export function attackStyle(sprite: string): AttackStyle {
  switch (sprite) {
    case "white_silence_boss": return "arrow";
    case "forgotten_watch_boss": case "broken_crown_boss":
    case "white_silence_guard": case "drowned_lanterns_guard": case "mirror_kingdom_guard": return "slash";
    case "silent_kiln_boss": case "silent_kiln_scout": case "silent_kiln_guard": return "fire";
    case "city_below_boss": case "city_below_scout": case "white_silence_scout": case "broken_crown_scout": return "fang";
    case "forgotten_watch_scout": case "first_root_scout": return "venom";
    case "mirror_kingdom_scout": case "mirror_kingdom_boss": case "broken_crown_guard":
    case "first_root_boss": case "drowned_lanterns_boss": case "drowned_lanterns_scout": return "arcane";
    case "unarmed": return "fist";
    case "warrior": case "warlord": case "warden": return "slash";
    case "monk": return "palm";
    case "mage": case "wisp": case "bellows_wight": return "arcane";
    case "ranger": return "arrow";
    case "wolf": case "hound": case "shuttlewidow": return "fang";
    case "spider": case "matron": case "slime": return "venom";
    case "imp": case "drake": case "cinder_mite": return "fire";
    default: return "earth";
  }
}

// Deep edge, local pigment, lit face and a small hot core. Keep the outline
// even on the first frame when the victim flashes nearly white.
type Ramp = readonly [number, number, number, number];
const ramps: Record<AttackStyle, Ramp> = {
  fist:   [0x563c37, 0xad7550, 0xe7b97e, 0xffefd4],
  slash:  [0x743737, 0xd2753a, 0xffc463, 0xfff6cf],
  palm:   [0x194350, 0x248985, 0x5edbd1, 0xd8fff3],
  arcane: [0x422065, 0x8850db, 0xc499ff, 0xfaf0ff],
  arrow:  [0x263531, 0x567947, 0xa2df77, 0xf1ffce],
  fang:   [0x582031, 0xbe3c3b, 0xff8860, 0xffdfbb],
  venom:  [0x334525, 0x72a63c, 0xb9ed57, 0xf2ffb3],
  fire:   [0x74222d, 0xe54a28, 0xff9a34, 0xffef99],
  earth:  [0x483337, 0x93644d, 0xd79c60, 0xffdea0],
};

function pixel(g: PixelInk, x: number, y: number, color: number, size = 1): void {
  g.rect(Math.round(x), Math.round(y), size, size).fill(color);
}

/** Run together adjacent pixels of a stepped line before submitting to Pixi. */
function line(g: PixelInk, x: number, y: number, tx: number, ty: number, color: number): void {
  const horizontal = Math.abs(tx - x) >= Math.abs(ty - y);
  const a = Math.round(horizontal ? x : y), b = Math.round(horizontal ? tx : ty);
  const c = horizontal ? y : x, d = horizontal ? ty : tx;
  const steps = Math.abs(b - a), sign = Math.sign(b - a);
  let start = a, row = Math.round(c);
  for (let i = 1; i <= steps + 1; i++) {
    const next = Math.round(c + (d - c) * i / Math.max(steps, 1));
    if (i <= steps && next === row) continue;
    const end = a + sign * (i - 1), left = Math.min(start, end), width = Math.abs(end - start) + 1;
    if (horizontal) g.rect(left, row, width, 1);
    else g.rect(row, left, 1, width);
    start = end + sign;
    row = next;
  }
  g.fill(color);
}

function glint(g: PixelInk, x: number, y: number, radius: number, ramp: Ramp): void {
  x = Math.round(x); y = Math.round(y);
  g.rect(x - radius, y, 2 * radius + 1, 1).rect(x, y - radius - 1, 1, 2 * radius + 3).fill(ramp[2]);
  if (radius > 2) g.rect(x - 1, y - 1, 3, 3).fill(ramp[2]);
  g.rect(x - 1, y, 3, 1).rect(x, y - 1, 1, 3).fill(ramp[3]);
}

/** A broken pressure wave, broadest at the leading edge. */
function crescent(g: PixelInk, x: number, y: number, side: number, height: number, ramp: Ramp): void {
  for (let i = -height; i <= height; i++) {
    const t = i / height;
    const u = Math.round(x - side * height * .48 * t * t), v = Math.round(y + i);
    const w = Math.round(2 * (1 - t * t));
    g.rect(side > 0 ? u - w : u, v, w + 1, 1);
  }
  g.fill(ramp[1]);
  // Consecutive rows with the same highlight can share one Pixi fill.
  let color = ramp[2];
  for (let i = -height; i <= height; i++) {
    const u = x - side * .48 * i * i / height;
    const next = Math.abs(i) < height * .48 ? ramp[3] : ramp[2];
    if (color !== next) g.fill(color);
    color = next;
    g.rect(Math.round(u), Math.round(y + i), 1, 1);
  }
  g.fill(color);
}

/** Keyed accents at the drawn hand, grip or staff crown. Four cels per
 * playback phase. No extra playback clock and no early damage information. */
export function drawAttackGesture(g: PixelInk, cel: number, style: AttackStyle, point: EffectPoint): void {
  g.clear();
  const ramp = ramps[style], [x, y] = point;
  const [ink, shade, face, light] = ramp;
  const ready = cel < 4, age = cel - 4;
  g.alpha = ready ? Math.min(1, .52 + .2*cel) : Math.min(1, .46+(8-age)*.095);
  if (style === "arrow") {
    // At first the fingers close on the grip. Light moves to the nocked
    // arrowhead at full draw. After release it stays with the bracer.
    if (ready) {
      for (const d of [-1,1]) {
        const length = 4 + cel*2;
        line(g, x-length, y+d*3, x-2, y+d, face);
        pixel(g, x-length-2, y+d*4, shade);
      }
      if (cel >= 2) glint(g,x,y,cel===2?2:1,ramp);
    } else for (const d of [-1,1]) {
      const u=x+6-age*2, v=y+d*(3+Math.min(5,age));
      const length = Math.max(1,7-age);
      line(g,u-length,v+d,u,v,age<4 ? face : shade);
      if (age<5) {
        line(g,u-2,v,u,v,light);
        pixel(g,u-length-3,v+d*2,face);
        if (age<2) line(g,u-5,v+d*2,u-3,v+d,face);
      }
    }
  } else if (style === "palm") {
    // The pair of winds compress into the leading fist. The wake follows
    // the knuckles back into guard, leaving the sleeve and face uncovered.
    if (ready) {
      const reach=7-cel;
      crescent(g,x+reach,y,1,7-cel,ramp);
      if (cel>=2) crescent(g,x+reach+3,y,1,4,ramp);
      pixel(g,x+reach-2,y+5,face);
      if (cel===3) pixel(g,x+reach+3,y,light);
    } else for (const d of [-1,1]) {
      const u=x+4+Math.min(4,age), v=y+d*(3+Math.min(3,age));
      const span=Math.max(2,14-2*age);
      line(g,u-span,v+d*2,u-2,v,shade);
      if (age<3) line(g,u-span*.75,v+d*3,u-3,v+d*2,face);
      line(g,u-span*.58,v+d,u-2,v,face);
      if (age<4) line(g,u-4,v,u,v-d,light);
      if (age<5) pixel(g,u-span-2,v+d*3,face);
    }
  } else {
    // A three-leaf knot tightens over the focus. Each petal separates on
    // release, then falls away from the crown as the staff comes down.
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3 + (ready ? cel*.47 : 1.8+.17*age);
      const r=ready ? 10-cel*2 : Math.min(11,4+age*2);
      const u=x+Math.cos(a)*r, v=y+Math.sin(a)*r+(ready ? 0 : age*age*.12);
      if (ready || age<5) {
        if (cel<7) line(g,x+Math.cos(a-.62)*(r+2),y+Math.sin(a-.62)*(r+2),u,v,face);
        line(g,x+Math.cos(a-.62)*r,y+Math.sin(a-.62)*r,u,v,shade);
        pixel(g,u-1,v-1,ink,3);
        pixel(g,u-1,v-1,face,2);
      }
      if (age===5 && i===1) glint(g,u,v,1,ramp);
      else pixel(g,u,v,light);
    }
    if (ready || age<3) glint(g,x,y,ready ? cel+1 : 3-age,ramp);
  }
}

// The inner face opens into a wedge and narrows again at the actual tip.
function sweep(g: PixelInk, previous: EffectPoint, tip: EffectPoint, ramp: Ramp, bend: number): void {
  const dx = tip[0] - previous[0], dy = tip[1] - previous[1], length = Math.hypot(dx, dy);
  if (length < 2) return;
  const count = Math.ceil(length * 1.35);
  for (let i = 0; i <= count; i++) {
    const t = i / count, curve = 4 * t * (1 - t);
    const x = previous[0] + dx * t + dy * curve * bend;
    const y = previous[1] + dy * t - dx * curve * bend;
    const w = Math.round(curve * Math.min(4, length / 5, 1 + 16 * bend));
    const u = dy / length, v = -dx / length;
    if (w) line(g, x - u * w, y - v * w, x, y, ramp[1]);
    if (w >= 2) pixel(g, x - u, y - v, ramp[2]);
    pixel(g, x, y, t < .26 ? ramp[2] : ramp[3]);
  }
}

export function drawBladeTrail(g: PixelInk, previous: EffectPoint, tip: EffectPoint, opacity: number): void {
  g.clear();
  g.alpha = opacity;
  sweep(g, previous, tip, [0x39435b, 0x7787a7, 0xb9d3e2, 0xfff8dd], .19);
}

/** Neutral flight. No critical or proc information before a logged hit. */
export function drawAttackTrail(g: PixelInk, p: number, style: AttackStyle, from: EffectPoint, to: EffectPoint): void {
  g.clear();
  const dx = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dx, dy);
  if (length < 1) return;
  const x = from[0] + dx * p, y = from[1] + dy * p;
  const ux = dx / length, uy = dy / length, travel = length * p;
  const ramp = ramps[style];
  // Distances along the shaft and normal to it, including steep shots at low enemies.
  const stroke = (a: number, b: number, c: number, d: number, color: number) =>
    line(g, x - a * ux - b * uy, y - a * uy + b * ux, x - c * ux - d * uy, y - c * uy + d * ux, color);
  if (style === "arrow") {
    if (travel > 19) {
      stroke(10, -3, Math.min(25, travel), -4, ramp[1]);
      stroke(7, 3, 16, 3, ramp[2]);
    }
    stroke(2, 1, 16, 1, 0x4c3730);
    stroke(1, 0, 16, 0, 0xe0b476);
    for (const side of [-1, 1]) {
      stroke(11, 0, 16, side * 2, ramp[1]);
      stroke(13, side, 16, side * 2, ramp[2]);
      stroke(0, 0, 5, side * 2, side < 0 ? 0xd6e8ed : 0x7787a7);
    }
    stroke(3, 0, 0, 0, ramp[3]);
  } else if (style === "arcane") {
    // A ribbon twists behind the packaged bolt. Never grow past the caster.
    for (const side of [-1, 1]) {
      let last = 0;
      for (let i = 3; i <= Math.min(30, travel); i += 3) {
        const wave = side * Math.sin(i * .24 - p * 7) * Math.min(3, i * .25);
        stroke(i - 3, last, i, wave, i > 21 ? ramp[1] : side < 0 ? ramp[2] : ramp[3]);
        if (i <= 15) stroke(i - 3, last + 1, i, wave + 1, ramp[1]);
        last = wave;
      }
    }
    if (travel > 18) glint(g, x - ux * 15 - uy * 4, y - uy * 15 + ux * 4, 1, ramp);
  } else {
    // Viscous drops peel off the glob and fall away from the shot.
    for (let i = 1; i <= 4 && i * 4 < travel; i++) {
      const u = x - ux * i * 4, v = y - uy * i * 4 + (i * .6 + p) ** 2;
      pixel(g, u, v, ramp[1], i > 2 ? 2 : 3);
      pixel(g, u, v, ramp[3]);
    }
  }
}

// Velocities are authored in the direction of the blow. Negative lift throws a
// chip upwards. The short and long keys separate before gravity takes over.
const chips = [[12, -12], [15, 1], [-7, -7], [7, 5], [4, -15], [19, -6], [-10, 4]] as const;

// Each hit owns its PixelInk for its lifetime. Only the fade is continuous.
// Include both sockets and the weapon tip so moving hits never reuse stale ink.
const lastImpact = new WeakMap<PixelInk, string>();

/** Match the scar painted into the Smith's contact cel. The shock travels
 * along the floor, so the weapon can stay planted without teleporting. */
export function drawHammerImpact(g: PixelInk, p: number, x: number, target: number,
  floor: number, heavy: boolean, quiet: boolean) {
  const ramp = heavy ? ramps.fire : ramps.earth;
  const step = quiet ? 0 : Math.floor(p * 9);
  g.alpha = Math.min(1, (1-p)*2);
  const key = "smith/" + step + "/" + quiet;
  if (lastImpact.get(g) === key) return;
  lastImpact.set(g, key);
  g.clear();
  if (quiet) {
    glint(g, target, floor - 5, heavy ? 4 : 2, ramp);
    return;
  }
  const t = step / 9;
  const count = heavy ? 9 : 6;
  let prev = x, y = floor - 2;
  for (let i = 1; i <= count; i++) {
    const u = Math.round(x + (target-x) * i / count);
    const v = floor - (i%2 ? 3 : 1);
    const heat = Math.max(0, 1 - t*1.6 + i/count*.38);
    if (heat > .1) {
      line(g, prev, y, u, v, heat > .7 ? ramp[2] : ramp[1]);
      line(g, prev, y+1, u, v+1, ramp[0]);
    }
    if (t > .05) {
      const tip = v - (3+((i*7)%11)) * (heavy ? 1.5 : .8) * 4*t*(1-t);
      pixel(g, u+i%3, tip, heat > .4 ? ramp[3] : ramp[1], heavy ? 2 : 1);
    }
    prev = u; y = v;
  }
  if (t < .45) glint(g,target,floor-5, Math.round((heavy ? 7 : 4)*(1-t)),ramp);
}

export function drawAttackImpact(
  g: PixelInk, p: number, style: AttackStyle, from: EffectPoint, to: EffectPoint,
  critical: boolean, technique: boolean, quiet = false, strike?: EffectPoint, bridgeOnly = false,
): void {
  const step = quiet ? -1 : Math.floor(p * 9);
  g.alpha = quiet ? .8 * (1 - p) : Math.min(1, (1 - p) * 2.2);
  const key = `${style}:${step}:${critical}:${technique}:${from}:${to}:${strike}`;
  if (lastImpact.get(g) === key) return;
  lastImpact.set(g, key);
  g.clear();
  const x = Math.round(to[0]), y = Math.round(to[1]);
  const ramp = ramps[style], [dark, mid, light, core] = ramp;
  if (quiet) {
    glint(g, x, y, critical ? 4 : 2, ramp);
    if (critical) pixel(g, x + 4, y - 4, 0xffc463, 2);
    return;
  }

  const dir = to[0] >= from[0] ? 1 : -1;
  const scale = critical ? 1.2 : technique ? 1.1 : 1;
  const t = step / 9;
  const spread = (1 - (1 - t) ** 3) * scale;
  // Only bridge a visible melee gesture. Extra logged hits during recovery
  // have their own point of contact, but never pull a second swing out of guard.
  if (strike && t < .45) {
    const dx = strike[0] - x, dy = strike[1] - y, reach = Math.hypot(dx, dy);
    if (reach > 4) {
      const k = Math.min(1 - Math.max(0, t - .12) ** 2 * 7, 35 / reach);
      const bend = style === "slash" ? .2 : style === "palm" ? .085 : .035;
      sweep(g, [x + dx * k, y + dy * k], to, ramp, bend);
    }
  }

  // An authored contact already carries its own sparks and split glint.
  if (bridgeOnly && style !== "arrow") return;
  if (style === "palm") {
    const h = Math.round((7 + 7 * spread) * (1 - t * .55));
    crescent(g, x + dir * (4 + 11 * spread), y, dir, h, ramp);
    if (t < .45) crescent(g, x + dir * (1 + 7 * spread), y, dir, h - 2, ramp);
  } else if (style === "arcane") {
    // Split amethyst facets. Each has one polished edge and a darker return.
    for (const [dx, dy] of [[-13, -7], [6, -14], [14, 6], [-6, 12]] as const) {
      const u = x + dx * spread, v = y + dy * spread;
      const size = (1 - t) * .75;
      const a = u + dx * size, b = v + dy * size;
      const sx = Math.sign(dy), sy = -Math.sign(dx);
      line(g, u + 2 * sx, v + 2 * sy, a, b, dark);
      line(g, u + sx, v + 2 * sy, a, b, mid);
      line(g, u + sx, v + sy, a, b, mid);
      line(g, u, v + sy, a, b, light);
      line(g, u, v, a, b, light);
      if (t < .56) line(g, u, v, u + dx * size * .5, v + dy * size * .5, core);
    }
    if (t < .56) glint(g, x, y, Math.round(7 - 10 * t), ramp);
  } else if (style === "arrow") {
    // Carry the direction of the shot through the target for one short beat.
    const slope = Math.max(-.8, Math.min(.8, (y - from[1]) / Math.max(1, Math.abs(x - from[0]))));
    const a = -9 + spread * 17, b = 6 + spread * 12;
    line(g, x + a * dir, y + a * slope + 1, x + b * dir, y + b * slope, mid);
    line(g, x + a * dir, y + a * slope, x + b * dir, y + b * slope, light);
    if (t < .56) line(g, x + a * dir, y + a * slope, x + (b - 3) * dir, y + (b - 3) * slope, core);
    if (bridgeOnly) return;
  } else if (style === "slash" && !strike && t < .56) {
    const length = (7 + 7 * spread) * (1 - t);
    line(g, x - length * dir, y - length, x + length * dir, y + length, light);
    line(g, x - length * dir, y - length, x + length * dir - 1, y + length, core);
  } else if (style === "fang") {
    for (const offset of [-5, 0, 5]) {
      const u = x + offset, a = -8 + 14 * t, b = 3 + 6 * spread;
      line(g, u + a * dir * .4, y + a, u + b * dir * .4, y + b, dark);
      line(g, u + a * dir * .4 + 1, y + a, u + b * dir * .4 + 1, y + b, mid);
      if (t < .56) line(g, u + dir, y, u + b * dir * .4, y + b, core);
    }
  } else if (style === "fire") {
    // Break the flame into curling tongues, then lift the last hot cinders.
    for (const [offset, height] of [[-2, 6], [1, 11], [2, 5], [-1, 9], [0, 14]] as const) {
      const u = x + offset * (2 + 2 * spread), v = y + 4 - t * (height + 5);
      const h = Math.round(height * (1 - t));
      for (let i = 0; i < h; i++) {
        const k = i / h;
        const cx = Math.round(u + dir * (Math.sin(k * 5 + t * 9 + offset) * k * 2 - k));
        const w = Math.round((1 - k) * (2 + Math.sin(k * Math.PI)));
        const row = Math.round(v - i);
        g.rect(cx - w, row, 2 * w + 1, 1).fill(mid);
        if (w > 0) g.rect(cx - w + 1, row, 2 * w - 1, 1).fill(light);
        if (k + t < .55) pixel(g, cx, row, core);
      }
      pixel(g, u + dir, v - h - 3, light);
    }
  } else if (style === "venom" || style === "earth") {
    for (const [dx, dy] of [[-10, -7], [-4, -12], [7, -10], [12, -5]] as const) {
      const u = Math.round(x + dx * spread), v = Math.round(y + dy * spread + 15 * t * t);
      if (style === "venom") {
        g.rect(u - 1, v - 1, 3, 3).rect(u, v - 2, 1, 5).fill(mid);
        g.rect(u - 1, v - 1, 2, 2).fill(light);
      } else {
        g.rect(u - 2, v, 4, 3).rect(u - 1, v - 1, 3, 1).fill(dark);
        g.rect(u - 1, v, 3, 2).fill(mid);
      }
      pixel(g, u - 1, v, core);
    }
  }

  if (style !== "arcane" && t < .34) glint(g, x, y, Math.round(4 * scale - t * 8), ramp);
  if (critical && t < .56) glint(g, x - 7 * dir, y - 6, t < .23 ? 3 : 1, ramps.slash);
  if (style === "arcane" || style === "venom" || style === "fire") return;
  const count = critical ? chips.length : technique ? 5 : 4;
  for (let i = 0; i < count; i++) {
    const [dx, dy] = chips[i]!;
    const fall = 10 * t * t;
    const u = x + dx * dir * spread, v = y + dy * spread + fall;
    const tail = Math.min(spread, .3 * (1 - t));
    line(g, u - dx * dir * tail, v - dy * tail - fall * .28, u, v, t < .44 ? light : mid);
    pixel(g, u, v, t < .44 ? core : light, i % 2 || t > .56 ? 1 : 2);
  }
}
