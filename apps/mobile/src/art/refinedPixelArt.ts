import type { ArtAsset, Pose } from "./types";
import type { GearSkin, HeroAppearance, HeroClass } from "./gearSkins";
import { refinedBodies, refinedStrikes, refinedItems, dyedIllustration, pixelsOf, raster, type PixelRaster } from "./refinedPixelAssets";
import { Pixels, type PixelPoint as Point } from "./pixels";
import { guardCels, guardColors } from "./guardCels";
import { eternityCels } from "./eternityCels";
import { heroAttackKey } from "./heroAnimation";
import { enclosesHair, fitHeadgear } from "./headgear";
import { mantle, clasp } from "./classMantles";
import { enamelInlay, livery } from "./livery";
import { regaliaClasp, regaliaTrain } from "./regalia";
import { dressFoundation, drawBackPanel, fitChest, expeditionSash } from "./chestFit";
import { bowDrawHand, bowHandAt, drawBowDrawHand, drawWeaponArm, eraseBowDrawHand, eraseSupportArm, eraseWeaponArm, heavyAngle, isHeavy, supportArm, weaponArm } from "./weaponArms";
import { armoryBytes, armorySprite, weaponCuts } from "./armory";
import { drawThornbound, THORNBOUND_ART, THORNBOUND_SIZE } from "./thornbound";
export { loadRefinedHero, refinedReady, refinedDecodedBytes } from "./refinedPixelAssets";
export { REFINED_PIXEL_SCALE } from "./refinedPixelSources";
type Layer = keyof HeroAppearance["slots"] | "body";
interface Rig {
    near: Point;
    far: Point;
    elbow: Point;
    farElbow: Point;
    chest: readonly [
        number,
        number,
        number,
        number
    ];
    head: Point;
    arms: readonly (readonly Point[])[];
    face: readonly Point[];
}
// Landmarks measured on the generated, normalized 128px bodies. Units are logical pixels.
const RIG: Record<HeroClass, Rig> = {
    monk: { near: [-2, -30], far: [9.5, -32], elbow: [-9, -28.5], farElbow: [8, -28], chest: [-7, -38, 15, 28], head: [3.5, -45],
        arms: [[[51, 45], [57, 51], [58, 55], [63, 56], [67, 63], [60, 68], [55, 65], [45, 67], [42, 62], [46, 51]], [[74, 48], [80, 50], [86, 56], [86, 67], [79, 68], [73, 59]]],
        face: [[63, 29], [72, 29], [77, 34], [76, 43], [70, 47], [63, 42]] },
    warrior: { near: [-7.5, -20], far: [9, -20], elbow: [-9, -28], farElbow: [8, -28], chest: [-7, -39, 15, 25], head: [4.5, -46],
        arms: [[[48, 43], [55, 48], [55, 58], [50, 65], [51, 76], [53, 81], [48, 84], [44, 81], [43, 65], [43, 59]], [[76, 47], [81, 53], [81, 63], [85, 74], [85, 82], [81, 84], [77, 79], [76, 67]]],
        face: [[64, 28], [73, 28], [78, 34], [76, 45], [69, 48], [63, 42]] },
    mage: { near: [.5, -29], far: [9, -21], elbow: [-7, -31], farElbow: [8, -30], chest: [-10, -40, 21, 38], head: [4, -48.5],
        arms: [[[50, 43], [58, 48], [58, 54], [67, 54], [73, 58], [71, 63], [61, 63], [59, 70], [53, 73], [47, 64], [47, 54]], [[79, 61], [85, 64], [87, 74], [83, 78], [79, 73]]],
        face: [[66, 25], [75, 26], [80, 31], [77, 43], [72, 50], [65, 44]] },
    ranger: { near: [-1, -26.5], far: [8.5, -20], elbow: [-7, -27], farElbow: [8, -28], chest: [-7, -37, 15, 25], head: [5, -45],
        arms: [[[48, 46], [55, 49], [56, 56], [63, 57], [67, 62], [64, 67], [57, 66], [49, 66], [46, 62], [45, 54]], [[76, 56], [80, 58], [84, 72], [86, 79], [82, 82], [79, 77], [77, 67]]],
        face: [[65, 29], [74, 29], [79, 35], [77, 44], [70, 48], [64, 42]] },
};
const STRIKE_RIG: Record<HeroClass, Rig> = {
    monk: { near: [16.5, -36.5], far: [-4.5, -30], elbow: [9.5, -36.5], farElbow: [-8.5, -29], chest: [-7, -37, 15, 27], head: [3.5, -44],
        arms: [[[69, 43], [79, 44], [85, 45], [98, 45], [104, 48], [103, 53], [95, 54], [83, 51], [73, 52]], [[43, 55], [49, 55], [53, 57], [60, 57], [62, 64], [55, 67], [48, 65], [42, 62]]],
        face: [[63, 31], [73, 31], [78, 37], [75, 47], [68, 49], [62, 43]] },
    warrior: { near: [16, -35], far: [-5.5, -28.5], elbow: [9, -35], farElbow: [-9, -31], chest: [-7, -38, 16, 25], head: [6, -45],
        arms: [[[71, 43], [81, 45], [84, 48], [97, 46], [102, 49], [102, 55], [91, 56], [81, 53], [76, 54]], [[47, 56], [54, 59], [61, 60], [63, 64], [59, 68], [51, 66], [45, 62]]],
        face: [[67, 30], [76, 30], [81, 36], [78, 47], [71, 50], [65, 43]] },
    mage: { near: [-6, -30], far: [14.5, -40.5], elbow: [-10, -34], farElbow: [9, -37], chest: [-10, -40, 22, 38], head: [4.5, -48],
        arms: [[[74, 43], [80, 44], [86, 41], [91, 36], [98, 37], [98, 44], [93, 46], [91, 62], [84, 64], [77, 54]], [[43, 54], [50, 54], [55, 56], [61, 58], [62, 64], [54, 65], [48, 70], [42, 66]]],
        face: [[66, 25], [76, 26], [81, 31], [78, 43], [72, 50], [65, 44]] },
    ranger: { near: [-4.5, -37.5], far: [15.5, -36.5], elbow: [-9, -35], farElbow: [9, -35.5], chest: [-7, -37, 16, 25], head: [5.5, -44.5],
        arms: [[[43, 45], [49, 43], [51, 39], [57, 39], [59, 44], [55, 47], [49, 48], [45, 51], [41, 49]], [[73, 45], [82, 47], [86, 47], [94, 44], [101, 44], [103, 49], [101, 53], [92, 52], [84, 53], [77, 52]]],
        face: [[65, 30], [75, 30], [81, 36], [78, 46], [71, 49], [64, 43]] },
};
const logical = ([x, y]: Point): Point => [(x - 64) / 2, (y - 120) / 2];
const usesLeftHand = (cls: HeroClass) => cls === "ranger" || cls === "mage";
function frameRig(look: HeroAppearance, pose: Pose | "flash", frame: number) {
    const cls = look.classId;
    const strike = useStrikeRig(look, pose, frame);
    const attackFrame = pose === "attack" ? frame : undefined;
    const form = look.slots.weapon?.weaponForm;
    const forged = look.slots.weapon?.classWeapon;
    const arm = weaponArm(cls, !!look.slots.weapon, attackFrame, form, forged);
    const support = arm && isHeavy(form) ? supportArm(arm, heavyGripAngle(look, attackFrame), attackFrame, forged) : undefined;
    const draw = cls === "ranger" && !!look.slots.weapon && form !== "crossbow" && pose === "attack"
        ? bowHandAt(frame, forged) : undefined;
    const guard = cls==="monk" && pose==="attack" && form!=="quarterstaff"
        ? forged ? eternityCels[frame - 1] : frame===1 ? guardCels[0] : frame===4 ? guardCels[1] : frame===5 ? guardCels[2] : undefined
        : undefined;
    const base = strike ? STRIKE_RIG[cls] : RIG[cls];
    let rig = base;
    if (arm) {
        const palm = logical(arm.palm), elbow = logical(arm.elbow);
        rig = usesLeftHand(cls) ? { ...base, far: palm, farElbow: elbow } : { ...base, near: palm, elbow };
    }
    if (guard) rig = { ...base, near:logical(guard.hand), elbow:logical(guard.elbow) };
    if (draw) rig = { ...base, near: logical(draw) };
    if (support) rig = { ...rig, far: logical(support.palm), farElbow: logical(support.elbow) };
    const cloakKey = cls === "warrior" && look.slots.weapon && (look.slots.chest?.tier ?? 0) >= 2 ? attackFrame : undefined;
    const train = look.regalia ? (pose === "attack" ? frame : pose === "idle" ? 8 + frame % 4 : 12) : undefined;
    return { rig, arm, guard, support, draw, strike, cloakKey, train, fallen: pose === "death" && frame >= 2 };
}
const staticLayers = new Map<string, PixelRaster>();
// 48 full-size clothing layers occupy at most 6 MiB. Leave room for the
// illustrated wardrobe and live combat atlases after browsing several classes.
const MAX_LAYERS = 48;
export function refinedLayerBytes(): number { return [...staticLayers.values()].reduce((n, p) => n + p.width * p.height * 8, armoryBytes()); }
function ctxOf(p: PixelRaster) { const ctx = p.canvas.getContext("2d", { willReadFrequently: true })!; ctx.imageSmoothingEnabled = false; return ctx; }
function opaque(p: PixelRaster, removeIsolated = false): PixelRaster {
    const ctx = ctxOf(p), d = ctx.getImageData(0, 0, p.width, p.height);
    for (let i = 3; i < d.data.length; i += 4)
        d.data[i] = d.data[i]! >= 128 ? 255 : 0;
    // A sub-pixel rotation can leave a disconnected texel beyond a blade or nock.
    if (removeIsolated) {
        const stride = 4 * p.width;
        for (let y = 1; y < p.height - 1; y++) for (let x = 1; x < p.width - 1; x++) {
            const i = y * stride + x * 4 + 3;
            if (d.data[i] && !d.data[i-4] && !d.data[i+4] && !d.data[i-stride] && !d.data[i+stride]
                && !d.data[i-stride-4] && !d.data[i-stride+4] && !d.data[i+stride-4] && !d.data[i+stride+4]) d.data[i] = 0;
        }
    }
    ctx.putImageData(d, 0, 0);
    return { ...p, rgba: d.data };
}
function nativeSkin(s: GearSkin): GearSkin {
    return s.nativeOverride && refinedItems.has(`${s.classId}/${s.nativeOverride}`)
        ? { ...s, illustration: s.nativeOverride } : s;
}

