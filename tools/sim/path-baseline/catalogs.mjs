import assert from "node:assert/strict";
import { studyCatalogs } from "../study-catalogs.mjs";

// Expose the game's own unique reservation function only in the ignored copy.
const version = "emberbound-content/0.27.0-elder-root";
export const { candidate: core, control, variants: [catalog] } = await studyCatalogs(
  "path-baseline", new URL("./exports.patch", import.meta.url), [version],
);
assert.equal(catalog.hash, control.hash);
assert.equal(catalog.bossHash, control.bossHash);
assert.equal(catalog.hash, "ee31b0b68c11d6b67f462d627c3a693629d14a5955fc1e9676966fa7559730e3");

export const baseline = { core, catalog };
