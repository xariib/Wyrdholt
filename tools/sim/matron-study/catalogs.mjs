import { studyCatalogs } from "../study-catalogs.mjs";

export const { CONTENT, original, candidate, control, variants } = await studyCatalogs(
  "matron", new URL("./simulation.patch", import.meta.url), ["experiment/hollow-matron-a", "experiment/hollow-matron-b"],
);
