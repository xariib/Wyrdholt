import type { HeroClass } from "./gearSkins";
import { Pixels, type PixelPoint } from "./pixels";

export const COCOON_MITTS_ART = "darkwood_cocoon_mitts";
export const COCOON_MITTS_SIZE = { width: 47, height: 54 };

/** Silver wraps cross at the knuckles. Each class keeps its own cuff construction. */
export function drawCocoonMitts(ctx: CanvasRenderingContext2D, cls: HeroClass): void {
  const p = new Pixels(ctx);
  const cuff: Record<HeroClass, { hem: readonly PixelPoint[]; crease: readonly PixelPoint[]; color: string }> = {
    monk: { hem: [[10,8],[23,2],[33,8],[31,22],[16,23]], crease: [[13,11],[23,6],[31,10]], color: "#bcb2a2" },
    warrior: { hem: [[7,9],[13,3],[34,3],[39,9],[34,22],[11,22]], crease: [[10,9],[15,6],[33,6],[36,9]], color: "#7787a7" },
    mage: { hem: [[4,3],[30,4],[33,9],[32,22],[13,24]], crease: [[8,6],[28,7],[30,12]], color: "#88749a" },
    ranger: { hem: [[9,11],[20,5],[34,10],[35,21],[14,24]], crease: [[13,12],[23,8],[32,12]], color: "#956945" },
  };
  const cut = cuff[cls];
  p.poly("#171820", [[6,30],[11,19],[15,15],[30,15],[35,25],[39,23],[44,26],[46,32],[44,38],[36,42],[33,41],[32,47],[29,51],[24,52],[22,51],[17,53],[10,50],[6,43]]);
  p.poly("#39435b", [[8,31],[12,21],[18,17],[29,17],[33,27],[39,25],[43,28],[44,32],[42,37],[35,40],[31,38],[30,47],[24,50],[22,49],[17,51],[11,48],[8,42]]);
  p.poly("#53797a", [[9,32],[17,22],[27,22],[33,28],[31,37],[27,43],[13,45],[8,39]]);
  p.poly("#171820", cut.hem);
  p.poly(cut.color, cut.hem.map(([x, y]) => [x * .88 + 2.5, y * .86 + 1.7] as const));
  for (let i = 1; i < cut.crease.length; i++) p.line("#e0d5bd", cut.crease[i - 1]!, cut.crease[i]!, 1);

  p.poly("#233d48", [[10,34],[15,30],[24,33],[33,28],[37,32],[28,40],[23,43]]);
  p.poly("#a5ccbd", [[9,32],[17,29],[25,32],[34,26],[37,29],[25,37],[15,33],[10,36]]);
  p.poly("#e0d5bd", [[10,33],[17,30],[23,32],[21,34],[16,32],[10,35]]);
  p.poly("#7787a7", [[10,41],[15,37],[23,40],[30,35],[35,35],[32,40],[24,46],[17,43],[12,46]]);
  p.line("#bcb2a2", [14,39], [22,42]);
  p.poly("#a5ccbd", [[34,29],[39,27],[42,29],[42,32],[37,35],[35,33]]);
  p.line("#233d48", [34,33], [37,39]);
  p.line("#171820", [21,47], [22,51]);
  p.line("#956945", [13,20], [28,19], 2);

  if (cls === "ranger") {
    // Split leather fingertips keep the draw hand nimble.
    p.line("#37242a", [14,46], [22,49], 2);
    p.line("#c47a59", [14,45], [19,47]);
  } else if (cls === "warrior") {
    p.rect("#d6ac65", 12, 12, 4, 3);
    p.rect("#d6ac65", 28, 12, 4, 3);
  } else if (cls === "mage") {
    p.poly("#a5ccbd", [[17,10],[22,9],[25,13],[22,17],[17,15]]);
  }
}
