import type { WeaponForm } from "@emberbound/shared-types";
import type { GearSkin } from "./gearSkins";
import { Pixels, type PixelPoint as Point } from "./pixels";
import { pixelsOf, raster, type PixelRaster } from "./refinedPixelAssets";

interface WeaponCut {
    size: Point;
    grip: Point;
    tip: Point;
    height: number; // worn height in logical world pixels
}
export const weaponCuts: Record<WeaponForm, WeaponCut> = {
    axe:         { size: [23, 45], grip: [9, 34],  tip: [17, 7],  height: 22 },
    greataxe:    { size: [32, 60], grip: [11, 51], tip: [26, 9],  height: 30 },
    greatsword:  { size: [22, 60], grip: [10, 52], tip: [10, 0],  height: 30 },
    mace:        { size: [22, 48], grip: [10, 37], tip: [10, 1],  height: 23 },
    knuckles:    { size: [18, 19], grip: [9, 13],  tip: [9, 17],  height: 8 },
    quarterstaff:{ size: [7, 60],  grip: [3, 30],  tip: [3, 0],   height: 39 },
    wand:        { size: [13, 36], grip: [5, 28],  tip: [7, 0],   height: 19 },
    ritualKnife: { size: [16, 34], grip: [8, 27],  tip: [12, 0],  height: 16 },
    crossbow:    { size: [34, 37], grip: [16, 24], tip: [16, 0],  height: 19 },
};

const ink = "#222330", steel = "#586579", bevel = "#a9b5b7", edge = "#e3d8bb";
const bark = "#614532", wood = "#a67c4f", worn = "#d3ab6b";
const cuts = new Map<string, PixelRaster>();
export function armoryBytes(): number {
    return [...cuts.values()].reduce((bytes, cut) => bytes + cut.width * cut.height * 8, 0);
}

