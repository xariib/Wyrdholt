import { RenderContainer, type Renderer } from "pixi.js";

/** Attack accents are authored as ordered, filled pixel runs. */
export interface PixelInk {
  alpha: number;
  clear(): void;
  rect(x: number, y: number, width: number, height: number): this;
  fill(color: number): this;
}

/**
 * On the Pixi canvas adapter, avoid building a vector path and a shape object
 * for each tiny rectangle. Keep the same draw order, including overlaps during
 * the fade. No extra canvas or texture. WebGL uses the normal Graphics batch.
 */
export class CanvasInk extends RenderContainer implements PixelInk {
  // x, y, width, height, pigment. The array is reused for every pose.
  private readonly runs: number[] = [];
  private pending = 0;

  constructor() {
    super({});
    this.addBounds = bounds => {
      const r = this.runs;
      for (let i = 0; i < this.pending; i += 5) {
        bounds.addFrame(r[i]!, r[i+1]!, r[i]! + r[i+2]!, r[i+1]! + r[i+3]!);
      }
    };
  }

  clear(): void {
    this.runs.length = this.pending = 0;
    this.onViewUpdate();
  }

  rect(x: number, y: number, width: number, height: number): this {
    this.runs.push(x, y, width, height, 0);
    return this;
  }

  fill(color: number): this {
    while (this.pending < this.runs.length) {
      this.runs[this.pending + 4] = color;
      this.pending += 5;
    }
    return this;
  }

  override render(renderer: Renderer): void {
    if (!("canvasContext" in renderer) || !this.pending) return;
    const system = renderer.canvasContext;
    const ctx = system.activeContext;
    const r = this.runs;
    ctx.save();
    system.setContextTransform(this.groupTransform, true);
    system.setBlendMode(this.groupBlendMode);
    ctx.globalAlpha = (this.groupColorAlpha >>> 24) / 255;
    let previous = -1;
    for (let i = 0; i < this.pending; i += 5) {
      const color = r[i+4]!;
      if (color !== previous) {
        ctx.fillStyle = "#" + color.toString(16).padStart(6, "0");
        previous = color;
      }
      ctx.fillRect(r[i]!, r[i+1]!, r[i+2]!, r[i+3]!);
    }
    ctx.restore();
  }
}