// The light catches a broken run along the upper-left bevel. The other side
// keeps its dark edge so a bright item still reads on snow or in the forge.
const finishes = [
    { bevel: 0xb58a52, lip: 0xe0d5bd }, // work leather
    { bevel: 0x9a9e69, lip: 0xc1bd84 }, // horn
    { bevel: 0x7787a7, lip: 0xdce3de }, // silver
    { bevel: 0x957fb3, lip: 0xe3c6f4 }, // enamel
    { bevel: 0xd6ac65, lip: 0xffefd4 }, // gilded
    { bevel: 0xf1bd69, lip: 0x94fce7 }, // sunmetal
];

function item(s: GearSkin): PixelRaster {
    // Apply the inlay before fitting. It follows both hands, a moving shaft and
    // every pose without changing the source illustration or its alpha mask.
    const key = "finish/" + s.id;
    const cached = staticLayers.get(key);
    if (cached) return cached;
    const source = illustration(s);
    const { width, height, rgba } = source;
    const target = raster(width, height), ctx = ctxOf(target);
    const image = ctx.createImageData(width, height);
    image.data.set(rgba);
    const soft = s.slot === "boots" || (s.slot === "chest" && s.classId !== "warrior")
        || (s.classId === "monk" && s.slot === "weapon" && !s.weaponForm);
    const { bevel, lip } = finishes[s.tier]!;
    const cut = livery(s);
    const stride = width * 4;
    const paint = (index: number, color: number) => {
        image.data[index] = color >> 16;
        image.data[index + 1] = (color >> 8) & 255;
        image.data[index + 2] = color & 255;
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const index = 4 * (y * width + x);
        if (!rgba[index + 3]) continue;
        const top = !y || !rgba[index - stride + 3], left = !x || !rgba[index - 1];
        const bottom = y + 1 === height || !rgba[index + stride + 3];
        const right = x + 1 === width || !rgba[index + 7];
        // Keep fine shapes such as bowstrings and filigree intact.
        if ((top && bottom) || (left && right)) continue;
        if (right || bottom) {
            paint(index, 0x171820);
            continue;
        }
        const ridge = (x + y * 2) % 37;
        if ((left || top) && ridge < 7 + s.tier * 3) {
            paint(index, ridge < (soft ? 3 : 6) ? lip : bevel);
            continue;
        }
        // Put a second, narrower step inside metal. Soft hems keep a single
        // edge. Two-pixel seams survive the smaller equipment icon.
        if (!left && !top && (x < 2 || y < 2 || !rgba[index - 5] || !rgba[index - 2 * stride + 3])) {
            if (!soft && ridge < 12 + s.tier * 3) paint(index, ridge < 7 ? lip : bevel);
            continue;
        }
        // A turned cuff and welt stay visible on the small worn boots.
        // Slope the seam back towards the heel and leave the toe cap bare.
        if (s.slot === "boots" && s.tier >= 2 && !top && !left && x < width * .7) {
            const seam = y - Math.round(height * .24 + x * .26);
            if (seam >= 0 && seam < 4) {
                paint(index, seam === 3 ? 0x27232f : seam > 0 ? bevel : lip);
                continue;
            }
        }
        if (s.tier === 5 && !cut && ridge >= 14 && ridge < 19 && rgba[index + 1]! > 69) {
            paint(index, ridge < 17 ? 0x53797a : 0xa5eedf);
        }
    }
    if (s.aurora || s.firstlight) {
        // Trace the weapon's actual edge once, before mounting any poses.
        // Alpha and dimensions stay intact, including bowstring and both wraps.
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
            const i = 4 * (y * width + x);
            if (!rgba[i + 3]) continue;
            const lip = !x || !y || !rgba[i - 1] || !rgba[i + 3 - stride];
            const rim = x + 1 === width || y + 1 === height || !rgba[i + 7] || !rgba[i + 3 + stride];
            const band = (x + 2 * y) % 17;
            // Firstlight runs warm flecks along the upper edge. Keep Aurora's
            // cool lower rim and moving sparks if both finishes are enabled.
            // Wraps are reduced to 8–10 px per fist. Let the sunlit edge
            // cover a second row so it survives nearest-neighbour sampling.
            const wrapEdge = s.firstlight && s.classId === "monk" && s.weaponForm !== "quarterstaff" &&
                (x < 3 || y < 3 || !rgba[i - 9] || !rgba[i + 3 - 3 * stride]);
            if (s.firstlight && (lip || wrapEdge)) {
                paint(i, band < 3 ? 0xfffee1 : band < 10 ? 0xffbd49 : 0xfa704b);
                continue;
            }
            if (!s.aurora) {
                if (rim) paint(i, 0x962d39);
                else if (band === 0 || band === 1) paint(i, band ? 0xffda73 : 0xeb7436);
                continue;
            }
            if (lip) paint(i, band < 4 ? 0xffe399 : band < 10 ? 0x9fffe6 : 0x37edc6);
            else if (rim) paint(i, 0x1386ac);
            else if (band < 3) paint(i, band === 0 ? 0x1b8c98 : 0x63efd0);
        }
    }
    if (cut) enamelInlay(image, cut);
    ctx.putImageData(image, 0, 0);
    // Seat a class-specific rune inside an opaque area of the original piece.
    const marks = {
        monk:[".##.","#..#",".##."], warrior:["#.#","#.#",".#."],
        mage:[".#.","###",".#."], ranger:["..#",".##","##."],
    };
    const finished = { ...target, rgba: image.data };
    const result = s.tier < 4 || s.quarryMark || cut ? finished :
      inlayQuarryMark(finished,marks[s.classId],s.tier===5?"#8bffed":"#ffdc90");
    if (staticLayers.size >= MAX_LAYERS) staticLayers.delete(staticLayers.keys().next().value!);
    staticLayers.set(key, result);
    return result;
}

