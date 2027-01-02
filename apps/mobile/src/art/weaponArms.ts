import type { HeroClass } from "./gearSkins";
import type { WeaponForm } from "@emberbound/shared-types";
import type { PixelPoint as Point } from "./pixels";

// Native pixels on the 128px illustrations. The sword arm starts at the
// Warrior's right shoulder. The Ranger and Mage carry in their left hands.
interface ArmPose { shoulder: Point; elbow: Point; palm: Point }
interface ArmArt {
    source: ArmPose;
    sleeve: readonly Point[];
    forearm?: readonly Point[];
    erase: readonly Point[];
}
const arm = (shoulder: Point, elbow: Point, palm: Point): ArmPose => ({ shoulder, elbow, palm });
const swordArm = (elbow: Point, palm: Point) => arm([53, 50], elbow, palm);
const swordReady = swordArm([49, 64], [62, 68]);
const bowArm = (elbow: Point, palm: Point) => arm([75, 53], elbow, palm);
const bowReady = bowArm([86, 65], [103, 66]);
const staffArm = (elbow: Point, palm: Point) => arm([75, 49], elbow, palm);
const staffReady = staffArm([82, 63], [90, 68]);

export const isHeavy = (form?: WeaponForm) => form === "greatsword" || form === "greataxe";
const heavyReady = swordArm([48,63], [63,67]);
const heavySwing = [
    swordArm([49,59], [60,53]), swordArm([52,55], [63,48]), swordArm([60,55], [72,53]),
    swordArm([63,57], [75,58]), swordArm([62,62], [73,67]), swordArm([56,65], [68,70]),
    swordArm([50,65], [64,69]), heavyReady,
];
const heavyAngles = [-.52, -.24, .93, 1.62, 2.12, 2.30, 1.70, 1.12];
export const heavyAngle = (frame?: number) => frame === undefined ? 1.12 : heavyAngles[frame]!;
const supportElbows: readonly Point[] = [[66,56], [67,51], [81,58], [83,62], [83,67], [80,68], [79,66], [78,64]];
const crossbowAim = [
    bowArm([85,62],[96,60]), bowArm([84,57],[98,53]), bowArm([86,56],[100,52]),
    bowArm([83,53],[97,49]), bowArm([82,53],[96,51]), bowArm([84,59],[97,57]),
    bowArm([85,61],[98,61]), bowReady,
];

/** Place the far fingers nine native pixels up the same haft as the near fingers. */
export function supportArm(primary: ArmPose, angle: number, attackFrame?: number, forged = false): ArmPose {
    const palm: Point = [primary.palm[0] + 9 * Math.sin(angle), primary.palm[1] - 9 * Math.cos(angle)];
    // Keep the rear sleeve below the cheek as the primary hand lifts the weapon.
    // Let Oathbreaker's supporting elbow lead the blade through the low cut.
    const elbow: Point = forged && attackFrame === 4 ? [88,69] : supportElbows[attackFrame ?? 7]!;
    return arm([76, 51], elbow, palm);
}

const arms = {
    warrior: {
        ready: swordReady,
        attack: [
            swordArm([44, 60], [44, 49]), swordArm([48, 52], [54, 42]),
            swordArm([67, 52], [82, 54]), swordArm([68, 56], [82, 60]),
            swordArm([67, 60], [79, 66]), swordArm([61, 65], [73, 71]),
            swordArm([54, 65], [67, 70]), swordReady,
        ],
        art: {
            source: arm([73, 50], [85, 52], [98, 51]),
            sleeve: [[69,49],[73,43],[77,42],[83,44],[88,46],[88,54],[86,58],[81,58],[77,56],[71,56],[69,54]],
            forearm: [[84,49],[89,47],[93,48],[95,46],[99,46],[101,48],[101,54],[98,57],[94,55],[89,56],[84,57],[82,54]],
            erase: [[34,45],[51,44],[55,47],[59,50],[59,55],[56,60],[54,65],[51,68],[50,73],[54,77],[54,82],[51,85],[34,85]],
        },
    },
    ranger: {
        ready: bowReady,
        // The elbow unlocks after release. The bow settles ahead of the wrist.
        attack: [bowArm([85, 60], [99, 56]), null, null, null, bowArm([85,56],[99,51]),
            bowArm([86,60],[99,56]), bowArm([85, 62], [99, 60]), bowReady],
        art: {
            source: arm([71, 50], [82, 50], [96, 47]),
            sleeve: [[68,48],[70,44],[75,44],[79,46],[83,45],[85,45],[85,52],[82,55],[75,55],[69,54]],
            forearm: [[81,47],[85,46],[91,46],[94,43],[98,43],[100,45],[100,50],[98,52],[94,52],[91,51],[85,52],[81,53]],
            erase: [[75,54],[79,54],[81,61],[84,68],[87,76],[87,83],[82,85],[78,81],[78,75],[76,69],[74,63]],
        },
    },
    mage: {
        ready: staffReady,
        attack: [staffArm([84, 59], [93, 60]), staffArm([84, 53], [94, 49]),
            null, null, staffArm([83, 53], [91, 48]), staffArm([85, 56], [93, 55]), staffArm([84, 58], [92, 57]), staffReady],
        art: {
            source: arm([72, 47], [84, 47], [93, 39]),
            // Keep the open bell sleeve and the hand inside it as one piece.
            sleeve: [[69,43],[73,40],[77,40],[81,42],[85,39],[89,39],[89,35],[95,34],[97,38],[96,43],[93,46],[93,55],[90,64],[87,70],[82,68],[77,63],[72,58],[69,54]],
            erase: [[75,48],[79,48],[80,58],[85,63],[87,69],[86,73],[87,80],[84,83],[79,82],[78,77],[76,72],[75,67]],
        },
    },
} satisfies Record<Exclude<HeroClass, "monk">, { ready: ArmPose; attack: (ArmPose | null)[]; art: ArmArt }>;

