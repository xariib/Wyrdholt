import type { GearSkin, HeroClass } from "./gearSkins";
import type { PixelRaster } from "./refinedPixelAssets";
import { Pixels } from "./pixels";
import { CLASS_CUT } from "./gearDesigns";

// Native 128px body landmarks. The shoulder and belt of the attacking body are
// measured separately because the upper body turns while the feet stay planted.
interface Torso { left: number; top: number; width: number; belt: number }
const torsos: Record<HeroClass, [Torso, Torso]> = {
    monk:    [{ left: 50, top: 43, width: 30, belt: 70 }, { left: 51, top: 45, width: 30, belt: 70 }],
    warrior: [{ left: 47, top: 43, width: 34, belt: 72 }, { left: 49, top: 45, width: 34, belt: 73 }],
    mage:    [{ left: 47, top: 40, width: 34, belt: 67 }, { left: 47, top: 41, width: 35, belt: 69 }],
    ranger:  [{ left: 49, top: 46, width: 30, belt: 71 }, { left: 50, top: 45, width: 32, belt: 71 }],
};

// Source row at the bottom of the illustrated belt. Each row follows the cuts
// in monk, warrior, mage, ranger order. Short jackets and long robes can share
// a family without putting a short jacket's belt down at the wearer's knees.
const waistlines: Record<string, readonly number[]> = {
    trail_tunic: [.63,.70,.58,.60], rootwoven_coat: [.65,.70,.45,.65],
    ironbark_mantle: [.65,.73,.49,.64], cinderweave: [.61,.65,.49,.62],
    darkwood_broodveil_coat: [0,.75],
    last_light_vest: [.55,.68,.50,.61],
    temple_vest: [.58], bastion_mail: [0,.67], spellweave_robe: [0,0,.49],
    precision_ironbark_mantle: [.80,.82,.39,.73], tempo_ironbark_mantle: [.66,.73,.44,.61],
    bulwark_ironbark_mantle: [.60,.62,.48,.62],
    precision_cinderweave: [.81,.82,.49,.71], tempo_cinderweave: [.68,.69,.48,.62],
    bulwark_cinderweave: [.75,.72,.44,.62],
    precision_last_light_vest: [.65,.66,.47,.59], tempo_last_light_vest: [.63,.70,.48,.59],
    bulwark_last_light_vest: [.60,.66,.44,.62],
};

// A hanging mantle, split riding cloak or long shoulder sash has a rear panel.
// Plate skirts and the front panels of a mage's robe stay on the torso.
const backPanels: Record<HeroClass, readonly string[]> = {
    monk: ["tempo_cinderweave", "tempo_last_light_vest", "last_light_vest"],
    warrior: ["tempo_last_light_vest"],
    ranger: ["rootwoven_coat", "ironbark_mantle", "tempo_last_light_vest"],
    mage: ["precision_ironbark_mantle", "tempo_cinderweave", "tempo_last_light_vest", "bulwark_last_light_vest"],
};
export function hasBackPanel(skin: GearSkin): boolean {
    const cut = skin.illustration === "hunt_rift_ironroot" ? skin.family : skin.illustration;
    return backPanels[skin.classId].includes(cut);
}

export function drawBackPanel(ctx: CanvasRenderingContext2D, skin: GearSkin, strike: boolean) {
    if (!hasBackPanel(skin)) return;
    const mount = torsos[skin.classId][strike ? 1 : 0];
    const x = mount.left + 5, y = mount.top + 4;
    const hem = skin.classId === "mage" ? 111 : skin.classId === "warrior" ? 103 : 96;
    // The fold hangs from the rear shoulder. In extension its free end trails
    // further left. All coordinates then travel through the body's pose warp.
    const tip = mount.left - (strike ? 17 : 12);
    const pen = new Pixels(ctx);
    pen.poly("#27232f", [[x,y],[x+10,y+3],[x+9,hem-6],[x,hem-5],[tip+7,hem],[tip+6,hem-3],[tip,hem-1],[tip+5,hem-17]]);
    pen.poly(skin.shade, [[x+1,y+1],[x+8,y+5],[x+7,hem-8],[x-1,hem-7],[tip+8,hem-2],[tip+7,hem-5],[tip+2,hem-3],[tip+7,hem-18]]);
    pen.poly(skin.base, [[x+2,y+3],[x+5,y+5],[tip+9,hem-6],[tip+3,hem-4],[tip+8,hem-18]]);
    pen.line(skin.trim, [tip+3,hem-5], [tip+8,hem-7]);
    pen.line(skin.base, [x+6,y+14], [tip+11,hem-7]);
}

export function fitChest(ctx: CanvasRenderingContext2D, source: PixelRaster, skin: GearSkin, strike: boolean) {
    const cls = skin.classId, mount = torsos[cls][strike ? 1 : 0];
    const cut = skin.illustration === "hunt_rift_ironroot" ? skin.family : skin.illustration;
    const waist = waistlines[cut]?.[CLASS_CUT[cls]];
    if (!waist) throw new Error("Missing chest fit for " + skin.id);
    const split = Math.round(source.height * waist);
    const robe = cls === "mage" && cut !== "trail_tunic";
    const hem = robe ? 114 : hasBackPanel(skin) ? mount.belt + 3
        : mount.belt + Math.round((1 - waist) * 44);
    const { left, top, width, belt } = mount;
    // Mount the bodice at the shoulders and belt. Keep the lower front panels
    // of robes wide enough to follow the stance without stretching the bodice.
    ctx.drawImage(source.canvas, 0, 0, source.width, split, left, top, width, belt - top);
    if (!robe) {
        ctx.drawImage(source.canvas, 0, split, source.width, source.height - split, left, belt, width, hem - belt);
        return;
    }
    for (let y = belt; y < hem; y++) {
        const t = (y - belt) / (hem - belt);
        const row = split + Math.floor(t * (source.height - split));
        const flare = Math.round(t * (strike ? 12 : 5));
        ctx.drawImage(source.canvas, 0, row, source.width, 1, left - flare, y, width + 2 * flare, 1);
    }
}