function illustration(s: GearSkin): PixelRaster {
    if (s.weaponForm) return armorySprite(s, s.weaponForm);
    if (s.family === THORNBOUND_ART) {
        const source = raster(THORNBOUND_SIZE * 2, THORNBOUND_SIZE * 2);
        const ctx = ctxOf(source);
        ctx.scale(2, 2);
        drawThornbound(ctx, s.classId);
        return pixelsOf(source.canvas);
    }
    const result = refinedItems.get(`${s.classId}/${s.illustration}`);
    if (!result)
        throw new Error(`Missing refined item artwork: ${s.id}`);
    if (!s.dyed) return result;
    // Both finishes are applied after dyeing. Do not retain duplicate dye sources.
    const dyeKey = s.id.replace(/(?:\/aurora)?(?:\/firstlight)?$/, "");
    let tinted = refinedItems.get(dyeKey);
    if (!tinted) {
        tinted = dyedIllustration(result, ["#171820", s.shade, s.base, s.light, s.trim]);
        if (s.quarryMark) tinted = inlayQuarryMark(tinted, s.quarryMark, s.trim);
        refinedItems.set(dyeKey, tinted);
    }
    return tinted;
}

/** Place the regional inlay on opaque equipment pixels so the fitted cut stays intact. */
function inlayQuarryMark(source: PixelRaster, mark: readonly string[], color: string): PixelRaster {
    const height = mark.length, width = mark[0]!.length;
    let best: Point | undefined, bestDistance = Infinity;
    for (let y = 1; y < source.height - height; y++) {
        for (let x = 1; x < source.width - width; x++) {
            const distance = Math.abs(x + width / 2 - source.width / 2) + Math.abs(y + height / 2 - source.height * .38);
            if (distance >= bestDistance) continue;
            if (!mark.every((row, dy) => [...row].every((pixel, dx) =>
                pixel !== "#" || source.rgba[((y + dy) * source.width + x + dx) * 4 + 3]))) continue;
            best = [x, y];
            bestDistance = distance;
        }
    }
    if (!best) return source;
    const ctx = ctxOf(source);
    ctx.fillStyle = color;
    mark.forEach((row, dy) => [...row].forEach((pixel, dx) => {
        if (pixel === "#") ctx.fillRect(best[0] + dx, best[1] + dy, 1, 1);
    }));
    return { ...source, rgba: ctx.getImageData(0, 0, source.width, source.height).data };
}

function fit(source: PixelRaster, maxWidth: number, maxHeight: number): readonly [
    number,
    number
] {
    const ratio = Math.min(maxWidth / source.width, maxHeight / source.height);
    return [source.width * ratio, source.height * ratio];
}
function cuff(target: PixelRaster, s: GearSkin, hand: Point, elbow: Point, mount: "glove" | "wrap" | "wrist" | "fist", far: boolean) {
    const source = item(s);
    // Both fists close around Oathbreaker's hilt. Centre the broader knuckle
    // row over the grip, with the fingertips curled around the back of it.
    const palmY = Math.round(source.height * (mount === "fist" ? .6 : .72)), wristY = Math.round(source.height * .18);
    const palmX = opaqueRowCenter(source, palmY), wristX = opaqueRowCenter(source, wristY);
    const angle = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) - Math.PI / 2;
    const ctx = ctxOf(target);
    // The standard .23 cap was meant for 60 px gloves. Keep the 18 px knuckle plates visible.
    const scaleX = Math.min((far ? 8 : 10) / source.width, s.classWeapon ? .5 : .23);
    const scaleY = (mount === "wrap" ? 11 : 14) / source.height;
    const shear = (palmX - wristX) / (palmY - wristY);
    ctx.save();
    ctx.translate(Math.round(64 + hand[0] * 2), Math.round(120 + hand[1] * 2));
    ctx.rotate(angle);
    ctx.scale(far ? -scaleX : scaleX, scaleY);
    // Straighten the illustrated cuff around the forearm. Keep the knuckle
    // plate above the palm. With wraps equipped only the glove cuff shows.
    ctx.transform(1, 0, -shear, 1, 0, 0);
    ctx.translate(shear * palmY - palmX, -palmY);
    const rows = mount === "wrist" ? Math.round(source.height * .56) : source.height;
    ctx.drawImage(source.canvas, 0, 0, source.width, rows, 0, 0, source.width, rows);
    ctx.restore();
}
/** Inclusive occupied span on a native row. The cut may be a bare foot or a shoe. */
function rowSpan(source: PixelRaster, y: number, left = 0, right = source.width - 1): Point | undefined {
    while (left <= right && !source.rgba[(y * source.width + left) * 4 + 3]) left++;
    while (right >= left && !source.rgba[(y * source.width + right) * 4 + 3]) right--;
    if (left <= right) return [left, right];
}

