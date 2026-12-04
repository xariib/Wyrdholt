import type { GearSkin, HeroClass } from "./gearSkins";
import type { PixelRaster } from "./refinedPixelAssets";
import type { PixelPoint } from "./pixels";

// Width on the native body, then the point on the illustrated rim that touches
// the forward brow. Ribbons, cheek guards and plumes extend beyond that point.
type Cut = readonly [width: number, browX: number, browY: number];
const cuts: Record<string, Partial<Record<HeroClass, Cut>>> = {
    linen_hood:            { monk:[27,.81,.32], warrior:[27,.75,.22], mage:[27,.79,.24], ranger:[28,.77,.24] },
    scout_hood:            { monk:[29,.79,.29], warrior:[27,.76,.22], mage:[27,.78,.23], ranger:[35,.83,.30] },
    seers_circlet:         { monk:[22,.72,.44], warrior:[24,.73,.47], mage:[23,.56,.52], ranger:[24,.72,.41] },
    crown_of_thorns:       { monk:[24,.72,.66], warrior:[25,.74,.66], mage:[25,.72,.66], ranger:[25,.74,.65] },
    cinder_crown:          { monk:[23,.72,.65], warrior:[24,.73,.65], mage:[24,.73,.68], ranger:[24,.73,.65] },
    scribe_hood:           { mage:[28,.78,.22] },
    watch_helm:            { warrior:[27,.78,.39] },
    darkwood_silkshroud_hood: { warrior: [31,.76,.30] },
    precision_seers_circlet:   { monk:[28,.78,.27], warrior:[24,.71,.44], mage:[23,.73,.42], ranger:[27,.78,.23] },
    tempo_seers_circlet:       { monk:[28,.80,.35], warrior:[26,.74,.36], mage:[27,.80,.19], ranger:[26,.73,.25] },
    bulwark_seers_circlet:     { monk:[25,.70,.38], warrior:[26,.73,.43], mage:[23,.72,.44], ranger:[27,.73,.43] },
    precision_crown_of_thorns: { monk:[22,.70,.40], warrior:[24,.49,.50], mage:[23,.69,.38], ranger:[26,.72,.43] },
    tempo_crown_of_thorns:     { monk:[23,.69,.81], warrior:[25,.60,.44], mage:[24,.67,.56], ranger:[30,.58,.73] },
    bulwark_crown_of_thorns:   { monk:[23,.67,.48], warrior:[24,.72,.51], mage:[23,.70,.53], ranger:[24,.73,.46] },
    precision_cinder_crown:    { monk:[30,.76,.53], warrior:[29,.76,.48], mage:[23,.68,.56], ranger:[28,.76,.56] },
    tempo_cinder_crown:        { monk:[32,.79,.31], warrior:[30,.78,.44], mage:[28,.70,.33], ranger:[31,.79,.44] },
    bulwark_cinder_crown:      { monk:[24,.72,.44], warrior:[25,.73,.41], mage:[26,.69,.50], ranger:[28,.72,.33] },
};

// The inventory illustrations include shadow inside the unworn hood. Remove
// only its opening on the dressed sprite, keeping the piping and lower collar.
type Opening = readonly PixelPoint[];
const sideHood: Opening = [[.43,.59],[.52,.40],[.68,.26],[.84,.19],[.90,.20],[.87,.37],[.89,.52],[.95,.60],[.78,.72],[.58,.65]];
const highHood: Opening = [[.54,.62],[.55,.47],[.64,.35],[.78,.27],[.88,.27],[.91,.37],[.87,.54],[.89,.68],[.79,.78],[.66,.72]];
const roundHood: Opening = [[.49,.62],[.49,.45],[.57,.32],[.73,.23],[.87,.22],[.90,.30],[.91,.49],[.89,.64],[.76,.77],[.65,.78]];
const openings: Record<string, Partial<Record<HeroClass, Opening>>> = {
    linen_hood: { mage:sideHood, monk:highHood, warrior:roundHood },
    scout_hood: { mage:sideHood, warrior:sideHood, monk:highHood },
    scribe_hood: { mage:sideHood },
    darkwood_silkshroud_hood: { warrior: [[.43,.68],[.53,.47],[.66,.35],[.83,.29],[.86,.50],[.96,.79],[.76,.87],[.53,.83]] },
};

const rangerHoods = new Set(["linen_hood", "scout_hood", "precision_seers_circlet", "tempo_seers_circlet", "bulwark_cinder_crown"]);
// Native brow, cheek and jaw contours. The Ranger turns farther into
// profile when drawing the bow, moving the cheek back under the rim.
const rangerFace: readonly [Opening, Opening] = [
    [[70,32],[67,34],[65,36],[63,39],[65,42],[68,44],[75,46]],
    [[69,33],[66,35],[64,37],[62,40],[62,42],[64,44],[69,46],[76,47]],
];

// The visor's horizontal opening. Remove its recessed lining when worn so the
// face shows through between the nose bridge and cheek guards.
const visors: Record<string, Partial<Record<HeroClass, PixelPoint>>> = {
    watch_helm: { warrior:[.44,.86] },
    precision_seers_circlet: { warrior:[.29,.87] },
    tempo_seers_circlet: { warrior:[.38,.84] },
    bulwark_seers_circlet: { monk:[.29,.83], warrior:[.34,.83], mage:[.26,.83], ranger:[.36,.84] },
    precision_crown_of_thorns: { warrior:[.25,.78], ranger:[.31,.86] },
    tempo_crown_of_thorns: { warrior:[.22,.62] },
    bulwark_crown_of_thorns: { monk:[.32,.81], warrior:[.31,.83], ranger:[.33,.82] },
    precision_cinder_crown: { warrior:[.53,.89], ranger:[.43,.88] },
    tempo_cinder_crown: { warrior:[.49,.89] },
    bulwark_cinder_crown: { monk:[.38,.84], warrior:[.43,.78], mage:[.26,.81] },
};