// Native palm and elbow positions, from load to return. A null pose uses the
// existing extended illustration at the moment of release.
const forgeArms = {
    warrior: [
        swordArm([45,62],[56,56]), swordArm([46,57],[58,51]), swordArm([61,53],[74,55]),
        swordArm([64,58],[77,62]), swordArm([62,64],[74,69]), swordArm([57,66],[69,71]),
        swordArm([51,65],[65,68]), heavyReady,
    ],
    mage: [
        staffArm([85,62],[95,65]), staffArm([85,57],[94,52]), null, null,
        staffArm([85,52],[96,50]), staffArm([82,57],[92,57]), staffArm([80,61],[88,64]), staffReady,
    ],
    ranger: [
        bowArm([85,61],[97,59]), null, null, null, bowArm([87,53],[101,48]),
        bowArm([85,59],[97,55]), bowArm([83,63],[97,62]), bowReady,
    ],
};

export function weaponArm(cls: HeroClass, armed: boolean, attackFrame?: number, form?: WeaponForm, forged = false): ArmPose | undefined {
    if (!armed || cls === "monk") return;
    if (forged && attackFrame !== undefined) return forgeArms[cls][attackFrame] ?? undefined;
    if (isHeavy(form)) return attackFrame === undefined ? heavyReady : heavySwing[attackFrame];
    if (form === "crossbow") return attackFrame === undefined ? bowReady : crossbowAim[attackFrame];
    return attackFrame === undefined ? arms[cls].ready : arms[cls].attack[attackFrame] ?? undefined;
}

function outline(ctx: CanvasRenderingContext2D, points: readonly Point[]) {
    ctx.beginPath();
    ctx.moveTo(...points[0]!);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
}

export function eraseWeaponArm(ctx: CanvasRenderingContext2D, cls: Exclude<HeroClass, "monk">) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    outline(ctx, arms[cls].art.erase);
    ctx.fill();
    ctx.restore();
}

export function eraseSupportArm(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    outline(ctx, [[75,48],[80,48],[86,54],[88,86],[78,86],[75,68],[75,56]]);
    ctx.fill();
    ctx.restore();
}

// Register the illustrated sleeve and fist at both ends. Only the length of
// each segment changes, so a bent wrist keeps the original finger proportions.
function segment(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, mask: readonly Point[],
    a: Point, b: Point, from: Point, to: Point) {
    const dx = b[0] - a[0], dy = b[1] - a[1], tx = to[0] - from[0], ty = to[1] - from[1];
    ctx.save();
    ctx.translate(...from);
    ctx.rotate(Math.atan2(ty, tx));
    ctx.scale(Math.hypot(tx, ty) / Math.hypot(dx, dy), 1);
    ctx.rotate(-Math.atan2(dy, dx));
    ctx.translate(-a[0], -a[1]);
    outline(ctx, mask);
    ctx.clip();
    ctx.drawImage(source, 0, 0);
    ctx.restore();
}

export function drawWeaponArm(ctx: CanvasRenderingContext2D, cls: Exclude<HeroClass, "monk">, pose: ArmPose, source: HTMLCanvasElement) {
    const art: ArmArt = arms[cls].art;
    const src = art.source;
    if (art.forearm) {
        segment(ctx, source, art.sleeve, src.shoulder, src.elbow, pose.shoulder, pose.elbow);
        segment(ctx, source, art.forearm, src.elbow, src.palm, pose.elbow, pose.palm);
    } else {
        segment(ctx, source, art.sleeve, src.shoulder, src.palm, pose.shoulder, pose.palm);
    }
}

// The near hand pulls to the cheek. Moonpiercer also carries the fingers
// behind the cheek for two keys as the string springs forward.
const nock: Point = [62,42];
const moonpiercerGrip: Partial<Record<number, Point>> = { 1:[60,43], 2:[53,42], 3:[54,46] };
export const bowDrawHand = (forged?: boolean): Point => forged ? moonpiercerGrip[1]! : nock;
export const bowHandAt = (frame: number, forged?: boolean) => forged ? moonpiercerGrip[frame] : frame === 1 ? nock : undefined;
const drawElbow: Point = [46, 47];
const restingDrawHand: Point = [55, 45];
const drawForearm: readonly Point[] = [[44,45],[48,44],[51,39],[57,39],[60,43],[57,47],[51,49],[46,51],[44,50]];

export function eraseBowDrawHand(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    outline(ctx, drawForearm);
    ctx.fill();
    ctx.restore();
}

export function drawBowDrawHand(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, hand: Point) {
    segment(ctx, source, drawForearm, drawElbow, restingDrawHand, drawElbow, hand);
}