// The robe hangs in front of the Mage's boots. These are its illustrated lower
// edges over each ankle, in the normalized 128px idle and extended poses.
const robeHems: readonly (readonly Point[])[] = [
    [[43,111],[47,112],[50,110],[55,113],[62,116],[69,112],[75,112],[80,110],[85,108]],
    [[33,108],[38,113],[42,112],[47,115],[54,117],[60,114],[68,118],[74,116],[79,113],[85,113],[92,110]],
];
function fittedBoots(target: PixelRaster, source: PixelRaster, body: PixelRaster, cls: HeroClass, strike: boolean, shaft: number) {
    const ctx = ctxOf(target);
    const hem = cls === "mage" ? robeHems[strike ? 1 : 0]! : undefined;
    // Register each illustrated row to its own ankle, instep and toes. The
    // trailing foot faces the viewer and the forward foot is in profile.
    let firstRow = 0, lastRow = source.height - 1;
    while (firstRow < lastRow && !rowSpan(source, firstRow)) firstRow++;
    while (lastRow > firstRow && !rowSpan(source, lastRow)) lastRow--;
    for (const rear of [true, false]) {
        const sole = rear ? 119 : 118;
        const top = sole - shaft;
        const left = rear ? 25 : 65, right = rear ? 61 : 100;
        const ankle = strike ? (rear ? 42 : 81) : (rear ? 51 : 73);
        for (let y = top; y <= sole; y++) {
            const sy = firstRow + Math.round((y - top) / (sole - top) * (lastRow - firstRow));
            const leather = rowSpan(source, sy);
            if (!leather) continue;
            let foot: Point | undefined;
            if (hem && y < (strike ? 116 : 113)) {
                foot = [ankle - 3, ankle + 3];
            } else {
                // Discard the central hanging fold when sampling below the hem.
                foot = rowSpan(body, y, hem ? Math.max(left, ankle - 6) : left, hem && rear ? ankle + 5 : right);
            }
            if (!foot) continue;
            // Let the upper project past the ankle. At the ground the sole
            // spans the heel and ball, even if only the bare toe touches down.
            const ball = y >= sole - 1 ? rowSpan(body, sole - 2, hem ? Math.max(left, ankle - 6) : left, right) : undefined;
            const rim = y === sole ? 0 : shaft >= 16 && y <= top + 2 ? 2 : 1;
            const x0 = Math.min(foot[0], ball?.[0] ?? foot[0]) - rim;
            const x1 = Math.max(foot[1], ball?.[1] ?? foot[1]) + rim + (rear ? 0 : 1);
            const width = x1 - x0 + 1;
            if (y >= sole - 3) {
                // Fill the profile cutaway where the bare foot would show
                // through the toe or heel in this view.
                ctx.drawImage(source.canvas, leather[0], sy, 1, 1, x0, y, width, 1);
            }
            ctx.drawImage(source.canvas, leather[0], sy, leather[1] - leather[0] + 1, 1, x0, y, width, 1);
        }
    }
    if (hem) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, hem[0]![1]);
        for (const [x,y] of hem) ctx.lineTo(x,y);
        ctx.lineTo(128, hem.at(-1)![1]); ctx.lineTo(128, 0); ctx.fill();
        ctx.restore();
    }
}
function clothingLayer(look: HeroAppearance, slot: Exclude<Layer, "body" | "weapon"> | "cape" | "lining", { rig: r, strike, arm, guard, support, draw, fallen, cloakKey }: ReturnType<typeof frameRig>): PixelRaster {
    const s = nativeSkin(look.slots[slot === "cape" || slot === "lining" ? "chest" : slot]!);
    const moving = slot === "gloves" && (arm || guard);
    const underWraps = slot === "gloves" && look.classId === "monk" && !!look.slots.weapon && look.slots.weapon.weaponForm !== "quarterstaff";
    const mount = slot !== "gloves" ? undefined : underWraps ? "wrist" : look.classId === "warrior" && look.slots.weapon?.classWeapon ? "fist" : "glove";
    const drawHand = draw && (slot === "ring" || slot === "gloves") ? String(draw) : "";
    const movingJoint = moving ? [r.near, r.elbow, r.far, r.farElbow].join("/") : slot === "ring" && support ? String(r.far) : "";
    const key = `${s.id}:${slot}:${strike}:${fallen && slot === "cape"}:${drawHand}:${mount}:${movingJoint}:${slot === "cape" ? cloakKey : ""}`;
    const existing = staticLayers.get(key);
    if (existing)
        return existing;
    const body = (strike ? refinedStrikes : refinedBodies).get(look.classId)!;
    const source = item(s);
    const p = slot === "lining" ? dressFoundation(body, source, s, strike) : raster(128, 128);
    if (slot === "cape") {
        drawBackPanel(ctxOf(p), s, strike);
        mantle(ctxOf(p),s,strike,fallen,cloakKey);
    }
    if (slot === "chest")
        fitChest(ctxOf(p), source, s, strike);
    if (slot === "head")
        fitHeadgear(p, source, body, s, r.head, strike);
    if (slot === "boots") {
        const shaft = s.family === "courtyard_sandals" ? 11 : s.family === "road_boots" ? 14 : 16;
        fittedBoots(p, source, body, look.classId, strike, shaft);
    }
    if (mount) {
        cuff(p, s, r.near, r.elbow, mount, false);
        cuff(p, s, r.far, r.farElbow, mount, true);
    }
    if (slot === "ring") {
        const hand = usesLeftHand(look.classId) ? r.near : r.far;
        // From the back of the hand the finger fills the ring. Show the
        // setting and the front edge of the band over the knuckle.
        const ctx = ctxOf(p), x = Math.round(64 + hand[0] * 2), y = Math.round(120 + hand[1] * 2);
        const setting = Math.ceil(source.height * .56);
        ctx.drawImage(source.canvas, 0, 0, source.width, setting, x - 2, y - 2, 5, 3);
        const bandY = Math.floor(source.height * .86), band = rowSpan(source, bandY);
        if (band) ctx.drawImage(source.canvas, band[0], bandY, band[1] - band[0] + 1, 1, x - 2, y + 1, 4, 1);
        if (s.family === THORNBOUND_ART) {
            ctx.fillStyle = s.trim;
            ctx.fillRect(x, y - 1, 2, 2);
            ctx.fillStyle = s.light;
            ctx.fillRect(x - 1, y - 2, 1, 1);
        }
    }
    const ready = slot === "lining" ? p : opaque(p);
    if (staticLayers.size >= MAX_LAYERS)
        staticLayers.delete(staticLayers.keys().next().value!);
    staticLayers.set(key, ready);
    return ready;
}
function restore(body: PixelRaster, target: PixelRaster, shapes: readonly (readonly Point[])[]) {
    const ctx = ctxOf(target);
    ctx.save();
    ctx.beginPath();
    for (const points of shapes) {
        points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.closePath();
    }
    ctx.clip();
    ctx.drawImage(body.canvas, 0, 0);
    ctx.restore();
}

