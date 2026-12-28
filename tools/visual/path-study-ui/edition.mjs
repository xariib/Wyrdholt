// Opt into the separate 19.2 Hunt and intermediate study via --identity.
const edition = process.argv.includes("--revision")
  ? await import("../../sim/path-identity/revision.mjs")
  : process.argv.includes("--identity")
  ? await import("../../sim/path-identity/catalogs.mjs")
  : await import("../../sim/path-study/catalogs.mjs");
export const {folder, study, candidate} = edition;
