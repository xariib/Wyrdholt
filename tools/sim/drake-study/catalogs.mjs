import { studyCatalogs } from "../study-catalogs.mjs";

export const { CONTENT, original, candidate, control, variants: [unmodified] } = await studyCatalogs(
  "drake", new URL("./simulation.patch", import.meta.url), ["emberbound-content/0.27.0-elder-root"],
);
export const strengths = [2500, 5000, 7500, 10000];
export const variants = strengths.map(hitBp => new candidate.ContentIndex({
  ...CONTENT, contentVersion: "experiment/caldera-drake-" + hitBp,
  enemies: CONTENT.enemies.map(enemy => enemy.id !== "caldera_drake" ? enemy : {
    ...enemy, drakeEruption: { thresholdBp: 5000, telegraphMs: 2000, hitBp },
  }),
}));