function tuckHair(body: PixelRaster, cls: HeroClass, strike: boolean, r: Rig): PixelRaster {
    const tucked = raster(body.width, body.height), ctx = ctxOf(tucked);
    ctx.drawImage(body.canvas, 0, 0);
    const x = 64 + r.head[0] * 2, y = 120 + r.head[1] * 2;
    ctx.save(); ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(128, 0); ctx.lineTo(128, y);
    ctx.lineTo(x - 6, y); ctx.lineTo(x - 13, y + 9);
    if (cls === "ranger" && strike) {
        // The bent elbow divides the visible ponytail into two sections.
        ctx.lineTo(54, 41); ctx.lineTo(47, 45); ctx.lineTo(39, 47); ctx.lineTo(0, 47);
        ctx.closePath();
        ctx.moveTo(0, 54); ctx.lineTo(51, 54); ctx.lineTo(54, 63); ctx.lineTo(53, 66); ctx.lineTo(0, 66);
    } else if (cls === "ranger") {
        ctx.lineTo(57, 46); ctx.lineTo(53, 49); ctx.lineTo(49, 55); ctx.lineTo(0, 56);
    } else if (cls === "mage") {
        ctx.lineTo(55, 42); ctx.lineTo(48, strike ? 45 : 44); ctx.lineTo(0, 45);
    } else {
        ctx.lineTo(x - 19, y + 13); ctx.lineTo(0, y + 13);
    }
    ctx.closePath(); ctx.clip(); ctx.clearRect(0, 0, body.width, body.height); ctx.restore();
    restore(body, tucked, [r.face]);
    return tucked;
}

// Authored on the same grid as the native bodies. Draw under the gauntlet,
// with the active sleeve colors. No interpolation of the glove or weapon.
function drawGuard(ctx: CanvasRenderingContext2D, cel:typeof guardCels[number] | typeof eternityCels[number], coat?:GearSkin) {
    const colors:readonly string[]=coat
        ? [...guardColors.slice(0,5),coat.shade,coat.base,coat.light] : guardColors;
    for (const [j,line] of cel.rows.entries()){
        for(let x=0;x<line.length;){
            const key=line[x]!;
            const start=x++;
            while(line[x]===key)x++;
            if(key===".")continue;
            ctx.fillStyle=colors[Number(key)]!;
            ctx.fillRect(cel.x+start,cel.y+j,x-start,1);
        }
    }
}

