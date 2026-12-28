import { inkPortrait } from "./heroDetails";
import type { HeroClass } from "./gearSkins";
import { Pixels } from "./pixels";
import { REFINED_CLASSES, REFINED_LINEUP, RIFT_GEAR_SOURCES, refinedGearFamilies, refinedGearSource, wardrobeFamilies, wardrobeSource } from "./refinedPixelSources";
import { namedGearDesign } from "./gearDesigns";
import { COCOON_MITTS_ART, COCOON_MITTS_SIZE, drawCocoonMitts } from "./cocoonMitts";
import { DARKWOOD_WARRIOR_ATLAS, DARKWOOD_WARRIOR_GEAR } from "./darkwoodBenchmark";
import { applySpritePalette } from "./spritePalette";
export interface PixelRaster {
    canvas: HTMLCanvasElement;
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
}
export const refinedBodies = new Map<HeroClass, PixelRaster>();
export const refinedStrikes = new Map<HeroClass, PixelRaster>();
export const refinedItems = new Map<string, PixelRaster>();
const requests = new Map<string, Promise<void>>();
const readyClasses = new Set<HeroClass>();
const sourceBytes = new Map<string, number>();
export function raster(width: number, height: number): PixelRaster {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return { canvas, width, height, rgba: new Uint8ClampedArray(width * height * 4) };
}
export function pixelsOf(canvas: HTMLCanvasElement, finishColors = false): PixelRaster {
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (finishColors) {
        applySpritePalette(image);
        ctx.putImageData(image, 0, 0);
    }
    return { canvas, width: canvas.width, height: canvas.height, rgba: image.data };
}
function tint(ctx: CanvasRenderingContext2D, source: PixelRaster, palette: readonly string[], x: number) {
    const pixels = ctx.createImageData(source.width, source.height);
    const colors = palette.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
    for (let i = 0; i < source.rgba.length; i += 4) {
        const light = (source.rgba[i]! * 3 + source.rgba[i + 1]! * 6 + source.rgba[i + 2]!) / 10;
        const value = light / 255 * (colors.length - 1);
        const lo = Math.floor(value), mix = value - lo;
        for (let channel = 0; channel < 3; channel++) {
            const a = colors[lo]![channel]!, b = colors[Math.min(lo + 1, colors.length - 1)]![channel]!;
            pixels.data[i + channel] = Math.round(a + (b - a) * mix);
        }
        pixels.data[i + 3] = source.rgba[i + 3]!;
    }
    ctx.putImageData(pixels, x, 0);
}
export function dyedIllustration(source: PixelRaster, palette: readonly string[]): PixelRaster {
    const frame = raster(source.width, source.height);
    tint(frame.canvas.getContext("2d")!, source, palette, 0);
    return pixelsOf(frame.canvas, true);
}
function riftIllustration(source: PixelRaster, slot: "chest" | "ring", palette: [string, string, string, string, string]): PixelRaster {
    const margin = 6;
    const frame = raster(source.width + margin * 2, source.height);
    const ctx = frame.canvas.getContext("2d")!;
    tint(ctx, source, palette, margin);
    const pen = new Pixels(ctx);
    const y = Math.floor(source.height * .32);
    for (const side of [-1, 1]) {
        let edge = side < 0 ? 0 : source.width - 1;
        while (edge >= 0 && edge < source.width && !source.rgba[(y * source.width + edge) * 4 + 3]) edge -= side;
        if (edge < 0 || edge >= source.width) continue;
        const x = margin + edge;
        if (slot === "chest") {
            // Forked ironwood grows out of each shoulder plate.
            pen.line(palette[1], [x - side * 2, y + 4], [x + side * 4, y - 5], 3);
            pen.line(palette[2], [x, y + 1], [x + side * 5, y - 1], 2);
            pen.line(palette[3], [x, y], [x + side * 4, y - 5]);
        } else {
            // Two glass wings flank the setting and meet the band at their roots.
            pen.poly(palette[1], [[x - side * 2, y + 5], [x + side * 5, y - 5], [x + side * 5, y + 1], [x, y + 6]]);
            pen.line(palette[4], [x, y + 3], [x + side * 4, y - 3], 2);
        }
    }
    return pixelsOf(frame.canvas, true);
}
function mountWeaponDetails(family: string, cut: PixelRaster): PixelRaster {
    if (!["stormcaller", "willow_focus", "venomstring", "tempo_starfall_spire", "precision_venomstring"].includes(family)) return cut;
    const ctx = cut.canvas.getContext("2d")!, pen = new Pixels(ctx);
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    if (family === "stormcaller") {
        // A silver collet seats the crystal between the staff's two tines.
        pen.poly("#817e9b", [[8,12],[12,14],[16,11],[13,18],[9,19]]);
        pen.line("#817e9b", [22,4], [20,8], 2);
    } else if (family === "willow_focus") {
        // Connect each leaf cluster to its parent twig at native resolution.
        pen.line("#695635", [3,18], [8,11], 2);
        pen.line("#695635", [5,28], [7,22], 2);
        pen.line("#695635", [28,20], [31,12], 2);
        pen.line("#695635", [3,23], [5,26], 2);
    } else if (family === "tempo_starfall_spire") {
        pen.line("#ab874f", [18,1], [16,2], 2);
    } else if (family === "precision_venomstring") {
        pen.line("#af8042", [29,9], [29,12], 2);
    } else {
        // Thorns need a two-pixel root to survive the bow's rotated frames.
        pen.line("#665337", [9,12], [13,16], 2);
        pen.line("#665337", [13,3], [18,8], 2);
        pen.line("#665337", [0,38], [5,41], 2);
    }
    ctx.restore();
    return pixelsOf(cut.canvas);
}
export function refinedReady(cls: HeroClass): boolean {
    return readyClasses.has(cls);
}
export function refinedDecodedBytes(): number {
    return [...sourceBytes.values()].reduce((n, b) => n + b, 0)
        + [...refinedBodies.values(), ...refinedStrikes.values(), ...refinedItems.values()].reduce((n, p) => n + p.width * p.height * 8, 0);
}
function crop(source: HTMLCanvasElement, col: number, row: number, columns: number, rows: number, padding = 0, nativeColors = false): PixelRaster {
    const x0 = Math.max(0, Math.floor(col * source.width / columns) - padding), y0 = Math.floor(row * source.height / rows);
    const width = Math.min(source.width, Math.floor((col + 1) * source.width / columns) + padding) - x0, height = Math.floor((row + 1) * source.height / rows) - y0;
    const data = source.getContext("2d", { willReadFrequently: true })!.getImageData(x0, y0, width, height);
    let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            if (data.data[(y * width + x) * 4 + 3]! < 180)
                continue;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
    if (right < left)
        throw new Error(`Empty refined pixel cell ${col},${row}`);
    const c = raster(right - left + 1, bottom - top + 1);
    c.canvas.getContext("2d")!.putImageData(data, -left, -top);
    return pixelsOf(c.canvas, nativeColors);
}
/** Rasterize imported artwork onto the game's native grid; transparent space stays empty. */
function native(source: PixelRaster, width: number, height: number, keepLargest = false): PixelRaster {
    const result = raster(width, height), ctx = result.canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source.canvas, 0, 0, width, height);
    const image = ctx.getImageData(0, 0, width, height), data = image.data;
    for (let i = 3; i < data.length; i += 4)
        data[i] = data[i]! >= 180 ? 255 : 0;
    // Source extraction can leave isolated subpixel fringe. Keep the connected artwork.
    const visited = new Uint8Array(width * height), components: number[][] = [];
    for (let i = 0; i < visited.length; i++) {
        if (visited[i] || !data[i * 4 + 3])
            continue;
        const queue = [i];
        visited[i] = 1;
        for (let n = 0; n < queue.length; n++) {
            const at = queue[n]!, x = at % width, y = Math.floor(at / width);
            for (let dy = -1; dy <= 1; dy++)
                for (let dx = -1; dx <= 1; dx++) {
                    const xx = x + dx, yy = y + dy, next = yy * width + xx;
                    if (xx < 0 || yy < 0 || xx >= width || yy >= height || visited[next] || !data[next * 4 + 3])
                        continue;
                    visited[next] = 1;
                    queue.push(next);
                }
        }
        components.push(queue);
    }
    const largest = Math.max(0, ...components.map(c => c.length));
    for (const component of components)
        if (component.length < (keepLargest ? largest : Math.max(2, largest * 0.015)))
            for (const at of component)
                data[at * 4 + 3] = 0;
    applySpritePalette(image);
    ctx.putImageData(image, 0, 0);
    return { ...result, rgba: data };
}
async function load(key: string, source: {
    file: string;
    width: number;
    height: number;
}, publish: (canvas: HTMLCanvasElement) => void): Promise<void> {
    const existing = requests.get(key);
    if (existing)
        return existing;
    const promise = new Promise<void>((resolve, reject) => {
        const image = new Image();
        const timer = setTimeout(() => finish(new Error(`Refined pixel art timeout: ${key}`)), 10000);
        function finish(error?: Error) {
            clearTimeout(timer);
            image.onload = null;
            image.onerror = null;
            image.src = "";
            sourceBytes.delete(key);
            if (error) {
                requests.delete(key);
                reject(error);
            }
            else
                resolve();
        }
        image.onload = () => {
            try {
                if (image.naturalWidth !== source.width || image.naturalHeight !== source.height)
                    throw new Error(`Invalid refined pixel atlas: ${key}`);
                sourceBytes.set(key, source.width * source.height * 4);
                // This source is read once per atlas cell. The first context
                // creation owns the hint. Only the trimmed cells need RGBA copies.
                const canvas = document.createElement("canvas");
                canvas.width = source.width;
                canvas.height = source.height;
                canvas.getContext("2d", { willReadFrequently: true })!.drawImage(image, 0, 0);
                publish(canvas);
                finish();
            }
            catch (error) {
                finish(error instanceof Error ? error : new Error(String(error)));
            }
        };
        image.onerror = () => finish(new Error(`Refined pixel art unavailable: ${key}`));
        image.src = `${import.meta.env.BASE_URL}${source.file}`;
    });
    requests.set(key, promise);
    return promise;
}
export async function loadRefinedHero(cls: HeroClass): Promise<void> {
    await Promise.all([
        load("lineup", REFINED_LINEUP, source => {
            for (let pose = 0; pose < 2; pose++) {
                const prepared = REFINED_CLASSES.map((name, col) => {
                    const cell = crop(source, col, pose, 4, 2, pose ? 16 : 0), height = [96, 100, 104, 98][col]!;
                    const body = native(cell, Math.round(cell.width * height / cell.height), height, true);
                    let footLeft = body.width, footRight = 0;
                    for (let y = height - 6; y < height; y++)
                        for (let x = 0; x < body.width; x++)
                            if (body.rgba[(y * body.width + x) * 4 + 3]) {
                                footLeft = Math.min(footLeft, x);
                                footRight = Math.max(footRight, x);
                            }
                    const c = raster(128, 128);
                    c.canvas.getContext("2d")!.drawImage(body.canvas, 64 - Math.round((footLeft + footRight) / 2), 120 - height);
                    inkPortrait(c.canvas.getContext("2d")!, name, pose === 1);
                    return [name, pixelsOf(c.canvas)] as const;
                });
                for (const [name, body] of prepared)
                    (pose ? refinedStrikes : refinedBodies).set(name, body);
            }
        }),
        load(cls, refinedGearSource(cls), source => {
            const prepared = refinedGearFamilies(cls).map((family, index) => {
                const cell = crop(source, index % 8, Math.floor(index / 8), 8, 4);
                const scale = 60 / Math.max(cell.width, cell.height);
                const cut = native(cell, Math.max(1, Math.round(cell.width * scale)), Math.max(1, Math.round(cell.height * scale)));
                return [`${cls}/${family}`, mountWeaponDetails(family, cut)] as const;
            });
            for (const [key, item] of prepared)
                refinedItems.set(key, item);
            for (const [name, { family, slot }] of Object.entries(RIFT_GEAR_SOURCES)) {
                const { shade, base, light, trim } = namedGearDesign(name, cls, slot);
                refinedItems.set(cls + "/" + name, riftIllustration(refinedItems.get(cls + "/" + family)!, slot, ["#141823", shade, base, light, trim]));
            }
        }),
        load(`wardrobe/${cls}`, wardrobeSource(cls), source => {
            // These sheets are already authored on the native grid. Trim cell
            // padding only; the bow landmarks use these exact pixels.
            const cells = wardrobeFamilies(cls).map((name, i) =>
                [`${cls}/${name}`, mountWeaponDetails(name, crop(source, i % 6, Math.floor(i / 6), 6, 10, 0, true))] as const);
            for (const [key, cell] of cells) refinedItems.set(key, cell);
        }),
        // If the optional review atlas fails, the established illustrated cuts remain usable.
        cls === "warrior" ? load("darkwood-warrior-kit", DARKWOOD_WARRIOR_ATLAS, source => {
            const cells = DARKWOOD_WARRIOR_GEAR.map((id, i) =>
                [`warrior/darkwood_${id}`, crop(source, i, 0, 6, 1, 0, true)] as const);
            for (const [key, cell] of cells) refinedItems.set(key, cell);
        }).catch(() => {}) : Promise.resolve(),
    ]);
    const mitts = `${cls}/${COCOON_MITTS_ART}`;
    if (!refinedItems.has(mitts)) {
        const piece = raster(COCOON_MITTS_SIZE.width, COCOON_MITTS_SIZE.height);
        drawCocoonMitts(piece.canvas.getContext("2d")!, cls);
        refinedItems.set(mitts, pixelsOf(piece.canvas));
    }
    readyClasses.add(cls);
}
