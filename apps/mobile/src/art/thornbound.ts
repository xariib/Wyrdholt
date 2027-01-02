import { Pixels } from "./pixels";

export const THORNBOUND_ART = "thornbound_ring";
export const THORNBOUND_SIZE = 28;

/** Split bronze briars clasp a six-sided piece of living amber. Native 28 × 28. */
export function drawThornbound(ctx: CanvasRenderingContext2D) {
  const p = new Pixels(ctx);
  const shadow = "#191929", bark = "#58403c", copper = "#ae6943", rim = "#ebac64", edge = "#ffe5a0";
  p.poly(shadow, [[3,11],[7,7],[20,5],[25,9],[26,18],[21,25],[16,28],[9,27],[4,23],[2,17]]);
  p.poly(copper, [[4,11],[12,7],[19,6],[24,10],[25,18],[20,24],[16,27],[9,26],[5,22],[3,18]]);
  p.poly(bark, [[5,13],[15,8],[23,11],[24,18],[21,22],[16,25],[10,25],[5,21]]);
  p.line(edge,[4,13],[4,18]);
  p.line(rim,[5,20],[9,25]);
  p.line(rim,[12,26],[15,26]);
  p.line(edge,[19,23],[22,20]);
  p.line(shadow,[14,25],[17,25]);
  p.line(rim,[22,12],[23,18]);
  p.poly(shadow, [[7,13],[11,10],[19,9],[22,13],[21,18],[15,23],[10,23],[6,19]]);
  p.poly(rim, [[8,13],[13,11],[19,10],[21,13],[20,17],[16,21],[11,21],[7,19]]);
  ctx.globalCompositeOperation = "destination-out";
  p.poly(shadow, [[8,15],[12,12],[19,12],[20,13],[20,18],[15,22],[11,22],[7,18]]);
  ctx.globalCompositeOperation = "source-over";

  // Two thorns sweep around the stone and grow back into the band.
  for (const flip of [false, true]) {
    ctx.save();
    if (flip) { ctx.translate(28, -1); ctx.scale(-1, 1); }
    p.poly(shadow, [[1,2],[9,7],[14,11],[10,15],[6,18],[0,11],[5,12],[2,8]]);
    p.poly(copper, [[2,4],[12,10],[10,13],[5,10]]);
    p.poly(rim, [[2,4],[10,9],[9,11],[5,9]]);
    p.line(edge,[3,5],[6,8]);
    p.poly(bark, [[6,13],[11,10],[9,14],[6,17],[2,12]]);
    p.line(rim,[3,13],[6,15]);
    p.line(edge,[7,14],[10,11]);
    p.line("#619463",[5,11],[8,12]);
    ctx.restore();
  }
  p.poly(shadow, [[8,5],[14,0],[20,5],[19,11],[14,16],[9,12]]);
  p.poly(edge, [[9,5],[14,1],[19,5],[18,10],[14,14],[10,11]]);
  p.poly("#124744", [[9,6],[14,2],[18,5],[18,10],[14,13],[10,10]]);
  p.poly("#238568", [[11,5],[14,3],[17,5],[14,12],[11,9]]);
  p.poly("#54d897", [[10,6],[14,3],[16,5],[13,10],[11,8]]);
  p.poly("#c1ffd2", [[11,6],[14,3],[15,5],[12,8]]);
  p.rect("#fffbd7", 12, 5, 2, 2);
  p.line("#77ebab",[15,10],[17,8]);
  // Catch the inner lip so the opening reads at the smallest inventory size.
  p.line("#d98c4e",[8,20],[10,22]);
  p.line("#ffc67e",[11,22],[15,22]);
  p.line("#c77d49",[17,21],[20,18]);
  p.line("#f9cf81",[6,21],[8,23]);
}