function outfit(look: HeroAppearance, layer: Layer | undefined, posture: ReturnType<typeof frameRig>, thread?: string): PixelRaster {
    const { strike, rig: r, arm, support, draw } = posture, cls = look.classId;
    const result = raster(128, 128), ctx = ctxOf(result);
    const dressed = !layer && look.slots.chest
        ? clothingLayer(look, "lining", posture)
        : (strike ? refinedStrikes : refinedBodies).get(cls)!;
    const body = !layer && look.slots.head && enclosesHair(nativeSkin(look.slots.head)) ? tuckHair(dressed, cls, strike, r) : dressed;
    const sleeve = arm && !layer && look.slots.chest
        ? clothingLayer(look, "lining", { ...posture, strike: true }).canvas
        : refinedStrikes.get(cls)!.canvas;
    const drawBody = !layer || layer === "body";
    const coat = (!layer || layer === "chest") && look.slots.chest;
    if (drawBody) {
        ctx.drawImage(body.canvas, 0, 0);
        if (arm && cls !== "monk") {
            eraseWeaponArm(ctx, cls);
            if (usesLeftHand(cls)) drawWeaponArm(ctx, cls, arm, sleeve);
        }
        if (support) eraseSupportArm(ctx);
        if (draw) eraseBowDrawHand(ctx);
        if (posture.guard && strike) ctx.clearRect(77,42,30,15);
    }
    for (const slot of ["boots", "chest"] as const)
        if (look.slots[slot] && (!layer || layer === slot))
            ctx.drawImage(clothingLayer(look, slot, posture).canvas, 0, 0);
    if (thread) expeditionSash(ctx, cls, thread);
    if (!layer) {
        const arms = support ? [] : posture.guard && strike ? [r.arms[1]!] : arm ? [r.arms[usesLeftHand(cls) ? 0 : 1]!] : draw ? [r.arms[1]!] : r.arms;
        restore(body, result, look.slots.chest ? [...arms, r.face] : arms);
    }
    if (!layer && look.regalia) regaliaClasp(ctx, cls, strike);
    else if (coat) clasp(ctx,coat,strike);
    if (drawBody && support) drawWeaponArm(ctx, "warrior", support, sleeve);
    if (drawBody && arm && cls === "warrior") drawWeaponArm(ctx, cls, arm, sleeve);
    if (look.slots.head && (!layer || layer === "head"))
        ctx.drawImage(clothingLayer(look, "head", posture).canvas, 0, 0);
    if (drawBody && posture.guard) drawGuard(ctx, posture.guard, coat || undefined);
    if (drawBody && draw) drawBowDrawHand(ctx, dressed.canvas, draw);
    if (look.slots.gloves && (!layer || layer === "gloves"))
        ctx.drawImage(clothingLayer(look, "gloves", posture).canvas, 0, 0);
    if (look.classId === "monk" && look.slots.weapon && look.slots.weapon.weaponForm !== "quarterstaff" && (!layer || layer === "weapon")) {
        cuff(result, look.slots.weapon, r.near, r.elbow, "wrap", false);
        cuff(result, look.slots.weapon, r.far, r.farElbow, "wrap", true);
    }
    if (look.slots.ring && (!layer || layer === "ring"))
        ctx.drawImage(clothingLayer(look, "ring", posture).canvas, 0, 0);
    if (!layer && posture.train !== undefined) {
        const train = raster(128, 128);
        regaliaTrain(ctxOf(train), cls, posture.train, strike, posture.fallen);
        ctx.globalCompositeOperation = "destination-over";
        ctx.drawImage(train.canvas, 0, 0);
    } else if (coat) {
        ctx.globalCompositeOperation = "destination-over";
        ctx.drawImage(clothingLayer(look, "cape", posture).canvas, 0, 0);
    }
    return opaque(result);
}
// Shoulder travel in logical pixels, measured from the planted foot. The
// swordsman settles under his weapon, the monk rolls forward on the exhale.
const guardCycle: Record<HeroClass, Point[]> = {
    warrior: [[0, 0], [-.5, -.6], [-.75, -.85], [.25, .6]],
    monk: [[0, 0], [.65, -.45], [1.1, .6], [.35, .9]],
    ranger: [[0, 0], [.45, -.7], [.8, -.3], [-.4, .45]],
    mage: [[0, 0], [-.5, -.8], [-.85, -1.2], [-.15, -.4]],
};
function posePoint(x: number, y: number, look: HeroAppearance, pose: Pose | "flash", frame: number): Point {
    const upper = Math.max(0, Math.min(1, (-y - 5) / 35));
    const key = pose === "attack" ? heroAttackKey(look,frame) : undefined;
    const guard = pose === "idle" ? guardCycle[look.classId][frame % 4] : undefined;
    const recoil = pose === "hit" || pose === "flash" ? (frame ? .65 : 2.4) : 0;
    const buckle = pose === "death" ? [1, 3, 1.2, 0][frame] ?? 0 : 0;
    const lean = (key?.lean ?? guard?.[0] ?? 0) - recoil - buckle * .55;
    const sink = (key?.sink ?? guard?.[1] ?? 0) + buckle + recoil * .3;
    return [x + upper * lean, y + upper * sink];
}
function useStrikeRig(look: HeroAppearance, pose: Pose | "flash", frame: number): boolean {
    if (look.slots.weapon?.weaponForm === "crossbow") return false;
    if (look.slots.weapon && usesLeftHand(look.classId) && pose==="attack" && frame>=4) return false;
    if (look.classId === "warrior" && look.slots.weapon) return false;
    return pose === "attack" && !!heroAttackKey(look,frame)?.strike
        && (look.classId !== "ranger" || frame >= (look.slots.weapon ? 1 : 2));
}
/** Attachment landmarks share the visible illustration's pose and ground anchor. */
export function refinedBodySocket(look: HeroAppearance, pose: Pose, frame: number,
    socket: "head" | "chest" | "near" | "far" | "nearWrist" | "farWrist"): Point {
    const { rig: r } = frameRig(look, pose, frame);
    const [x, y, width, height] = r.chest;
    let local: Point;
    if (socket === "nearWrist" || socket === "farWrist") {
        const [px, py] = socket === "nearWrist" ? r.near : r.far;
        const [ex, ey] = socket === "nearWrist" ? r.elbow : r.farElbow;
        const ratio = 2.5 / Math.hypot(ex - px, ey - py);
        local = [px + (ex - px) * ratio, py + (ey - py) * ratio];
    } else {
        local = socket === "chest" ? [x + width / 2, y + height / 3] : r[socket];
    }
    const [px, py] = posePoint(...local, look, pose, frame);
    if (pose !== "death") return [px, py];
    // Same grounding transform as the atlas's fall.
    return frame >= 2 ? [27 + py, -13 - px] : [px - frame * 2, py + frame * 1.5];
}
const meleeSteps: Partial<Record<number, Point>> = { 1: [4, 3], 4: [2, 1], 5: [4, 2], 6: [2, 2] };
function warped(ctx: CanvasRenderingContext2D, source: PixelRaster, look: HeroAppearance, pose: Pose | "flash", frame: number) {
    // In a melee step the lead foot advances before contact and the rear heel
    // releases on recovery. Only the moving leg changes length below the knee.
    // Each pair is [travel, lift] in native atlas pixels.
    const melee = look.classId === "monk" || look.classId === "warrior" || !look.slots.weapon;
    const lead = frame === 1 || frame === 6;
    const step = pose === "attack" && melee ? meleeSteps[frame] : undefined;
    const knee = look.classId === "mage" ? 113 : 98;
    const braced = !melee && useStrikeRig(look, pose, frame);
    for (let y = 0; y < 128; y++) {
        const top = posePoint(-32, y / 2 - 60, look, pose, frame), bottom = posePoint(-32, (y + 1) / 2 - 60, look, pose, frame);
        const dx = Math.round(top[0] * 2), dy = Math.round(top[1] * 2), height = Math.round(bottom[1] * 2) - dy;
        if (height <= 0) continue;
        if (braced && y > 84) {
            // The extended bow/casting illustrations have a wider stance.
            // Bring their ankles back onto the idle footprints below the hips.
            const shift = Math.round(9 * Math.min(1, (y - 84) / 30));
            ctx.drawImage(source.canvas, 0, y, 50, 1, dx + shift, dy, 50, height);
            ctx.drawImage(source.canvas, 50, y, 27, 1, dx + 50 + shift, dy, 27 - 2 * shift, height);
            ctx.drawImage(source.canvas, 77, y, 51, 1, dx + 77 - shift, dy, 51, height);
            continue;
        }
        if (!step || y < knee) {
            ctx.drawImage(source.canvas, 0, y, 128, 1, dx, dy, 128, height);
            continue;
        }
        const weight = (row: number) => Math.min(1, (row - knee) / (120 - knee));
        const split = 62, movingX = lead ? split : 0, width = lead ? 128 - split : split;
        const supportX = lead ? 0 : split, supportWidth = 128 - width;
        ctx.drawImage(source.canvas, supportX, y, supportWidth, 1, dx + supportX, dy, supportWidth, height);
        const x = dx + movingX + Math.round(step[0] * weight(y));
        const lift = Math.round(step[1] * weight(y));
        const h = height + lift - Math.round(step[1] * weight(y + 1));
        if (h > 0) ctx.drawImage(source.canvas, movingX, y, width, 1, x, dy - lift, width, h);
    }
}
// Points on the native bow illustrations: the leather handle, string nocks, and
// the inner edge between them. Inventory icons retain their painted strings.
interface BowMount { handle: Point; upper: Point; lower: Point; inside: readonly Point[]; flipped?: boolean }
// These nine side-profile bows have straight strings and 60px native height.
function straightBow(handleX: number, stringX: number, upperY: number, lowerY: number): BowMount {
    return { handle: [handleX, 30], upper: [stringX, upperY], lower: [stringX, lowerY],
        inside: [[stringX + 4, 9], [stringX + 4, 51]] };
}
const bows: Record<string, BowMount> = {
    trail_bow: { handle: [19,30], upper: [17,2], lower: [1,56], inside: [[23,10],[19,17],[16,23],[15,37],[13,44],[9,51],[6,54],[4,55]] },
    yew_shortbow: { handle: [22,30], upper: [14,12], lower: [3,51], inside: [[16,17],[19,25],[19,35],[15,41],[6,46]] },
    viper_bow: { handle: [22,30], upper: [14,11], lower: [1,48], inside: [[26,15],[22,20],[19,25],[18,35],[20,40],[19,48],[13,53],[6,51]] },
    gale_bow: { handle: [32,30], upper: [18,11], lower: [1,47], inside: [[26,14],[25,19],[29,25],[27,35],[20,40],[16,46],[16,50],[10,49]] },
    venomstring: { handle: [20,29], upper: [32,3], lower: [26,57], flipped: true, inside: [[27,10],[23,16],[23,24],[25,29],[23,36],[17,42],[16,48],[19,52]] },
    precision_viper_bow: straightBow(26, 2, 3, 56),
    tempo_viper_bow: straightBow(28, 2, 3, 56),
    bulwark_viper_bow: straightBow(27, 3, 4, 56),
    precision_gale_bow: straightBow(20, 3, 4, 56),
    tempo_gale_bow: straightBow(17, 1, 3, 56),
    bulwark_gale_bow: straightBow(22, 3, 3, 56),
    precision_venomstring: straightBow(27, 1, 3, 57),
    tempo_venomstring: straightBow(28, 4, 3, 56),
    bulwark_venomstring: straightBow(27, 3, 4, 55),
};

