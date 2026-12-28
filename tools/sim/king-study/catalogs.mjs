import { studyCatalogs } from "../study-catalogs.mjs";

export const { CONTENT, original, candidate, control, variants: [study] } = await studyCatalogs(
  "king", new URL("./simulation.patch", import.meta.url), ["experiment/ashen-king"],
);
