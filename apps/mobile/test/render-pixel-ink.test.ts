import { describe, expect, it, vi } from "vitest";
import { Container, type Renderer } from "pixi.js";
import { CanvasInk } from "../src/render/pixelInk";
import { placeLabels } from "../src/render/labelLayout";

describe("retained pixel effects", () => {
  it("draws overlapping filled runs in order, inherits the fade and updates its bounds", () => {
    const node = new CanvasInk();
    const runs: unknown[][] = [];
    const ctx = {
      save: vi.fn(), restore: vi.fn(), fillStyle: "", globalAlpha: 1,
      fillRect(...rect: number[]) { runs.push([this.fillStyle, ...rect]); },
    };
    const canvasContext = { activeContext: ctx, setContextTransform: vi.fn(), setBlendMode: vi.fn() };
    const renderer = { canvasContext } as unknown as Renderer;
    node.groupColorAlpha = 0x7fffffff;
    node.rect(2, 3, 5, 1).rect(5, 2, 1, 3).fill(0xc499ff).rect(5, 3, 1, 1).fill(0x000abc);
    node.render(renderer);
    expect(runs).toEqual([
      ["#c499ff", 2, 3, 5, 1], ["#c499ff", 5, 2, 1, 3], ["#000abc", 5, 3, 1, 1],
    ]);
    expect(canvasContext.setContextTransform).toHaveBeenCalledWith(node.groupTransform, true);
    expect(ctx.restore).toHaveBeenCalledOnce();
    expect(ctx.globalAlpha).toBe(127 / 255);
    expect(node.getLocalBounds()).toMatchObject({ minX: 2, maxX: 7, minY: 2, maxY: 5 });
    node.clear();
    node.rect(-1, -3, 3, 1).fill(0x131353);
    expect(node.getLocalBounds()).toMatchObject({ minX: -1, maxX: 2, minY: -3, maxY: -2 });
    node.destroy();
  });

  it("keeps a moving damage label in the draw list until it no longer fits", () => {
    const node = new Container({ x: 45, y: 62 });
    const changed = vi.fn();
    node.on("visibleChanged", changed);
    const labels = [{ node, actor: { baseX: 45 } }];
    placeLabels(labels, 160, 27);
    expect(changed).not.toHaveBeenCalled();
    placeLabels(labels, 160, 60);
    expect(changed).toHaveBeenCalledOnce();
    expect(node.visible).toBe(false);
    node.destroy();
  });
});