function bowLimbs(skin: GearSkin, bow: BowMount): PixelRaster {
    const key = `bow:${skin.id}`;
    const cached = staticLayers.get(key);
    if (cached) return cached;
    const source = item(skin);
    const limbs = raster(source.width, source.height), ctx = ctxOf(limbs);
    ctx.drawImage(source.canvas, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    const edge = bow.flipped ? source.width : 0;
    ctx.beginPath(); ctx.moveTo(edge, bow.upper[1]);
    for (const [x,y] of [bow.upper, ...bow.inside, bow.lower]) ctx.lineTo(x,y);
    ctx.lineTo(edge, bow.lower[1]); ctx.fill();
    const ready = opaque(limbs);
    if (staticLayers.size >= MAX_LAYERS) staticLayers.delete(staticLayers.keys().next().value!);
    staticLayers.set(key, ready);
    return ready;
}
const IRON_VOW_ANGLES = [-.78, -.30, 1.56, 1.85, 2.08, 2.18, 1.60, 1.02] as const;
const grips = new WeakMap<PixelRaster, Point>();
// Centers of the leather handles between the guard and pommel on each
// illustrated blade. A fixed depth lands on the pommel of shorter hilts.
const bladeHandles: Record<string, number> = {
    wayfarer_blade: 50, briar_edge: 49, bloodletter: 51, iron_vow: 50, kingsfall: 48,
    precision_bloodletter: 50, tempo_bloodletter: 49, bulwark_bloodletter: 48,
    precision_iron_vow: 49, tempo_iron_vow: 51, bulwark_iron_vow: 49,
    precision_kingsfall: 50, tempo_kingsfall: 50, bulwark_kingsfall: 50,
};
function opaqueRowCenter(source: PixelRaster, y: number): number {
    let total = 0, count = 0;
    for (let x = 0; x < source.width; x++) {
        if (!source.rgba[(y * source.width + x) * 4 + 3]) continue;
        total += x;
        count++;
    }
    return count ? total / count : source.width / 2;
}
function grip(source: PixelRaster, cls: HeroClass, illustration: string): Point {
    const cached = grips.get(source);
    if (cached) return cached;
    const y = cls === "warrior" ? (bladeHandles[illustration] ?? Math.round(source.height * .83)) : Math.round(source.height * .59);
    const midpoint = cls === "warrior" ? .5 : 0;
    const result: Point = [opaqueRowCenter(source, y) + midpoint, y + midpoint];
    grips.set(source, result);
    return result;
}
function weaponScale(source: PixelRaster, cls: HeroClass, illustration: string): number {
    const height = cls === "warrior" ? 25 : cls === "mage" ? 38 : 29;
    // Broad focus crowns need a width limit as well as a shaft-height limit.
    const broadFocus = illustration === "willow_focus" || illustration === "tempo_starfall_spire";
    return Math.min(height / source.height, cls === "mage" ? (broadFocus ? 14 : 20) / source.width : Infinity);
}
function heavyGripAngle(look: HeroAppearance, frame?: number) {
    return look.slots.weapon?.classWeapon && frame !== undefined
        ? heroAttackKey(look,frame)!.angle : heavyAngle(frame);
}
function weaponTransform(look: HeroAppearance, pose: Pose | "flash", frame: number) {
    if (!look.slots.weapon || (look.classId === "monk" && look.slots.weapon.weaponForm !== "quarterstaff")) return;
    const s = nativeSkin(look.slots.weapon);
    const cls = look.classId;
    const key = pose === "attack" ? heroAttackKey(look,frame) : undefined;
    const { rig: r } = frameRig(look, pose, frame);
    const hand = usesLeftHand(cls) ? r.far : r.near;
    let position = posePoint(...hand, look, pose, frame);
    const form = s.weaponForm, cut = form && weaponCuts[form];
    const bow = cls === "ranger" && !form ? bows[s.illustration] : undefined;
    const source = bow ? bowLimbs(s, bow) : item(s);
    const anchor = cut?.grip ?? bow?.handle ?? grip(source, cls, s.illustration);
    const scale = cut ? cut.height / source.height : weaponScale(source, cls, s.illustration);
    // In the relaxed carry the bow turns slightly toward the viewer. At full
    // draw its limbs turn side-on and the string lies in the arrow's plane.
    const bowWidth = pose === "attack" ? [.88, 1, 1, 1, .96, .91, .84, .78][frame]! : .78;
    const facing = bow ? (bow.flipped ? -bowWidth : bowWidth) : 1;
    // Iron Vow holds the load for one extra key and drops through contact.
    const bladeArc = s.illustration === "darkwood_iron_vow" && pose === "attack"
        ? IRON_VOW_ANGLES[frame] : undefined;
    let angle = bladeArc ?? key?.angle ?? (cls === "warrior" ? 1.02 : cls === "mage" ? .36 : .16);
    if (isHeavy(form)) angle = heavyGripAngle(look, pose === "attack" ? frame : undefined);
    if (form === "crossbow") angle = pose === "attack" ? [1.32,1.48,1.50,1.32,1.40,1.55,1.43,1.34][frame]! : 1.34;
    if (form === "quarterstaff") {
        const far = posePoint(...r.far, look, pose, frame);
        const [left, right] = far[0] < position[0] ? [far, position] : [position, far];
        angle = Math.atan2(right[1] - left[1], right[0] - left[0]) + Math.PI / 2;
        const slide = pose === "attack" ? [-1, -2, 3, 5, 4, 2, 0, 0][frame]! : 0;
        position = [(left[0] + right[0]) / 2 + slide * Math.sin(angle), (left[1] + right[1]) / 2 - slide * Math.cos(angle)];
    }
    const point = (x: number, y: number): Point => {
        const dx = (x - anchor[0]) * scale * facing, dy = (y - anchor[1]) * scale;
        return [position[0] + dx * Math.cos(angle) - dy * Math.sin(angle), position[1] + dx * Math.sin(angle) + dy * Math.cos(angle)];
    };
    return { position, source, anchor, scale, angle, point, r, facing, bow, cut };
}
function arrowTip(palm: Point, nock: Point): Point {
    const shelf = palm[1] - 1.5;
    const slope = (shelf - nock[1]) / Math.max(1, palm[0] - nock[0]);
    return [palm[0] + 9, shelf + 9 * slope];
}
/** The Aurora glint follows the actual crown, upper bow limb, blade or fist. */
export function auroraSocket(look: HeroAppearance, pose: Pose, frame: number): Point {
    const mount = weaponTransform(look, pose, frame);
    if (!mount) return refinedBodySocket(look, pose, frame, "near");
    if (mount.cut) return mount.point(...mount.cut.tip);
    if (mount.bow) return mount.point(...mount.bow.upper);
    return mount.point(opaqueRowCenter(mount.source, 2), 2);
}
/** Projectile origin and blade tip use the identical held-weapon transform. */
export function refinedReleasePoint(look: HeroAppearance, frame = 2): Point | undefined {
    const mount = weaponTransform(look, "attack", frame);
    if (!mount) return;
    if (mount.cut) return mount.point(...mount.cut.tip);
    if (look.classId === "ranger") return arrowTip(mount.position, posePoint(...logical(bowDrawHand(look.slots.weapon?.classWeapon)), look, "attack", frame));
    const y = Math.min(2, mount.source.height - 1);
    return mount.point(opaqueRowCenter(mount.source, y), y);
}
function held(ctx: CanvasRenderingContext2D, look: HeroAppearance, pose: Pose | "flash", frame: number, outfit: PixelRaster, layer?: Layer) {
    const mount = weaponTransform(look, pose, frame);
    if (!mount) return;
    const { position: p, source, anchor, scale, angle, point, r, bow } = mount;
    ctx.save();
    ctx.translate(Math.round(p[0] * 2), Math.round(p[1] * 2));
    ctx.rotate(angle);
    ctx.scale(mount.facing, 1);
    ctx.drawImage(source.canvas, -anchor[0] * scale * 2, -anchor[1] * scale * 2, source.width * scale * 2, source.height * scale * 2);
    ctx.restore();
    if (bow) {
        const drawn = pose === "attack" && frame === 1;
        const limbTop = point(...bow.upper), limbBottom = point(...bow.lower);
        const recoil = look.slots.weapon?.classWeapon ? [0,0,2.5,-1.25,.75,-.25] : [0,0,1.25,-.5,.25];
        const spring = pose === "attack" ? recoil[frame] ?? 0 : 0;
        const draw: Point = drawn ? posePoint(...r.near, look, pose, frame)
            : [(limbTop[0] + limbBottom[0]) / 2 + spring, (limbTop[1] + limbBottom[1]) / 2];
        const double = ([x, y]: Point): Point => [x * 2, y * 2];
        const pen = new Pixels(ctx);
        pen.line("#d5c5a0", double(limbTop), double(draw));
        pen.line("#d5c5a0", double(draw), double(limbBottom));
        if (drawn) {
            const tip = double(arrowTip(p, draw));
            const slope = (tip[1] - draw[1] * 2) / (tip[0] - draw[0] * 2);
            const arrow = look.slots.weapon?.classWeapon ? look.slots.weapon : undefined;
            if (arrow) {
                pen.line(arrow.shade, [draw[0]*2,draw[1]*2+1], [tip[0],tip[1]+1]);
                pen.poly(arrow.base, [[tip[0]-7,tip[1]-3-7*slope],tip,[tip[0]-7,tip[1]+3-7*slope]]);
                const x = draw[0]*2+4, y = draw[1]*2+4*slope;
                pen.poly(arrow.light, [[x,y-2],[x+5,y+5*slope],[x,y+2]]);
            }
            pen.line(arrow?.trim ?? "#b99b65", double(draw), tip);
            pen.poly(arrow?.light ?? "#dadbd0", [[tip[0] - 5, tip[1] - 2 - 5 * slope], tip, [tip[0] - 5, tip[1] + 2 - 5 * slope]]);
        }
    }
    if (!layer) {
        // Repaint the curled fingers over the grip, including the draw hand
        // over a nocked string. Leave the handle visible above and below them.
        const hands = [usesLeftHand(look.classId) ? r.far : r.near];
        if (isHeavy(look.slots.weapon?.weaponForm) || look.slots.weapon?.weaponForm === "quarterstaff") hands.push(r.far);
        if (bow && pose === "attack" && frame === 1) hands.push(r.near);
        for (const hand of hands) {
            const cx = Math.round(64 + hand[0] * 2), cy = Math.round(120 + hand[1] * 2);
            for (let dy = -3; dy <= 3; dy++) {
                const half = Math.abs(dy) === 3 ? 1 : Math.abs(dy) === 2 ? 2 : 3;
                const x = cx - half, row = cy + dy, width = half * 2 + 1;
                const [px, py] = posePoint((x - 64) / 2, (row - 120) / 2, look, pose, frame);
                ctx.drawImage(outfit.canvas, x, row, width, 1, Math.round(px * 2), Math.round(py * 2), width, 1);
            }
        }
    }
}
/** Same physical pixel grid and layers feed combat and portraits. */
export function refinedAtlas(asset: ArtAsset, look: HeroAppearance, layer?: Layer, thread?: string): HTMLCanvasElement {
    const c = raster(asset.atlasWidth * 2, asset.atlasHeight * 2), ctx = ctxOf(c);
    const pose = (asset.id.split("/")[2] ?? "idle") as Pose | "flash";
    const outfits = new Map<object | boolean | number | "folded", PixelRaster>();
    for (const [i, f] of asset.frames.entries()) {
        const visualFrame = pose === "attack" && asset.frames.length === 4 ? i * 2 : i;
        ctx.save();
        ctx.beginPath();
        ctx.rect(f.x * 2, f.y * 2, asset.width * 2, asset.height * 2);
        ctx.clip();
        ctx.translate((f.x + asset.anchor.x) * 2, (f.y + asset.anchor.y) * 2);
        if (pose === "death") {
            if (i >= 2) {
                ctx.translate(54, -26);
                ctx.rotate(-Math.PI / 2);
            }
            else
                ctx.translate(-i * 4, i * 3);
        }
        const posture = frameRig(look, pose, visualFrame);
        const key = posture.fallen ? "folded" : posture.train ?? posture.guard ?? posture.arm ?? posture.draw ?? posture.strike;
        let body = outfits.get(key);
        if (!body) {
            body = outfit(look, layer, posture, thread);
            outfits.set(key, body);
        }
        warped(ctx, body, look, pose, visualFrame);
        if (!layer || layer === "weapon")
            held(ctx, look, pose, visualFrame, body, layer);
        ctx.restore();
    }
    if (pose === "flash") {
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = "#fff5dc";
        ctx.fillRect(0, 0, c.width, c.height);
    }
    return opaque(c, pose === "attack" && !!look.slots.weapon && (!layer || layer === "weapon")).canvas;
}
export function refinedIcon(s: GearSkin): HTMLCanvasElement {
    const source = item(nativeSkin(s)), c = raster(64, 64), ctx = ctxOf(c), [w, h] = fit(source, 56, 56);
    ctx.drawImage(source.canvas, Math.round((64 - w) / 2), Math.round((64 - h) / 2), Math.round(w), Math.round(h));
    return opaque(c).canvas;
}
