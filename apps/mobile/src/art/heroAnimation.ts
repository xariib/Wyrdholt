import type { ArtAsset } from "./types";
import type { HeroClass } from "./gearSkins";

/** Eight visual keys inside the existing four combat phases. No gameplay timing. */
export interface HeroAttackKey { strike: boolean; lean: number; sink: number; angle: number }
const keys = (strike: boolean[], lean: number[], sink: number[], angle: number[]): HeroAttackKey[] =>
  lean.map((value, i) => ({ strike: strike[i]!, lean: value, sink: sink[i]!, angle: angle[i]! }));
const body = [false, false, true, true, true, true, false, false];
export const HERO_ATTACK_PADDING = { left: 12, right: 22 };
export const HERO_ATTACK_KEYS: Record<HeroClass, readonly HeroAttackKey[]> = {
  warrior: keys(body, [-1, -.5, 2.5, 3, 2, 1, .5, 0], [1, 1.5, .5, 1.5, 2, 1.5, .5, 0], [-.65, .12, 1.08, 1.50, 1.96, 2.12, 1.62, 1.02]),
  monk: keys(body, [-1, -2, 2.5, 3, 2, 1, .5, 0], [1, 2, 0, .5, 1, 1, .5, 0], [0, 0, 0, 0, 0, 0, 0, 0]),
  // Positive rotation takes the staff crown toward the target, away from the face.
  mage: keys(body, [-.5, -1, 1, 1.5, 1, .5, .25, 0], [.5, 1, 0, .5, .5, .5, .25, 0], [.40, .56, .82, .98, 1.02, .84, .54, .36]),
  ranger: keys([false, true, true, true, true, true, false, false], [-1, -1.5, .5, 1, .5, 0, -.25, 0], [1, 1.5, .5, .5, 1, 1, .5, 0], [.18, .12, .15, .23, .26, .24, .2, .16]),
};

export function heroAnimationAsset(a: ArtAsset): ArtAsset {
  if (!/^characters\/(monk|mage|warrior|ranger)\/attack$/.test(a.id)) return a;
  // Allow the longest blade and staff to pass both sides of the body without
  // cropping the follow-through. Keep all coordinates relative to the feet.
  const { left, right } = HERO_ATTACK_PADDING;
  const width = a.width + left + right;
  const frames = a.frames.flatMap((f, phase) => [0, 1].map(sub => ({
    x: (phase * 2 + sub) * width, y: 0,
    durationMs: Math.max(1, sub ? f.durationMs - Math.floor(f.durationMs / 2) : Math.floor(f.durationMs / 2)),
  })));
  const clip = { frames: frames.map((_, i) => i), loop: false };
  const move = (point: ArtAsset["anchor"]) => ({ ...point, x: point.x + left });
  return { ...a, width, anchor: move(a.anchor),
    attachments: { head: move(a.attachments.head), chest: move(a.attachments.chest), feet: move(a.attachments.feet) },
    atlasWidth: width * frames.length, frames, clips: { idle: clip, attack: clip, hit: clip, death: clip } };
}

/** Select within the sampled phase, including the mandatory late-frame impact hold. */
export function heroAttackFrame(phase: number, elapsed: number, durations: readonly number[]): number {
  const start = durations.slice(0, phase).reduce((n, ms) => n + ms, 0);
  return phase * 2 + (elapsed - start >= (durations[phase] ?? 1) / 2 ? 1 : 0);
}
