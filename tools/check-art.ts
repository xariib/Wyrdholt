import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { productionAssets, environments } from "../apps/mobile/src/art/manifest";
import { zoneScenery } from "../apps/mobile/src/art/scenery";
import { validateArt, ART_BUDGET } from "../apps/mobile/src/art/types";
import { PAINTED_SHEETS } from "../apps/mobile/src/art/paintedSources";
import { CONTENT } from "@emberbound/game-content";
import { gearSkin, isHeroClass } from "../apps/mobile/src/art/gearSkins";
import { REFINED_CLASSES, REFINED_LINEUP, RIFT_GEAR_SOURCES, refinedGearSource, refinedGearFamilies, wardrobeFamilies, wardrobeSource } from "../apps/mobile/src/art/refinedPixelSources";
import { DARKWOOD_WARRIOR_ATLAS, DARKWOOD_WARRIOR_GEAR } from "../apps/mobile/src/art/darkwoodBenchmark";
import { ENEMY_SOURCES } from "../apps/mobile/src/art/refinedEnemies";
import { COCOON_MITTS_ART } from "../apps/mobile/src/art/cocoonMitts";
import { THORNBOUND_ART } from "../apps/mobile/src/art/thornbound";

const errors = validateArt(productionAssets);
const classItems = CONTENT.items.filter(item => item.classId && isHeroClass(item.classId));
for (const id of DARKWOOD_WARRIOR_GEAR) {
  const item = CONTENT.items.find(i => i.id === id);
  if (!item || gearSkin(item, "warrior").nativeOverride !== `darkwood_${id}`) errors.push(`Missing benchmark gear: ${id}`);
}
const cocoon = CONTENT.items.find(i => i.id === "cocoon_mitts");
if (!cocoon || REFINED_CLASSES.some(cls => gearSkin(cocoon, cls).nativeOverride !== COCOON_MITTS_ART)) {
  errors.push("Missing class cut for Cocoon Mitts");
}
for (const room of ["archive", "armory"]) {
  try {
    const png = readFileSync(resolve("apps/mobile/public/art/interiors", room + ".png"));
    if (png.toString("ascii", 12, 16) !== "IHDR" || png.readUInt32BE(16) !== 480 || png.readUInt32BE(20) !== 200 || png[25] !== 3)
      errors.push(room + ": expected a 480 × 200 indexed interior");
  } catch (error) { errors.push(room + ": " + String(error)); }
}
for (const source of [REFINED_LINEUP, DARKWOOD_WARRIOR_ATLAS, ...REFINED_CLASSES.map(refinedGearSource), ...REFINED_CLASSES.map(wardrobeSource), ...Object.values(ENEMY_SOURCES)]) {
  try {
    const png = readFileSync(resolve("apps/mobile/public", source.file));
    if (png.subarray(0,8).toString("hex") !== "89504e470d0a1a0a" || png[25] !== 6 || png.readUInt32BE(16) !== source.width || png.readUInt32BE(20) !== source.height) throw new Error("Invalid refined pixel PNG contract");
  } catch(error) { errors.push(`${source.file}: ${String(error)}`); }
}
for (const item of classItems) {
  try { if (item.classId && isHeroClass(item.classId)) {
    const skin=gearSkin(item,item.classId);
    if (![...refinedGearFamilies(item.classId), ...wardrobeFamilies(item.classId), ...Object.keys(RIFT_GEAR_SOURCES), THORNBOUND_ART].includes(skin.illustration))
      throw new Error("Missing illustrated equipment cell");
  } }
  catch (error) { errors.push(`${item.id}: ${String(error)}`); }
}
const pack = JSON.parse(readFileSync("docs/art/darkwood-production-v1/MANIFEST.json", "utf8")) as { approved_production_files: { path: string; sha256: string; bytes: number }[] };
if (pack.approved_production_files.length !== 187) errors.push("Darkwood must contain 187 approved files");
for (const file of pack.approved_production_files) {
  try {
    const bytes = readFileSync(resolve("apps/mobile/public/art/darkwood", file.path));
    if (bytes.length !== file.bytes || createHash("sha256").update(bytes).digest("hex") !== file.sha256) errors.push(`Darkwood byte identity: ${file.path}`);
  } catch { errors.push(`Missing Darkwood file: ${file.path}`); }
}
for (const a of productionAssets) {
  try {
    const png = readFileSync(resolve("apps/mobile/public", a.file));
    if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" || png.toString("ascii", 12, 16) !== "IHDR") throw new Error("not a PNG");
    if (png.readUInt32BE(16) !== a.atlasWidth || png.readUInt32BE(20) !== a.atlasHeight) throw new Error("dimensions differ from manifest");
    // Require RGBA/gray-alpha exports. Actual silhouette transparency is inspected in the gallery.
    if (!a.id.startsWith("backgrounds/") && ![4, 6].includes(png[25]!)) throw new Error("sprite PNG needs alpha-capable color type 4 or 6");
  } catch (error) { errors.push(`${a.id}: ${String(error)}`); }
}
const regions = CONTENT.zones.filter(zone => zone.implemented && !zone.hidden);
if (new Set(regions.map(zoneScenery)).size !== regions.length) errors.push("Playable regions resolve to the same scenery");
for (const [zone, layers] of Object.entries(environments)) {
  if (layers.length > ART_BUDGET.maxLayers) errors.push(`${zone}: too many environment layers`);
  for (const layer of layers) {
    if (!productionAssets.some(a => a.id === layer.asset && a.id.startsWith("backgrounds/"))) errors.push(`${zone}: missing background ${layer.asset}`);
    if (!Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1) errors.push(`${zone}: invalid layer opacity`);
  }
}
for (const sheet of Object.values(PAINTED_SHEETS)) {
  try {
    const png = readFileSync(resolve("apps/mobile/public", sheet.file));
    if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" || png.toString("ascii", 12, 16) !== "IHDR") throw new Error("not a PNG");
    if (png.readUInt32BE(16) !== sheet.width || png.readUInt32BE(20) !== sheet.height) throw new Error("dimensions differ from painted source contract");
    if (![4, 6].includes(png[25]!)) throw new Error("painted source requires transparency");
  } catch (error) { errors.push(`${sheet.file}: ${String(error)}`); }
}
if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
else console.log(`Art validation PASS: ${productionAssets.length} approved assets, ${classItems.length} named pixel gear designs and ${Object.keys(PAINTED_SHEETS).length} archived painted sheets.`);
