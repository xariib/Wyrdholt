import type { Container } from "pixi.js";

type Label = { node: Container; actor: { baseX: number } };

/**
 * Coordinates enter as the lifted head socket. Keep fresh hits closest to their
 * owners. Each glyph occupies 5×7 logical pixels and advances by four.
 */
export function placeLabels(labels: readonly Label[], width: number, top: number): void {
  if (!labels.length) return;
  const placed: { left: number; right: number; top: number }[] = [];
  for (let i = labels.length - 1; i >= 0; i--) {
    const { node, actor } = labels[i]!;
    if (!node.visible) continue; // An expired label cannot reappear when its neighbour fades.
    const nativeWidth = (node.children.at(-1)?.x ?? 0) + 5;
    const center = labels.length > 4 ? actor.baseX : node.x;
    // Toggling a visible label off and on invalidates Pixi's entire draw list.
    let fits = false;
    // Keep the gold exclamation mark even when the enlarged numeral will not fit.
    for (let size = node.scale.x; size >= 1; size--) {
      const w = nativeWidth * size, h = 7 * size;
      if (w + 4 > width) continue;
      const left = Math.max(2, Math.min(width - 2 - w, Math.round(center - w / 2)));
      const right = left + w;
      let y = node.y - (size > 1 ? 3 : 5) - h;
      for (const prior of placed) {
        if (right + 1 <= prior.left || left >= prior.right + 1) continue;
        y = Math.min(y, prior.top - 1 - h);
      }
      if (y < top) continue;
      node.scale.set(size);
      node.position.set(left, y);
      fits = true;
      placed.push({ left, right, top: y });
      break;
    }
    if (!fits) node.visible = false;
  }
}