export function enclosesHair(skin: GearSkin): boolean {
    return !!openings[skin.illustration]?.[skin.classId] || skin.illustration === "watch_helm"
        || (skin.classId === "ranger" && rangerHoods.has(skin.illustration));
}

// Foreshortening and opening a visor can separate a single highlight or thorn
// from its base. Keep the native pixels connected to material on the wearer.
function trimLoosePixels(ctx: CanvasRenderingContext2D, body: PixelRaster, x: number, y: number, width: number, height: number) {
    const image = ctx.getImageData(x, y, width, height);
    const seated = new Uint8Array(width * height);
    const queue: number[] = [];
    for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
        const i = row * width + col, bodyPixel = (y + row) * body.width + x + col;
        if (image.data[i * 4 + 3]! >= 128 && body.rgba[bodyPixel * 4 + 3]) {
            seated[i] = 1;
            queue.push(i);
        }
    }
    for (let next = 0; next < queue.length; next++) {
        const point = queue[next]!, col = point % width, row = Math.floor(point / width);
        for (let yy = Math.max(0, row - 1); yy <= Math.min(height - 1, row + 1); yy++) {
            for (let xx = Math.max(0, col - 1); xx <= Math.min(width - 1, col + 1); xx++) {
                const i = yy * width + xx;
                if (!seated[i] && image.data[i * 4 + 3]! >= 128) {
                    seated[i] = 1;
                    queue.push(i);
                }
            }
        }
    }
    for (let i = 0; i < seated.length; i++) if (!seated[i]) image.data[i * 4 + 3] = 0;
    ctx.putImageData(image, x, y);
}

export function fitHeadgear(target: PixelRaster, source: PixelRaster, body: PixelRaster, skin: GearSkin, brow: PixelPoint, strike: boolean) {
    const cut = cuts[skin.illustration]?.[skin.classId] ?? cuts[skin.family]?.[skin.classId];
    if (!cut) throw new Error(`Missing headgear fit for ${skin.id}`);
    const [width, bx, by] = cut;
    const height = Math.round(width * source.height / source.width);
    const opening = openings[skin.illustration]?.[skin.classId];
    const rangerHood = skin.classId === "ranger" && rangerHoods.has(skin.illustration);
    const near = Math.round(bx * width), far = Math.min(opening === sideHood || rangerHood ? 2 : 4, width - near);
    const seam = Math.round(bx * source.width);
    const x = Math.round(64 + brow[0] * 2) - near, y = Math.round(120 + brow[1] * 2 - by * height);
    const atX = (u: number) => x + (u <= bx ? u * near / bx : near + (u - bx) * far / (1 - bx));
    const ctx = target.canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    // The heroes face three-quarters right. Only the longer near side needs
    // the full illustrated width for the tie or plume.
    ctx.drawImage(source.canvas, 0, 0, seam, source.height, x, y, near, height);
    ctx.drawImage(source.canvas, seam, 0, source.width - seam, source.height, x + near, y, far, height);
    if (skin.classId === "ranger") {
        const face = rangerFace[strike ? 1 : 0];
        const [startX, startY] = face[0]!, [endX, endY] = face.at(-1)!;
        // The illustration's recessed lining belongs behind the profile.
        // Cut to the far edge while leaving the brim and collar in place.
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath(); ctx.moveTo(startX, startY);
        for (const point of face.slice(1)) ctx.lineTo(...point);
        ctx.lineTo(Math.max(endX, x + near + far), endY);
        ctx.lineTo(x + near + far, startY);
        ctx.closePath(); ctx.fill(); ctx.restore();
    } else if (opening) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        opening.forEach(([px, py], i) => i ? ctx.lineTo(atX(px), y + py * height) : ctx.moveTo(atX(px), y + py * height));
        ctx.closePath(); ctx.fill(); ctx.restore();
    }
    const visor = visors[skin.illustration]?.[skin.classId];
    if (visor) {
        const left = Math.round(atX(visor[0])), right = Math.round(atX(visor[1]));
        const top = y + Math.round(height * by);
        const lining = ctx.getImageData(left, top, right - left, y + height - top);
        for (let i = 0; i < lining.data.length; i += 4) {
            if (Math.max(lining.data[i]!, lining.data[i + 1]!, lining.data[i + 2]!) < 85) lining.data[i + 3] = 0;
        }
        ctx.putImageData(lining, left, top);
    }
    // Hide the far side of an illustrated hoop only where the head occludes it.
    let rear: PixelPoint | undefined;
    if (skin.illustration === "crown_of_thorns") rear = [0,.45];
    if (skin.illustration === "seers_circlet" && skin.classId !== "ranger") rear = [0,.26];
    if (skin.illustration === "cinder_crown") rear = [.82,1];
    if (skin.illustration === "precision_crown_of_thorns" && skin.classId === "monk") rear = [.70,1];
    if (skin.illustration === "tempo_crown_of_thorns" && skin.classId === "monk") {
        ctx.clearRect(x, y, near + far, Math.round(height * .47));
    }
    if (skin.illustration === "bulwark_crown_of_thorns" && skin.classId === "mage") rear = [.74,1];
    if (rear) {
        ctx.save(); ctx.beginPath();
        ctx.rect(x, y + Math.round(rear[0] * height), near + far, Math.ceil((rear[1] - rear[0]) * height));
        ctx.clip(); ctx.globalCompositeOperation = "destination-out";
        ctx.drawImage(body.canvas, 0, 0); ctx.restore();
    }
    trimLoosePixels(ctx, body, x, y, near + far, height);
}