/** Original grid drawings. The same grip, materials and cutting edge appear in both views. */
export function armorySprite(skin: GearSkin, form: WeaponForm): PixelRaster {
    const key = form + "/" + (skin.ancientTile === undefined ? skin.illustration : "forge/" + skin.ancientTile);
    const cached = cuts.get(key);
    if (cached) return cached;
    const spec = weaponCuts[form], out = raster(...spec.size);
    const p = new Pixels(out.canvas.getContext("2d", { willReadFrequently: true })!);
    const haft = (x: number, top: number, bottom: number, wrap: number) => {
        p.rect(ink, x-2, top, 5, bottom-top+1);
        p.rect(bark, x-1, top+1, 3, bottom-top-1);
        p.rect(wood, x-1, top+2, 1, bottom-top-3);
        for (let y=wrap; y<bottom-2; y+=3) p.line(skin.trim, [x-1,y], [x+1,y+1]);
        p.rect(steel, x-2, bottom-2, 5, 2);
        p.rect(bevel, x-1, bottom-2, 2, 1);
    };
    if (form === "axe" || form === "greataxe") {
        const heavy = form === "greataxe", x = spec.grip[0];
        haft(x, 2, spec.size[1]-1, heavy ? 39 : 28);
        const head = new Pixels(p.ctx, (a,b) => [a * (heavy ? 1.37 : 1), b * (heavy ? 1.35 : 1)]);
        head.poly(ink, [[0,5],[5,4],[8,1],[12,2],[13,5],[17,5],[20,1],[22,4],[23,10],[22,16],[19,20],[14,24],[12,23],[14,17],[12,13],[8,11],[4,12],[0,10]]);
        head.poly(steel, [[1,6],[6,5],[8,3],[11,3],[12,7],[18,6],[20,3],[21,8],[21,14],[18,19],[15,21],[16,16],[13,11],[8,10],[4,10],[1,9]]);
        head.poly(bevel, [[19,6],[20,3],[22,8],[21,15],[18,19],[15,21],[18,15],[19,11]]);
        head.line(edge, [21,8], [21,12]); head.line(edge, [20,15], [18,18]);
        head.rect(worn, 7,5,3,4); head.rect(bark, 8,6,2,2);
        if (heavy) {
            // A swept back spike balances the crescent bit. The hand axe ends at a flat poll.
            p.poly(ink, [[0,0],[4,2],[9,5],[11,8],[8,12],[5,11],[2,8]]);
            p.poly(steel, [[1,2],[5,4],[9,7],[8,10],[5,9],[3,7]]);
            p.line(bevel,[1,2],[6,5]);
            head.line(skin.trim,[11,8],[14,9]); head.line(skin.trim,[14,9],[17,8]);
        }
    } else if (form === "greatsword" || form === "ritualKnife") {
        const long = form === "greatsword", x = spec.grip[0], guard = long ? 39 : 21;
        haft(x, guard-1, spec.size[1]-1, guard+3);
        if (long) {
            p.poly(ink, [[10,0],[15,9],[15,26],[13,35],[13,40],[7,40],[7,35],[5,31],[6,10]]);
            p.poly(steel, [[10,2],[13,9],[13,29],[11,35],[11,39],[8,39],[8,34],[7,30],[8,11]]);
            p.poly(bevel, [[10,2],[11,10],[10,32],[8,36],[7,30],[8,11]]);
            p.line(edge,[8,12],[7,29]); p.line(skin.trim,[11,12],[11,26]);
        } else {
            p.poly(ink, [[12,0],[15,1],[13,7],[13,12],[10,17],[10,23],[5,22],[3,15],[5,10],[9,6]]);
            p.poly(steel, [[12,2],[11,8],[12,12],[9,17],[9,21],[6,21],[5,15],[6,11],[10,7]]);
            p.poly(bevel, [[12,2],[10,8],[7,13],[7,19],[5,16],[6,11]]);
            p.line(skin.trim,[10,10],[8,14]);
        }
        p.poly(ink, [[0,guard-3],[3,guard-2],[x-3,guard],[x+2,guard],[spec.size[0]-2,guard-4],[spec.size[0]-1,guard-1],[x+3,guard+3],[x-2,guard+3],[2,guard+1]]);
        p.line(worn,[2,guard-1],[x-2,guard+1]); p.line(wood,[x+1,guard+1],[spec.size[0]-3,guard-2]);
        p.rect(skin.trim,x-1,guard,3,2);
    } else if (form === "mace") {
        haft(10, 11, 47, 29);
        p.poly(ink, [[10,0],[13,3],[15,3],[19,6],[21,12],[18,17],[14,19],[12,22],[8,21],[6,18],[2,17],[0,12],[3,5],[7,4]]);
        p.poly(steel, [[9,2],[12,2],[14,6],[16,5],[19,9],[19,13],[15,17],[12,18],[10,20],[7,17],[3,16],[2,12],[5,6],[8,6]]);
        p.poly(bevel, [[8,5],[10,3],[9,11],[9,18],[6,15],[5,12]]);
        p.line(edge,[6,10],[7,6]); p.line(ink,[12,5],[11,16]); p.line(bevel,[16,7],[16,14]);
        p.rect(worn,8,19,6,2); p.rect(skin.trim,9,23,3,2);
    } else if (form === "knuckles") {
        p.poly(ink, [[3,0],[13,0],[15,3],[15,6],[17,8],[18,14],[15,18],[5,19],[1,16],[0,9],[2,6]]);
        p.poly(bark, [[4,1],[12,1],[14,4],[13,8],[16,10],[16,14],[13,17],[5,17],[2,15],[2,10],[4,7]]);
        p.poly(steel, [[2,9],[5,7],[8,8],[10,7],[14,7],[16,10],[16,13],[14,16],[3,16],[1,13]]);
        for (const x of [3,7,11]) { p.rect(bevel,x,9,3,4); p.rect(edge,x,9,2,1); }
        p.line(worn,[4,3],[12,4]); p.line(skin.trim,[3,6],[11,7]);
    } else if (form === "quarterstaff") {
        haft(3, 0, 59, 52);
        for (const y of [2,6,24,28,32,49]) { p.rect(skin.shade,1,y,5,3); p.rect(skin.light,1,y,3,1); }
        p.line(worn,[3,11],[3,18]); p.line(wood,[4,36],[4,43]);
    } else if (form === "wand") {
        haft(5, 10, 35, 23);
        p.poly(ink, [[6,0],[9,0],[12,5],[11,10],[8,15],[8,18],[3,18],[1,13],[0,8],[2,5],[4,8]]);
        p.poly("#ad553c", [[7,1],[9,2],[10,6],[8,10],[6,12],[5,8]]);
        p.line("#f3ac69",[7,3],[6,7]); p.rect(edge,7,2,1,2);
        p.line(wood,[2,8],[4,14],2); p.line(worn,[5,14],[10,8]); p.rect(skin.trim,4,16,4,2);
    } else {
        // The bolt runs between two sprung limbs. The stock ends at the shoulder side.
        p.poly(ink, [[14,5],[18,5],[19,21],[22,31],[20,36],[16,36],[13,28],[12,19]]);
        p.poly(bark, [[15,6],[17,6],[18,22],[20,31],[19,34],[17,34],[14,27],[14,17]]);
        p.line(wood,[15,9],[15,22]); p.line(worn,[16,26],[18,32]);
        p.line(ink,[1,18],[16,8],3); p.line(ink,[16,8],[31,17],3);
        p.line(steel,[1,17],[15,8],2); p.line(steel,[17,8],[31,16],2);
        p.line(bevel,[3,16],[12,10]); p.line(bevel,[19,10],[29,15]);
        // The cord needs two native texels through the recoil rotation.
        // Keep a dark lower edge so the thicker diagonal stays distinct from the wood.
        p.line(bark,[1,17],[16,23],2); p.line(bark,[16,23],[32,16],2);
        p.line(worn,[1,17],[16,23]); p.line(worn,[16,23],[32,16]);
        p.line(wood,[16,4],[16,22]); p.poly(bevel,[[16,0],[19,6],[16,5],[14,6]]);
        p.rect(skin.trim,14,9,5,3); p.rect(edge,15,9,2,1);
    }
    if (skin.ancientTile !== undefined && form === "greatsword") {
        // The socket and the tip stay fixed. Only the forged guard, centre
        // channel and runes differ between the five two-handed blades.
        p.poly(skin.shade, [[10,4],[13,10],[13,29],[10,37],[8,28],[8,11]]);
        p.poly(skin.base, [[10,5],[12,11],[11,29],[10,33],[9,27],[9,11]]);
        p.line(skin.light,[8,10],[7,29]);
        p.line(skin.trim,[11,10],[10,28]);
        for (const y of [14,22,30]) {
            p.line(skin.light,[9,y],[12,y-3]);
            p.rect(skin.trim,9,y,2,1);
        }
        p.poly(skin.base, [[1,35],[9,38],[11,38],[20,35],[18,39],[10,42],[3,39]]);
        p.line(skin.light,[2,36],[11,39]);
        p.line(skin.light,[11,39],[19,36]);
        p.poly(skin.trim,[[8,39],[10,35],[12,39],[10,42]]);
        p.rect("#fffbd7",9,37,2,2);
    } else if (skin.ancientTile !== undefined && form === "knuckles") {
        p.poly(skin.base, [[3,3],[12,3],[13,8],[16,10],[15,15],[3,15],[1,11],[5,7]]);
        p.line(skin.trim,[4,5],[13,6]);
        for (const x of [3,7,11]) {
            p.rect(skin.shade,x,9,4,5);
            p.rect(skin.light,x,9,3,3);
            p.rect(skin.trim,x,9,2,1);
        }
    }
    const ready = pixelsOf(out.canvas);
    cuts.set(key, ready);
    return ready;
}
