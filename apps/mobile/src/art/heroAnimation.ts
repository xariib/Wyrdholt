import type { ArtAsset } from "./types";
import type { HeroClass } from "./gearSkins";

/** Eight visual keys inside the existing four combat phases. No gameplay timing. */
export interface HeroAttackKey { strike: boolean; lean: number; sink: number; angle: number }
const keys = (strike: boolean[], lean: number[], sink: number[], angle: number[]): HeroAttackKey[] =>
  lean.map((value, i) => ({ strike: strike[i]!, lean: value, sink: sink[i]!, angle: angle[i]! }));
const body = [false, false, true, true, true, true, false, false];
export const HERO_ATTACK_PADDING = { left: 12, right: 22 };
export const HERO_ATTACK_KEYS: Record<HeroClass, readonly HeroAttackKey[]> = {
  // The blade carries the shoulders through contact. The monk's shorter
  // strike recoils into guard as soon as the front foot has taken the weight.
  warrior: keys(body, [-1.4, -1.65, 2.5, 3.6, 3.05, 1.3, -.35, 0], [.75, 2.3, .15, 1.25, 2.4, 1.55, .4, 0], [-.65, -.18, 1.08, 1.50, 1.96, 2.12, 1.62, 1.02]),
  monk: keys(body, [-.7, -2.35, 3.1, 3.5, 1.65, .45, -.35, 0], [.75, 2.4, -.35, .35, 1.1, 1.35, .45, 0], [0, 0, 0, 0, 0, 0, 0, 0]),
  // Positive rotation takes the staff crown toward the target, away from the face.
  mage: keys(body, [-.55, -1.25, .75, 1.8, 1.2, .35, -.25, 0], [.75, 1.4, -.4, .2, .65, .5, .1, 0], [.40, .56, .82, .98, 1.02, .84, .54, .36]),
  ranger: keys([false, true, true, true, true, true, false, false], [-1, -1.85, .45, -.55, .4, .25, -.25, 0], [.8, 1.35, .1, -.4, .65, .85, .35, 0], [.18, .12, .15, .23, .26, .24, .2, .16]),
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
